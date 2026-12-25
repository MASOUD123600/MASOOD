import * as T from './three.mjs'
const PHONE=document.documentElement.hasAttribute('data-phone')
const Q=Math.SQRT1_2, S=.455, C=Math.sqrt(1-S*S), pi=Math.PI
export const uv=(x,y,z)=>[(x-z)*Q,(x+z)*Q*S-y*C]
const coords=[[-10,-10],[0,-10],[10,-10],[10,0],[10,10],[0,10],[-10,10],[-10,0]]
const colors=['#62acff','#ffc14e','#fc74ce','#a78aff','#37d6ca','#ff697b','#54db97','#ff954d']
export const rooms=coords.map(([x,z],i)=>({x,z,c:colors[i]}))
const seats=[[1.43,-1.56],[-1.62,1.42],[1.43,1.42],[-1.62,-1.56]]
const ink='#192137',gold='#ffd276',ice='#a5faff'
const tint=(c,n)=>new T.Color(c).multiplyScalar(n)
export function office(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,500)
 camera.position.set(Q*C*220,S*220,Q*C*220);camera.lookAt(0,0,0)
 const sun=new T.DirectionalLight(0xfff4ea,2.1);sun.position.set(4,10,6)
 scene.add(sun,new T.HemisphereLight(0xf5f9ff,0xa7abdf,1.8))
 const box=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,...(PHONE?[28,20]:[12,8])),cyl=new T.CylinderGeometry(.5,.5,1,PHONE?40:24)
 const solid=new T.MeshLambertMaterial(),bright=new T.MeshBasicMaterial()
 const batches=new Map(),tmp=new T.Object3D(),color=new T.Color()
 let dynamic=false,district=''
 const city=new T.Group();scene.add(city)
 function shape(g,c,x,y,z,w,h,d,ry=0,rz=0,lit=false,rx=0){
  const key=g.id+':'+lit+':'+dynamic+district
  let m=batches.get(key)
  if(!m){
   m=new T.InstancedMesh(g,lit?bright:solid,district==="blocks"?12000:dynamic?1050:2200)
   m.count=0;m.frustumCulled=false;m.userData.live=dynamic
   if(dynamic)m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   m.userData.zone=district;(district?city:scene).add(m);batches.set(key,m)
  }
  tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix()
  m.setMatrixAt(m.count,tmp.matrix);m.setColorAt(m.count++,color.set(c))
 }
 const B=(...a)=>shape(box,...a),O=(...a)=>shape(ball,...a),D=(...a)=>shape(cyl,...a)
 const neon=(c,x,y,z,w,h,d,a=0)=>B(c,x,y,z,w,h,d,a,0,true)
 const tex=document.createElement('canvas');tex.width=tex.height=128
 const ctx=tex.getContext('2d'),f=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [t,a] of [[0,1],[.12,.7],[.38,.26],[1,0]])f.addColorStop(t,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=f;ctx.fillRect(0,0,128,128)
 const glowMap=new T.CanvasTexture(tex)
 function glow(c,x,y,z,size,opacity){
  const s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:c,depthWrite:false,blending:T.AdditiveBlending,opacity}))
  s.position.set(x,y,z);s.scale.setScalar(size);scene.add(s);return s
 }
 function plant(x,z){
  D('#eee1cc',x,.26,z,.55,.51,.55);D('#534240',x,.53,z,.48,.05,.48)
  for(let i=0;i<7;i++){
   let a=i*2.4
   O(['#1c9467','#43c886','#81e695'][i%3],x+.21*Math.cos(a),.83+i*.04,z-.21*Math.sin(a),.28,.92,.3,a,-.74+i*.09)
  }
 }
 function desk(x,z,c,boss=false){
  const w=boss?3.5:2.26
  B(tint(c,.22),x,.025,z-.23,w+.3,.04,2.15)
  for(const s of [-1,1])for(const k of [-1,1])B(ink,x+s*(w/2-.16),.43,z+.18+k*.4,.095,.86,.095)
  B(boss?'#563d30':'#ebe0cd',x,.88,z+.18,w,.14,1.1)
  neon(c,x,.85,z+.737,w,.046,.024)
  neon('#22395c',x,1.53,z+.469,1.14,.66,.012)
  B(ink,x,1.16,z+.47,.12,.43,.13)
  B('#101626',x,1.53,z+.52,1.26,.79,.09)
  neon('#314465',x,1.53,z+.571,1.14,.66,.012)
  for(let i=0;i<4;i++)neon(i%2?c:'#cee6ff',x-.15+i*.045,1.72-i*.124,z+.584,.58-i*.07,.04,.016)
  B('#495872',x,.97,z-.18,.83,.056,.25)
  D(c,x+.85,1.075,z+.04,.2,.26,.2)
  D('#141926',x,.12,z-.76,.77,.1,.77);D(ink,x,.39,z-.76,.12,.49,.12)
  B('#303b58',x,.63,z-.76,.9,.16,.78)
  B(ink,x,1.03,z-1.11,.88,.92,.17)
  B(c,x,1.42,z-1.11,.9,.07,.18)
 }
 function base(x,z,c,w=7.35){
  B('#10172a',x,-.35,z,w+.08,.45,w+.08)
  neon(c,x,-.18,z,w+.05,.13,w+.05)
  B(tint(c,.39),x,-.08,z,w,.16,w)
  for(let i=-1;i<=1;i++){
   B(tint(c,.49),x+i*w/4,.005,z,.017,.009,w)
   B(tint(c,.49),x,.005,z+i*w/4,w,.009,.017)
  }
  let p=w/2-.07
  for(const [a,b,l,d] of [[x-p,z,.14,w],[x,z-p,w,.14]]){
   B(tint(c,.2),a,1.06,b,l,2.12,d)
   neon(c,a,2.14,b,l,.07,d)
   neon(tint(c,.6),a,.17,b,l+.03,.045,d+.03)
  }
 }
 function wall(x,z,c){
  B(ink,x-3.49,1.33,z-.45,.11,1.21,2.34)
  for(let j=0;j<7;j++){
   let h=.17+(j*5%7)*.105
   neon(j%3?c:'#faf5de',x-3.42,.84+h/2,z-1.31+j*.28,.025,h,.16)
  }
  B('#443140',x+.6,1.2,z-3.36,2.65,.09,.46)
  for(let j=0;j<8;j++){
   let h=.32+j%3*.1
   B([gold,'#e3f2ff',c,'#ff746d'][j%4],x-.42+j*.2,1.26+h/2,z-3.36,.16,h,.28)
  }
  plant(x+3.03,z-2.81);plant(x-3.03,z+2.86)
  D(ink,x-3,1.05,z-3,.07,2.1,.07)
  shape(ball,'#fff6dd',x-3,2.17,z-3,.43,.4,.43,0,0,true)
  glow('#ffe4a8',x-3,2.2,z-3,2.3,.77)
 }
 const rays=[]
 for(const {x,z,c} of rooms){
  base(x,z,c);wall(x,z,c)
  for(const [a,b] of seats)desk(x+a,z+b,c)
  const len=Math.hypot(x,z),ang=Math.atan2(x,z)
  B('#293550',x/2,-.25,z/2,1.5,.18,len,ang)
  for(const side of [-.67,.67])neon(tint(c,.35),x/2+side*Math.cos(ang),-.145,z/2-side*Math.sin(ang),.034,.025,len,ang)
  const path=new T.QuadraticBezierCurve3(new T.Vector3(0,1.5,0),new T.Vector3(.29*x,2.6,.29*z),new T.Vector3(.65*x,.18,.65*z))
  const line=new T.Line(new T.BufferGeometry().setFromPoints(path.getPoints(24)),new T.LineBasicMaterial({color:c,transparent:true,opacity:.58}))
  scene.add(line);rays.push({path,c,line})
 }
 // گذرگاه مربع پیرامون مرکز
 for(let k of [-5,5]){
  B('#313e58',k,-.19,0,1.25,.12,11.25)
  B('#313e58',0,-.19,k,10,.12,1.25)
 }
 B('#34394c',14.75,-.18,-2,2.4,.15,1.22)
 B('#34394c',-2,-.18,14.75,1.22,.15,2.4)
 for(let s of [-.57,.57]){
  neon(gold,14.75,-.1,-2+s,2.4,.03,.035)
  neon('#53cfbf',-2+s,-.1,14.75,.035,.03,2.4)
 }
 base(19,-2,gold,6.35);desk(18,-2.95,gold,true);desk(20.25,-.48,gold)
 plant(21.45,-4.36);plant(16.55,.46)
 base(-2,19,'#53cfbf',6.35)
 B('#258981',-2,.49,17.46,4.35,.8,1.46);B('#216765',-2,1.02,16.8,4.4,1.41,.4)
 for(let i of [-1,1]){
  B('#4db5aa',i*2-2,.83,17.48,.46,.88,1.52)
  B('#66d4bc',i*.86-2,.92,17.53,1.66,.25,1.12)
  B(i<0?gold:'#f8e5ce',i*1.3-2,1.32,17.21,.69,.65,.25,0,.2)
 }
 B('#574335',-4.55,.56,19.1,1.12,1.12,1.5)
 B(ink,-4.55,1.67,19.1,1,1.1,1.35)
 B('#cbab80',-4.44,2.1,19.1,1.09,.34,1.45)
 neon(ice,-3.88,2.11,19.1,.03,.12,.43)
 D('#fff',-3.98,1.35,19.1,.35,.4,.35)
 D('#212034',-2,.42,19.58,1.35,.82,1.35);D('#cf9661',-2,.88,19.58,2,.14,2)
 D('#ffecce',-1.65,1.1,19.63,.32,.31,.32);plant(-4.51,21.35);plant(.42,16.6)
 for(let i=0;i<3;i++){
  const w=7.1-i*1.35
  D('#192742',0,i*.19-.13,0,w,.27,w)
  shape(cyl,i==1?gold:ice,0,i*.19-.03,0,w+.03,.046,w+.03,0,0,true)
 }
 function ring(r,y,col,tilt=0){
  const obj=new T.Mesh(new T.TorusGeometry(r,.037,5,72),new T.MeshBasicMaterial({color:col}))
  obj.position.y=y;obj.rotation.x=pi/2+tilt;scene.add(obj);return obj
 }
 ring(1.95,.4,ice);ring(1.67,.4,'#47aaf6');ring(1.54,1.67,gold,.48);ring(1.48,1.67,ice,-.65)
 const brain=new T.Mesh(new T.IcosahedronGeometry(1.07,1),new T.MeshBasicMaterial({color:ice,wireframe:true}))
 brain.position.y=1.77;scene.add(brain)
 const aura=glow('#39d9ff',0,1.7,0,7,.85)
 glow('#d4ffff',0,1.8,0,3.8,1)
 for(let i=0;i<28;i++){
  const a=i*2.4,h=1-i/14,r=Math.sqrt(1-h*h)
  shape(ball,i%3?ice:gold,Math.cos(a)*r,1.77+h,Math.sin(a)*r,.145,.145,.145,0,0,true)
 }
 for(const k of [-5,5,15]){
  B('#222e45',0,-.32,k,30,.19,1.57)
  B('#222e45',k,-.32,0,1.57,.19,30)
 }
 B('#222e45',5,-.32,18,1.6,.19,6.2)
 B('#222e45',3,-.32,18.55,4,.19,1.6)
 let lastSignal=0,lastEvent=0,flash=0
 function events(signals,people){
  for(const s of signals){
   if(s.ts<lastSignal||s.ts===lastSignal&&s.id<=lastEvent)continue
   lastSignal=s.ts;lastEvent=s.id
   if(!s.title){flash=performance.now()+2400;continue}
   const src=people.find(p=>p.id===s.src),dst=people.find(p=>p.id===s.dst)
   if(src&&dst)(src.outbox??=[]).push({dst,title:s.title})
  }
 }
 function corridor(p){
  if(p.manager)return [[18,-3.64],[19.9,-3.64],[19.9,-1.7],[21.5,-1.7],[21.5,5],[5,5]]
  const {x,z}=rooms[p.room],[a,b]=seats[p.seat]
  const lane=x<0?-5:5
  return [[x+a,z+b-.69],[x,z+b-.69],[x,z+5],[lane,z+5],[lane,5],[5,5]]
 }
 const halo=new T.TorusGeometry(.86,.053,PHONE?8:4,PHONE?56:24)
 const seen=new Set(),pending=[]
 let meeting
 function receive(m){
  if(m&&m.id!=null&&!seen.has(m.id)&&m.lines?.length){
   seen.add(m.id);pending.push(m)
  }
 }
 function converse(t,people){
  const idle=p=>people.includes(p)&&['ready','rest'].includes(p.status)
  if(!meeting&&pending.length&&!people.some(p=>p.visit)){
   const m=pending[0],pair=[m.a,m.b].map(id=>people.find(p=>p.id===id))
   if(!pair.every(idle)){pending.shift();return}
   if(pair.some(p=>p.delivery||p.outbox?.length))return
   pending.shift()
   meeting={m,pair}
   for(const p of pair)p.meeting=true
  }
  if(!meeting)return
  const {m,pair}=meeting,[a,b]=pair
  function finish(){
   for(const p of pair){
    p.meeting=false;p.speech='';p.face=null
    if(p.visit){
     const d=p.visit
     d.path=[...d.path.slice(0,d.i).reverse()]
     d.i=0;d.back=true
    }
   }
   meeting=null
  }
  if(!pair.every(idle))return finish()
  if(!meeting.started){
   if(pair.some(p=>p.progress||p.delivery))return
   meeting.started=true
   for(const p of pair){
    const path=corridor(p)
    if(m.place==='rest')path.push([5,15],[5,21], [p===a?-2.8:-.8,21])
    else if(p===a)path.push(...corridor(b).slice(1,-1).reverse())
    else path.splice(1)
    p.visit={path,i:1,x:path[0][0],z:path[0][1]}
   }
  }
  if(!pair.every(p=>p.visit.i===p.visit.path.length))return
  meeting.start??=t
  const line=m.lines[Math.floor((t-meeting.start)/4.5)]
  if(!line)return finish()
  for(const p of pair){
   const q=p===a?b:a
   p.face=Math.atan2(q.visit.x-p.visit.x,q.visit.z-p.visit.z)
   p.speech=p.id===line.who?line.text:''
  }
 }
 dynamic=true

 function person(p,t){
  const {x,z}=rooms[p.room],c=colors[p.color??p.room], [dx,dz]=seats[p.seat]
  let walk=p.status==='walk',talk=p.status==='chat',rest=p.status==='rest',sit=!walk&&!talk
  let X=x+dx,Z=z+dz-.69,a=0,y=0
  if(p.personal){
   const lane=x<0?-5:5
   const slot=p.slot??0
   const endX=slot<2?-2.8+slot*1.6:slot<5?-3.6+(slot-2)*1.8:1-((slot-5)%7)*1.75
   const endZ=slot<2?17.67:slot<5?21.28:23+Math.floor((slot-5)/7)*1.8
   const path=[...corridor(p),[5,15],[5,18.29]]
   if(p.outbox?.length||p.delivery||p.meeting||p.visit)rest=false
   if(slot<2)path.push([endX,18.29])
   else path.push([5,endZ])
   path.push([endX,endZ])
   const step=Math.min(.09,Math.max(0,t-(p.lastTime??t)))*4.6
   p.lastTime=t
   const limit=path.length-1
   let f=p.progress??(rest?limit:0),remaining=step
   const dir=rest?1:-1
   while(remaining>0&&(rest?f<limit:f>0)){
    const index=rest?Math.floor(f):Math.ceil(f)-1
    const [u,v]=path[index],[l,m]=path[index+1]
    const len=Math.hypot(l-u,m-v),next=rest?index+1:index
    if(len*Math.abs(next-f)<=remaining){remaining-=len*Math.abs(next-f);f=next}
    else{f+=dir*remaining/len;remaining=0}
   }
   p.progress=f
   const j=Math.min(limit-1,Math.floor(f)),[u,v]=path[j],[l,m]=path[j+1]
   X=u+(l-u)*(f-j);Z=v+(m-v)*(f-j)
   walk=f>0&&f<limit;sit=!walk&&(f===0||slot<2)
   a=walk?Math.atan2((l-u)*dir,(m-v)*dir):0
   y=walk?.07*Math.abs(Math.sin(t*7)):f===limit&&slot<2?.34:0
   if(!f&&!p.delivery&&!p.meeting&&!p.visit&&p.outbox?.length){
    const {dst,title}=p.outbox.shift()
    const route=[...corridor(p),...corridor(dst).slice(1,-1).reverse()]
    p.delivery={route,title,i:1,x:X,z:Z}
   }
   const d=p.delivery
   if(d){
    const target=d.route[d.i],dx=target[0]-d.x,dz=target[1]-d.z
    const distance=Math.hypot(dx,dz),ratio=distance?Math.min(1,step*2.7/distance):1
    if(!d.until||t>d.until){
     p.bubble=''
     d.x+=dx*ratio;d.z+=dz*ratio
     if(ratio===1){
      if(++d.i===d.route.length){
       if(!d.until){d.until=t+2.6;p.bubble=d.title;d.route.reverse();d.i=1}
       else p.delivery=null
      }
     }
    }
    X=d.x;Z=d.z;sit=false;walk=!p.bubble;a=walk?Math.atan2(dx,dz):1.55;talk=!!p.bubble
   }
   if(p.visit){
    const v=p.visit,next=v.path[v.i]
    sit=false;walk=!!next
    if(next){
     const dx=next[0]-v.x,dz=next[1]-v.z
     const r=Math.min(1,step*2.35/(Math.hypot(dx,dz)||.001))
     v.x+=dx*r;v.z+=dz*r;a=Math.atan2(dx,dz)
     if(r===1)v.i++
    }else if(v.back)p.visit=null
    else{a=p.face??0;talk=!!p.speech}
    X=v.x;Z=v.z
   }
   if(f===limit&&slot>=5)B('#243950',X,-.15,Z,1.77,.25,1.82)
  }
  if(walk&&!p.personal){
   const u=(t*1.35+p.id*2.35)%40,k=Math.floor(u/10),l=u%10-5
   X=[l,5,-l,-5][k];Z=[-5,l,5,-l][k];a=[pi/2,0,-pi/2,pi][k];y=-.12+Math.abs(Math.sin(t*5))*.09
  }
  if(rest&&!p.personal){X=-2.65;Z=17.67;y=.34;a=.32}
  if(talk&&!p.personal){X=x-1.8;Z=z+3.04;a=2.76+Math.sin(t*2)*.12}
  if(walk||talk)D('#202237',X,y+.02,Z,.93,.025,.79)
  p.x=X;p.z=Z;p.head=3.12+y
  const ca=Math.cos(a),sa=Math.sin(a)
  const active=p.status==="work"
  const radius=active?1.12+.09*Math.sin(t*4):1
  shape(halo,active?"#6affae":c,X,.11,Z,radius,radius,1,0,0,true,pi/2)
  function part(col,u,v,w,l,h,d,rz=0){
   O(col,X+1.18*(ca*u+sa*w),y+1.18*v,Z+1.18*(-sa*u+ca*w),l*1.18,h*1.18,d*1.18,a,rz)
  }
  const bob=.025*Math.sin(t*2+p.id),skin=['#ffce99','#ffdeb9','#cd865f','#f6ae7d'][p.id%4],hair=['#3c2532','#24213a','#ae522b','#402746','#633727'][p.id%5]
  for(let i of [-1,1]){
   const step=walk?i*Math.sin(t*5)*.32:0
   part(ink,i*.2,sit?.53:.42,sit?.32:step/2,.32,sit?.46:.76,.35)
   part('#f3f5ff',i*.2,sit?.32:.13,sit?.47:step,.35,.23,.49)
   part(c,i*.49,1.08,-step,.33,.62,.34,i*.34)
   const tap=p.status==='work'?.115*Math.sin(13*t+i):0
   part(skin,i*.43,talk&&i>0?1.57+.12*Math.sin(4*t):1.11+tap,sit?.54:.27-step,.3,.31,.32)
  }
  if(rest&&!walk&&!p.visit){
   const cx=X+.6*ca+.62*sa,cz=Z-.6*sa+.62*ca
   D('#fff1cd',cx,y+1.46,cz,.4,.43,.4)
   D('#6c3727',cx,y+1.68,cz,.34,.02,.34)
   for(let j=0;j<3;j++){
    const f=(t*.65+j/3)%1
    O('#e6f4ff',cx+.08*Math.sin(7*f+t),y+1.74+.55*f,cz,.09*(1-f),.14,.07)
   }
  }
  part(c,0,1.1+bob,0,1.01,1.05,.86)
  part(skin,0,1.95+bob,0,1.31,1.24,1.23)
  part(hair,0,2.24+bob,-.13,1.39,1.02,1.22)
  for(const i of [-1,1]){
   part(ink,i*.24,1.97+bob,.554,.123,.193,.094)
   part('#fff',i*.24+.015,2.01+bob,.598,.045,.059,.03)
   part('#ee8a79',i*.4,1.82+bob,.45,.16,.08,.08)
   part(skin,i*.63,1.95+bob,.01,.17,.28,.21)
  }
  part('#924941',0,1.77+bob,.58,.15,.046,.048)
  if((p.look??p.id%3)===0){
   part(c,0,2.53+bob,0,1.42,.64,1.4);part(c,0,2.39+bob,.55,1.21,.13,.82)
  }else if((p.look??p.id%3)===1){
   part(hair,-.29,2.67+bob,-.22,.63,.66,.64);part(hair,.24,2.43+bob,.33,.91,.46,.54,-.22)
  }else for(let j=-1;j<=1;j++)part(hair,j*.38,2.43+bob,.29,.57,.53,.6)
 }
 const sites=[[-38,-38],[0,-38],[38,-38],[38,0],[38,38],[0,38],[-38,38],[-38,0]]
 let plots=[],built=false,drive=0,previous=0
 function projects(notes){
  const next=notes.filter(n=>String(n.tags).includes('پروژه')).slice(0,8)
  if(next.length!==plots.length)built=false
  plots=next.map((note,i)=>({note,x:sites[i][0],z:sites[i][1],height:[14,21,17,14,9,13,16,19][i],c:colors[i]}))
  return plots
 }
 function build(){
  dynamic=false;district='blocks'
  for(const m of batches.values())if(m.userData.zone===district)m.count=0
  let seed=341
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  const tree=(x,z)=>{
   B('#735248',x,.7,z,.48,2,.48)
   O(rnd()>.5?'#268976':'#26635d',x,2.4,z,2.6,3+rnd()*2,2.6)
  }
  B('#101725',0,-1.7,0,234,1,234)
  B('#24304a',0,-.96,0,46,1,46)
  for(const k of [-98,-74,-50,-26,26,50,74,98])for(let j=-112;j<114;j+=5){
   neon('#9b936f',k,-1.12,j,.16,.03,2)
   neon('#9b936f',j,-1.12,k,2,.03,.16)
  }
  function tower(x,z,h,w,c,i,landmark){
   const base=['#26375a','#344566','#26304c','#354061'][i%4]
   B(base,x,h/2-.45,z,w,h,w)
   B('#131c36',x,h-.28,z,w+.45,.45,w+.45)
   B(base,x,h+.36,z,w*.72,1,w*.72)
   neon(c,x,h-.1,z,w+.53,.16,w+.53)
   for(let y=1;y<h-.8;y+=landmark?1.5:2.4)for(let j=-1;j<=1;j++){
    if(rnd()<.36)continue
    const col=rnd()<.55?c:'#f9ce87'
    neon(col,x+j*w*.28,y,z+w/2+.03,w*.18,.49,.08)
    neon(tint(col,.56),x+w/2+.03,y,z+j*w*.28,.08,.49,w*.18)
   }
   if(!landmark)return
   for(const side of [-1,1])neon(c,x+side*w*.48,h/2,z+w*.51,.21,h,.18)
   for(let j=0;j<=i%4;j++){
    const l=7-j
    B(base,x,h+1+j,z,l,1.3,l)
    neon(c,x,h+1.6+j,z,l+.14,.12,l+.14)
   }
   if(i%2){B(ink,x,h+5,z,.28,5,.28);neon(c,x,h+7.5,z,.48,.48,.48)}
   else D(c,x,h+2.5+i%4,z,3.8,1.65,3.8)
   for(let j=0;j<20;j++){
    const f=.24+j*.037
    neon(c,x*f,1+Math.sin(pi*f)*5,z*f,.16,.16,Math.hypot(x,z)*.033,Math.atan2(x,z))
   }
  }
  const axes=[-110,-86,-62,-38,-14,0,14,38,62,86,110]
  for(const x of axes)for(const z of axes){
   if(Math.abs(x)<20&&Math.abs(z)<20)continue
   const near=Math.max(Math.abs(x),Math.abs(z))<45
   if(near&&(Math.abs(x)===14||Math.abs(z)===14)||!near&&(!x||!z))continue
   const site=plots.find(p=>p.x===x&&p.z===z)
   const park=!site&&(near||rnd()<.15)
   B('#46506a',x,-.94,z,17.8,.74,17.8)
   B(park?'#1e544d':'#26304a',x,-.53,z,15.6,.12,15.6)
   for(const side of [-1,1]){
    B('#192437',x+side*8,1.14,z+8,.24,3.4,.24)
    neon('#ffe9a8',x+side*8,2.92,z+8,.76,.62,.76)
   }
   if(site){
    tower(x,z,site.height,10,site.c,plots.indexOf(site),true)
    tree(x-7,z+5);tree(x+7,z-5)
   }else if(park){
    B('#b6976e',x,-.39,z,15,.09,1.4)
    B('#b6976e',x,-.37,z,1.4,.09,15)
    D('#4b9bca',x,-.21,z,5,.28,5)
    for(let i=0;i<8;i++)tree(x+(i%2?1:-1)*(2+rnd()*5),z+(i%4<2?1:-1)*(2+rnd()*5))
   }else for(const a of [-4,4])for(const b of [-4,4]){
    tower(x+a,z+b,3+rnd()*(x+z>34?9:24),5+rnd()*2,['#6d9fc6','#e6a970','#7d89bc'][Math.floor(rnd()*3)],Math.floor(rnd()*4),false)
   }
  }
  for(const m of batches.values())if(m.userData.zone===district){
   m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true
  }
  built=true;dynamic=true;district=''
 }
 function traffic(t){
  if(!eco)drive+=Math.min(.1,t-previous)
  previous=t;district='cars'
  for(let i=0;i<28;i++){
   const k=[-50,-26,26,50][i%4],s=i%3?1:-1,v=((drive*9+i*31)%176-88)*s
   const x=i%8<4?k+s*1.6:v,z=i%8<4?v:k+s*1.6,a=i%8<4?0:pi/2
   B(colors[i%8],x,-.56,z,1.7,.88,3.6,a)
   B('#486480',x,.05,z,1.42,.61,1.92,a)
   neon('#fff2be',x+Math.sin(a)*s*1.85,-.44,z+Math.cos(a)*s*1.85,1.42,.3,.2,a)
  }
  district=''
 }
 let width,height,scale,u=0,v=-1.52,zoom=1,tu=0,tv=-1.52,tz=1,eco=false,sharp=1.15
 function resize(low,ratio=sharp){
  eco=low;sharp=ratio;width=canvas.clientWidth;height=canvas.clientHeight
  scale=Math.min((width-28)/39,Math.max(100,height-58)/21.5)
  renderer.setPixelRatio(PHONE?Math.min(sharp,Math.max(2,devicePixelRatio)):Math.min(eco?.7:sharp,devicePixelRatio))
  renderer.setSize(width,height,false)
 }
 resize(false)
 function focus(x=0,z=0,k=1,offset=0){
  tz=k;[tu,tv]=uv(x,0,z);tu+=offset/(scale*k);tv-=k===1?1.52:1.16
 }
 function overview(side){
  tz=Math.min(1,Math.max(.35,(width-side-32)/(scale*39)))
  tu=side/(scale*tz*2);tv=-1.52
 }
 // جا دادن چند واحد از صحنه در عرض صفحه
 function fit(x,z,units){tz=width/(units*scale);[tu,tv]=uv(x,0,z);tv-=1.35}
 function magnify(k,x=width/2,y=height/2,now=false){
  const next=T.MathUtils.clamp(k*tz,.22,PHONE?9:5)
  tu+=(x-width/2)*(1/tz-1/next)/scale;tv+=(y-height/2)*(1/tz-1/next)/scale;tz=next
  if(now){zoom=tz;u=tu;v=tv}
 }
 function drag(dx,dy){tu=u-=dx/(scale*zoom);tv=v-=dy/(scale*zoom)}
 function project(x,y,z){
  const [a,b]=uv(x,y,z);return [width/2+(a-u)*scale*zoom,height/2+(b-v)*scale*zoom]
 }
 function render(t,people){
  zoom+=(tz-zoom)*.19;u+=(tu-u)*.19;v+=(tv-v)*.19
  if(Math.abs(tz-zoom)+Math.abs(tu-u)+Math.abs(tv-v)<.001){zoom=tz;u=tu;v=tv}
  const w=width/(scale*zoom),h=height/(scale*zoom)
  Object.assign(camera,{left:u-w/2,right:u+w/2,top:-v+h/2,bottom:-v-h/2});camera.updateProjectionMatrix()
  for(const m of batches.values())if(m.userData.live)m.count=0
  city.visible=zoom<.69
  if(city.visible){if(!built)build();traffic(t)}
  converse(t,people)
  const occupied=new Set(people.filter(p=>p.slot!=null).map(p=>p.slot))
  for(const p of people){
   if(p.personal&&p.status==='rest'&&p.slot==null){
    let n=0;while(occupied.has(n))n++
    p.slot=n;occupied.add(n)
   }
   person(p,t)
   if(p.progress===0&&p.status!=='rest')delete p.slot
  }
  const pulse=1+.09*Math.sin(t*2)
  brain.scale.setScalar(pulse);brain.rotation.y=t*.32;aura.scale.setScalar(7*pulse)
  const reading=performance.now()<flash
  for(const r of rays)r.line.material.opacity=reading?1:.58
  if(reading)aura.scale.setScalar(10*pulse)
  for(const {path,c} of rays)for(let j=0;j<(eco?1:4);j++){
   const {x,y,z}=path.getPoint((t*.34+j/4)%1)
   shape(ball,j?c:'#fff',x,y,z,.2,.2,.2,0,0,true)
  }
  for(const m of batches.values())if(m.userData.live&&m.count){
   for(const attr of [m.instanceMatrix,m.instanceColor]){
    attr.clearUpdateRanges();attr.addUpdateRange(0,m.count*attr.itemSize);attr.needsUpdate=true
   }
  }
  renderer.render(scene,camera)
  return {u,v,w,h,zoom,unit:scale*zoom}
 }
 return {projects,receive,overview,fit,events,resize,focus,drag,magnify,project,render}
}

