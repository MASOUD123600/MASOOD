"""هولدینگ مالکی، نسخهٔ گوشی: همان هستهٔ دفتر، داخل مرورگر. درخواست‌ها مستقیم از گوشی به موتور می‌رود."""
import json,re,sqlite3,time
from pathlib import Path
import js
from pyodide.ffi import run_sync,can_run_sync
import engine,web,studio,agent,office,carry
from engine import Problem
from store import Store

DB=Path('/office/office.sqlite3')
drawings=[]

def wait(promise,other):
    """اگر مرورگر اجازه دهد، هنگام انتظار بقیهٔ دفتر زنده می‌ماند."""
    return run_sync(promise()) if can_run_sync() else other()

def send(model,msgs,design=False,heat=None,browse=False):
    key=js.engineKey()
    if not key:raise Problem('کلید موتور را در «گوشی من» وارد کنید.')
    body=json.dumps(engine.pack(model,msgs,design,heat,browse))
    d=json.loads(wait(lambda:js.ask(body),lambda:js.askNow(body)))
    if d['status']!=200:return d['status'],({'retry-after':d['retry']} if d['retry'] else {}),'',0
    try:return 200,{},*engine.unpack(json.loads(d['text']),key)
    except (ValueError,KeyError,TypeError):return 503,{},'',0
send.real=True

class Pause:
    def __init__(self):self.off=False
    def set(self):self.off=True
    def clear(self):self.off=False
    def is_set(self):return self.off
    def wait(self,seconds=0):
        if not self.off:wait(lambda:js.pause(seconds*1000),lambda:time.sleep(min(seconds,1)))
        return self.off

def gather(want):
    """در مرورگر فقط دانشنامه اجازهٔ خواندن مستقیم می‌دهد؛ جستجوی اصلی با خود موتور است."""
    out=[];asked=want.get('search') if isinstance(want.get('search'),list) else []
    for s in [s for s in asked if isinstance(s,str) and s.strip()][:2]:
        try:
            found=web.search(s.strip()[:90])
            if found:out.append('دانشنامه: '+s+'\n'+'\n'.join(found))
        except Exception:pass
    return '\n'.join(out)[:3000],len(out)

def fetch(url,size=0):
    t=wait(lambda:js.read(url+'&origin=*'),lambda:js.readNow(url+'&origin=*'))
    if not t:raise ValueError()
    return t.encode(),'application/json','utf8'

def cover(data,color,out,w=1080,h=1920):
    drawings.append(dict(name=Path(out).name,color=color,**data))

web.gather,web.fetch,studio.cover=gather,fetch,cover
DB.parent.mkdir(exist_ok=True)
store=Store(DB,send,False)
store.stop=Pause()
with store.db() as db:db.executemany('INSERT OR IGNORE INTO locks VALUES(?)',[('voice',),('video',)])

CATALOG=office.options()

def state():return json.dumps(store.state(),ensure_ascii=False)

def api(raw):
    """همان درخواست‌های نسخهٔ کامپیوتر. پاسخ: کد، متن، و اگر فایل باشد نشانی‌اش."""
    try:
        d=json.loads(raw)
        op=d.get('op') if isinstance(d,dict) else None
        if op=='tick':store.tick();return [200,'{}',None]
        if op=='word':
            from word import document
            with store.db(False) as db:row=db.execute("SELECT title,result FROM jobs WHERE id=? AND result<>''",(int(d.get('id',0)),)).fetchone()
            if not row:raise Problem('نتیجه پیدا نشد.')
            Path('/out').write_bytes(document(*row));return [200,'','/out']
        if op=='zip':Path('/out').write_bytes(office.bundle(store,d.get('ids')));return [200,'','/out']
        if op=='link':raise Problem('مرورگر گوشی اجازهٔ خواندن سایت‌های دیگر را نمی‌دهد. متن صفحه را در یادداشت بگذارید یا روی کامپیوتر انجام دهید.')
        if op in ('sample','quit'):raise Problem('این مورد فقط در نسخهٔ کامپیوتر کار می‌کند.')
        return [200,json.dumps(store.change(d)),None]
    except Problem as ex:return [400,str(ex),None]
    except sqlite3.IntegrityError:return [409,'این نام قبلاً ثبت شده است.',None]
    except (ValueError,TypeError,RecursionError,OverflowError):return [400,'دادهٔ ورودی معتبر نیست.',None]
    except sqlite3.Error:return [500,'ثبت اطلاعات ممکن نشد.',None]

def learn(name,who,spoken=None):
    """کتاب یا فایل متنی، یا متنی که از صدا شنیده شده است."""
    import library
    try:
        name=Path(name).name[:120]
        try:body=spoken if spoken is not None else library.read(name,Path('/in').read_bytes())
        except Exception:raise Problem('این فایل خوانده نشد. روی گوشی فایل ورد، متن یا صدا بدهید؛ پی‌دی‌اف را روی کامپیوتر.') from None
        with store.db() as db:i=agent.add_know(db,office.staffer(db,who),name.rsplit('.',1)[0],body,'ویدیو و صدا' if spoken is not None else 'کتاب و فایل')
        return [200,json.dumps({'id':i,'size':len(body)}),None]
    except (Problem,ValueError) as ex:return [400,str(ex) if isinstance(ex,Problem) else 'خواندن فایل ممکن نشد.',None]

def step():
    """یک قدم از کار کارمندها. اگر کاری نباشد False برمی‌گرداند."""
    item=store.take()
    if item:
        try:store.execute(item)
        except Exception:
            with store.db() as db:
                db.execute('UPDATE calls SET reserve=0 WHERE id=?',(item[1],))
                db.execute("UPDATE jobs SET status='error',error='خطای داخلی در پردازش کار' WHERE id=? AND status='running'",(item[0]['id'],))
        return True
    return store.film() or agent.briefs(store)

def drawn():
    out=json.dumps(drawings,ensure_ascii=False);drawings.clear();return out

def check(path):
    """پیش از جایگزین کردن دفتر، سالم بودن فایل پشتیبان را می‌سنجد."""
    try:
        with sqlite3.connect('file:'+path+'?mode=ro',uri=True) as db:
            if db.execute('PRAGMA quick_check').fetchone()[0]!='ok':return False
            return {'staff','jobs','skills','goals'}<={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    except sqlite3.Error:return False

def adopt(path):
    """پشتیبان کامپیوتر هم پذیرفته می‌شود؛ خودکارهایش متوقف می‌آیند. پشتیبان خود گوشی دست نمی‌خورد."""
    if not check(path):return False
    db=sqlite3.connect(path)
    try:
        db.execute('PRAGMA journal_mode=DELETE');db.executescript(agent.SCHEMA if hasattr(agent,'SCHEMA') else 'CREATE TABLE IF NOT EXISTS locks(tool TEXT PRIMARY KEY);')
        if not db.execute("SELECT 1 FROM locks WHERE tool='voice'").fetchone():carry.tidy(db);db.commit();db.execute('VACUUM')
        return True
    except sqlite3.Error:return False
    finally:db.close()
