import {pages} from './agent.js'
const $=s=>document.querySelector(s),box=$('aside')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=n=>n.toLocaleString('fa-IR')
// نسخهٔ همکاران: خاموش کردن دفتر و حالت آزمایشی ندارد
const hosted=document.documentElement.hasAttribute('data-portal')
const stages={queued:'در صف',running:'در حال اجرا',waiting:'منتظر تأیید',done:'انجام‌شده',error:'خطا',cancelled:'لغوشده'}
const colors=['#62acff','#ffc14e','#fc74ce','#a78aff','#37d6ca','#ff697b','#54db97','#ff954d']
const modelNames={'openai/gpt-oss-120b':'مدل قوی · بهترین فارسی','openai/gpt-oss-20b':'مدل سریع · کارهای ساده','qwen/qwen3.8-27b':'مدل دوم · نگاه متفاوت'}
const modelName=m=>modelNames[m]||m
const fields=['شرح نیاز','هویت','وظایف','مهارت و مدل','بازبینی']
const headers={'X-Daftar':'1','Content-Type':'application/json'}
let api,cat,state,version='',seq=0,refresh=null,busy=false
const hint=msg=>{
 let e=$('#toast')
 if(!e){e=document.createElement('div');e.id='toast';e.role='alert';document.body.append(e)}
 e.textContent=msg;clearTimeout(e.timer);e.timer=setTimeout(()=>e.remove(),5200)
}
async function request(path,data){
 let r
 try{r=await fetch(path,{headers,...(data?{method:'POST',body:JSON.stringify(data)}:{})})}
 catch{throw Error('اتصال به دفتر قطع است. برنامه را دوباره باز کنید.')}
 if(r.status===401&&hosted)location.reload()
 if(!r.ok)throw Error(await r.text())
 return r.json()
}
export async function sync(force=false){
 const id=++seq
 const fresh=await request('/state')
 if(id!==seq||api.demo())return
 const stamp=JSON.stringify(fresh)
 if(force||stamp!==version){
  version=stamp;state=fresh
  api.update(state,cat)
  if(!box.hidden)refresh?.()
 }
}
export async function initDesk(bindings){
 api=bindings;cat=await request('/catalog')
 const tick=()=>{if(!api.demo())request('/api',{op:'tick'}).catch(()=>{})}
 tick();setInterval(tick,20000)
 await sync(true)
 setInterval(async()=>{
  if(api.demo()||busy)return
  try{await sync()}catch{hint('اتصال به دفتر قطع شد. برنامه را دوباره اجرا کنید.')}
 },2200)
}
export function clearView(){refresh=null;box.classList.remove('wide','medium')}
function screen(title,i,size='wide'){
 api.open(title,i);box.classList.add(size||'medium')
}
function add(parent,html){parent.insertAdjacentHTML('beforeend',html);return parent.lastElementChild}
function btn(parent,title,fn,cls=''){
 const e=document.createElement('button');e.type='button';e.textContent=title;e.className=cls
 e.onclick=async()=>{
  if(e.disabled)return
  e.disabled=true
  try{await fn()}catch(err){hint(err.message)}finally{e.disabled=false}
 }
 parent.append(e);return e
}
function row(parent){return add(parent,'<div class="line"></div>')}
function field(parent,title,value='',max=100,multi=false){
 const label=add(parent,'<label>'+esc(title)+'</label>')
 const e=document.createElement(multi?'textarea':'input')
 e.maxLength=max;e.value=value??'';e.dir='rtl';label.append(e);return e
}
function select(parent,title,items,selected){
 const label=add(parent,'<label>'+esc(title)+'</label>')
 const e=document.createElement('select')
 for(const [v,n] of items)e.add(new Option(n,v))
 label.append(e);e.value=selected;return e
}
function para(parent,s,cls=''){const e=add(parent,'<p></p>');e.className=cls;e.textContent=s;return e}
async function change(d){
 if(busy)throw Error('لطفاً تا پایان ثبت صبر کنید.')
 busy=true
 try{
  const result=await request('/api',d)
  await sync()
  return result
 }finally{busy=false}
}
function worker(id){return state.people.find(p=>p.id===id)}
function card(parent,p){
 const el=add(parent,'<article></article>')
 const h=row(el)
 add(h,'<b class="avatar" style="--c:'+colors[p.color]+'">'+esc(p.name.slice(0,1))+'</b>')
 const info=add(h,'<div><b>'+esc(p.name)+'</b><div class="sub">'+esc(cat.rooms[p.room])+'</div></div>')
 return el
}
export function staff(){
 screen('کارمندان من',1)
 const bar=row(box)
 btn(bar,'＋ استخدام کارمند',()=>wizard(),'primary')
 btn(bar,'مشاهدهٔ متخصص‌ها',library)
 const cards=add(box,'<div class="cards"></div>')
 refresh=()=>{
  cards.replaceChildren()
  if(!state.people.length)para(cards,'هنوز کسی استخدام نشده است.')
  for(const p of state.people){
   const el=card(cards,p)
   para(el,p.role+' · '+api.status[p.status])
   para(el,'سهم امروز ‌ '+num(p.used)+' از '+num(p.cap))
   btn(el,'مشاهده و گفتگو',()=>api.person(p))
  }
 };refresh()
}
export function library(onChoose=null){
 screen('کتابخانهٔ متخصص‌ها',2)
 const bar=row(box),q=field(bar,'جستجو در ۲۰ تخصص')
 const catNames=['همه',...new Set(cat.library.map(p=>p.category))]
 const category=select(bar,'دسته‌بندی',catNames.map(n=>[n,n]),'همه')
 const cards=add(box,'<div class="cards"></div>')
 const draw=()=>{
  cards.replaceChildren()
  for(const p of cat.library){
   if(category.value!=='همه'&&p.category!==category.value)continue
   if(![p.name,p.rules].join(' ').includes(q.value.trim()))continue
   const el=card(cards,p);para(el,p.rules)
   if(p.room===7)para(el,'فقط آموزش و تحلیل','warn')
   const bar=row(el)
   if(onChoose)btn(bar,'انتخاب',()=>onChoose(p),'primary')
   else{
    btn(bar,'استخدام',async()=>{const {id}=await change({op:'hire',profile:p});api.person(worker(id))},'primary')
    btn(bar,'شخصی‌سازی',()=>wizard(p,1))
   }
  }
  if(!cards.children.length)para(cards,'متخصصی پیدا نشد.')
 }
 q.oninput=category.onchange=draw;draw()
}
export function skills(){
 screen('مهارت‌ها',4)
 const block=add(box,'<article></article>')
 const name=field(block,'نام مهارت شخصی','',48),rule=field(block,'دستورالعمل مهارت','',600,true)
 btn(block,'ذخیرهٔ مهارت',async()=>{await change({op:'skill',name:name.value,rule:rule.value});skills()},'primary')
 para(box,'از بخش ویرایش کارمند، مهارت را به او اختصاص دهید. متن مهارت‌های منتخب همراه کار به موتور فرستاده می‌شود.')
 const grid=add(box,'<div class="cards"></div>')
 for(const s of state.skills){
  const el=add(grid,'<article><b>'+esc(s.name)+'</b></article>')
  para(el,s.rule)
 }
}
export function wizard(seed={},step=0,edit=null){
 const p={name:'',role:'',tone:'حرفه‌ای و صمیمی',rules:'',output:'متن فارسی آمادهٔ بازبینی',room:0,color:0,look:0,cap:10,skills:[],model:cat.models[0],...seed}
 p.skills=[...p.skills]
 let need=''
 function show(n){
  screen(edit?'ویرایش کارمند':'استخدام کارمند',2,'medium')
  const steps=add(box,'<div class="steps"></div>')
  fields.forEach((v,i)=>add(steps,'<div class="'+(n===i?'now':i<n?'passed':'')+'">'+num(i+1)+' ‌ '+v+'</div>'))
  const content=add(box,'<div class="formbody"></div>')
  let save=()=>true
  if(n===0){
   btn(content,'انتخاب متخصص آماده',()=>library(a=>{Object.assign(p,a,{skills:[...a.skills]});show(1)}))
   const sentence=field(content,'نیاز خود را در یک جمله بنویسید',need,500,true)
   sentence.placeholder='مثلاً برای ویدیوهای آموزشی‌ام سناریونویس می‌خواهم.'
   para(content,'این جمله برای طراحی به موتور فرستاده می‌شود. اطلاعات شخصی وارد نکنید.')
   const design=btn(content,'طراحی با کمک هوش مصنوعی',async()=>{
    need=sentence.value.trim()
    const {id}=await change({op:'design',body:need})
    if(!content.isConnected)return
    design.textContent='در انتظار طراحی…';design.hidden=true
    const wait=para(content,'')
    refresh=()=>{
     const j=state.jobs.find(j=>j.id===id)
     if(!j)return
     if(j.status==='done'){Object.assign(p,JSON.parse(j.result));show(1);return}
     wait.textContent=j.error||stages[j.status]
     if(j.status==='error'||j.status==='cancelled'){design.hidden=false;design.textContent='طراحی دوباره'}
    };refresh()
   },'primary')
   btn(content,'تنظیم دستی',()=>show(1))
   const past=state.jobs.filter(j=>j.kind==='design'&&j.status==='done').slice(0,5)
   if(past.length){
    para(content,'طرح‌های اخیر')
    for(const j of past){
     const design=JSON.parse(j.result)
     btn(content,design.name+' · '+design.role,()=>{Object.assign(p,design);show(1)})
    }
   }
   return
  }
  if(n===1){
   const a=row(content),name=field(a,'نام مستعار',p.name,45),role=field(a,'سمت',p.role,90)
   const tone=field(content,'شخصیت و لحن',p.tone)
   const b=row(content),room=select(b,'اتاق',cat.rooms.map((r,i)=>[i,r]),p.room)
   const look=select(b,'چهره',[[0,'کلاه'],[1,'موی بسته'],[2,'موی فر']],p.look)
   const c=row(content)
   para(c,'رنگ')
   colors.forEach((v,i)=>{const chip=btn(c,'',()=>{p.color=i;for(const e of c.querySelectorAll('button'))e.classList.toggle('chosen',e===chip)},i===p.color?'chosen':'')
    chip.classList.add('chip');chip.style.background=v;chip.title='رنگ '+num(i+1)})
   save=()=>{Object.assign(p,{name:name.value.trim(),role:role.value.trim(),tone:tone.value.trim(),room:+room.value,look:+look.value});return p.name&&p.role&&p.tone}
  }
  if(n===2){
   const rules=field(content,'وظایف، تخصص و قانون‌های کار',p.rules,1500,true)
   const output=field(content,'شکل خروجی',p.output,400,true)
   const cap=field(content,'سقف روزانهٔ کار و پیام، شامل اصلاح و تلاش دوباره',p.cap)
   cap.type='number';cap.min=1;cap.max=100
   save=()=>{Object.assign(p,{rules:rules.value.trim(),output:output.value.trim(),cap:+cap.value});return p.rules&&p.output&&cap.value&&cap.checkValidity()}
  }
  if(n===3){
   const model=select(content,'مدل متنی',cat.models.map(m=>[m,modelName(m)]),p.model)
   para(content,'حداکثر ۶ مهارت انتخاب کنید. ابزارها، دانش و شخصیت را بعد از استخدام در صفحهٔ خودش تنظیم کنید.')
   const grid=add(content,'<div class="cards"></div>')
   for(const s of state.skills){
    const b=btn(grid,s.name,()=>{
     if(p.skills.includes(s.id))p.skills=p.skills.filter(i=>i!==s.id)
     else if(p.skills.length<6)p.skills.push(s.id)
     else return hint('حداکثر ۶ مهارت مجاز است.')
     b.classList.toggle('active',p.skills.includes(s.id))
    },p.skills.includes(s.id)?'active':'')
    b.title=s.rule
   }
   save=()=>{p.model=model.value;return true}
  }
  if(n===4){
   const item=card(content,p)
   for(const s of [p.role+' · '+p.tone,p.rules,p.output,modelName(p.model),'سقف روزانه ‌ '+num(p.cap),state.skills.filter(s=>p.skills.includes(s.id)).map(s=>s.name).join('، ')||'بدون مهارت اضافی'])para(item,s)
   para(content,'سمت، لحن، دستورها، مهارت‌ها و متن کار برای پردازش فرستاده می‌شوند. نام واقعی یا مشخصات تماس وارد نکنید.')
  }
  const bar=row(box)
  btn(bar,'بازگشت',()=>{save();show(n-1)})
  if(n<4)btn(bar,'ادامه',()=>save()?show(n+1):hint('خانه‌های این مرحله را کامل کنید. سقف مجاز ۱ تا ۱۰۰ است.'),'primary')
  else btn(bar,edit?'ثبت تغییرات':'تأیید و استخدام',async()=>{
   if(edit&&!await ask('تغییرات کارمند ذخیره شود؟'))return
   const {id}=await change({op:edit?'edit':'hire',id:edit,profile:p})
   api.person(worker(id))
  },'primary')
 }
 show(step)
}

