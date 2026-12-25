import contextlib
import json
import sqlite3
import time
import threading
import math
from pathlib import Path
from catalog import SKILLS,LIBRARY,MODELS
from engine import Problem,groq,messages,plain,seconds

SCHEMA="""
CREATE TABLE IF NOT EXISTS skills(id INTEGER PRIMARY KEY,name TEXT UNIQUE,rule TEXT);
CREATE TABLE IF NOT EXISTS staff(id INTEGER PRIMARY KEY,profile TEXT,room INTEGER,seat INTEGER,
 paused INTEGER DEFAULT 0,removed INTEGER DEFAULT 0,touched REAL,UNIQUE(room,seat));
CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY,staff INTEGER,kind TEXT,title TEXT,body TEXT,
 status TEXT DEFAULT 'queued',result TEXT DEFAULT '',feedback TEXT DEFAULT '',error TEXT DEFAULT '',
 attempts INTEGER DEFAULT 0,due REAL DEFAULT 0,version INTEGER DEFAULT 1,created REAL);
CREATE INDEX IF NOT EXISTS jobs_queue ON jobs(status,staff,id);
CREATE TABLE IF NOT EXISTS daily(staff INTEGER,day TEXT,n INTEGER,PRIMARY KEY(staff,day));
CREATE TABLE IF NOT EXISTS calls(id INTEGER PRIMARY KEY,model TEXT,ts REAL,tokens INTEGER DEFAULT 0,
 reserve INTEGER,sent INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS limits(model TEXT PRIMARY KEY,blocked REAL,remaining INTEGER,refill REAL);
CREATE TABLE IF NOT EXISTS revisions(job INTEGER,version INTEGER,result TEXT,feedback TEXT);
"""
def require(ok,msg='دادهٔ ورودی معتبر نیست.'):
    if not ok:
        raise Problem(msg)

def text(value,size):
    require(isinstance(value,str) and 0<len(value.strip())<=size and '\x00' not in value,
            'خانه‌های لازم را کامل کنید و طول نوشته را بررسی کنید.')
    value.encode('utf8')
    return value.strip()

def integer(n,lo=1,hi=2**31):
    require(type(n)==int and lo<=n<=hi)
    return n

def profile(d,db,design=False):
    require(isinstance(d,dict))
    out={k:text(d.get(k),size) for k,size in [('name',45),('role',90),('tone',100),('rules',1500),('output',400)]}
    for k,lo,hi in [('room',0,7),('look',0,2),('color',0,7),('cap',1,20 if design else 100)]:
        out[k]=integer(d.get(k),lo,hi)
    require(d.get('model') in MODELS)
    out['name']=text(out['name'].replace('_',' '),45)
    out['model']=d['model']
    ids=d.get('skills')
    require(type(ids)==list and len(ids)<=(4 if design else 6))
    for i in ids:
        require(db.execute('SELECT 1 FROM skills WHERE id=?',(integer(i,1,12 if design else 99999),)).fetchone())
    out['skills']=list(dict.fromkeys(ids))
    return out

def rows(db,q,args=()):
    return [dict(r) for r in db.execute(q,args)]

def member(db,i):
    a=db.execute('SELECT * FROM staff WHERE id=? AND removed=0',(integer(i),)).fetchone()
    require(a,'کارمند در دفتر نیست.')
    return a

def day():
    return time.strftime('%Y-%m-%d')

def charge(db,a):
    require(not a['paused'],'کارمند متوقف است.')
    cap=json.loads(a['profile'])['cap']
    db.execute('INSERT OR IGNORE INTO daily VALUES(?,?,0)',(a['id'],day()))
    require(db.execute('UPDATE daily SET n=n+1 WHERE staff=? AND day=? AND n<?',(a['id'],day(),cap)).rowcount,
            'سقف امروز پر شده است. فردا دوباره تلاش کنید.')

