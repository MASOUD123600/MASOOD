// نمای گوشی: هر بار یک بخش بزرگ دیده می‌شود و کارمندهایش پایین صفحه‌اند
const $=s=>document.querySelector(s),num=n=>n.toLocaleString('fa-IR')
const make=(parent,tag,text='',cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;parent.append(e);return e}
const says={ready:'آماده',queued:'در صف',paused:'متوقف',work:'در حال کار',rest:'استراحت',error:'خطا',wait:'منتظر تأیید شما'}
const small=matchMedia('(max-width:760px)').matches
// وضوح همیشه برابر خود صفحهٔ گوشی است؛ اگر گوشی کم بیاورد، فقط حرکت آرام‌تر می‌شود
const full=()=>Math.min(3.5,Math.max(2,devicePixelRatio||1))
let api,jobs=[],people=[],rooms=[],places=[],at=0,low=0,rest=30,moved=0,stamp='',chosen=false
const bar=document.createElement('div');bar.id='pocket'
const chips=make(bar,'div','','spots'),cards=make(bar,'div','','crew')
const members=i=>i<8?people.filter(p=>p.room===i):i===8?people.filter(p=>p.status==='rest'):people.filter(p=>p.manager)
function show(){
 chips.replaceChildren();cards.replaceChildren()
 const crew=members(at).map(p=>p.id),mine=jobs.filter(j=>crew.includes(j.staff)&&['task','summary','part','outside'].includes(j.kind)),news=[mine.filter(j=>j.status==='waiting').length,mine.filter(j=>j.status==='done').length]
 places.forEach((p,i)=>{
  const n=members(i).length,b=make(chips,'button',p.title+(n?' '+num(n):''),i===at?'on':'');b.style.setProperty('--c',p.c);b.onclick=()=>go(i)
 })
 const on=chips.children[at];if(on)chips.scrollTo({left:on.offsetLeft-(chips.clientWidth-on.offsetWidth)/2,behavior:'smooth'})
 if(at<8&&people.length&&!api.flat){const w=make(cards,'button','','mate jobs');w.style.setProperty('--c',places[at].c);make(w,'i','✓');const t=make(w,'div');make(t,'b','کارهای این بخش');make(t,'span',news[0]?num(news[0])+' کار منتظر تأیید شما':news[1]?num(news[1])+' کار انجام شده':'هنوز کاری ندارد');make(t,'em','دیدن خلاصه‌ها');w.onclick=()=>api.works(at)}
 const list=api.flat?people:members(at)
 for(const p of list){
  const c=rooms[p.room]?.c||'#ffce72',b=make(cards,'button','','mate '+p.status);b.style.setProperty('--c',c)
  make(b,'i',p.name.trim()[0]);const t=make(b,'div');make(t,'b',p.name);make(t,'span',p.role||'');make(t,'em',says[p.status]||'')
  b.onclick=()=>api.person(p)
 }
 if(!list.length)make(cards,'p',people.length?'در این بخش کسی نیست.':'هنوز کارمندی ندارید. از «گوشی من» دفتر کامپیوتر را بیاورید یا استخدام کنید.')
 const add=make(cards,'button','＋ استخدام','mate add');add.onclick=()=>api.hire(at<8?at:0)
}
function go(i){at=i;moved=performance.now()+1500;const p=places[i];if(p)api.sim.fit(p.x,p.z,p.units);show()}
window.pocket={
 start(a){
  api=a;document.body.classList.add('pocket');$('main').after(bar);bar.after($('nav'))
  a.view.addEventListener('pointerdown',()=>moved=0)
  new ResizeObserver(()=>{if($('main').clientHeight){api.sim.resize(false,full());if(places.length)go(at)}}).observe($('main'))
 },
 update(list,all,data){
  people=list;rooms=all;jobs=data.jobs||[]
  if(!places.length)places=[...all.map(r=>({x:r.x,z:r.z,c:r.c,title:r.title,units:11.4})),{x:-2,z:19,c:'#6aefd4',title:'استراحتگاه',units:10.4},{x:19,z:-2,c:'#ffcf73',title:'میز مدیریت',units:10.4}]
  if(!chosen){chosen=true;const best=[0,1,2,3,4,5,6,7].sort((a,b)=>members(b).length-members(a).length)[0];go(best)}
  const s=JSON.stringify(list.map(p=>[p.id,p.name,p.role,p.room,p.status,p.manager]).concat([jobs.map(j=>j.id+j.status)]));if(s!==stamp){stamp=s;show()}
 },
 home(){if(places.length)go(at)},
 // با کشیدن انگشت، کارت‌ها با بخش وسط صفحه هماهنگ می‌شوند
 frame(now){
  if(now<moved||!places.length)return;moved=now+350
  const v=api.view,x=v.clientWidth/2,y=v.clientHeight/2
  const best=places.map((p,i)=>{const [a,b]=api.sim.project(p.x,1.5,p.z);return [Math.hypot(a-x,b-y),i]}).sort((a,b)=>a[0]-b[0])[0][1]
  if(best!==at){at=best;show()}
 },
 speed(fps){low=fps<16?low+1:0;if(low>=5)rest=60},
 get rest(){return rest},
 whole(){moved=Infinity;api.sim.focus()}
}
