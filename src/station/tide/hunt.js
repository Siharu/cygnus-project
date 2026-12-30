// The telegraph and hit tests share these exact planar shapes. No contact damage.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),pt=(x,y)=>({x,y})
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const strikeSpec=[
 ['Borrowed hands',1.48,1.34,[.69],1.68],
 ['Six witnesses',1.35,2.1,[.24,.50,.78],1.74],
 ['The narrowing',1.56,2.62,[.36,.81],2.12],
 ['The last transmission',1.51,3.26,[.18,.49,.81],2.39]
]
export const modes=[6,7,8,9]
export function hazardAt(shape,p){
 const d=dist(shape.at,p)
 return shape.ring?Math.abs(d-shape.r)<.53:d<=shape.r
}
export function createHunt({kind,x,z,flag,fx,notify,hurt,save}){
 const boss=kind===9,home=pt(x,z),startHP=boss?5:3
 const s={kind,i:kind,e:{...home},home,flag,boss}
 function reset(done=false){
  Object.assign(s,{phase:done?'gone':'sleep',hp:done?0:startHP,form:boss?0:1,age:0,t:0,round:0,flashE:0,active:1,
   e:{...home},height:0,preview:false,mark:home,p:home,aim:0,moveId:0,endTime:2.7,finalPose:0,beats:[],hazards:[],pin:0,breaks:0,locked:false,backbone:Array.from({length:48},(_,i)=>pt(x-i*.085,z+i*.041)),trio:[],target:null})
 }
 reset()
 function phase(name){s.phase=name;s.age=0}
 function toward(p,v){
  let d=dist(s.e,p)||.01
  s.e.x+=(p.x-s.e.x)*Math.min(1,v/d);s.e.y+=(p.y-s.e.y)*Math.min(1,v/d)
 }
 function drop(){
  s.target={...s.p};s.hazards=[];s.pin=0;phase('recover')
  // Come down next to the player on the same reachable patch of ground.
  s.target.y-=1.15
  notify(boss?'The red scarf. Cut it now.':'Exposed. Strike now.')
 }
 function wind(){
  phase('wind')
  s.mark={...s.p};s.aim=Math.atan2(s.p.y-s.e.y,s.p.x-s.e.x)
  s.moveId=s.round%3
  const spec=boss?(s.form===0?['Afterimage',1.05,.94,[.48],1.62]:strikeSpec[s.form-1]):
    kind===7?[['Crosscut',.9,1.34,[.32,.81],1.43],['Slipknot',1.13,1.17,[.68],1.62],['Backbite',1,1.67,[.32,.8],1.57]][s.moveId]:
    [['Reverberation',1.27,1.78,[.42,.72],1],['Snare',1.14,1.42,[.67],1.7],['Three bells',1.16,2.1,[.26,.48,.76],1.56]][s.moveId]
  ;[s.name,s.tel,s.active,s.beats,s.radius]=spec
  const sign=s.round%2?-1:1,side=3.05*sign
  s.trio=[{...s.mark},pt(s.mark.x+side,s.mark.y-.45),pt(s.mark.x-side,s.mark.y+.6)]
  if(boss&&s.form===3)s.trio[1]=pt(s.mark.x+side,s.mark.y)
  if(boss&&s.form===4)s.trio[2]={...s.mark}
  if(kind===7)s.trio[1]=pt(s.mark.x+1.8*sign,s.mark.y-1.7)
  const rings=kind===8&&s.moveId===0
  s.hazards=s.beats.map((beat,j)=>({beat,at:rings?{...s.e}:s.trio[j],r:rings?[2.13,4.67][j]:s.radius,ring:rings,fired:false}))
  s.start={...s.e}
  fx(kind===8?2:boss?s.form+3:0)
 }
 function step(dt,p,evading=false){
  if(s.phase==='gone'||dt<=0)return
  s.p=p;s.t+=dt;s.age+=dt;s.flashE=Math.max(0,s.flashE-dt)
  if(s.phase==='unmake'){s.height+=dt*(boss?1.7:.49);if(s.age>s.endTime)phase('gone');return}
  if(kind===7){
   // Sample by distance. The spine follows the head even at a variable frame rate.
   const b=s.backbone
   b[0]={...s.e}
   for(let j=1;j<b.length;j++){
    const u=b[j-1],v=b[j],r=dist(u,v)
    if(r>.107){v.x=u.x+(v.x-u.x)*.107/r;v.y=u.y+(v.y-u.y)*.107/r}
   }
  }
  const far=dist(p,home)
  if(s.phase==='sleep'){
   if(far>(boss?14:8.7))return
   phase('pursuit');fx(1);notify(boss?'010  /  Afterimage':'Drifter: What the hell was that?')
  }else if(far>(boss?20:13)){reset();return}
  if(s.phase==='pursuit'){
   if(boss&&s.form===0&&s.age<1.15)s.e.x=home.x-clamp(p.x-home.x,-5,5)
   else if(dist(s.e,p)>(boss&&s.form>1?6.5:2.6))toward(p,dt*(kind===7?5.7:3.4))
   if(s.age>(boss?1.6:.98)&&dist(s.e,p)<(boss?10:6))wind()
  }else if(s.phase==='wind'){
   if(s.age>=s.tel)phase('strike')
  }else if(s.phase==='strike'){
   const q=s.age/s.active
   if(kind===7||boss&&!s.form)toward(s.trio[q>.54&&kind===7?1:0],dt*14)
   if(boss&&s.form===4&&q>.51&&!s.locked){
    s.trio[2]={...p};s.hazards[2].at=s.trio[2];s.locked=true
   }
   for(const h of s.hazards)if(!h.fired&&q>=h.beat){
    h.fired=true;fx(boss?10:2)
    if(!evading&&hazardAt(h,p)){
     const grab=boss&&s.form===1||!boss&&s.moveId===1
     if(grab){phase('held');s.pin=1.85;s.breaks=0;s.hazards=[];notify('Caught — strike twice to break free.');return}
     if(hurt()==='down'){reset();return}
    }
   }
   if(q>=1)drop()
  }else if(s.phase==='held'){
   if((s.pin-=dt)<=0){if(hurt()==='down'){reset();return}drop()}
  }else if(s.phase==='recover'){
   if(s.age<.48)toward(s.target,dt*35)
   if(s.age>2.85){s.round++;s.locked=false;phase('pursuit')}
  }
  s.height=boss&&s.form?([0,1.65,2.48,4.6,8.3][s.form])*clamp(s.phase==='recover'?1-s.age*2.3:s.phase==='pursuit'?s.age:1,.22,1):0
 }
 function cut(p,dir,reach){
  if(s.phase==='held'){
   if(++s.breaks>=2)drop()
   return true
  }
  if(s.phase!=='recover'||s.age<.28||dist(s.e,p)>reach+.43)return false
  if((s.e.x-p.x)*dir.x+(s.e.y-p.y)*dir.y<-.24&&dist(s.e,p)>1.32)return false
  s.flashE=.26;s.finalPose=s.age;s.hp--;s.locked=false;s.round++;fx(9)
  if(!s.hp){
   phase('unmake');save(s.flag);fx(8)
   notify(boss?'One scarf on the ground. I’m still wearing mine.':'It came apart. The pieces went up.')
  }else{
   if(boss){s.form++;notify('010  /  '+strikeSpec[s.form-1][0])}
   phase('pursuit')
  }
  return true
 }
 return {s,reset,step,cut}
}
