import * as desk from './desk.js'
import {office,rooms,uv} from './scene.js'
const $=s=>document.querySelector(s), view=$('#view'),panel=$('aside'),labels=$('#labels'),map=$('#map'),bounds=$('#bounds'),notice=$('#notice')
const num=n=>n.toLocaleString('fa-IR'),safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const paths=[
'M3 21V5l10-3v19M13 8h8v13H2M7 8h2M7 12h2M7 16h2M17 12h1M17 16h1',
'M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2',
'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
'M12 8a3 3 0 1 0 0-6 3 3 0 1 0 0 6M5 21a3 3 0 1 0 0-6 3 3 0 1 0 0 6M19 21a3 3 0 1 0 0-6 3 3 0 1 0 0 6M12 8v4H5v3M12 12h7v3',
'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
'M4 4h16v16H4zM8 11l3 3 6-6',
'M12 5C9 0 4 4 5 8c-5 1-4 9 0 9 0 6 7 5 7 1V5c3-5 8-1 7 3 5 1 4 9 0 9 0 6-7 5-7 1M5 8l3 2M19 8l-3 2M5 17l3-2M19 17l-3-2',
'M4 6h6m4 0h6M4 12h11m4 0h1M4 18h2m4 0h10M10 4h4v4h-4zM15 10h4v4h-4zM6 16h4v4H6z',
'M5 12h14','M5 12h14M12 5v14','M3 10V3h7M14 3h7v7M21 14v7h-7M10 21H3v-7','M5 5l14 14M19 5 5 19',
'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6','M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',
'M3 5h13v14H3zM16 10l5-3v10l-5-3','M4 19V9M10 19V4M16 19v-7M22 19H2',
'M3 8h18v13H3zM9 8V4h6v4M3 13h18','M3 5q5-2 9 1 4-3 9-1v14q-4-2-9 1-4-3-9-1zM12 6v14',
'M3 18l7-7 4 4 7-10M15 5h6v6','M12 3a9 9 0 1 0 .01 0M12 7v5l3 2']
const icon=i=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[i]+'"/></svg>'
const pages=['دفتر','کارمندان','متخصص‌ها','تیم','مهارت‌ها','کارها','مغز','تنظیمات','خروجی‌ها']
const status={ready:'آماده',queued:'در صف',paused:'متوقف',work:'در حال کار',walk:'قدم زدن',rest:'استراحت',chat:'گفتگو با همکار',error:'خطا',wait:'منتظر تأیید'}
// نسخهٔ گوشی: یک بخش در عرض صفحه، با کارت کارمندها پایین صفحه
const pocket=window.pocket&&matchMedia('(max-width:760px)').matches?window.pocket:null
let sim,flat=false,people=[],tags=[],fps=0,eco=false,frame,selected=null,sceneCount=0,request=0
function button(parent,html,fn,title='',cls=''){
 const e=document.createElement('button');e.innerHTML=html;e.onclick=fn;e.title=title;e.className=cls;parent.append(e);return e
}
const tabs=pages.map((name,i)=>button($('nav'),icon(i===8?16:i)+name,()=>page(i),name,i?'':'active'))
$('nav').insertBefore(tabs[8],tabs[6])
const pick=[6,18,31].map(n=>button($('#picker span'),num(n),()=>load(n)))
function active(i){tabs.forEach((b,j)=>b.classList.toggle('active',i===j))}
function reset(){desk.clearView();panel.hidden=true;selected=null;active(0);if(pocket)pocket.home();else sim?.focus()}
function openPanel(title,i=0){
 desk.clearView();active(i);panel.hidden=false;panel.innerHTML=''
 button(panel,icon(11),reset,'بستن','close')
 panel.insertAdjacentHTML('beforeend','<h2>'+safe(title)+'</h2>')
}
function note(s){panel.insertAdjacentHTML('beforeend','<p>'+s+'</p>')}
function list(arr){
 for(const p of arr)button(panel,'<i class="dot" style="color:'+rooms[p.room].c+'"></i>'+safe(p.name)+'<span>'+status[p.status]+'</span>',()=>person(p))
}
function page(i){
 reset();if(!i)return
 openPanel(pages[i],i)
 if(!sceneCount){
  if(i===1)return desk.staff()
  if(i===2)return desk.library()
  if(i===3)return desk.team()
  if(i===6)return desk.brain()
  if(i===4)return desk.skills()
  if(i===5)return desk.board()
  if(i===8)return desk.outputs()
 }
 if(i===1)list(people)
 else if(i===7){
  note('سرعت نمایش دفتر<br><b id="rate">'+num(fps)+'</b> فریم در ثانیه')
  const toggle=button(panel,'',()=>{eco=!eco;start=frames=0;sim.resize(eco);update()})
  function update(){toggle.textContent='حالت کم‌مصرف ‌‌ · ‌ '+(eco?'روشن':'خاموش');toggle.setAttribute('aria-pressed',eco)}
  update()
  if(!sceneCount)desk.backup()
  if(document.documentElement.hasAttribute('data-portal'))return
  button(panel,sceneCount?'بازگشت به دفتر من':'ورود به حالت آزمایشی',async()=>{
   if(!sceneCount)return load(18)
   request++;sceneCount=0;reset()
   try{await desk.sync(true)}catch{fail('دسترسی به دفتر ممکن نشد.')}
  })
  note('کلید موتور تنها در زمان ارسال درخواست از مخزن ویندوز خوانده می‌شود. کارمندها وب را فقط می‌خوانند و چیزی منتشر نمی‌کنند.')
 }else note('در مرحلهٔ بعد')
}
function go(x,z,k=2.35){sim.focus(x,z,k,panel.offsetWidth/2)}
function room(i){
 const r=rooms[i],arr=people.filter(p=>p.room===i)
 if(!sceneCount){desk.works(i);selected=i;go(r.x,r.z);return}
 selected=i;openPanel(r.title);go(r.x,r.z)
 note(num(arr.length)+' کارمند ‌ · ‌ '+num(working(arr))+' کار در حال اجرا')
 list(arr);button(panel,icon(9)+'استخدام کارمند',()=>hire(i))
}
function person(p){
 if(!sceneCount){desk.detail(p);go(p.x??rooms[p.room].x,p.z??rooms[p.room].z,3.55);return}
 selected=p;openPanel(p.name,1);go(p.x,p.z,3.55)
 note('وضعیت آزمایشی ‌ · ‌ '+status[p.status])
 if(p.status==='error')note('خطای آزمایشی در دریافت پاسخ موتور')
 if(p.status==='chat')note('گفتگو با '+safe((people.find(q=>q.room===p.room&&q.seat===3)??people.find(q=>q.room===p.room&&q.seat===0))?.name||'همکار'))
 button(panel,icon(0)+safe(rooms[p.room].title),()=>room(p.room))
 note('گفتگو و واگذاری کار در مرحلهٔ بعد')
}
function hire(i){if(!sceneCount)return desk.wizard({room:Number.isInteger(i)?i:0});openPanel('استخدام کارمند',2);go(20.25,-.48);note('در مرحلهٔ بعد')}
function place(title,x,z){if(!sceneCount&&x===19)return desk.team();if(!sceneCount){desk.talks();go(x,z);return}openPanel(title);go(x,z);note('در مرحلهٔ بعد')}
const working=arr=>arr.filter(p=>p.status==='work').length
function tag(text,c,x,y,z,fn,cls='place',p=null){
 const el=button(labels,text,fn,'',cls);el.style.setProperty('--c',c)
 tags.push({el,x,y,z,p,cls})
}
let usage={},plots=[]
function openProject(p){desk.brain(p.note)}
function update(data,catalog){
 const old=new Map(people.filter(p=>p.personal).map(p=>[p.id,p]))
 people=data.people.map(p=>{
  const before=old.get(p.id)
  return Object.assign(before?.room===p.room?before:{},p,{personal:true})
 })
 catalog.rooms.forEach((title,i)=>rooms[i].title=title)
 for(const p of people)p.manager=p.id===data.manager
 sim.receive(data.talk);sim.events(data.signals||[],people)
 usage=data;drawUI();notice.hidden=true;pocket?.update(people,rooms,data)
}
function drawUI(){
 $('#picker').hidden=!sceneCount
 $('#newHire').hidden=!!sceneCount
 $('small').textContent=sceneCount?'حالت آزمایشی، کارها واقعی نیستند':'دفتر من'
 labels.replaceChildren();tags=[];map.replaceChildren(bounds)
 plots=sim.projects(sceneCount?[]:usage.notes||[])
 tag('شرکت من','#ffdb83',0,13,0,reset,'place company')
 for(const p of plots)tag(safe(p.note.title),p.c,p.x,p.height+6,p.z,()=>openProject(p),'place project')
 const stats=[[1,num(people.length),'کارمند'],[5,num(working(people)),'در حال اجرا'],[19,num(people.filter(p=>p.status==='wait').length),'منتظر تأیید'],[6,'موتور','قطع'],[4,'مصرف امروز','۰']]
 if(!sceneCount)stats.splice(3,2,[6,num(usage.requests),'درخواست امروز'],[4,num(usage.tokens),'توکن امروز'])
 $('#stats').innerHTML=stats.map(([i,b,s])=>'<span>'+icon(i)+'<b>'+b+'</b>'+s+'</span>').join('')
 pick.forEach((e,i)=>e.classList.toggle('active',[6,18,31][i]===sceneCount))
 rooms.forEach(({x,z,c,title},i)=>{
  const arr=people.filter(p=>p.room===i)
  tag(icon([12,13,3,14,15,16,17,18][i])+'<div>'+safe(title)+'<em>'+num(arr.length)+' نفر ‌ · ‌ <b>'+num(working(arr))+' در حال اجرا</b></em></div>',c,x,4.93,z,()=>room(i),'tag')
  const dot=button(map,'',()=>room(i),title);const [a,b]=uv(x,0,z)
  dot.style.cssText='--c:'+c+';left:'+(50+a*2.7)+'%;top:'+(50+b*5.25)+'%'
 })
 map.insertAdjacentHTML('beforeend','<i></i>')
 tag('مغز مشترک','#aceaff',0,3.55,0,()=>page(6))
 tag('استراحتگاه','#6aefd4',-2,3.7,19,()=>place('استراحتگاه',-2,19))
 tag('میز مدیریت','#ffcf73',19,3.7,-2,()=>place('میز مدیریت',19,-2))
 tag('＋ استخدام','#ffce72',21.6,.1,.9,hire)
 for(const p of people){
  const special={wait:['⌛','#ffc761'],error:['!','#ff6471'],chat:['•••','#84ffdb'],rest:['☕','#ffd588']}[p.status]
  tag(special?.[0]||'',special?.[1]||rooms[p.room].c,0,0,0,()=>person(p),'flag',p)
 }
}
async function load(n){
 const id=++request
 try{
  const response=await fetch('/office/'+n,{headers:{'X-Daftar':'1'}})
  if(!response.ok)throw Error()
  const data=await response.json()
  if(id!==request)return
  data.rooms.forEach(r=>Object.assign(rooms[r.id],r));people=data.people;sceneCount=n
  reset();drawUI();notice.hidden=true
 }catch{fail('دسترسی به اطلاعات دفتر ممکن نشد. برنامه را دوباره باز کنید.')}
}
function fail(s){notice.hidden=false;notice.textContent=s}

