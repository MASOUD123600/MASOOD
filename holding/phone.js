// پل بین صفحه‌های دفتر و هسته‌ای که داخل گوشی اجرا می‌شود
const $=s=>document.querySelector(s),worker=new Worker('worker.js'),waits=new Map(),blobs=new Map()
let n=0,engine='',moved=false,awake=true,lock=null,working=false,ready=false
try{awake=localStorage.getItem('holding-awake')!=='0'}catch{}
const call=(op,arg)=>new Promise(ok=>{waits.set(++n,ok);worker.postMessage({id:n,op,arg})})
const make=(parent,tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;parent.append(e);return e}
const act=(parent,text,fn,cls='')=>{const b=make(parent,'button',text,cls);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){say(e.message)}finally{b.disabled=false}};return b}
const strip=document.createElement('div');strip.id='strip';strip.hidden=true;$('header').after(strip)
const box=document.createElement('dialog');box.id='account';document.body.append(box)
const badge=act($('header'),'گوشی من',()=>open(),'account')
const words={key:'کلید موتور درست نیست. در «گوشی من» دوباره وارد کنید.',place:'موتور از این اینترنت در دسترس نیست. فیلترشکن را روشن یا کشورش را عوض کنید.',net:'اتصال به موتور برقرار نشد. اینترنت یا فیلترشکن را بررسی کنید.',full:'ظرفیت رایگان موتور موقتاً پر است؛ خودش دوباره امتحان می‌کند.',bad:'موتور جواب نداد؛ دوباره امتحان می‌شود.'}
let keyed=null,msg
const top=s=>{const t=s||(keyed===false?'برای شروع کار، کلید موتور را وارد کنید.':words[engine]||'');strip.hidden=!t;strip.replaceChildren();if(t){make(strip,'span',t);if(keyed===false&&!s)act(strip,'وارد کردن کلید',()=>open(),'primary')}}
const say=s=>{if(box.open)msg.textContent=s;else top(s)}
worker.onmessage=({data:d})=>{
 if(d.id){waits.get(d.id)?.(d.r);waits.delete(d.id)}
 if(d.engine){engine=d.engine;top()}
 if(d.trouble)top(d.trouble)
 if(d.loading)$('#notice').textContent=d.loading
 if(d.ready){ready=true;call('key').then(([,k])=>{keyed=!!k;top();if(!keyed)open()})}
 if(d.moved){
  moved=true;working=false;light();box.replaceChildren();make(box,'h2','دفتر در پنجرهٔ دیگری باز شد')
  make(box,'p','برای این‌که اطلاعات قاطی نشود، دفتر فقط در یک پنجره کار می‌کند.');act(box,'ادامه در همین پنجره',()=>location.reload(),'primary')
  box.oncancel=e=>e.preventDefault();if(!box.open)box.showModal()
 }
 if(d.fatal){$('#notice').hidden=false;$('#notice').textContent=d.fatal}
 if(d.raw)console.warn(d.raw)
}
worker.onerror=()=>{if(!ready){$('#notice').hidden=false;$('#notice').textContent='این مرورگر نتوانست دفتر را باز کند. مرورگر کروم را به‌روز کنید و دوباره امتحان کنید.'}}
// فایل‌های کاور پیش از نمایش آماده می‌شوند
window.mediaURL=name=>blobs.get(name)||''
async function covers(text){
 const s=JSON.parse(text)
 for(const f of s.files)if(f.status==='ready'&&f.name&&!blobs.has(f.name)){const [c,d]=await call('media',f.name);blobs.set(f.name,c===200?URL.createObjectURL(new Blob([d],{type:'image/png'})):'')}
 working=s.jobs.some(j=>j.status==='running'||j.status==='queued');light()
}
const net=window.fetch.bind(window)
window.fetch=async(path,o={})=>{
 if(typeof path!=='string'||!/^\/(state|catalog|api|upload)$/.test(path))return net(path,o)
 if(moved)return new Promise(()=>{})
 if(path==='/api'&&JSON.parse(o.body).op==='backup'){await save();return new Response('{}')}
 const r=await (path==='/upload'?call('upload',{file:o.body,who:+o.headers['X-Staff']}):path==='/api'?call('api',o.body):call(path.slice(1)))
 if(path==='/state'&&r[0]===200)await covers(r[1])
 return new Response(r[1],{status:r[0]||500})
}
async function light(){
 const want=awake&&working&&keyed&&!document.hidden
 try{if(want&&!lock){lock=await navigator.wakeLock?.request('screen');lock?.addEventListener('release',()=>lock=null)}else if(!want&&lock){await lock.release();lock=null}}catch{lock=null}
}
document.addEventListener('visibilitychange',light)
async function save(){
 const [,d]=await call('export'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([d],{type:'application/octet-stream'}))
 a.download='دفتر-هولدینگ-'+new Date().toISOString().slice(0,10)+'.daftar';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)
}
const field=(parent,title,type)=>{const l=make(parent,'label',title),i=make(l,'input');i.type=type;i.dir='ltr';return i}
function open(){
 box.replaceChildren();const h=make(box,'div','','line');make(h,'h2','گوشی من');act(h,'بستن',()=>box.close())
 msg=make(box,'p','','warn');msg.setAttribute('role','alert')
 make(box,'h3','کلید موتور');make(box,'p',keyed?'✓ کلید روی همین گوشی ذخیره است.':'کارمندها برای فکر کردن به کلید گراک نیاز دارند. کلید فقط روی همین گوشی می‌ماند و فقط برای خود گراک فرستاده می‌شود. این کار را روی گوشی دیگران نکنید.')
 const l=make(box,'div','','line'),k=field(l,keyed?'کلید تازه':'کلید','password');k.autocomplete='off'
 act(l,'ذخیره و آزمایش',async()=>{
  if(k.value.trim().length<20)return say('کلید را کامل وارد کنید.')
  await call('key',k.value);k.value='';keyed=true;say('در حال آزمایش…');const [c]=await call('test')
  if(c===200){engine='';top();open();say('✓ کلید درست است. کارمندها آمادهٔ کارند.')}else{if(c===401)keyed=false;say(words[c===401?'key':c===403?'place':c===0?'net':'bad'])}
 },'primary')
 if(keyed)act(box,'پاک کردن کلید از این گوشی',async()=>{await call('key','');keyed=false;top();open()},'danger')
 make(box,'h3','آوردن دفتر از کامپیوتر');make(box,'p','روی کامپیوتر، در «تنظیمات» دفتر، دکمهٔ «ساخت فایل برای گوشی» را بزنید. فایل «دفتر-گوشی» روی دسکتاپ ساخته می‌شود؛ آن را به گوشی بفرستید و این‌جا انتخابش کنید. دفتر فعلی این گوشی جایگزین می‌شود.')
 const pick=make(box,'input');pick.type='file';pick.hidden=true;let sure=false
 const b=act(box,'انتخاب فایل دفتر',()=>pick.click(),'primary')
 pick.onchange=async()=>{if(!pick.files[0])return;b.disabled=true;say('در حال آوردن دفتر…');const [c,t]=await call('import',pick.files[0]);if(c===200)location.reload();else{say(t);b.disabled=false}}
 make(box,'h3','نگهداری');act(box,'گرفتن نسخهٔ پشتیبان',save)
 make(box,'p','اطلاعات فقط روی همین گوشی است. اگر حافظهٔ مرورگر را پاک کنید از بین می‌رود؛ هر چند وقت یک بار پشتیبان بگیرید. فایل پشتیبان کلید ندارد.','sub')
 const w=act(box,'',()=>{awake=!awake;try{localStorage.setItem('holding-awake',awake?'1':'0')}catch{}name();light()}),name=()=>w.textContent='روشن ماندن صفحه هنگام کار: '+(awake?'روشن':'خاموش');name()
 make(box,'p','کارمندها تا وقتی این صفحه باز است کار می‌کنند. با بستن برنامه یا رفتن به برنامهٔ دیگر، کار می‌ایستد و دفعهٔ بعد از همان‌جا ادامه پیدا می‌کند. ساخت صدا و ویدیو فقط روی کامپیوتر است؛ متن و کاور روی گوشی هم ساخته می‌شود.','sub')
 const v=$('#view');make(box,'p','نسخهٔ ۳ · وضوح تصویر '+v.width+' در '+v.height+' · صفحهٔ گوشی '+Math.round(innerWidth*devicePixelRatio),'sub')
 if(!box.open)box.showModal()
}
addEventListener('account',()=>top('صدای گوینده و ساخت ویدیو فقط در نسخهٔ کامپیوتر کار می‌کند.'))
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})
navigator.storage?.persist?.().catch?.(()=>{})
