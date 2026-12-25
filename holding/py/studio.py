"""استودیوی دفتر: صدای گوینده، کاور و ویدیوی عمودی. همه روی همین کامپیوتر ساخته می‌شود؛ فقط متن صدا به سرویس صدای مایکروسافت می‌رود."""
import time
import asyncio,re,subprocess,tempfile,threading
from pathlib import Path
VOICES={'dilara':('fa-IR-DilaraNeural','دلارا · زن، گرم'),'farid':('fa-IR-FaridNeural','فرید · مرد، آرام'),
        'ava':('en-US-AvaNeural','زن انگلیسی‌زبان'),'andrew':('en-US-AndrewNeural','مرد انگلیسی‌زبان')}
ENGLISH={'dilara':'ava','farid':'andrew'}
COLORS=['62acff','ffc14e','fc74ce','a78aff','37d6ca','ff697b','54db97','ff954d']
FLAGS=getattr(subprocess,'CREATE_NO_WINDOW',0)
lock=threading.Lock()

def exe():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()

def ff(*args,cwd=None,timeout=420):
    r=subprocess.run([exe(),'-hide_banner','-loglevel','error','-y',*map(str,args)],cwd=cwd,capture_output=True,timeout=timeout,creationflags=FLAGS)
    if r.returncode:raise RuntimeError('ffmpeg '+hex(r.returncode&0xffffffff)+' '+r.stderr.decode('utf8','replace')[-600:])

def length(path):
    r=subprocess.run([exe(),'-hide_banner','-i',str(path)],capture_output=True,creationflags=FLAGS)
    h,m,s=re.search(rb'Duration: (\d+):(\d+):([\d.]+)',r.stderr).groups()
    return int(h)*3600+int(m)*60+float(s)

def speak(text,voice,rate,out):
    import edge_tts
    if voice in ('dilara','farid') and not re.search('[آ-ی]',text):voice=ENGLISH[voice]
    async def go():
        await asyncio.wait_for(edge_tts.Communicate(text,VOICES[voice][0],rate='%+d%%'%rate).save(str(out)),60)
    # قطعی کوتاه سرویس صدا نباید کل ویدیو را خراب کند
    for n in range(3):
        try:
            asyncio.run(go())
            if Path(out).stat().st_size:return
        except Exception:
            if n==2:raise
        time.sleep(2+3*n)
    raise RuntimeError('voice')