function updateTags(){
 const {u,v,w,h,zoom}=frame
 const css='width:'+w*2.7+'%;height:'+h*5.25+'%;left:'+(50+(u-w/2)*2.7)+'%;top:'+(50+(v-h/2)*5.25)+'%'
 if(bounds.dataset.loc!==css){bounds.style.cssText=css;bounds.dataset.loc=css}
 const used=[]
 const priority=t=>!t.p?1:t.p.speech?0:t.p.status==='work'?2:t.p.status==='wait'?3:4
 const W=w*frame.unit,H=h*frame.unit
 // برچسب‌ها و حباب‌ها زیر یا روی صفحهٔ کناری نروند
 const edge=panel.hidden?W:Math.min(W,panel.offsetLeft)
 for(const tag of tags.sort((a,b)=>priority(a)-priority(b))){
  let {el,x,y,z,p}=tag
  const speech=p?.speech
  const cityLabel=tag.cls.startsWith('place ')
  if(cityLabel!==(zoom<.69)&&!speech){if(!el.hidden)el.hidden=true;continue}
  if(!speech&&!cityLabel&&(zoom<.74||tag.cls==='tag'&&zoom>=1.6)){if(!el.hidden)el.hidden=true;continue}
  if(pocket&&p&&!speech&&zoom<1.6){if(!el.hidden)el.hidden=true;continue}
  if(p){
   x=p.x;y=p.head+.32;z=p.z
   const short=p.name.split(' ')[0].slice(0,9)
   const title=speech?p.name+'‌ · '+speech:p.bubble|| (zoom>1.6?p.name+' · '+status[p.status]:({work:'● ',wait:'⌛ ',error:'! ',rest:'☕ ',chat:'•• '}[p.status]||'')+short)
   if(tag.title!==title){
    el.textContent=title;tag.title=title;el.classList.toggle('speech',!!speech)
    el.classList.toggle('working',p.status==='work');tag.size=null
   }
  }
  let [a,b]=sim.project(x,y,z)
  if(tag.cls==='tag'&&zoom<1.05)b=Math.max(43,b)
  if(cityLabel&&b>-170)b=Math.max(46,b)
  if(a<0||b<0||a>(speech?W:edge)||b>H){if(!el.hidden)el.hidden=true;continue}
  if(!tag.size){el.hidden=false;tag.size=[el.offsetWidth+3,el.offsetHeight+2]}
  const [tw,th]=tag.size
  a=Math.max(tw/2,Math.min((speech?edge:W)-tw/2,a));b=Math.max(th,b)
  let found=false
  for(const [dx,dy] of (p&&!speech?[[0,0],[tw*.72,9],[-tw*.72,9],[0,-th],[0,th]]:[[0,0],[0,-th],[0,th],[0,-th*2],[0,th*2]])){
   const l=a+dx-tw/2,r=l+tw,bot=b+dy,top=bot-th
   if(l<0||r>edge||top<0||bot>H||used.some(q=>l<q.r&&r>q.l&&bot>q.top&&top<q.bot))continue
   used.push({l,r,top,bot});a+=dx;b+=dy;found=true;break
  }
  if(el.hidden===found)el.hidden=!found
  if(found){
   const loc=Math.round(a)+'px '+Math.round(b)+'px'
   if(tag.loc!==loc){el.style.translate=loc;tag.loc=loc}
  }
 }
}
let slow=0,suggested=false,rendered=0
export function renderedFrames(){return rendered}
let raf,last=0,start=0,frames=0
function animate(now){
 if(document.hidden)return
 if(now-last>=(eco?54:pocket?pocket.rest:0)){
  last=now;frame=sim.render(now/1000,people);rendered++;updateTags();pocket?.frame(now)
  if(!start)start=now
  if(now-start>=1000){fps=Math.round(frames*1000/(now-start));frames=0;start=now
   slow=!eco&&fps<24?slow+1:0
   if(pocket){pocket.speed(fps)}
   else if(slow>=4&&!suggested){
    suggested=true
    const hint=document.createElement('div');hint.id='hint';document.body.append(hint)
    hint.textContent='سرعت نمایش پایین است.'
    button(hint,'فعال کردن حالت کم‌مصرف',()=>{eco=true;sim.resize(true);hint.remove()})
    button(hint,'فعلاً نه',()=>hint.remove())
   }
   if($('#rate'))$('#rate').textContent=num(fps)}
  frames++
 }
 raf=requestAnimationFrame(animate)
}
let press
const fingers=new Map()
const spread=()=>{const [a,b]=[...fingers.values()];return [Math.hypot(a.x-b.x,a.y-b.y),(a.x+b.x)/2,(a.y+b.y)/2]}
view.onpointerdown=e=>{fingers.set(e.pointerId,{x:e.offsetX,y:e.offsetY});if(fingers.size===2){view.setPointerCapture(e.pointerId);press=null;return}
 view.setPointerCapture(e.pointerId);press={x:e.clientX,y:e.clientY,d:0}}
