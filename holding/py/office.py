"""هولدینگ مالکی، سرور محلی و داده‌های آزمایشی."""
import contextlib
from store import Store, Problem, LIBRARY, MODELS, groq
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sqlite3
import time
import webbrowser
import subprocess
import os
import re
import tempfile
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent
FILES = {'/agent.js': ('agent.js','text/javascript'), '/desk.js': ('desk.js','text/javascript'), '/': ('index.html', 'text/html; charset=utf-8'), '/style.css': ('style.css','text/css'),
         '/app.js': ('app.js','text/javascript'), '/scene.js': ('scene.js','text/javascript'),
         '/three.mjs': ('three.mjs','text/javascript'), '/vazir.woff2': ('vazir.woff2','font/woff2')}
ROOMS = ['پژوهش','محتوا و سناریو','شبکه‌های اجتماعی','ویدیو و خلاقیت','بازاریابی و سئو',
         'کسب‌وکار و فروش','آموزش و دستیار شخصی','معامله‌گری و تحلیل']
NAMES = 'آوا کیان باران نیما رها یارا سپهر هستی مهسا پارسا نیکا آرین مانی سارا ویدا رضا کاوه دریا آریا نازنین سینا شیدا رویا پرهام پگاه دانیال مهتاب سام رامین بهار کوروش'.split()
STATES = ['work','work','walk','work','wait','work','rest','work',
          'chat','work','work','error','work','work','work','walk',
          'work','wait','work','chat','work','work','work','work',
          'work','work','walk','work','work','work','wait']