def bgr(c):return '&H00'+c[4:6]+c[2:4]+c[:2]
def esc(s):return re.sub(r'\s+',' ',s).replace('\\','').replace('{','(').replace('}',')').strip()
def clock(t):return '%d:%02d:%05.2f'%(t//3600,t//60%60,t%60)
def rtl(s):return '\u202b'+s+'\u202c' if re.search('[آ-ی]',s) else s

def sheet(events,color,w,h):
    font='Tahoma'
    style=lambda n,size,col,align,mv:'Style: %s,%s,%d,%s,&H000000FF,&H00201208,&H90000000,-1,0,0,0,100,100,0,0,1,4,2,%d,70,70,%d,1'%(n,font,size,col,align,mv)
    return ('[Script Info]\nScriptType: v4.00+\nPlayResX: %d\nPlayResY: %d\nWrapStyle: 0\n\n[V4+ Styles]\n'%(w,h)+
      'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n'+
      '\n'.join([style('Big',w//8,'&H00FFFFFF',5,0),style('Say',w//16,'&H00FFFFFF',2,h//7),style('Top',w//24,bgr(color),8,h//13)])+
      '\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n'+
      '\n'.join('Dialogue: 0,%s,%s,%s,,0,0,0,,%s'%(clock(a),clock(b),st,fx+rtl(esc(t))) for a,b,st,fx,t in events)+'\n')

def ground(color,w,h,out):
    """پس‌زمینهٔ ثابت با نور ملایم. یک بار ساخته می‌شود تا تدوین سبک بماند."""
    from PIL import Image,ImageDraw,ImageFilter
    c=tuple(int(color[i:i+2],16) for i in (0,2,4));k=6
    im=Image.new('RGB',(w//k,h//k),(10,14,28));d=ImageDraw.Draw(im)
    d.ellipse((-w//k//2,-h//k//5,w//k,h//k//2.6),fill=tuple(int(v*.42)+8 for v in c))
    d.ellipse((w//k//3,h//k*.68,int(w//k*1.5),h//k*1.15),fill=tuple(int(v*.3)+8 for v in c))
    im=im.filter(ImageFilter.GaussianBlur(w//k//5)).resize((w,h),Image.LANCZOS);d=ImageDraw.Draw(im)
    d.rounded_rectangle((34,34,w-34,h-34),46,outline=tuple(int(v*.6)+20 for v in c),width=4)
    im.save(out)

def cover(data,color,out,w=1080,h=1920):
    with tempfile.TemporaryDirectory() as d:
        (Path(d)/'a.ass').write_text(sheet([(0,5,'Big','',data['title']),(0,5,'Say','',data.get('sub') or ' '),(0,5,'Top','',data.get('tag') or ' ')],color,w,h),'utf8')
        ground(color,w,h,Path(d)/'g.png')
        ff('-i','g.png','-vf','ass=a.ass','-frames:v',1,Path(out).resolve(),cwd=d)

def voice(data,who,rate,out):
    speak('\n'.join(s['say'] for s in data['scenes']),who,rate,out)

def video(data,color,who,rate,out,w=720,h=1280,music=True):
    """هر صحنه: متن بزرگ، زیرنویس هم‌زمان با گوینده، نوار پیشرفت و پس‌زمینهٔ متحرک."""
    with lock,tempfile.TemporaryDirectory() as d:
        d=Path(d);events=[];t=0;names=[]
        for i,s in enumerate(data['scenes']):
            f=d/('%d.mp3'%i);speak(s['say'],who,rate,f)
            n=length(f)+.35
            ff('-i',f,'-af','aresample=44100,apad=pad_dur=0.35','-t','%.2f'%n,'-ac',2,d/('%d.wav'%i))
            names.append("file '%d.wav'"%i)
            events.append((t,t+n,'Big','{\\fad(220,160)\\fscx84\\fscy84\\t(0,260,\\fscx100\\fscy100)}',s['show']))
            parts=re.findall(r'\S+(?:\s+\S+){0,6}',esc(s['say']));total=sum(map(len,parts)) or 1;at=t
            for p in parts:
                e=at+(n-.3)*len(p)/total;events.append((at,e,'Say','',p));at=e
            t+=n
        events.append((0,t,'Top','',data.get('tag') or data['title']))
        (d/'a.ass').write_text(sheet(events,color,w,h),'utf8');(d/'list.txt').write_text('\n'.join(names),'utf8')
        ground(color,w,h,d/'g.png')
        bed="aevalsrc='(sin(2*PI*t*if(lt(mod(t,8),4),220,196))+sin(2*PI*t*if(lt(mod(t,8),4),277.18,246.94))+sin(2*PI*t*if(lt(mod(t,8),4),329.63,293.66)))*%s*(0.6+0.4*sin(PI*t/4))':s=44100:d=%.2f"%('0.012' if music else '0',t)
        ff('-f','concat','-safe',0,'-i','list.txt','-f','lavfi','-i',bed,'-filter_complex','[0]loudnorm=I=-16:TP=-1.5,aresample=44100[a];[1]lowpass=f=900[b];[a][b]amix=inputs=2:duration=first:normalize=0','-ac',2,'-c:a','aac','-b:a','128k','a.m4a',cwd=d)
        ff('-i','g.png','-filter_complex',"[0]loop=loop=-1:size=1,fps=20,setpts=N/20/TB,format=yuv420p[g];color=c=0x%s:s=%dx8:r=20:d=%.2f[p];[g][p]overlay=x='-w+w*t/%.2f':y=H-h:shortest=1,ass=a.ass[v]"%(color,w,t,t),
           '-map','[v]','-t','%.2f'%t,'-c:v','libx264','-preset','superfast','-crf',23,'-threads',2,'-pix_fmt','yuv420p','v.mp4',cwd=d)
        ff('-i','v.mp4','-i','a.m4a','-c','copy','-shortest','-movflags','+faststart',Path(out).resolve(),cwd=d)
        return t

def check(d,kind):
    """خروجی موتور را پیش از ساخت بررسی می‌کند."""
    line=lambda v,n:v.strip()[:n] if isinstance(v,str) and v.strip() else ''
    out=dict(title=line(d.get('title'),70),sub=line(d.get('sub'),90),tag=line(d.get('tag'),40))
    if not out['title']:raise ValueError()
    if kind!='cover':
        sc=[dict(say=line(s.get('say'),420),show=line(s.get('show'),60)) for s in d.get('scenes',[])[:14] if isinstance(s,dict)]
        out['scenes']=[s for s in sc if s['say'] and s['show']]
        if len(out['scenes'])<2:raise ValueError()
    return out

ORDER=('از متن زیر یک بستهٔ آمادهٔ ساخت بیرون بکش. فقط JSON بده: {"title":"تیتر کاور، حداکثر هفت کلمه","sub":"زیرتیتر کوتاه","tag":"نام کانال یا موضوع، حداکثر چهار کلمه",'
       '"scenes":[{"say":"جملهٔ گوینده","show":"دو تا پنج کلمه روی تصویر"}]}. پنج تا نه صحنه؛ مجموع گفتار ۷۰ تا ۱۳۰ کلمه. زبان گوینده همان زبان گفتار داخل متن باشد. '
       'say فقط حرف‌هایی است که گوینده بلند می‌خواند: بدون توضیح صحنه، زمان، نام گوینده، هشتگ، شکلک و کروشه. چیزی از خودت اضافه نکن.')