function output(el,j){
 if(j.titles)para(el,'یادداشت‌های مرجع ‌ · ‌ '+j.titles,'warn')
 const result=para(el,j.result,'result')
 result.dir='auto'
 const bar=row(el)
 if(j.status==='done'&&['task','summary'].includes(j.kind))btn(bar,'ذخیره در مغز',()=>brain({title:j.title,body:j.result,staff:j.staff}))
 btn(bar,'ورد',async()=>{
  const r=await fetch('/api',{method:'POST',headers,body:JSON.stringify({op:'word',id:j.id})})
  if(!r.ok)return hint('ساخت فایل ممکن نشد.')
  const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='گزارش-'+j.id+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 })
 btn(bar,'چاپ و پی‌دی‌اف',()=>{
  const paper=add(document.body,'<div id="paper"><h1>'+esc(j.title)+'</h1></div>')
  para(paper,j.result);window.print();paper.remove()
 })
 btn(bar,'کپی',async()=>{try{await navigator.clipboard.writeText(j.result);hint('متن کپی شد.')}catch{hint('کپی خودکار ممکن نشد. متن را انتخاب کنید.')}})
 btn(bar,'دانلود متن',()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff',j.result],{type:'text/plain;charset=utf-8'}))
  a.download='نتیجه-'+j.id+'-'+j.version+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 })
}
function ask(title,input=false){
 return new Promise(resolve=>{
  const dialog=add(document.body,'<dialog dir="rtl"></dialog>')
  para(dialog,title)
  const e=input?field(dialog,'توضیح','',700,true):null
  const buttons=row(dialog)
  btn(buttons,'انصراف',()=>dialog.close())
  btn(buttons,'تأیید',()=>dialog.close('yes'),'primary')
  dialog.onclose=()=>{resolve(dialog.returnValue==='yes'?(e?e.value:true):null);dialog.remove()}
  dialog.showModal()
 })
}
export function brain(seed=null){
 screen('مغز مشترک',6)
 const block=add(box,'<article></article>')
 const title=field(block,'عنوان یادداشت',seed?.title,100)
 const body=field(block,'متن یادداشت',seed?.body,16000,true)
 const tags=field(block,'برچسب‌ها',seed?.tags,160)
 para(block,'تا ۱۲۰۰ نویسه از یادداشت‌های مرتبط برای پاسخ به کارها به موتور فرستاده می‌شود. اطلاعات خصوصی ننویسید.')
 const actions=row(block)
 btn(actions,seed?.id?'ثبت ویرایش':'ذخیرهٔ یادداشت',async()=>{
  await change({op:'note',id:seed?.id,staff:seed?.staff,title:title.value,body:body.value,tags:tags.value})
  brain()
 },'primary')
 if(seed)btn(actions,'انصراف',()=>brain())
 const q=field(box,'جستجو در یادداشت‌ها')
 const grid=add(box,'<div class="cards"></div>')
 refresh=q.oninput=()=>{
  grid.replaceChildren()
  for(const n of state.notes.filter(n=>[n.title,n.tags,n.body].join(' ').includes(q.value.trim()))){
   const el=add(grid,'<article><b>'+esc(n.title)+'</b></article>')
   para(el,n.tags,'warn');para(el,n.body)
   const bar=row(el)
   btn(bar,'ویرایش',()=>brain(n))
   btn(bar,'حذف',async()=>{if(await ask('این یادداشت حذف شود؟'))await change({op:'deleteNote',id:n.id})},'danger')
  }
 };refresh()
}
const days=['دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه','یکشنبه']
const members=()=>state.people.filter(a=>!a.paused).map(a=>[a.id,a.name===a.role?a.name:a.name+' · '+a.role])
export function schedule(){
 screen('زمان‌بندی',3,'medium')
 para(box,'فقط هنگام باز بودن برنامه اجرا می‌شود. هنگام بازگشایی، هر برنامهٔ عقب‌افتاده یک بار اجرا می‌شود. ساعت بر اساس ویندوز است.')
 const who=select(box,'کارمند',members(),members()[0]?.[0])
 const title=field(box,'عنوان کار'),body=field(box,'شرح کار','',3000,true)
 const bar=row(box),clock=field(bar,'ساعت','09:00');clock.type='time'
 const cycle=select(bar,'تکرار',[[-1,'هر روز'],...days.map((n,i)=>[i,'هر '+n])],-1)
 btn(box,'ثبت زمان‌بندی',async()=>{
  await change({op:'timer',id:+who.value,clock:clock.value,weekday:+cycle.value,title:title.value,body:body.value});schedule()
 },'primary')
 const list=add(box,'<div></div>')
 refresh=()=>{
  list.replaceChildren()
  for(const r of state.timers){
   const el=add(list,'<article><b>'+esc(r.title)+'</b></article>')
   para(el,(worker(r.staff)?.name||'کارمند پیشین')+' · '+(days[r.weekday]||'روزانه')+' · '+r.clock)
   if(r.error)para(el,r.error,'warn')
   const a=row(el)
   btn(a,r.paused?'ادامه':'توقف',()=>change({op:'toggleTimer',id:r.id}))
   btn(a,'حذف',async()=>{if(await ask('زمان‌بندی حذف شود؟'))await change({op:'deleteTimer',id:r.id})},'danger')
  }
 };refresh()
}
export function backup(){
 const keep=btn(box,'',async()=>{await change({op:'setting',key:'keep',value:state.settings.keep?0:1});label()})
 const label=()=>keep.textContent='ادامهٔ کار با پنجرهٔ بسته · '+(state.settings.keep?'روشن':'خاموش');label()
 if(!hosted)btn(box,'خاموش کردن کامل دفتر',async()=>{if(await ask('دفتر خاموش شود؟ تا باز کردن دوباره، کار خودکار انجام نمی‌شود.')){await change({op:'quit'}).catch(()=>{});window.close()}},'danger')
 btn(box,'پشتیبان‌گیری از دفتر',async()=>{await change({op:'backup'});hint('نسخهٔ پشتیبان در پوشهٔ پشتیبان‌ها ذخیره شد. هفت نسخهٔ آخر نگهداری می‌شوند.')})
 if(!hosted){
  btn(box,'ساخت فایل برای گوشی',async()=>{await change({op:'carry'});hint('فایل «دفتر-گوشی» روی صفحهٔ اصلی کامپیوتر (دسکتاپ) ساخته شد.')},'primary')
  para(box,'همین فایل را به گوشی بفرستید و در «گوشی من» انتخابش کنید. حافظه و کارهای خصوصی شما داخلش است؛ به کسی ندهید.','sub')
 }
}
const phases={planning:'طراحی مدیر',review:'بازبینی نقشه',running:'در حال اجرا',failed:'متوقف',waiting:'منتظر تأیید گزارش',done:'تأییدشده',cancelled:'لغوشده'}
export function team(){
 screen('تیم و مأموریت‌ها',3)
 const top=row(box)
 const who=select(top,'مدیر دفتر',members(),state.manager||members()[0]?.[0])
 btn(top,'ثبت مدیر',async()=>{await change({op:'manager',id:+who.value});team()})
 btn(top,'زمان‌بندی',schedule)
 btn(top,'گفتگو و یادگیری',talks)
 para(box,'مدیر فعلی ‌ · ‌ '+(worker(state.manager)?.name||'انتخاب نشده'))
 if(state.commands?.length){
  add(box,'<h3>فرمان‌های آماده</h3>')
  const ready=row(box)
  for(const c of state.commands)btn(ready,c.title,()=>{goal.value=c.goal;goal.scrollIntoView({block:'center',behavior:'smooth'});goal.focus()})
 }
 const goal=field(box,'هدف مأموریت','',1000,true)
 para(box,'هر مأموریت حداکثر شش درخواست مصرف می‌کند. گزارش نهایی همیشه منتظر تأیید شما می‌ماند و چیزی بیرون از دفتر منتشر نمی‌شود.')
 const autoRun=select(box,'پس از آماده شدن نقشهٔ مدیر',[[1,'خودکار اجرا شود'],[0,'منتظر تأیید من بماند']],state.settings?.auto||0)
 autoRun.onchange=()=>change({op:'setting',key:'auto',value:+autoRun.value}).then(()=>hint('ثبت شد.')).catch(e=>hint(e.message))
 btn(box,'طراحی نقشه با مدیر',async()=>{
  const {mid}=await change({op:'mission',goal:goal.value})
  mission(mid)
 },'primary')
 const list=add(box,'<div></div>')
 refresh=()=>{
  list.replaceChildren()
  for(const m of state.missions)btn(list,m.goal.slice(0,75)+' · '+phases[m.status],()=>mission(m.id))
 };refresh()
}
function lessons(parent,list){
 if(!list.length)para(parent,'هنوز درسی ثبت نشده است. از گفتگو با همکارها و از هر اصلاحی که شما بخواهید یاد می‌گیرد.')
 for(const l of list){
  const el=add(parent,'<article></article>')
  para(el,l.body);para(el,'از '+(l.source==='کاربر'?'شما':l.source),'warn')
  btn(el,'فراموش کن',()=>change({op:'forget',id:l.id}),'danger')
 }
}
export function talks(){
 screen('گفتگو و یادگیری',3)
 btn(box,'بازگشت به تیم',team)
 para(box,'همکارها دربارهٔ پروژه‌های شما حرف می‌زنند و از هر گفتگو یک درس برای کار بعدی خودشان برمی‌دارند. هر گفتگو یک درخواست از سهمیهٔ روز است و متن آن را موتور می‌سازد.')
 const bar=row(box)
 const many=select(bar,'گفتگوی خودکار در روز',[[0,'خاموش'],[3,'۳ بار'],[6,'۶ بار'],[10,'۱۰ بار']],state.settings.talks)
 many.onchange=()=>change({op:'setting',key:'talks',value:+many.value}).then(()=>hint('ثبت شد.')).catch(e=>hint(e.message))
 const who=[[0,'انتخاب خودکار'],...members()]
 const a=select(bar,'نفر اول',who,0),b=select(bar,'نفر دوم',who,0)
 const topic=field(box,'موضوع (اختیاری)','',150)
 btn(box,'همین حالا با هم حرف بزنند',async()=>{
  await change({op:'meet',a:+a.value||undefined,b:+b.value||undefined,topic:topic.value.trim()||undefined})
  topic.value='';hint('گفتگو در حال آماده شدن است. چند لحظهٔ دیگر در دفتر دیده می‌شود.')
 },'primary')
 const list=add(box,'<div></div>')
 let stamp=''
 refresh=()=>{
  const key=JSON.stringify([state.talks,state.lessons.length])
  if(key===stamp)return
  stamp=key;list.replaceChildren()
  if(!state.talks.length)para(list,'هنوز گفتگویی انجام نشده است.')
  for(const t of state.talks){
   const el=add(list,'<article></article>')
   add(el,'<b>'+esc((worker(t.a)?.name||'همکار پیشین')+' و '+(worker(t.b)?.name||'همکار پیشین'))+'</b>')
   para(el,t.topic+' · '+new Date(t.ts*1000).toLocaleString('fa-IR',{dateStyle:'short',timeStyle:'short'}),'warn')
   para(el,t.lines.map(x=>(worker(x.who)?.name||'همکار')+': '+x.text).join('\n'),'result')
  }
 };refresh()
}
function mission(id){
 screen('مأموریت تیمی',3);api.overview()
 btn(box,'بازگشت به تیم',team)
 const main=add(box,'<div></div>')
 let stamp=''
 refresh=()=>{
  const m=state.missions.find(m=>m.id===id)
  const jobs=state.jobs.filter(j=>j.mid===id)
  const key=JSON.stringify([m,jobs])
  if(key===stamp)return
  stamp=key;main.replaceChildren()
  para(main,m.goal)
  para(main,phases[m.status]+' · '+num(m.used)+' از ۶ درخواست','warn')
  if(m.error)para(main,m.error,'warn')
  const final=jobs.find(j=>j.step===5)
  if(final){
   const el=add(main,'<article class="final"><h3>گزارش نهایی مدیر</h3></article>')
   if(final.status==='running')para(el,'مدیر در حال جمع‌بندی تحویل‌هاست.')
   if(final.error)para(el,final.error,'warn')
   if(final.result)output(el,final)
   if(m.status==='waiting'){
    const bar=row(el)
    btn(bar,'تأیید گزارش نهایی',()=>change({op:'accept',id}),'primary')
    if(m.used<6)btn(bar,'درخواست اصلاح گزارش',async()=>{const feedback=await ask('چه چیزی اصلاح شود؟',true);if(feedback)await change({op:'revise',id,feedback})})
   }
  }
  const plan=JSON.parse(m.plan)
  if(plan.length)add(main,'<div class="flow"></div>')
  const review=m.status==='review'
  function diagram(){
   const flow=main.querySelector('.flow')
   function redraw(){
    if(!flow)return
    flow.replaceChildren()
    for(const [i,p] of plan.entries()){
     const item=add(flow,'<span></span>')
     item.textContent=(p.deps.length?p.deps.map(num).join(' + '):'شروع')+' ← کار '+num(i+1)
    }
    add(flow,'<strong>← جمع‌بندی مدیر</strong>')
   }
   redraw()
   const graph=add(main,'<div class="graph"></div>')
   plan.forEach((p,i)=>{
    const j=jobs.find(j=>j.step===i+1)
    const el=add(graph,'<article></article>')
    para(el,'کار '+num(i+1)+' · '+(worker(p.staff)?.name||'بدون مجری')+' · '+(j?stages[j.status]:'شروع نشده'),'warn')
    if(review){
     const who=select(el,'مجری',members().filter(([k])=>k!==m.boss),p.staff)
     who.onchange=()=>p.staff=+who.value
     const title=field(el,'عنوان',p.title,90),body=field(el,'شرح',p.body,1200,true)
     title.oninput=()=>p.title=title.value;body.oninput=()=>p.body=body.value
     const deps=row(el);para(deps,'وابسته به')
     plan.forEach((q,k)=>{
      if(k===i)return
      const b=btn(deps,'کار '+num(k+1),()=>{
       p.deps=p.deps.includes(k+1)?p.deps.filter(n=>n!==k+1):[...p.deps,k+1]
       redraw();b.classList.toggle('active')
      },p.deps.includes(k+1)?'active':'')
     })
     if(plan.length>2)btn(el,'حذف این کار',()=>{
      plan.splice(i,1)
      for(const q of plan)q.deps=q.deps.filter(k=>k!==i+1).map(k=>k>i+1?k-1:k)
      graph.remove();diagram()
     })
    }else{
     para(el,(p.deps.length?'پس از کار '+p.deps.map(num).join(' و '):'مستقل')+' ← '+p.title)
     para(el,p.body)
     if(j?.result)output(el,j)
     if(j?.error)para(el,j.error,'warn')
    }
   })
   if(review){
    const estimate=para(graph,'برآورد کل ‌ '+num(m.used+plan.length+1)+' درخواست با جمع‌بندی مدیر')
    graph.prepend(estimate);estimate.style.gridColumn='1 / -1'
    if(plan.length<4)btn(graph,'افزودن کار',()=>{
     const a=members().find(([k])=>k!==m.boss)
     if(!a)return
     plan.push({staff:a[0],title:'',body:'',deps:[]});graph.remove();diagram()
    })
    btn(graph,'تأیید نقشه و اجرا',()=>change({op:'launch',id,plan}),'primary')
   }
  }
  const action=row(main)
  if(m.status==='failed')btn(action,'ادامه از محل توقف',()=>change({op:'resumeMission',id}))
  if(!['done','cancelled'].includes(m.status))btn(action,'لغو مأموریت',async()=>{if(await ask('مأموریت لغو شود؟'))await change({op:'abort',id})},'danger')
  diagram()
 };refresh()
}