class Store:
    def __init__(self,path,send=groq,run=True):
        self.path=path
        self.send=send
        self.stop=threading.Event()
        self.wake=threading.Event()
        self.threads=[]
        # ابزارهای وب و بازبین فقط با موتور واقعی روشن‌اند تا آزمایش‌ها به اینترنت وصل نشوند
        self.web=getattr(send,'real',send is groq)
        self.media=Path(path).parent/'media'
        with self.db() as db:
            db.executescript(SCHEMA+team.schema+grow.schema+agent.schema)
            agent.ready(db)
            db.executemany('INSERT OR IGNORE INTO skills VALUES(?,?,?)',[(i,*s) for i,s in enumerate(SKILLS,1)])
            db.execute("UPDATE jobs SET status='queued',attempts=0 WHERE status='running'")
            db.execute('UPDATE calls SET reserve=0,sent=0 WHERE reserve>0')
        if run:
            for job in (self.worker,self.worker,self.studio):
                t=threading.Thread(target=job,daemon=True)
                self.threads.append(t)
                t.start()

    @contextlib.contextmanager
    def db(self,write=True):
        with contextlib.closing(sqlite3.connect(self.path,timeout=8)) as db,db:
            db.row_factory=sqlite3.Row
            if not self.web and self.send is not groq:db.execute('PRAGMA synchronous=OFF')
            db.execute('BEGIN IMMEDIATE' if write else 'BEGIN')
            yield db

    def close(self):
        self.stop.set()
        self.wake.set()
        for t in self.threads:
            t.join(timeout=1)

    def tick(self):
        with self.db() as db:
            team.timers(db,time.time())
            agent.pursue(db,time.time())
            grow.auto(db,time.time())
        self.wake.set()

    def busy(self):
        with self.db(False) as db:
            return bool(db.execute("""SELECT 1 FROM jobs j LEFT JOIN staff s ON j.staff=s.id
                WHERE j.status IN ('queued','running') AND NOT EXISTS(SELECT 1 FROM links l JOIN missions m ON l.mid=m.id WHERE l.job=j.id AND m.status='failed') AND COALESCE(s.paused,0)=0 LIMIT 1""").fetchone()
                or db.execute('SELECT 1 FROM calls WHERE reserve>0').fetchone()
                or db.execute("SELECT 1 FROM files WHERE status IN ('queued','running')").fetchone())

    def lasting(self):
        """تا وقتی هدف یا زمان‌بندی فعالی هست، دفتر حتی با پنجرهٔ بسته به کار ادامه می‌دهد."""
        with self.db(False) as db:
            return bool(grow.get(db,'keep',1) and db.execute("""SELECT 1 FROM goals g JOIN staff s ON s.id=g.staff WHERE g.status='active' AND s.removed=0 AND s.paused=0
                UNION SELECT 1 FROM timers WHERE paused=0""").fetchone())

    def state(self):
        with self.db(False) as db:
            now=time.time()
            data=rows(db,"""SELECT s.*,COALESCE(d.n,0) used FROM staff s LEFT JOIN daily d
                 ON d.staff=s.id AND d.day=? WHERE removed=0 ORDER BY s.id""",(day(),))
            jobs=rows(db,'SELECT j.*,l.mid,l.step,s.titles FROM jobs j LEFT JOIN links l ON l.job=j.id LEFT JOIN sources s ON s.job=j.id ORDER BY j.id DESC LIMIT 400')
            for p in data:
                p.update(json.loads(p.pop('profile')))
                states=[j['status'] for j in jobs if j['staff']==p['id']]
                p['status']='paused' if p['paused'] else next((s for k,s in
                    [('running','work'),('queued','queued'),('error','error'),('waiting','wait')] if k in states),
                    'rest' if now-p['touched']>=300 else 'ready')
            usage=db.execute("""SELECT count(*),coalesce(sum(tokens),0) FROM calls
                WHERE sent AND ts>=?""",(time.mktime(time.localtime()[:3]+(0,0,0,0,0,-1)),)).fetchone()
            grow.breaks(data,now)
            return dict(**team.state(db),**grow.state(db,now),**agent.state(db,now),people=data,jobs=jobs,skills=rows(db,'SELECT * FROM skills'),requests=usage[0],tokens=usage[1])

    def change(self,d):
        require(type(d)==dict)
        op=d.get('op')
        now=time.time()
        result={}
        with self.db() as db:
            if op=='backup':
                team.backup(self.path)
            elif op=='skill':
                db.execute('INSERT INTO skills(name,rule) VALUES(?,?)',(text(d.get('name'),48),text(d.get('rule'),600)))
            elif op in ('hire','edit'):
                prof=profile(d.get('profile'),db)
                i=integer(d.get('id')) if op=='edit' else 0
                old=member(db,i) if i else None
                r=prof['room']
                used={a[0] for a in db.execute('SELECT seat FROM staff WHERE room=? AND id!=?',(r,i))}
                seat=old['seat'] if old and old['room']==r else next((n for n in range(4) if n not in used),None)
                require(seat is not None,'چهار میز این اتاق پر است. اتاق دیگری انتخاب کنید.')
                params=(json.dumps(prof),r,seat,now)
                if old:
                    agent.snapshot(db,i,'پیش از ویرایش مشخصات')
                    db.execute('UPDATE staff SET profile=?,room=?,seat=?,touched=? WHERE id=?',params+(i,))
                else:
                    i=db.execute('INSERT INTO staff(profile,room,seat,touched) VALUES(?,?,?,?)',params).lastrowid
                result={'id':i}
            elif op in ('pause','resume','fire'):
                a=member(db,d.get('id'))
                if op=='fire':
                    require(not db.execute("SELECT 1 FROM missions WHERE status NOT IN ('done','cancelled')").fetchone(),'اول مأموریت‌های باز را ببندید.')
                    db.execute('DELETE FROM lead WHERE id=?',(a['id'],))
                    db.execute('UPDATE staff SET removed=1,seat=NULL WHERE id=?',(a['id'],))
                    db.execute("""UPDATE jobs SET status='cancelled' WHERE staff=? AND status IN
                        ('queued','running','waiting','error')""",(a['id'],))
                else:
                    db.execute('UPDATE staff SET paused=?,touched=? WHERE id=?',(op=='pause',now,a['id']))
                    if op=='pause':
                        db.execute("""UPDATE jobs SET status='cancelled' WHERE staff=? AND status='running'""",(a['id'],))
            elif op in ('task','chat','design'):
                staff=None
                if op!='design':
                    a=member(db,d.get('staff'))
                    staff=a['id']
                    charge(db,a)
                    db.execute('UPDATE staff SET touched=? WHERE id=?',(now,staff))
                title=text(d.get('title'),100) if op=='task' else ('طراحی کارمند' if not staff else 'گفتگو')
                body=text(d.get('body'),500 if op=='design' else 3000)
                result['id']=db.execute('INSERT INTO jobs(staff,kind,title,body,created) VALUES(?,?,?,?,?)',
                                         (staff,op,title,body,now)).lastrowid
            elif op in ('approve','cancel','redo','retry'):
                j=db.execute('SELECT * FROM jobs WHERE id=?',(integer(d.get('id')),)).fetchone()
                require(not db.execute('SELECT 1 FROM links WHERE job=?',(d['id'],)).fetchone())
                require(j and j['status'] in {'approve':['waiting'],'cancel':['running','waiting','queued','error'],
                        'redo':['waiting'],'retry':['error','cancelled']}[op],'وضعیت این کار تغییر کرده است.')
                if j['staff']:
                    a=member(db,j['staff'])
                    db.execute('UPDATE staff SET touched=? WHERE id=?',(now,j['staff']))
                require(j['kind']!='outside' or op in ('approve','cancel'),'فایل بیرونی از همان جای ساخت دوباره ساخته می‌شود.')
                if op=='approve' and j['staff']:grow.from_feedback(db,j['id'],j['staff'])
                if op in ('approve','cancel'):
                    db.execute('UPDATE jobs SET status=? WHERE id=?',('done' if op=='approve' else 'cancelled',j['id']))
                    done=db.execute('SELECT goal FROM meta WHERE job=?',(j['id'],)).fetchone()
                    if op=='approve' and j['staff'] and not (done and done[0]) and j['kind']=='task':agent.handoff(db,j,j['result'])
                else:
                    if j['staff']:
                        charge(db,a)
                    feedback=j['feedback']
                    if op=='redo':
                        feedback=text(d.get('feedback'),700)
                        db.execute('INSERT INTO revisions VALUES(?,?,?,?)',(j['id'],j['version'],j['result'],feedback))
                    db.execute("""UPDATE jobs SET status='queued',version=version+1,attempts=0,
                                  due=0,error='',feedback=? WHERE id=?""",(feedback,j['id']))
            else:
                if op in agent.OPS:result=agent.change(db,d)
                elif op in grow.OPS:result=grow.change(db,d)
                else:team.change(db,d)
                if op=='mission':result['mid']=db.execute('SELECT max(id) FROM missions').fetchone()[0]
        self.wake.set()
        return result

    def take(self):
        now=time.time()
        with self.db() as db:
            team.advance(db)
            if db.execute('SELECT count(*) FROM calls WHERE reserve>0').fetchone()[0]>=2:
                return
            pending=rows(db,"""SELECT j.* FROM jobs j LEFT JOIN staff s ON j.staff=s.id
                WHERE j.status='queued' AND j.due<=? AND COALESCE(s.paused,0)=0
                AND NOT EXISTS(SELECT 1 FROM jobs k WHERE k.staff=j.staff AND
                (k.status='running' OR (k.id<j.id AND k.status='queued'
                AND NOT EXISTS(SELECT 1 FROM links l JOIN missions m ON m.id=l.mid
                WHERE l.job=k.id AND m.status='failed')))) ORDER BY j.id""",(now,))
            for j in pending:
                m=db.execute("SELECT m.* FROM missions m JOIN links l ON m.id=l.mid WHERE l.job=?",(j['id'],)).fetchone()
                if m and m['status'] not in ('running','planning'):continue
                if m and m['used']>=6:
                    db.execute("UPDATE missions SET status='failed',error='سقف شش درخواست پر شده است.' WHERE id=?",(m['id'],))
                    continue
                p=json.loads(member(db,j['staff'])['profile']) if j['staff'] else {}
                model=p.get('model',MODELS[0])
                lim=db.execute('SELECT * FROM limits WHERE model=?',(model,)).fetchone()
                if lim and lim['blocked']>now:
                    db.execute("UPDATE jobs SET due=?,error='در انتظار آزاد شدن ظرفیت موتور' WHERE id=?",(lim['blocked'],j['id']))
                    continue
                rules=[db.execute('SELECT rule FROM skills WHERE id=?',(k,)).fetchone()[0] for k in p.get('skills',[])]
                hist=db.execute("""SELECT body,result FROM jobs WHERE kind='chat' AND staff=? AND
                           status='done' AND id<? ORDER BY id DESC LIMIT 10""",(j['staff'],j['id'])).fetchall()
                who=j['staff']
                msgs=(messages(j,p,agent.character(db,who)+rules+grow.knowledge(db,who),hist,agent.able(db,who,j['kind']))
                      if who else messages(j,p,rules,hist))
                recalled=team.context(db,j,msgs)
                size=sum(len(a['content']) for a in msgs)
                # جا برای نتیجهٔ وب و دانش که کمی بعد اضافه می‌شود
                if self.web and who and j['kind'] in ('chat','task','part'):size=max(size,min(11500,size+(1500 if j['kind']=='chat' else 3200)))
                reserve=min(8000,(3300 if j['kind']=='talk' else 1900)+size//2)
                used=db.execute('SELECT COALESCE(sum(tokens+reserve),0) FROM calls WHERE model=? AND ts>?',
                                (model,now-60)).fetchone()[0]
                if used+reserve>8000:
                    if not j['error']:db.execute("UPDATE jobs SET error='در انتظار ظرفیت رایگان موتور، حدود یک دقیقه' WHERE id=?",(j['id'],))
                    continue
                # اعتبار کسری باقی می‌ماند تا ارسال‌های پی‌درپی زمان بازیابی را عقب نیندازند.
                available=100 if not lim or lim['remaining'] is None else min(100,lim['remaining']+max(0,now-lim['refill'])/864)
                if available<1:
                    db.execute('UPDATE jobs SET due=? WHERE id=?',(now+864*(1-available),j['id']))
                    continue
                db.execute("""INSERT INTO limits VALUES(?,0,?,?) ON CONFLICT(model) DO UPDATE SET
                    remaining=excluded.remaining,refill=excluded.refill""",(model,available-1,now))
                if m:db.execute('UPDATE missions SET used=used+1 WHERE id=?',(m['id'],))
                ref=db.execute('INSERT INTO calls(model,ts,reserve,sent,staff) VALUES(?,?,?,0,?)',(model,now,reserve,who)).lastrowid
                db.execute("UPDATE jobs SET status='running',error='',attempts=attempts+1 WHERE id=?",(j['id'],))
                if recalled:team.signal(db,0,j['staff'])
                return j,ref,model,msgs

    def execute(self,item):
        j,ref,model,msgs=item
        error=''
        try:
            heat={}
            if j['staff'] and j['kind'] in ('chat','task','part'):
                msgs=agent.enrich(self,j,msgs)
                with self.db(False) as db:
                    d=agent.load(db,j['staff'])
                if d['heat']!=4:heat=dict(heat=d['heat']/10)
            code,h,answer,tokens=self.send(model,msgs,'talk' if j['kind']=='talk' else j['kind'] in ('design','plan'),**heat)
        except Problem as ex:
            code,h,answer,tokens=0,{},'',0
            error=str(ex)
        except Exception:
            code,h,answer,tokens=503,{},'',0
        score,fix=None,''
        if self.web and code==200 and answer and j['kind']=='task' and d['critic'] and (j['version']==1 or agent.returned(self,j)):
            try:score,fix=agent.critic(self,j,answer)
            except Exception:pass
        now=time.time()
        attempt=j['attempts']+1
        delay=0
        with self.db() as db:
            db.execute('UPDATE calls SET tokens=?,reserve=0,sent=? WHERE id=?',(tokens,code>0,ref))
            def left(k):
                val=str(h.get('x-ratelimit-remaining-'+k,''))
                return int(val) if val.isdigit() and len(val)<10 else None
            remain=left('requests')
            if remain==0:
                delay=min(864,seconds(h.get('x-ratelimit-reset-requests')) or 864)
            if left('tokens') is not None and left('tokens')<1900:
                delay=max(delay,seconds(h.get('x-ratelimit-reset-tokens')) or 60)
            if code==429:
                delay=seconds(h.get('retry-after')) or delay or seconds(h.get('x-ratelimit-reset-tokens')) or 60
            if code<=0:
                db.execute('UPDATE missions SET used=max(0,used-1) WHERE id=(SELECT mid FROM links WHERE job=?)',(j['id'],))
                db.execute('UPDATE limits SET remaining=min(100,remaining+1) WHERE model=?',(model,))
            if remain is not None:
                db.execute("UPDATE limits SET remaining=min(remaining,?+remaining-cast(remaining AS INTEGER)) WHERE model=?",(remain,model))
            if delay and remain==0:
                db.execute('UPDATE limits SET refill=? WHERE model=?',(now+delay-864,model))
            if delay:
                db.execute('UPDATE limits SET blocked=max(blocked,?) WHERE model=?',(now+delay,model))
            if not db.execute("SELECT id FROM jobs WHERE id=? AND version=? AND status='running'",
                              (j['id'],j['version'])).fetchone():
                return
            state='error'
            due=0
            output=j['result']
            if code==200 and answer:
                try:
                    if j['kind']=='design':
                        answer=json.dumps(profile(json.loads(answer),db,True),ensure_ascii=False)
                    if j['kind']=='talk':answer=grow.record(db,j,answer)
                    if j['version']>1 or j['result']:db.execute("UPDATE meta SET idea='' WHERE job=?",(j['id'],))
                    if j['result'] and score is None:db.execute("UPDATE meta SET brief='' WHERE job=?",(j['id'],))
                    output=answer if j['kind'] in ('design','plan','talk') else plain(answer) or answer
                    state='waiting' if j['kind'] in ('task','summary') else 'done'
                    if j['kind']=='chat':output=agent.commands(db,j,output)
                    if score is not None:
                        db.execute('INSERT OR IGNORE INTO meta(job) VALUES(?)',(j['id'],))
                        db.execute('UPDATE meta SET score=? WHERE job=?',(score,j['id']))
                        if score<7 and fix and j['version']==1:
                            db.execute("UPDATE jobs SET status='queued',version=version+1,attempts=0,due=0,error='',result=?,feedback=? WHERE id=?",(output,'بازبین دفتر: '+fix,j['id']))
                            agent.log(db,j['staff'],'بازبین به «'+j['title'][:60]+'» نمرهٔ '+str(score)+' داد و برای اصلاح برگرداند.')
                            return
                except (ValueError,TypeError,KeyError,Problem,RecursionError):
                    error='طرح دریافتی معتبر نبود. نیاز را دقیق‌تر بنویسید یا دستی تنظیم کنید.'
            elif (code in (-1,429) or code>=500) and attempt<3:
                state='queued'
                due=now+(delay or 2**attempt)
                error='در انتظار آزاد شدن ظرفیت موتور' if code==429 else 'در انتظار اتصال دوباره'
            elif not error:
                error=('پس از سه تلاش، سهمیهٔ موتور هنوز آزاد نشده است.' if code==429 else
                       'پس از سه تلاش، پاسخی از موتور دریافت نشد.' if code==-1 or code>=500 else
                       'کلید موتور اعتبار ندارد.' if code in (401,403) else
                       'پاسخ کامل دریافت نشد. متن کوتاه‌تر یا مدل دیگری را امتحان کنید.')
            # گفتگوی ناموفق نباید کارمند را در حالت خطا نگه دارد
            if state=='error' and j['kind']=='talk':state='cancelled'
            db.execute('UPDATE jobs SET status=?,error=?,due=?,result=? WHERE id=?',
                       (state,error,due,output,j['id']))
            db.execute('UPDATE staff SET touched=? WHERE id=?',(now,j['staff']))
            if state=='waiting' and j['kind']=='task':
                agent.log(db,j['staff'],'«'+j['title'][:80]+'» را تحویل داد.')
                agent.finished(db,j,output)
            team.advance(db)

    def aside(self,model,msgs,staff,as_json=False,patient=False,**more):
        """درخواست کمکی کوچک با همان حساب ظرفیت. اگر جا نباشد، متن خالی برمی‌گرداند."""
        need=1900+sum(len(m['content']) for m in msgs)//2
        for turn in range(30 if patient else 1):
            now=time.time()
            with self.db() as db:
                lim=db.execute('SELECT * FROM limits WHERE model=?',(model,)).fetchone()
                left=100 if not lim or lim['remaining'] is None else min(100,lim['remaining']+max(0,now-lim['refill'])/864)
                used=db.execute('SELECT COALESCE(sum(tokens+reserve),0) FROM calls WHERE model=? AND ts>?',(model,now-60)).fetchone()[0]
                if left>=1 and used+need<=8000 and not (lim and lim['blocked']>now):
                    db.execute("""INSERT INTO limits VALUES(?,0,?,?) ON CONFLICT(model) DO UPDATE SET
                        remaining=excluded.remaining,refill=excluded.refill""",(model,left-1,now))
                    ref=db.execute('INSERT INTO calls(model,ts,reserve,sent,staff) VALUES(?,?,?,0,?)',(model,now,need,staff)).lastrowid
                    break
            if left<1 or not patient or self.stop.wait(4):return ''
        else:return ''
        code,h,answer,tokens=0,{},'',0
        try:code,h,answer,tokens=self.send(model,msgs,as_json,**more)
        except Exception:pass
        with self.db() as db:
            # متن صفحه‌های خوانده‌شده در سقف دقیقه‌ای سرویس حساب نمی‌شود
            db.execute('UPDATE calls SET tokens=?,reserve=0,sent=? WHERE id=?',(min(tokens,3000) if more else tokens,code>0,ref))
            if code==429:
                db.execute('UPDATE limits SET blocked=max(blocked,?) WHERE model=?',(time.time()+(seconds(h.get('retry-after')) or 60),model))
        return answer if code==200 else ''

    def film(self):
        """یک سفارش استودیو را می‌سازد. اگر سفارشی نباشد هیچ کاری نمی‌کند."""
        with self.db() as db:
            f=db.execute("SELECT * FROM files WHERE status='queued' ORDER BY id LIMIT 1").fetchone()
            if not f:return False
            db.execute("UPDATE files SET status='running' WHERE id=?",(f['id'],))
        name=error=''
        for again in (1,0):
            try:name=agent.build(self,self.media,f);break
            except Problem as ex:error=str(ex);break
            except Exception:
                if again and not self.stop.wait(5):continue
                error='ساخت فایل ممکن نشد. اتصال اینترنت را بررسی کنید و دوباره بزنید.'
        with self.db() as db:
            db.execute('UPDATE files SET status=?,name=?,error=? WHERE id=?',('ready' if name else 'error',name,error,f['id']))
            # نسخهٔ قبلی همین فایل از صفحه کنار می‌رود
            if name:db.execute("UPDATE files SET status='old' WHERE job=? AND kind=? AND id<? AND status IN ('ready','error')",(f['job'],f['kind'],f['id']))
            if name:agent.log(db,f['staff'],dict(cover='کاور',voice='صدا',video='ویدیو',read='صدای متن',idea='دستور تصویر')[f['kind']]+' «'+f['title'][:70]+'» ساخته شد.')
        return True

    def studio(self):
        while not self.stop.is_set():
            try:
                if self.film() or agent.briefs(self):continue
            except Exception:pass
            self.stop.wait(2)

    def worker(self):
        while not self.stop.is_set():
            try:
                item=None
                item=self.take()
                if item:
                    self.execute(item)
                    continue
            except Exception:
                if item:
                    try:
                        with self.db() as db:
                            db.execute("UPDATE calls SET reserve=0 WHERE id=?",(item[1],))
                            db.execute("UPDATE jobs SET status='error',error='خطای داخلی در پردازش کار' WHERE id=? AND status='running'",(item[0]['id'],))
                    except Exception:
                        self.stop.wait(1)
            self.wake.wait(.9)
            self.wake.clear()
import team,grow,agent