def init(path):
    with contextlib.closing(sqlite3.connect(path)) as db, db:
        db.execute('PRAGMA foreign_keys=ON')
        db.execute('CREATE TABLE IF NOT EXISTS demo_rooms(id INTEGER PRIMARY KEY, title TEXT NOT NULL)')
        db.execute("""CREATE TABLE IF NOT EXISTS demo_people(
            id INTEGER PRIMARY KEY, name TEXT NOT NULL, room INTEGER NOT NULL REFERENCES demo_rooms(id),
            seat INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('work','walk','wait','error','chat','rest')),
            UNIQUE(room,seat))""")
        db.executemany('INSERT OR IGNORE INTO demo_rooms VALUES (?,?)',enumerate(ROOMS))
        db.executemany('INSERT OR IGNORE INTO demo_people VALUES (?,?,?,?,?)',
                       ((i,n,i%8,i//8,STATES[i]) for i,n in enumerate(NAMES)))

def snapshot(path, count):
    if count not in (6,18,31):
        raise ValueError('تعداد کارمندان معتبر نیست')
    with contextlib.closing(sqlite3.connect(path)) as db:
        db.row_factory = sqlite3.Row
        return dict(rooms=[dict(r) for r in db.execute('SELECT * FROM demo_rooms ORDER BY id')],
                    people=[dict(r) for r in db.execute('SELECT * FROM demo_people ORDER BY id LIMIT ?', (count,))])

class Handler(BaseHTTPRequestHandler):
    mine=True  # دفتر شخصی روی همین کامپیوتر
    def log_message(self,*args):
        pass

    def reply(self,code,body,mime='text/plain; charset=utf-8'):
        data = body.encode() if isinstance(body,str) else body
        self.send_response(code)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(data)

    def send_error(self,code,*args,**kwargs):
        self.reply(code,'درخواست معتبر نیست')

    def local(self,write=False):
        h = self.headers
        host = '127.0.0.1:%d' % self.server.server_port
        origin = 'http://'+host
        if write and (h.get_all('Origin')!=[origin] or h.get_all('X-Daftar')!=['1']):
            return False
        return not (self.client_address[0]!='127.0.0.1' or h.get_all('Host')!=[host]
            or any(v!=origin for v in h.get_all('Origin',[]))
            or any(not v.startswith(origin+'/') for v in h.get_all('Referer',[]))
            or any(v not in ('same-origin','none') for v in h.get_all('Sec-Fetch-Site',[])))

    def upload(self):
        """کتاب، فایل متنی، صدا یا ویدیو را می‌گیرد و به دانش کارمند تبدیل می‌کند."""
        import agent,library,studio
        from engine import listen
        h=self.headers
        try:
            n=int(h.get('Content-Length','0'));name=Path(unquote(h.get('X-Name',''))).name[:120]
            ext=name.lower().rsplit('.',1)[-1];film=ext in ('mp4','mov','mkv','webm','mp3','m4a','ogg','wav')
            if not film and ext not in ('pdf','docx','txt','md','csv','json','srt'):raise Problem('این نوع فایل خوانده نمی‌شود. پی‌دی‌اف، ورد، متن، صدا یا ویدیو بدهید.')
            if not 0<n<=(200 if film else 15)*1024*1024:raise Problem('حجم فایل زیاد است. کتاب تا ۱۵ و ویدیو تا ۲۰۰ مگابایت.')
            with self.server.store.db(False) as db:who=staffer(db,h.get('X-Staff'))
            self.connection.settimeout(60);self.server.last=time.monotonic()
            with tempfile.TemporaryDirectory() as d:
                file=Path(d)/'in.bin';left=n
                with file.open('wb') as out:
                    while left:
                        part=self.rfile.read(min(left,262144))
                        if not part:raise Problem('دریافت فایل کامل نشد.')
                        out.write(part);left-=len(part)
                if film:
                    try:studio.ff('-i',file,'-vn','-ac',1,'-ar',16000,'-b:a','32k','-t',5400,Path(d)/'a.mp3')
                    except RuntimeError:raise Problem('صدای این فایل باز نشد یا فایل صدا ندارد.') from None
                    body=listen(Path(d)/'a.mp3')
                else:
                    try:body=library.read(name,file.read_bytes())
                    except Problem:raise
                    except Exception:raise Problem('این فایل خراب، رمزدار یا ناخوانا است.') from None
            with self.server.store.db() as db:i=agent.add_know(db,who,name.rsplit('.',1)[0],body,'ویدیو و صدا' if film else 'کتاب و فایل')
            self.reply(200,json.dumps({'id':i,'size':len(body)}),'application/json')
        except Problem as ex:
            self.close_connection=True;self.reply(400,str(ex))
        except (ValueError,OSError,sqlite3.Error,MemoryError):
            self.close_connection=True;self.reply(400,'خواندن فایل ممکن نشد.')

    def media(self,name):
        """پخش و جلو و عقب کردن صدا و ویدیو به صورت تکه‌ای."""
        m=re.fullmatch(r'(?:\d{1,9}|sample-[a-z]+)\.(png|mp3|mp4)',name)
        file=self.server.store.media/name
        if not m or not file.is_file():return self.reply(404,'فایل پیدا نشد')
        size=file.stat().st_size;a,b=0,size-1
        r=re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range') or '')
        if r:a=int(r[1]);b=min(b,int(r[2]) if r[2] else b)
        if a>b:return self.reply(416,'بازه درست نیست')
        self.send_response(206 if r else 200)
        for k,v in [('Content-Type',{'png':'image/png','mp3':'audio/mpeg','mp4':'video/mp4'}[m[1]]),('Content-Length',str(b-a+1)),('Accept-Ranges','bytes'),
                    ('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('Cross-Origin-Resource-Policy','same-origin')]:self.send_header(k,v)
        if r:self.send_header('Content-Range','bytes %d-%d/%d'%(a,b,size))
        self.end_headers()
        with file.open('rb') as f:
            f.seek(a);left=b-a+1
            while left:
                part=f.read(min(left,262144))
                if not part:break
                self.wfile.write(part);left-=len(part)

    def do_POST(self):
        if self.path=='/upload' and self.local(True):return self.upload()
        if not self.local(True) or self.path!='/api':
            return self.reply(403,'دسترسی غیرمجاز است')
        h=self.headers
        if h.get_content_type()!='application/json' or h.get('Transfer-Encoding') or len(h.get_all('Content-Length',[]))!=1:
            return self.reply(400,'ساختار درخواست درست نیست.')
        try:
            n=int(h['Content-Length'])
            if not 0<n<=32768:
                return self.reply(413,'حجم درخواست مجاز نیست.')
            self.connection.settimeout(8)
            data=json.loads(self.rfile.read(n).decode('utf8'))
            self.server.last=time.monotonic()
            if isinstance(data,dict) and data.get('op')=='word':
                from word import document
                with self.server.store.db(False) as db:
                    row=db.execute("SELECT title,result FROM jobs WHERE id=? AND result<>''",(int(data.get('id',0)),)).fetchone()
                    if not row:raise Problem('نتیجه پیدا نشد.')
                    return self.reply(200,document(*row),'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
            if isinstance(data,dict) and data.get('op')=='zip':
                return self.reply(200,bundle(self.server.store,data.get('ids')),'application/zip')
            if isinstance(data,dict) and data.get('op')=='link':
                import web,agent
                url=data.get('url')
                if not isinstance(url,str) or len(url)>600:raise Problem('نشانی درست نیست.')
                try:title,body=web.page(url.strip())
                except Exception:raise Problem('این صفحه باز نشد یا متن خواندنی ندارد. برای ویدیو، خود فایل را بدهید تا گفتارش شنیده شود.') from None
                with self.server.store.db() as db:
                    i=agent.add_know(db,staffer(db,data.get('id')),title,body,'پیوند')
                return self.reply(200,json.dumps({'id':i}),'application/json')
            if isinstance(data,dict) and data.get('op')=='sample':
                import studio
                v=data.get('voice')
                if v not in studio.VOICES:raise Problem('این صدا وجود ندارد.')
                folder=self.server.store.media;folder.mkdir(exist_ok=True);file=folder/('sample-%s.mp3'%v)
                if not file.exists():
                    try:studio.speak('سلام! من از همکارهای دفتر شما هستم و آمادهٔ کارم.' if v in ('dilara','farid') else 'Hello! I am part of your office team, ready to work.',v,0,file)
                    except Exception:
                        file.unlink(missing_ok=True);raise Problem('سرویس صدا جواب نداد. اتصال را بررسی کنید.') from None
                return self.reply(200,json.dumps({'name':file.name}),'application/json')
            if isinstance(data,dict) and data.get('op')=='carry':
                if not self.mine:raise Problem('این کار فقط در دفتر شخصی انجام می‌شود.')
                import carry
                try:file=carry.carry(self.server.store.path,carry.desktop()/'دفتر-گوشی.daftar')
                except (OSError,sqlite3.Error):raise Problem('فایل گوشی ساخته نشد. جای خالی کامپیوتر را بررسی کنید.') from None
                subprocess.Popen('explorer /select,"%s"'%file)
                return self.reply(200,'{}','application/json')
            if isinstance(data,dict) and data.get('op')=='quit':
                self.server.quit=True
                return self.reply(200,'{}','application/json')
            if isinstance(data,dict) and data.get('op')=='tick':
                self.server.store.tick()
                return self.reply(200,'{}','application/json')
            result=self.server.store.change(data)
            self.reply(200,json.dumps(result),'application/json')
        except Problem as ex:
            self.reply(400,str(ex))
        except sqlite3.IntegrityError:
            self.reply(409,'این نام قبلاً ثبت شده است.')
        except (ValueError,TypeError,RecursionError,OverflowError):
            self.reply(400,'دادهٔ ورودی معتبر نیست.')
        except (sqlite3.Error,OSError):
            self.reply(500,'ثبت اطلاعات ممکن نشد.')

    def do_GET(self):
        h=self.headers
        if not self.local():
            return self.reply(403,'دسترسی غیرمجاز است')
        try:
            if self.path in ('/state','/catalog'):
                if h.get_all('X-Daftar')!=['1']:
                    return self.reply(403,'درخواست باید از دفتر باشد')
                self.server.last=time.monotonic()
                data=(options() if self.path=='/catalog'
                      else self.server.store.state())
                return self.reply(200,json.dumps(data,ensure_ascii=False),'application/json')
            if self.path.startswith('/media/'):return self.media(self.path[7:])
            if self.path in FILES:
                name,mime=FILES[self.path]
                return self.reply(200,(ROOT/name).read_bytes(),mime)
            if self.path.startswith('/office/'):
                if h.get('X-Daftar')!='1':
                    return self.reply(403,'درخواست باید از دفتر باشد')
                n=self.path[8:]
                if n not in ('6','18','31'):
                    return self.reply(400,'تعداد نامعتبر است')
                self.server.last=time.monotonic()
                return self.reply(200,json.dumps(snapshot(self.server.db,int(n))),'application/json')
            self.reply(404,'صفحه پیدا نشد')
        except (OSError,sqlite3.Error):
            self.reply(500,'خواندن اطلاعات دفتر ممکن نشد')

def staffer(db,i):
    """شمارهٔ کارمند یا صفر برای همهٔ دفتر."""
    from store import member
    i=int(i or 0)
    return member(db,i)['id'] if i else 0

def options():
    import agent,studio,ready
    return dict(rooms=ROOMS,models=MODELS,library=LIBRARY,tools=agent.TOOLS,traits=list(agent.TRAITS),memory=agent.MEMORY,
                voices={k:v[1] for k,v in studio.VOICES.items()},ready=ready.TASKS)

def bundle(store,ids):
    """خروجی‌های انتخاب‌شده با متن ورد و فایل‌های صدا، کاور و ویدیو در یک بسته."""
    import io,zipfile
    from word import document
    if type(ids)!=list or not 0<len(ids)<=200 or any(type(i)!=int for i in ids):raise Problem('خروجی‌ای انتخاب نشده است.')
    out=io.BytesIO();total=0
    safe=lambda s:re.sub(r'[\\/:*?"<>|\x00-\x1f]','',s).strip()[:60] or 'خروجی'
    with store.db(False) as db,zipfile.ZipFile(out,'w',zipfile.ZIP_STORED) as z:
        for i in ids:
            j=db.execute("SELECT title,result FROM jobs WHERE id=? AND result<>''",(i,)).fetchone()
            if not j:continue
            name='%d - %s'%(i,safe(j[0]))
            z.writestr(name+'.docx',document(*j))
            for f in db.execute("SELECT * FROM files WHERE job=? AND status='ready'",(i,)):
                file=store.media/f['name']
                if file.is_file():
                    total+=file.stat().st_size
                    if total>300*1024*1024:raise Problem('حجم زیاد است. خروجی‌های کمتری انتخاب کنید.')
                    z.write(file,name+' - %d'%f['id']+file.suffix)
    return out.getvalue()

PORT=7171

class LocalServer(ThreadingHTTPServer):
    allow_reuse_address=False  # در ویندوز نباید دو برنامه یک درگاه را بگیرند
    def server_close(self):
        if hasattr(self,'store'):
            self.store.close()
        super().server_close()

def create(path=ROOT/'office.sqlite3',send=groq,run=True,port=0):
    init(path)
    try:server=LocalServer(('127.0.0.1',port),Handler)
    except OSError:
        if not port:raise
        server=LocalServer(('127.0.0.1',0),Handler)  # درگاه ثابت پر است
    server.db=path
    server.store=Store(path,send,run)
    server.last=time.monotonic()
    server.timeout=2
    server.quit=False
    return server

def show(url):
    chrome=next((p for key in ('ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA') if key in os.environ
                 and (p:=Path(os.environ[key])/'Google/Chrome/Application/chrome.exe').is_file()),None)
    if chrome:
        subprocess.Popen([str(chrome),'--app='+url])
    else:
        webbrowser.open(url)

if __name__=='__main__':
    try:
        import msvcrt
        lock=open(ROOT/'office.lock','a+b')
        try:
            lock.seek(512)
            msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
        except OSError:
            lock.seek(0)
            url=lock.read(128).decode('ascii')
            if url.startswith('http://127.0.0.1:') and url[17:-1].isdigit():
                show(url)
            raise SystemExit()
        with create(port=PORT) as server:
            url='http://127.0.0.1:%d/' % server.server_port
            lock.seek(0)
            lock.truncate()
            lock.write(url.encode('ascii'))
            lock.flush()
            print('هولدینگ مالکی',url,flush=True)
            show(url)
            tick=time.monotonic();awake=True
            while not server.quit and (awake or time.monotonic()-server.last<150):
                server.handle_request()
                if time.monotonic()-tick>=20:
                    tick=time.monotonic()
                    try:
                        server.store.tick()
                        awake=server.store.busy() or server.store.lasting()
                    except sqlite3.Error:pass
    except KeyboardInterrupt:
        pass
    except (OSError,sqlite3.Error):
        print('راه‌اندازی دفتر ممکن نشد. دسترسی به پوشه و پایگاه داده را بررسی کنید.')
        raise SystemExit(1)
