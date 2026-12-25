// صفحهٔ کامل هر کارمند (ده زبانه)، هدف‌های خودکار و صفحهٔ خروجی‌ها
export function pages(h){
const {screen,add,btn,row,field,select,para,change,ask,output,task,worker,members,hint,num,esc,stages,modelName,post}=h
const S=()=>h.state(),C=()=>h.cat(),box=document.querySelector('aside')
const TABS=['نمای کلی','گفتگو','وظایف','هویت و شخصیت','دستورالعمل','ابزارها','مهارت و دانش','حافظه','مدل و بودجه','تاریخچه']
const media={cover:'کاور',voice:'صدا',video:'ویدیو',read:'خواندن متن'}
const when=t=>new Date(t*1000).toLocaleString('fa-IR',{dateStyle:'short',timeStyle:'short'})
const name=i=>worker(i)?.name||'همکار پیشین'
const section=(p,t)=>add(p,'<h3>'+esc(t)+'</h3>')
const run=(fn)=>fn().catch(e=>hint(e.message))
function toggle(parent,title,sub,on,fn){
 const el=add(parent,'<div class="switch"><div><b>'+esc(title)+'</b><div class="sub">'+esc(sub)+'</div></div></div>')
 const b=btn(el,'',async()=>{const next=b.getAttribute('aria-checked')!=='true';await fn(next);set(next)},'knob')
 b.role='switch';b.ariaLabel=title
 const set=v=>b.setAttribute('aria-checked',v);set(on);return el
}
// برچسب‌های آماده و دلخواه
function chips(parent,title,ready,value,max){
 section(parent,title)
 const list=[...value],wrap=add(parent,'<div class="chips"></div>')
 const draw=()=>{
  wrap.replaceChildren()
  for(const t of new Set([...ready,...list])){
   const b=btn(wrap,t,()=>{const i=list.indexOf(t);if(i>=0)list.splice(i,1);else if(list.length>=max)return hint('حداکثر '+num(max)+' مورد.');else list.push(t);draw()},list.includes(t)?'active':'')
   b.ariaPressed=list.includes(t)
  }
 }
 draw()
 const line=row(parent),own=field(line,'مورد دلخواه خودتان','',ready.length?24:40)
 const put=()=>{const v=own.value.trim();if(!v)return;if(list.length>=max)return hint('حداکثر '+num(max)+' مورد.');if(!list.includes(v))list.push(v);own.value='';draw()}
 own.onkeydown=e=>{if(e.key==='Enter')put()}
 btn(line,'افزودن',put)
 return list
}
function player(parent,f){
 const el=add(parent,'<div class="media"></div>')
 if(f.status!=='ready'){
  para(el,media[f.kind]+' · '+({queued:'در صف ساخت',running:'در حال ساخت…',error:f.error}[f.status]),'warn')
  return
 }
 const url=mediaURL(f.name)
 if(f.kind==='cover')add(el,'<img alt="'+esc(f.title)+'" src="'+url+'" loading="lazy">')
 else if(f.kind==='video')add(el,'<video controls preload="metadata" src="'+url+'"></video>')
 else add(el,'<audio controls preload="none" src="'+url+'"></audio>')
 add(el,'<a class="get" download="'+esc(f.title+'.'+f.name.split('.').pop())+'" href="'+url+'">دانلود '+media[f.kind]+'</a>')
}
function makers(parent,j){
 const on=S().extra[j.staff]?.tools;if(!on||!j.result)return
 const bar=add(parent,'<div class="line small"></div>')
 for(const [k,t,need] of [['read','بخوان','voice'],['cover','ساخت کاور','cover'],['voice','صدای گوینده','voice'],['video','ساخت ویدیو','video']])
  if(on[need])btn(bar,t,async()=>{await change({op:'make',id:j.id,kind:k});hint('سفارش به استودیو رفت. نتیجه همین‌جا می‌آید.')})
}
// یکی دو خط ساده به جای متن بلند؛ تا خلاصهٔ کارمند برسد، اولین جملهٔ به‌دردبخور متن می‌آید
function gist(j){
 const m=S().metas[j.id];if(m?.brief)return m.brief
 if(!j.result)return j.error||({queued:'در صف انجام است.',running:'همین حالا روی آن کار می‌کند…'}[j.status]||'هنوز نتیجه‌ای ندارد.')
 const lines=j.result.split('\n').map(x=>x.replace(/[#*_|`]/g,'').trim()).filter(Boolean)
 const pick=lines.find(x=>x.length>45&&!/^(\d|[۰-۹]|صحنه|زمان|Scene|Prompt)/i.test(x))||lines.slice(0,2).join(' ')
 return pick.length>150?pick.slice(0,150).replace(/\s\S*$/,'')+'…':pick
}
// ساخت با گوگل هیچ‌وقت خودکار نیست: هر بار اجازه، و زدن دکمهٔ آخر با خود کاربر
async function google(kind,text){
 const [what,where,url]={image:['عکس','جمنای گوگل','https://gemini.google.com/app'],video:['ویدیو','ویدیوساز گوگل','https://labs.google/flow/about'],voice:['صدا','استودیوی گوگل','https://aistudio.google.com/generate-speech']}[kind]
 if(!await ask('اجازه می‌دهید برای ساخت '+what+' از '+where+' استفاده شود؟ با «تأیید»، دستور کپی و صفحهٔ گوگل باز می‌شود؛ شما آن را بچسبانید و بفرستید. از سهمیهٔ حساب گوگل خودتان کم می‌شود. بدون شما چیزی ساخته نمی‌شود.'))return
 try{await navigator.clipboard.writeText(text);hint('دستور کپی شد؛ در صفحهٔ گوگل بچسبانید.')}catch{hint('کپی خودکار نشد؛ دستور را از کادر بردارید.')}
 window.open(url,'_blank','noopener')
}
function ideas(parent,j){
 const m=S().metas[j.id],wait=S().files.find(f=>f.job===j.id&&f.kind==='idea'&&f.status!=='ready')
 section(parent,'عکس و ویدیوی واقعی با گوگل')
 let d=null;try{d=m?.idea?JSON.parse(m.idea):null}catch{}
 if(!d){
  if(wait&&wait.status!=='error')return para(parent,'در حال نوشتن دستور تصویر…','warn')
  if(wait)para(parent,wait.error,'warn')
  para(parent,'کارمند دستور آماده را می‌نویسد. ساختن عکس یا ویدیو فقط با اجازهٔ شما و در حساب گوگل خودتان انجام می‌شود.','sub')
  btn(row(parent),'نوشتن دستور تصویر',async()=>{await change({op:'make',id:j.id,kind:'idea'});hint('در حال نوشتن…')});return
 }
 for(const [k,t] of [['image','دستور عکس'],['video','دستور ویدیو']]){const e=add(parent,'<details><summary>'+t+'</summary></details>');para(e,d[k],'result').dir='auto'}
 const bar=row(parent)
 btn(bar,'🔐 ساخت عکس',()=>google('image',d.image));btn(bar,'🔐 ساخت ویدیو',()=>google('video',d.video));btn(bar,'🔐 ساخت صدا',()=>google('voice',j.result.slice(0,4000)))
}
// کارت هر کار: بسته، فقط عنوان و خلاصه؛ با زدن، خروجی‌ها و توضیح کامل
function piece(parent,j,open=false){
 const m=S().metas[j.id],files=S().files.filter(f=>f.job===j.id&&f.kind!=='idea'),ready=files.filter(f=>f.status==='ready')
 const el=add(parent,'<article class="job work '+j.status+'"></article>')
 const pic=ready.find(f=>f.kind==='cover')
 const got=[...(j.result?['متن']:[]),...new Set(ready.map(f=>media[f.kind]))]
 const top=add(el,'<button type="button" class="top" aria-expanded="false">'+(pic?'<img alt="" loading="lazy" src="'+mediaURL(pic.name)+'">':'')+
  '<div><span class="flagline"><em>'+(j.status==='waiting'?'منتظر تأیید شما':stages[j.status])+'</em><time>'+esc(name(j.staff))+' · '+when(j.created)+'</time></span><b>'+esc(j.title)+'</b><p>'+esc(gist(j))+'</p>'+
  '<span class="got">'+(got.length?'خروجی: '+got.join(' · '):'')+'<u></u></span></div></button>')
 const body=add(el,'<div class="full" hidden></div>');let built=false
 const show=on=>{
  if(on&&!built){built=true;inside(body,j,m,files)}
  body.hidden=!on;el.classList.toggle('open',on);top.ariaExpanded=on;top.querySelector('u').textContent=on?'بستن ▲':'دیدن کامل ▼'
 }
 top.querySelector('img')?.addEventListener('error',e=>e.target.remove())
 top.onclick=()=>show(body.hidden);show(open);return el
}
function inside(el,j,m,files){
 if(j.error)para(el,j.error,'warn')
 if(j.feedback)para(el,'اصلاح خواسته‌شده: '+j.feedback,'sub')
 if(files.length){section(el,'فایل‌های ساخته‌شده');const g=add(el,'<div class="gallery"></div>');for(const f of files)player(g,f)}
 if(j.result){
  section(el,'نتیجهٔ کامل');output(el,j)
  if(m?.score!=null)para(el,'نمرهٔ بازبین '+num(m.score)+' از ۱۰'+(j.version>1?' پس از اصلاح':'')+(m.score<6&&j.status==='waiting'?' · ضعیف؛ بهتر است اصلاح شود':''),'sub')
  if(m?.web){const w=add(el,'<details><summary>آنچه از وب خوانده شد</summary></details>');para(w,m.web,'result').dir='auto'}
  section(el,'از این متن بساز');makers(el,j)
  if(worker(j.staff)&&['waiting','done'].includes(j.status))ideas(el,j)
 }
 if(j.body){const w=add(el,'<details><summary>چه خواسته شده بود؟</summary></details>');para(w,j.body,'sub')}
 const bar=row(el);bar.classList.add('verdict')
 if(j.status==='waiting'&&!j.mid){
  btn(bar,'تأیید',()=>change({op:'approve',id:j.id}),'primary')
  if(j.kind!=='outside')btn(bar,'اصلاح کن',async()=>{const feedback=await ask('چه چیزی اصلاح شود؟',true);if(feedback?.trim())await change({op:'redo',id:j.id,feedback})})
 }
 if(!j.mid&&['queued','running','waiting','error'].includes(j.status))btn(bar,j.status==='waiting'?'رد کن':'لغو',async()=>{if(await ask('این مورد کنار گذاشته شود؟'))await change({op:'cancel',id:j.id})},'danger')
 if(!j.mid&&['error','cancelled'].includes(j.status)&&worker(j.staff)&&j.kind!=='outside')btn(bar,'تلاش دوباره',()=>change({op:'retry',id:j.id}))
}
// کارهای یک بخش: اول آنچه منتظر شماست، بعد کارهای آماده
function works(room){
 screen(C().rooms[room],0)
 const crew=()=>S().people.filter(p=>p.room===room)
 const tiles=add(box,'<div class="tiles"></div>'),team=add(box,'<div class="chips"></div>')
 para(box,'روی هر کادر بزنید تا نتیجهٔ کامل و فایل‌هایش باز شود.','sub')
 const tabs=add(box,'<div class="chips"></div>'),list=add(box,'<div></div>'),draw=feed(list,'این بخش هنوز کاری با این وضعیت ندارد. روی نام یک کارمند بزنید و به او کار بدهید.')
 let mode='all',mark=''
 const sets={all:['همه',j=>j.status!=='cancelled'],wait:['منتظر تأیید',j=>j.status==='waiting'],done:['تأییدشده',j=>j.status==='done'],now:['در حال انجام',j=>['queued','running','error'].includes(j.status)]}
 const buttons=Object.entries(sets).map(([k,[t]])=>[k,btn(tabs,t,()=>{mode=k;paint()})])
 const paint=()=>{
  const ids=crew().map(p=>p.id),mine=S().jobs.filter(j=>ids.includes(j.staff)&&['task','summary','part','outside'].includes(j.kind))
  const t=[[mine.filter(sets.wait[1]).length,'منتظر تأیید شما'],[mine.filter(sets.done[1]).length,'تأییدشده'],[mine.filter(sets.now[1]).length,'در حال انجام']],k=JSON.stringify([t,crew().map(p=>[p.id,p.name,p.status])])
  if(k!==mark){mark=k;tiles.innerHTML=t.map(([n,x])=>'<div><b>'+num(n)+'</b>'+x+'</div>').join('');team.replaceChildren();for(const p of crew())btn(team,p.name+' · '+h.status(p),()=>h.person(p));btn(team,'＋ استخدام',()=>h.hire(room))}
  buttons.forEach(([k,b])=>b.classList.toggle('active',k===mode))
  draw(mine.filter(sets[mode][1]).slice(0,40))
 }
 h.refresh(paint)
}
// فقط کارت‌های تغییرکرده دوباره ساخته می‌شوند تا پخش ویدیو قطع نشود
function feed(parent,empty){
 const have=new Map()
 let blank=null
 return jobs=>{
  const keep=new Set()
  let prev=null
  blank?.remove();blank=null
  for(const j of jobs){
   keep.add(j.id)
   const key=JSON.stringify([j.status,j.version,j.error,j.result.length,S().metas[j.id],S().files.filter(f=>f.job===j.id),S().extra[j.staff]?.tools,j.feedback])
   let c=have.get(j.id)
   if(!c||c.key!==key){const open=c?.el.classList.contains('open');const el=piece(parent,j,open);c?.el.replaceWith(el);c={key,el};have.set(j.id,c)}
   if(prev?prev.nextSibling!==c.el:parent.firstChild!==c.el)prev?prev.after(c.el):parent.prepend(c.el)
   prev=c.el
  }
  for(const [i,c] of have)if(!keep.has(i)){c.el.remove();have.delete(i)}
  if(!jobs.length)blank=para(parent,empty)
 }
}
function goalForm(parent,staff,seed={},done){
 const el=add(parent,'<article class="form"></article>')
 const who=staff?null:select(el,'کدام کارمند',members(),seed.staff||members()[0]?.[0])
 const title=field(el,'نام هدف',seed.title||'',80),body=field(el,'دقیقاً چه خروجی‌ای می‌خواهید؟',seed.body||'',1600,true)
 title.placeholder='مثلاً ده سناریوی کوتاه'
 const line=row(el),target=field(line,'چند خروجی؟ (۰ یعنی همیشگی)',seed.target??10),per=field(line,'روزی چند تا؟',seed.per_day??1)
 target.type=per.type='number';target.min=0;target.max=500;per.min=1;per.max=20
 const want=new Set((seed.make||'').split(',').filter(Boolean)),bar=add(el,'<div class="chips"></div>')
 para(bar,'همراه هر متن خودکار ساخته شود:')
 for(const k of ['cover','voice','video']){const b=btn(bar,media[k],()=>{want.has(k)?want.delete(k):want.add(k);b.classList.toggle('active',want.has(k))},want.has(k)?'active':'')}
 btn(el,'شروع کار خودکار',async()=>{
  if(!target.checkValidity()||!per.checkValidity()||per.value===''||target.value==='')return hint('تعداد را درست وارد کنید.')
  await change({op:'goal',id:staff||+who.value,title:title.value,body:body.value,target:+target.value,per_day:+per.value,make:[...want]})
  hint('هدف ثبت شد. کارمند بدون نیاز به فرمان شما شروع می‌کند.');done?.()
 },'primary')
 return el
}
function goalList(parent,goals,empty){
 parent.replaceChildren()
 if(!goals.length)return para(parent,empty)
 for(const g of goals){
  const el=add(parent,'<article></article>')
  add(el,'<div class="line"><b>'+esc(g.title)+'</b><span class="sub">'+esc(name(g.staff))+' · '+({active:'خودکار در حال پیشرفت',paused:'متوقف',done:'کامل شد ✓'}[g.status])+'</span></div>')
  if(g.target)add(el,'<div class="bar"><i style="width:'+Math.min(100,100*g.made/g.target)+'%"></i></div>')
  para(el,num(g.made)+(g.target?' از '+num(g.target):' خروجی تا امروز')+' · امروز '+num(g.today)+' از '+num(g.per_day)+(g.make?' · همراه '+g.make.split(',').map(k=>media[k]).join('، '):''))
  if(g.error)para(el,g.error,'warn')
  const bar=row(el)
  if(g.made)btn(bar,'دیدن خروجی‌ها',()=>outputs({goal:g.id}))
  if(g.status!=='done')btn(bar,g.status==='active'?'توقف':'ادامه',()=>change({op:'goalState',id:g.id,status:g.status==='active'?'paused':'active'}))
  btn(bar,'حذف هدف',async()=>{if(await ask('هدف حذف شود؟ خروجی‌های ساخته‌شده باقی می‌مانند.'))await change({op:'deleteGoal',id:g.id})},'danger')
 }
}
function outputs(filter={}){
 screen('خروجی‌ها',8)
 const top=add(box,'<div class="tiles"></div>')
 section(box,'هدف‌های خودکار')
 const goals=add(box,'<div class="cards"></div>'),make=row(box)
 const formAt=add(box,'<div></div>')
 btn(make,'＋ هدف تازه',()=>{formAt.replaceChildren();goalForm(formAt,0,{},()=>formAt.replaceChildren())},'primary')
 const budget=select(make,'سقف درخواست کار خودکار در روز',[[0,'خاموش'],[40,'۴۰'],[80,'۸۰'],[120,'۱۲۰'],[200,'۲۰۰']].concat([0,40,80,120,200].includes(S().settings.budget)?[]:[[S().settings.budget,num(S().settings.budget)]]),S().settings.budget)
 budget.onchange=()=>run(()=>change({op:'setting',key:'budget',value:+budget.value}))
 section(box,'همهٔ خروجی‌ها')
 const bar=row(box)
 const kind=select(bar,'نوع',[['','همه'],['wait','منتظر تأیید من'],['text','فقط متن'],['cover','کاور'],['voice','صدا'],['video','ویدیو']],filter.kind||'')
 const who=select(bar,'کارمند',[[0,'همه'],...S().people.map(p=>[p.id,p.name])],filter.staff||0)
 const goal=select(bar,'هدف',[[0,'همه'],...S().goals.map(g=>[g.id,g.title])],filter.goal||0)
 const find=field(bar,'جستجو')
 const act=row(box)
 let shown=[]
 btn(act,'تأیید همهٔ موارد این فهرست',async()=>{
  const ids=shown.filter(j=>j.status==='waiting'&&!j.mid).map(j=>j.id)
  if(!ids.length)return hint('موردی منتظر تأیید نیست.')
  if(await ask(num(ids.length)+' خروجی یک‌جا تأیید شود؟'))await change({op:'approveAll',ids})
 })
 btn(act,'دانلود همه در یک بسته',async()=>{
  const ids=shown.filter(j=>j.result).slice(0,200).map(j=>j.id)
  if(!ids.length)return hint('خروجی‌ای در این فهرست نیست.')
  const blob=await post({op:'zip',ids})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='خروجی‌های دفتر.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 })
 const list=add(box,'<div></div>'),draw=feed(list,'هنوز خروجی‌ای با این مشخصات نیست.')
 const more=btn(box,'نمایش بیشتر',()=>{limit+=25;paint()})
 let limit=25,mark='',gmark=''
 const paint=()=>{
  const s=S(),q=find.value.trim()
  const all=s.jobs.filter(j=>['task','summary','outside'].includes(j.kind)&&j.status!=='cancelled')
  const has=(j,k)=>s.files.some(f=>f.job===j.id&&(f.kind===k||k==='voice'&&f.kind==='read'))
  shown=all.filter(j=>(!+who.value||j.staff===+who.value)&&(!+goal.value||s.metas[j.id]?.goal===+goal.value)&&(!q||(j.title+j.result).includes(q))&&
   (!kind.value||(kind.value==='wait'?j.status==='waiting':kind.value==='text'?!s.files.some(f=>f.job===j.id&&f.kind!=='idea'):has(j,kind.value))))
  const g=JSON.stringify(s.goals)
  if(g!==gmark){gmark=g;goalList(goals,s.goals,'هنوز هدفی ندارید. یک هدف بسازید تا کارمندها بدون فرمان شما کار کنند.')}
  const t=[[all.filter(j=>j.status==='waiting').length,'منتظر تأیید شما'],[all.filter(j=>['queued','running'].includes(j.status)).length,'در حال ساخت'],[s.files.filter(f=>f.status==='ready'&&f.kind!=='idea').length,'صدا، کاور و ویدیو'],[s.goals.filter(g=>g.status==='active').length,'هدف فعال'],[s.requests,'درخواست امروز']]
  if(mark!==t.join()){mark=t.join();top.innerHTML=t.map(([n,x])=>'<div><b>'+num(n)+'</b>'+x+'</div>').join('')}
  draw(shown.slice(0,limit));more.hidden=shown.length<=limit
 }
 kind.onchange=who.onchange=goal.onchange=find.oninput=()=>{limit=25;paint()}
 h.refresh(paint);paint()
}
function detail(p,start=0){
 screen(p.name,1)
 const id=p.id,A=()=>worker(id),X=()=>S().extra[id]
 const head=add(box,'<div class="hero" style="--c:'+h.colors[p.color]+'"></div>')
 const actions=row(box)
 btn(actions,'ویرایش مشخصات و مدل',()=>h.wizard(A(),1,id))
 const pause=btn(actions,'',async()=>{
  const stop=!A().paused
  if(await ask(stop?'کارمند متوقف شود؟ کار جاری لغو و صف او نگه داشته می‌شود.':'کارمند به کار برگردد؟'))await change({op:stop?'pause':'resume',id})
 })
 btn(actions,'اخراج',async()=>{if(await ask('کارمند از دفتر خارج و کارهای باز او لغو شوند؟ سابقه باقی می‌ماند.')){await change({op:'fire',id});h.staff()}},'danger')
 const nav=add(box,'<div class="tabs" role="tablist"></div>'),body=add(box,'<div class="tabbody"></div>')
 let live=()=>{},hmark=''
 const save=async(data,msg='ذخیره شد و نسخهٔ قبلی نگه داشته شد.')=>{await change({op:'extra',id,data});hint(msg)}
 const keyed=(key,fn)=>{let old;return()=>{const k=JSON.stringify(key());if(k!==old){old=k;fn()}}}
 const jobs=k=>S().jobs.filter(j=>j.staff===id&&k.includes(j.kind))
 const views=[
 ()=>{ // نمای کلی
  section(body,'آخرین کارهای او');const latest=feed(add(body,'<div></div>'),'هنوز کاری تحویل نداده است.')
  const tiles=add(body,'<div class="tiles"></div>')
  if(X().special.length||X().traits.length){section(body,'شخصیت و تخصص');const c=add(body,'<div class="chips still"></div>');for(const t of [...X().traits,...X().special])add(c,'<span>'+esc(t)+'</span>')}
  section(body,'کارهای آمادهٔ این متخصص')
  const g=add(body,'<div class="cards"></div>')
  for(const [title,text,clock,make] of C().ready[A().room]||[]){
   const el=add(g,'<article><b>'+esc(title)+'</b></article>');para(el,text)
   const bar=row(el)
   btn(bar,'همین حالا',async()=>{await change({op:'task',staff:id,title,body:text});tab(2)},'primary')
   btn(bar,'هر روز '+clock.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]),async()=>{await change({op:'timer',id,title,body:text,clock,weekday:-1});hint('هر روز سر ساعت خودش انجام می‌دهد.')})
   btn(bar,'هدف خودکار',()=>tab(2,{title,body:text,make}))
  }
  section(body,'زمان‌بندی‌های او');const timers=add(body,'<div></div>')
  section(body,'تازه‌ترین فعالیت');const ev=add(body,'<div></div>')
  const rest=keyed(()=>[S().timers,S().events[0]?.id,A(),S().spent[id],X()],()=>{
   const on=Object.values(X().tools).filter(Boolean).length
   tiles.innerHTML=[[num(A().used)+' از '+num(A().cap),'سهم امروز'],[num(on)+' از '+num(Object.keys(X().tools).length),'ابزار روشن'],[num(S().lessons.filter(l=>l.staff===id).length),'حافظه'],[num(S().knows.filter(k=>[0,id].includes(k.staff)).length),'منبع دانش'],[num(S().spent[id]?.[0]||0),'توکن امروز'],[X().handoff?esc(name(X().handoff)):'خود شما','گیرندهٔ خروجی']].map(([a,b])=>'<div><b>'+a+'</b>'+b+'</div>').join('')
   timers.replaceChildren()
   const mine=S().timers.filter(t=>t.staff===id);if(!mine.length)para(timers,'زمان‌بندی ندارد.')
   for(const t of mine){const r=add(timers,'<article></article>');para(r,t.title+' · ساعت '+t.clock+(t.weekday<0?' هر روز':' هفتگی')+(t.paused?' · متوقف':''));const b=row(r);btn(b,t.paused?'ادامه':'توقف',()=>change({op:'toggleTimer',id:t.id}));btn(b,'حذف',async()=>{if(await ask('زمان‌بندی حذف شود؟'))await change({op:'deleteTimer',id:t.id})},'danger')}
   events(ev,6)
  })
  live=()=>{rest();latest(jobs(['task','part','summary','outside']).filter(j=>j.status!=='cancelled').slice(0,3))}
 },
 ()=>{ // گفتگو
  para(body,'با او حرف بزنید. می‌توانید بگویید «هر روز ساعت ۸ درسم بده» یا «این را به یاد بسپار»؛ خودش ثبت می‌کند.')
  const text=field(body,'پیام','',3000,true);text.placeholder='اطلاعات شخصی وارد نکنید.'
  const send=btn(body,'ارسال پیام',async()=>{await change({op:'chat',staff:id,body:text.value});text.value=''},'primary')
  text.onkeydown=e=>{if(e.key==='Enter'&&e.ctrlKey)send.click()}
  const log=add(body,'<div class="talk"></div>')
  live=keyed(()=>[jobs(['chat']),S().files.filter(f=>f.staff===id),A().paused],()=>{
   log.replaceChildren();send.disabled=!!A().paused
   for(const j of jobs(['chat']).slice(0,30)){
    const el=add(log,'<article></article>');para(el,j.body,'me')
    if(j.result){para(el,j.result,'result').dir='auto';if(j.titles)para(el,'از: '+j.titles,'sub')}
    else para(el,j.error||stages[j.status]+'…','warn')
    for(const f of S().files.filter(f=>f.job===j.id))player(el,f)
    const b=add(el,'<div class="line small"></div>')
    if(j.result&&X().tools.voice)btn(b,'بخوان',()=>change({op:'make',id:j.id,kind:'read'}))
    if(j.result)btn(b,'کپی',async()=>{try{await navigator.clipboard.writeText(j.result);hint('کپی شد.')}catch{hint('متن را انتخاب و کپی کنید.')}})
    if(['error','cancelled'].includes(j.status))btn(b,'تلاش دوباره',()=>change({op:'retry',id:j.id}))
   }
  })
 },
 seed=>{ // وظایف
  section(body,'هدف‌های خودکار او');const gl=add(body,'<div></div>'),fa=add(body,'<div></div>')
  if(seed)goalForm(fa,id,seed,()=>tab(2)).scrollIntoView({block:'center'})
  else btn(fa,'＋ هدف تازه: خودش کار کند تا تمام شود',()=>{fa.replaceChildren();goalForm(fa,id,{},()=>tab(2))})
  section(body,'یک کار تکی')
  const title=field(body,'عنوان کار'),text=field(body,'شرح کار','',3000,true)
  btn(body,'ثبت کار',async()=>{await change({op:'task',staff:id,title:title.value,body:text.value});title.value=text.value=''},'primary')
  section(body,'کارهای او');const draw=feed(add(body,'<div></div>'),'هنوز کاری ندارد.')
  const gkey=keyed(()=>S().goals.filter(g=>g.staff===id),()=>goalList(gl,S().goals.filter(g=>g.staff===id),'هدف خودکاری ندارد.'))
  live=()=>{gkey();draw(jobs(['task','part','summary','outside']).slice(0,40))}
 },
 ()=>{ // هویت
  const traits=chips(body,'شخصیت',C().traits,X().traits,8)
  const special=chips(body,'تخصص‌ها',[],X().special,12)
  section(body,'صدای او')
  const line=row(body),voice=select(line,'گوینده',Object.entries(C().voices),X().voice),rate=select(line,'سرعت حرف زدن',[[-20,'خیلی آرام'],[-10,'آرام'],[0,'معمولی'],[10,'تند'],[20,'خیلی تند']],X().rate)
  btn(line,'شنیدن نمونه',async()=>{const r=await change({op:'sample',voice:voice.value});new Audio('/media/'+r.name).play()})
  para(body,'متن صدا برای ساخت به سرویس رایگان صدای مایکروسافت فرستاده می‌شود.','sub')
  btn(body,'ذخیرهٔ شخصیت و صدا',()=>save({traits,special,voice:voice.value,rate:+rate.value}),'primary')
  para(body,'نام، سمت، لحن، چهره، رنگ و اتاق از دکمهٔ «ویرایش مشخصات» بالای همین صفحه عوض می‌شود.','sub')
 },
 ()=>{ // دستورالعمل
  para(body,'هر قانون ویژه‌ای که همیشه باید رعایت کند. مثال: هر روز ۱۵ دقیقه به من آموزش بده، از ساده شروع کن، آخر هر درس سه سؤال بپرس.')
  const g=field(body,'دستورالعمل ویژه',X().guide,4000,true);g.style.minHeight='230px'
  const left=para(body,'','sub'),count=()=>left.textContent=num(g.value.length)+' از '+num(4000)+' نویسه';g.oninput=count;count()
  btn(body,'ذخیرهٔ دستورالعمل',()=>save({guide:g.value}),'primary')
  section(body,'وظیفه‌های پایه');para(body,A().rules,'result');section(body,'شکل خروجی');para(body,A().output,'result')
 },
 ()=>{ // ابزارها
  const about={data:'یادداشت‌های مغز مشترک و تحویل‌های همکارها را می‌بیند · کم‌خطر',web:'سایت، خبر، جستجوهای داغ و پیشنهادهای یوتیوب را می‌خواند · فقط خواندن',write:'توانایی پایهٔ او، همیشه روشن',cover:'از متن، کاور عمودی فارسی می‌سازد · روی همین کامپیوتر',voice:'متن را با صدای خودش می‌خواند · رایگان',music:'موسیقی آرام و بدون حق نشر زیر ویدیو',video:'ویدیوی عمودی با گوینده، زیرنویس و نوار پیشرفت · چند دقیقه زمان می‌برد'}
  for(const [k,t] of Object.entries(C().tools)){
   if(k==='write'){add(body,'<div class="switch"><div><b>'+t+'</b><div class="sub">'+about[k]+'</div></div><span class="passed">روشن</span></div>');continue}
   if(S().locked?.includes(k)){const e=add(body,'<div class="switch"><div><b>🔒 '+t+'</b><div class="sub">'+about[k]+'</div></div></div>');btn(e,'چرا؟',()=>dispatchEvent(new Event('account')));continue}
   toggle(body,t,about[k],X().tools[k],v=>change({op:'extra',id,data:{tools:{[k]:v}}}))
  }
  para(body,'انتشار، ارسال پیام و خرید در هیچ ابزاری نیست؛ آخرین تأیید همیشه با شماست.','sub')
 },
 ()=>{ // مهارت و دانش
  section(body,'مهارت‌ها');const sk=add(body,'<div class="chips"></div>')
  section(body,'دانش دائمی');para(body,'کتاب، فایل، پیوند یا ویدیو بدهید. هنگام کار، بخش مربوط را خودش پیدا می‌کند و به آن تکیه می‌کند.')
  const scope=select(body,'چه کسی یاد بگیرد؟',[[id,'فقط '+A().name],[0,'همهٔ دفتر']],id)
  const bar=row(body),pick=add(bar,'<input type="file" hidden accept=".pdf,.docx,.txt,.md,.csv,.json,.srt,.mp4,.mov,.mkv,.webm,.mp3,.m4a,.ogg,.wav">')
  const up=btn(bar,'انتخاب کتاب، فایل یا ویدیو',()=>pick.click(),'primary')
  const wait=para(body,'','warn')
  pick.onchange=async()=>{
   const f=pick.files[0];if(!f)return
   up.disabled=true;wait.textContent='در حال خواندن «'+f.name+'»… برای ویدیو چند دقیقه طول می‌کشد.'
   try{
    const r=await fetch('/upload',{method:'POST',headers:{'X-Daftar':'1','X-Name':encodeURIComponent(f.name),'X-Staff':scope.value},body:f})
    if(!r.ok)throw Error(await r.text())
    await h.sync(true);hint('یاد گرفت: '+f.name)
   }catch(e){hint(e.message==='Failed to fetch'?'فرستادن فایل قطع شد. حجم فایل را بررسی کنید.':e.message)}finally{up.disabled=false;wait.textContent='';pick.value=''}
  }
  const l2=row(body),url=field(l2,'نشانی یک صفحه یا ویدیوی یوتیوب','',600);url.dir='ltr'
  btn(l2,'بخوان و یاد بگیر',async()=>{await change({op:'link',id:+scope.value,url:url.value});url.value='';hint('یاد گرفت.')})
  const nt=field(body,'یا یک یادداشت بنویسید: عنوان','',120),nb=field(body,'متن یادداشت','',16000,true)
  btn(body,'افزودن یادداشت به دانش',async()=>{await change({op:'know',id:+scope.value,title:nt.value,body:nb.value});nt.value=nb.value=''})
  para(body,'گفتار ویدیو و بخش‌های مربوط کتاب برای پردازش به موتور فرستاده می‌شود؛ فایل خصوصی ندهید.','sub')
  const list=add(body,'<div></div>')
  live=keyed(()=>[S().knows,S().skills.length,A().skills],()=>{
   sk.replaceChildren()
   for(const s of S().skills){const on=A().skills.includes(s.id),b=btn(sk,s.name,async()=>{
     const a=A(),skills=on?a.skills.filter(i=>i!==s.id):[...a.skills,s.id];if(skills.length>6)return hint('حداکثر ۶ مهارت.')
     const profile=Object.fromEntries(['name','role','tone','rules','output','room','look','color','cap','model'].map(k=>[k,a[k]]));await change({op:'edit',id,profile:{...profile,skills}})
    },on?'active':'');b.title=s.rule}
   list.replaceChildren()
   for(const k of S().knows.filter(k=>[0,id].includes(k.staff))){const el=add(list,'<article></article>');add(el,'<div class="line"><b>'+esc(k.title)+'</b><span class="sub">'+esc(k.kind)+' · '+num(Math.round(k.size/1000)||1)+' هزار نویسه · '+(k.staff?'فقط او':'همهٔ دفتر')+'</span></div>');btn(row(el),'فراموش کند',async()=>{if(await ask('این منبع از دانش حذف شود؟'))await change({op:'deleteKnow',id:k.id})},'danger')}
  })
 },
 ()=>{ // حافظه
  const l=row(body),kind=select(l,'نوع',C().memory.map(k=>[k,k]),'ترجیح'),scope=select(l,'برای',[[id,'فقط او'],[0,'همهٔ دفتر']],id)
  const text=field(body,'چه چیزی را به یاد بسپارد؟','',240,true)
  btn(body,'به خاطر بسپار',async()=>{await change({op:'remember',id:+scope.value,kind:kind.value,body:text.value});text.value=''},'primary')
  const list=add(body,'<div></div>')
  live=keyed(()=>S().lessons,()=>{
   list.replaceChildren()
   for(const [t,who] of [['حافظهٔ '+A().name,id],['حافظهٔ مشترک دفتر',0]]){
    section(list,t);const mine=S().lessons.filter(x=>x.staff===who)
    if(!mine.length)para(list,'هنوز چیزی نیست. از اصلاح‌های شما و گفتگوی همکارها هم خودش یاد می‌گیرد.')
    for(const x of mine){const el=add(list,'<article></article>');para(el,x.body);para(el,x.kind+' · از '+(x.source==='کاربر'?'شما':x.source),'sub');btn(row(el),'فراموش کن',()=>change({op:'forget',id:x.id}),'danger')}
   }
  })
 },
 ()=>{ // مدل و بودجه
  const model=select(body,'مدل',C().models.map(m=>[m,modelName(m)]),A().model)
  const cap=field(body,'سقف روزانهٔ کار و پیام',A().cap);cap.type='number';cap.min=1;cap.max=100
  const label=add(body,'<label>خلاقیت: <b></b></label>'),heat=add(label,'<input type="range" min="0" max="10" step="1" style="direction:ltr">');heat.value=X().heat
  const tell=()=>label.querySelector('b').textContent=num(+heat.value)+' از ۱۰ · '+(heat.value<3?'دقیق و قابل پیش‌بینی':heat.value<7?'متعادل':'آزاد و غیرمنتظره');heat.oninput=tell;tell()
  const hand=select(body,'خروجی را بعد از تأیید به چه کسی بدهد؟',[[0,'هیچ‌کس، مستقیم به من'],...members().filter(([k])=>k!==id)],X().handoff)
  btn(body,'ذخیره',async()=>{
   if(!cap.checkValidity()||cap.value==='')return hint('سقف باید بین ۱ تا ۱۰۰ باشد.')
   const a=A();if(a.model!==model.value||a.cap!==+cap.value){const profile=Object.fromEntries(['name','role','tone','rules','output','room','look','color','skills'].map(k=>[k,a[k]]));await change({op:'edit',id,profile:{...profile,model:model.value,cap:+cap.value}})}
   await save({heat:+heat.value,handoff:+hand.value})
  },'primary')
  toggle(body,'بازبین خودکار','یک مدل دیگر هر کار را نمره می‌دهد؛ اگر ضعیف باشد یک بار خودش اصلاح می‌کند',X().critic,v=>change({op:'extra',id,data:{critic:v}}))
  toggle(body,'حافظهٔ بلندمدت','درس‌ها و سلیقهٔ شما را در کارهای بعدی به یاد می‌آورد',X().memory,v=>change({op:'extra',id,data:{memory:v}}))
  section(body,'مصرف');const use=add(body,'<div class="tiles"></div>')
  live=keyed(()=>[S().spent[id],A().used],()=>{const [a,b]=S().spent[id]||[0,0];use.innerHTML=[[num(A().used),'کار امروز'],[num(a),'توکن امروز'],[num(b),'توکن از ابتدا']].map(([x,y])=>'<div><b>'+x+'</b>'+y+'</div>').join('')})
 },
 ()=>{ // تاریخچه
  section(body,'خروجی‌ها');btn(body,'دیدن همهٔ خروجی‌های او',()=>outputs({staff:id}))
  section(body,'نسخه‌های تنظیمات');const v=add(body,'<div></div>');section(body,'فعالیت‌ها');const ev=add(body,'<div></div>')
  live=keyed(()=>[S().versions,S().events[0]?.id],()=>{
   v.replaceChildren();const mine=S().versions.filter(x=>x.staff===id)
   if(!mine.length)para(v,'هنوز تغییری ثبت نشده است.')
   for(const x of mine){const el=add(v,'<article></article>');para(el,'نسخهٔ '+num(x.version)+' · '+x.label+' · '+when(x.ts));btn(row(el),'بازگشت به این نسخه',async()=>{if(await ask('تنظیمات او به این نسخه برگردد؟'))await change({op:'restore',id:x.id})})}
   events(ev,60)
  })
 }]
 function events(el,n){
  el.replaceChildren();const list=S().events.filter(e=>e.staff===id).slice(0,n)
  if(!list.length)para(el,'هنوز فعالیتی ثبت نشده است.')
  for(const e of list)add(el,'<div class="event"><span>'+esc(e.text)+'</span><time>'+when(e.ts)+'</time></div>')
 }
 const tabs=TABS.map((t,i)=>{const b=btn(nav,t,()=>tab(i));b.role='tab';return b})
 function tab(i,arg){
  tabs.forEach((b,k)=>{b.classList.toggle('active',k===i);b.ariaSelected=k===i});tabs[i].scrollIntoView({block:'nearest',inline:'center'})
  live=()=>{};body.replaceChildren();views[i](arg);live()
 }
 h.refresh(()=>{
  const a=A();if(!a)return
  const k=JSON.stringify([a.name,a.role,a.status,a.tone,X().version,a.paused])
  if(k!==hmark){hmark=k
   head.innerHTML='<b class="avatar">'+esc(a.name.slice(0,1))+'</b><div><strong>'+esc(a.name)+'</strong><p>'+esc(a.role)+'</p><span class="sub">'+esc(a.tone)+'</span></div><span class="state">'+esc(h.status(a))+'<br>نسخهٔ '+num(X().version)+'</span>'
   pause.textContent=a.paused?'ادامهٔ کار':'توقف کارمند'}
  live()
 })
 tab(start)
}
return {detail,outputs,works,piece,feed}
}