function task(parent,j){
 const el=add(parent,'<article class="job"></article>')
 const name=worker(j.staff)?.name||'کارمند پیشین'
 add(el,'<b>'+esc(j.title)+'</b> <span class="sub"> · '+esc(name)+' · نسخهٔ '+num(j.version)+'</span>')
 para(el,j.body)
 if(j.feedback)para(el,'درخواست اصلاح ‌ · ‌ '+j.feedback,'warn')
 if(j.error)para(el,j.error,'warn')
 if(j.status==='queued'&&j.due*1000>Date.now())para(el,'شروع مجدد پس از ساعت '+new Date(j.due*1000).toLocaleTimeString('fa-IR'),'warn')
 if(j.result){
  if(!['done','waiting'].includes(j.status))para(el,'آخرین پاسخ قبلی')
  output(el,j)
 }
 const bar=row(el)
 const action=(op,title,cls='')=>btn(bar,title,async()=>{
  if(op==='cancel'&&!await ask('کار لغو شود؟ پاسخ درخواست ارسال‌شده کنار گذاشته می‌شود.'))return
  const feedback=op==='redo'?await ask('چه چیزی اصلاح شود؟',true):undefined
  if(op==='redo'&&!feedback?.trim())return
  await change({op,id:j.id,feedback})
 },cls)
 if(j.status==='waiting'){
  action('approve','تأیید','primary');action('redo','درخواست اصلاح')
 }
 if(['queued','running','waiting','error'].includes(j.status))action('cancel','لغو','danger')
 if(['error','cancelled'].includes(j.status)&&worker(j.staff))action('retry','تلاش دوباره')
}
export function board(){
 screen('تابلوی کارها',5)
 const list=add(box,'<div></div>')
 let last=''
 refresh=()=>{
  const jobs=state.jobs.filter(j=>j.kind==='task')
  if(last===JSON.stringify(jobs))return
  last=JSON.stringify(jobs)
  list.replaceChildren()
  for(const [key,title] of Object.entries(stages)){
   const items=jobs.filter(j=>j.status===key)
   if(key==='cancelled'&&!items.length)continue
   add(list,'<h3>'+title+' ‌ · ‌ '+num(items.length)+'</h3>')
   items.forEach(j=>task(list,j))
  }
 };refresh()
}
const more=pages({screen,add,btn,row,field,select,para,change,ask,output,task,worker,members,hint,num,esc,stages,modelName,colors,sync,staff,wizard,
 state:()=>state,cat:()=>cat,refresh:f=>{refresh=f;f()},status:a=>api.status[a.status],
 post:async d=>{const r=await fetch('/api',{method:'POST',headers,body:JSON.stringify(d)});if(!r.ok)throw Error(await r.text());return r.blob()}})
export const detail=more.detail,outputs=more.outputs