view.onpointermove=e=>{
 if(fingers.size===2&&fingers.has(e.pointerId)){
  const [d,x,y]=spread();fingers.set(e.pointerId,{x:e.offsetX,y:e.offsetY});const [n,p,q]=spread()
  sim.magnify(n/Math.max(1,d),p,q,true);sim.drag(p-x,q-y);return
 }
 if(!press)return
 const x=e.clientX-press.x,y=e.clientY-press.y
 press.d+=Math.hypot(x,y);press.x=e.clientX;press.y=e.clientY
 if(press.d>4)sim.drag(x,y)
}
view.onpointercancel=e=>{fingers.delete(e.pointerId);press=null}
view.onpointerup=e=>{
 fingers.delete(e.pointerId)
 const click=press&&press.d<=4;press=null;if(!click||!frame)return
 if(frame.zoom<.69){
  for(const p of plots){
   const [x,y]=sim.project(p.x,0,p.z)
   if(Math.abs(e.offsetX-x)<frame.unit*7&&e.offsetY>y-frame.unit*(p.height+6)&&e.offsetY<y+frame.unit*3)return openProject(p)
  }
  reset();return
 }
 const dist=(x,y,z)=>{const [a,b]=sim.project(x,y,z);return Math.hypot(a-e.offsetX,b-e.offsetY)}
 let nearest=people.map(p=>[p,Math.min(dist(p.x,p.head-.56,p.z),dist(p.x,1.14,p.z))]).sort((a,b)=>a[1]-b[1])[0]
 if(nearest&&nearest[1]<Math.max(10,frame.unit*.84))return person(nearest[0])
 if(dist(20.25,1,-.48)<frame.unit*1.5)return hire()
 if(dist(18,1.25,-2.95)<frame.unit*2)return place('میز مدیریت',19,-2)
 if(dist(-2,1,19)<frame.unit*2.7)return place('استراحتگاه',-2,19)
 if(dist(0,1.4,0)<frame.unit*2)return page(6)
 for(const r of rooms){
  const [a,b]=sim.project(r.x,0,r.z)
  if(Math.abs(a-e.offsetX)+Math.abs(b-e.offsetY)/.455<frame.unit*5.35)return room(rooms.indexOf(r))
 }
 reset()
}
view.onwheel=e=>{e.preventDefault();sim.magnify(Math.exp(-Math.sign(e.deltaY)*.18),e.offsetX,e.offsetY)}
map.onclick=e=>{
 if(e.target.closest('button'))return
 const r=map.getBoundingClientRect(),a=((e.clientX-r.left)/r.width-.5)/.027,b=((e.clientY-r.top)/r.height-.5)/.0525/.455
 reset();sim.focus((a+b)*Math.SQRT1_2,(b-a)*Math.SQRT1_2,2)
}
const controls=$('#controls')
button(controls,icon(8),()=>sim.magnify(.8),'دور کردن')
button(controls,icon(9),()=>sim.magnify(1.25),'نزدیک کردن')
button(controls,icon(0)+'نمای کل',()=>pocket?pocket.whole():reset(),'نمای کل')
button(controls,icon(0)+'نمای شهر',()=>{reset();sim.focus(0,0,.24)},'نمای شهر','cityBtn')
button(controls,icon(10),async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{fail('نمای تمام‌صفحه در دسترس نیست.')}},'تمام‌صفحه')
window.onkeydown=e=>{if(e.key==='Escape')reset()}
// اگر گرافیک سه‌بعدی نبود، بقیهٔ دفتر باید کار کند
const still=()=>Object.assign(Object.fromEntries(['receive','overview','events','resize','focus','drag','magnify','fit'].map(k=>[k,()=>{}])),{projects:()=>[],project:()=>[0,0]})
try{sim=office(view)}catch(e){console.warn(e);flat=true;sim=still();document.body.classList.add('flat')}
pocket?.start({sim,flat,person,hire,view,works:i=>room(i)})
try{
 button($('#newHire'),icon(9)+'استخدام کارمند',()=>hire(),'','primary')
 await desk.initDesk({open:openPanel,overview:()=>sim.overview(panel.offsetWidth),person,status,update,demo:()=>!!sceneCount})
 window.onresize=()=>sim.resize(eco)
 view.addEventListener('webglcontextlost',()=>fail('تصویر دفتر قطع شد؛ در حال برگرداندن…'))
 view.addEventListener('webglcontextrestored',()=>notice.hidden=true)
 const tick=()=>{cancelAnimationFrame(raf);start=frames=0;if(!document.hidden&&!flat)raf=requestAnimationFrame(animate)}
 document.onvisibilitychange=tick;tick()
 setInterval(()=>sceneCount&&fetch('/office/'+sceneCount,{headers:{'X-Daftar':'1'}}).catch(()=>fail('اتصال به دفتر قطع شد. برنامه را دوباره باز کنید.')),45000)
 if(flat&&!pocket){notice.hidden=true;page(1)}
}catch(e){fail(/[آ-ی]/.test(e.message)?e.message:'دفتر باز نشد. برنامه را ببندید و دوباره باز کنید.')}
