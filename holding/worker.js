// هستهٔ دفتر اینجا اجرا می‌شود تا صفحه روان بماند
const CDN='https://cdn.jsdelivr.net/pyodide/v0.29.0/full/'
const MODULES=['catalog','engine','team','grow','agent','library','word','web','studio','ready','store','office','carry','phone']
const STACK='Suspending' in WebAssembly&&'promising' in WebAssembly
let py,P,key='',base,busy=false,gone=false,release
const me=Date.now()+'-'+Math.random()
const box=()=>new Promise((ok,no)=>{const r=indexedDB.open('holding-maleki',1);r.onupgradeneeded=()=>r.result.createObjectStore('all');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const tx=async(mode,fn)=>{base??=await box();return new Promise((ok,no)=>{const t=base.transaction('all',mode),r=fn(t.objectStore('all'));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})}
const get=k=>tx('readonly',s=>s.get(k)),put=(k,v)=>tx('readwrite',s=>s.put(v,k))
self.engineKey=()=>key
const URL_='https://api.groq.com/openai/v1/chat/completions'
const head=()=>({'Content-Type':'application/json',Authorization:'Bearer '+key})
self.ask=async body=>{
 try{
  const r=await fetch(URL_,{method:'POST',headers:head(),body,signal:AbortSignal.timeout(60000)})
  note(r.status);return JSON.stringify({status:r.status,retry:r.headers.get('retry-after')||'',text:await r.text()})
 }catch{note(0);return JSON.stringify({status:-1,retry:'',text:''})}
}
// مرورگرهای قدیمی‌تر: همان درخواست، ولی تا رسیدن جواب بقیهٔ دفتر منتظر می‌ماند
self.askNow=body=>{
 const x=new XMLHttpRequest();x.open('POST',URL_,false);for(const [k,v] of Object.entries(head()))x.setRequestHeader(k,v)
 try{x.send(body);note(x.status);return JSON.stringify({status:x.status,retry:'',text:x.responseText})}catch{note(0);return JSON.stringify({status:-1,retry:'',text:''})}
}
self.read=async u=>{try{const r=await fetch(u,{signal:AbortSignal.timeout(12000)});return r.ok?await r.text():''}catch{return ''}}
self.readNow=u=>{const x=new XMLHttpRequest();x.open('GET',u,false);try{x.send();return x.status===200?x.responseText:''}catch{return ''}}
self.pause=ms=>new Promise(r=>setTimeout(r,ms))
const note=s=>postMessage({engine:s===200?'ok':s===401?'key':s===403?'place':s===429?'full':s===0?'net':'bad'})

let saving=Promise.resolve()
// پنجره‌ای که دفتر را تحویل داده، دیگر چیزی روی اطلاعات تازه نمی‌نویسد
const write=data=>tx('readwrite',s=>{const r=s.get('owner');r.onsuccess=()=>{if(r.result===me)s.put(data,'office');else leave()};return r})
const save=()=>saving=saving.then(()=>gone?0:write(py.FS.readFile('/office/office.sqlite3'))).catch(()=>postMessage({trouble:'ذخیره روی گوشی انجام نشد. جای خالی گوشی را بررسی کنید و از دفتر پشتیبان بگیرید.'}))
const list=p=>{const a=p.toJs();p.destroy();return a}

function leave(){if(gone)return;gone=true;release?.();postMessage({moved:1})}
const line=self.BroadcastChannel?new BroadcastChannel('holding-maleki'):null
if(line)line.onmessage=async e=>{if(e.data!==me&&!gone){await saving;leave()}}
// همیشه تازه‌ترین پنجره کار می‌کند: اول مؤدبانه تحویل می‌گیرد، و اگر پنجرهٔ قبلی خواب بود خودش برمی‌دارد
async function claim(){
 if(navigator.locks){
  const hold=o=>new Promise((ok,no)=>navigator.locks.request('holding-maleki',o,l=>{if(!l)return no();ok();return new Promise(r=>release=r)}).catch(e=>{no(e);if(release)leave()}))
  try{await hold({ifAvailable:true})}catch{
   line?.postMessage(me)
   try{await hold({signal:AbortSignal.timeout(2500)})}catch{await hold({steal:true})}
  }
 }
 await put('owner',me)
}
async function draw(){
 for(const d of JSON.parse(P.drawn())){
  const w=1080,h=1920,c=new OffscreenCanvas(w,h),x=c.getContext('2d'),tint='#'+d.color
  x.fillStyle='#0a0e1c';x.fillRect(0,0,w,h)
  for(const [cx,cy,r,a] of [[w*.2,h*.12,900,'66'],[w*.95,h*.92,760,'4d']]){const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,tint+a);g.addColorStop(1,tint+'00');x.fillStyle=g;x.fillRect(0,0,w,h)}
  x.strokeStyle=tint;x.lineWidth=5;x.globalAlpha=.6;x.beginPath();x.roundRect(40,40,w-80,h-80,60);x.stroke();x.globalAlpha=1
  x.textAlign='center';x.textBaseline='middle';x.shadowColor='#000a';x.shadowBlur=18
  const words=(t,size,y,color,mid)=>{
   if(!t)return;x.direction=/[آ-ی]/.test(t)?'rtl':'ltr';let lines
   for(;;size-=6){x.font='bold '+size+'px v, Tahoma, sans-serif';lines=[''];for(const q of t.split(/\s+/)){const n=(lines.at(-1)+' '+q).trim();if(x.measureText(n).width>w-190&&lines.at(-1))lines.push(q);else lines[lines.length-1]=n}
    if(size<40||lines.length<6&&lines.every(l=>x.measureText(l).width<=w-190))break}
   x.fillStyle=color;const top=mid?y-(lines.length-1)*size*.72:y;lines.forEach((l,i)=>x.fillText(l,w/2,top+i*size*1.44))
  }
  words(d.tag,46,190,tint);words(d.title,136,h*.46,'#fff',true);words(d.sub,66,h*.79,'#e8ecf8')
  const data=new Uint8Array(await (await c.convertToBlob({type:'image/png'})).arrayBuffer())
  await put('media/'+d.name,data);py.FS.writeFile('/office/media/'+d.name,data)
 }
}
async function loop(){
 let last=0
 while(!gone){
  let worked=false
  try{
   if(key&&!busy){
    if(Date.now()-last>20000){last=Date.now();P.store.tick();save()}
    worked=STACK?await P.step.callPromising():P.step()
    if(worked){await draw();await save();postMessage({changed:1})}
   }
  }catch(e){console.error(e)}
  await pause(worked?150:1200)
 }
}
async function hear(file){
 if(!key)throw Error('اول کلید موتور را در «گوشی من» وارد کنید.')
 if(file.size>24e6)throw Error('روی گوشی، صدا یا ویدیو باید کمتر از ۲۴ مگابایت باشد.')
 const f=new FormData();f.append('model','whisper-large-v3-turbo');f.append('response_format','text');f.append('file',file,file.name)
 const r=await fetch('https://api.groq.com/openai/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+key},body:f})
 if(!r.ok)throw Error(r.status===429?'ظرفیت شنیدن امروز پر است.':'گفتار این فایل خوانده نشد.')
 return r.text()
}
const ops={
 state:()=>[200,P.state()],catalog:()=>[200,JSON.stringify({...JSON.parse(py.runPython('import json,phone;json.dumps(phone.CATALOG,ensure_ascii=False)'))})],
 async api(raw){const [code,text,file]=list(P.api(raw));if(code===200&&!/"op":"(word|zip)"/.test(raw))await save();return file?[code,py.FS.readFile(file)]:[code,text]},
 async upload({file,who}){
  let r
  if(/\.(mp4|webm|mp3|m4a|ogg|wav)$/i.test(file.name))r=P.learn(file.name,who,await hear(file))
  else{if(file.size>15e6)throw Error('حجم فایل زیاد است.');py.FS.writeFile('/in',new Uint8Array(await file.arrayBuffer()));r=P.learn(file.name,who)}
  const a=list(r);await save();return a
 },
 async media(name){const d=await get('media/'+name);return [d?200:404,d||'']},
 async key(k){if(k!==undefined){key=k.trim();await put('key',key)}return [200,key?'1':'']},
 async test(){
  try{const r=await fetch('https://api.groq.com/openai/v1/models',{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(20000)});note(r.status);return [r.status,'']}catch{note(0);return [0,'']}
 },
 export:()=>[200,py.FS.readFile('/office/office.sqlite3')],
 async import(file){
  if(file.size>80e6)throw Error('این فایل خیلی بزرگ است.')
  const d=new Uint8Array(await file.arrayBuffer());py.FS.writeFile('/check',d)
  if(!P.adopt('/check'))throw Error('این فایل، دفتر هولدینگ مالکی نیست یا خراب است.')
  busy=true;await saving;await put('before-import',py.FS.readFile('/office/office.sqlite3'));await put('office',py.FS.readFile('/check'));return [200,'']
 }}
const start=(async()=>{
 // دو پنجرهٔ هم‌زمان اطلاعات هم را پاک می‌کنند
 await claim()
 key=await get('key')||''
 postMessage({loading:'در حال آماده کردن دفتر روی گوشی… بار اول کمی طول می‌کشد.'})
 importScripts(CDN+'pyodide.js')
 py=await loadPyodide({indexURL:CDN});await py.loadPackage('sqlite3',{messageCallback(){}})
 py.FS.mkdirTree('/office/media');py.FS.mkdirTree('/app')
 const files=await Promise.all(MODULES.map(async m=>{const r=await fetch('py/'+m+'.py');if(!r.ok)throw Error('فایل‌های برنامه کامل دریافت نشد.');return [m,await r.text()]}))
 for(const [m,t] of files)py.FS.writeFile('/app/'+m+'.py',t)
 const old=await get('office');if(old)py.FS.writeFile('/office/office.sqlite3',old)
 await tx('readonly',s=>{const r=s.openCursor(IDBKeyRange.bound('media/','media/\uffff'));r.onsuccess=()=>{const c=r.result;if(c){py.FS.writeFile('/office/'+c.key,c.value);c.continue()}};return r})
 py.runPython("import sys;sys.path.insert(0,'/app')");P=py.pyimport('phone');await save()
 try{self.fontFace=new FontFace('v','url(vazir.woff2)');fonts.add(await fontFace.load())}catch{}
 postMessage({ready:1});loop()
})()
start.catch(e=>postMessage({fatal:/[آ-ی]/.test(e.message)?e.message:'آماده‌سازی دفتر کامل نشد. اینترنت را بررسی کنید و صفحه را تازه کنید.',raw:String(e)}))
onmessage=async({data:{id,op,arg}})=>{
 try{if(op!=='key'||arg!==undefined)await start;const r=await ops[op](arg);postMessage({id,r})}catch(e){postMessage({id,r:[400,/[آ-ی]/.test(e.message)?e.message:'این کار انجام نشد. دوباره امتحان کنید.'],raw:String(e)})}
}
