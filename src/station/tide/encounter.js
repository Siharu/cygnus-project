import {isoFacing,isoRotation} from './native.js'
import {puppet,readRig} from './creatures.js'
import {createHunt,modes} from './hunt.js'
export async function encounters(T,group,L,api,read,image){
 const {id,O}=L,boss=id===13
 if(L.locked)return {list:[],active:false,held:false,style:0,reset(){},update(){},swing(){return null}}
 const kinds=boss?[9,10]:[7,8]
 const rigs=await Promise.all(kinds.map(async k=>puppet(T,await readRig(k,read),k)))
 const cast=Object.fromEntries(kinds.map((k,j)=>[k,rigs[j]]))
 for(const rig of rigs){group.add(rig.root);rig.root.visible=false}
 let double
 if(boss){
  const tex=new T.Texture(image);tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true
  tex.repeat.set(1/8,1)
  double=new T.Mesh(new T.PlaneGeometry(64*2.215/96,100*2.215/96),new T.MeshBasicMaterial({map:tex,alphaTest:.36,side:T.DoubleSide,color:0xa5bac3}))
  double.quaternion.copy(isoRotation(T));group.add(double)
 }
 const list=(boss?[[9,0,-30,'tideWitness']]:[[7,-20,0,'tideSpine'],[8,20,5,'tideBell']]).map(([kind,x,z,flag])=>{
  const hunt=createHunt({kind,x,z,flag,fx:api.fx,hurt:api.hurt,save:api.save,notify:api.notify})
  function circle(inner,outer,hex,alpha){
   const m=new T.Mesh(new T.RingGeometry(inner,outer,48),new T.MeshBasicMaterial({color:hex,transparent:true,opacity:alpha,depthWrite:false,side:T.DoubleSide}))
   // Keep thin boundaries legible even where a reed or limb crosses the ring.
   if(inner>0){m.material.depthTest=false;m.renderOrder=6}
   m.rotation.x=-Math.PI/2;group.add(m);m.visible=false;return m
  }
  const warnings=Array.from({length:3},()=>[circle(.94,1,0xffb578,1),circle(0,1,0xeb492a,.22)])
  const cut=circle(.88,1,0xffd780,.95),shadow=circle(0,1,0x08030f,.33)
  const ribbon=new T.Mesh(new T.PlaneGeometry(.26,1,1,16),new T.MeshBasicMaterial({color:0xf22430,side:T.DoubleSide}))
  group.add(ribbon)
  function draw(){
   const {s}=hunt
   const shown=s.phase!=='gone'&&s.phase!=='sleep'
   let style=boss?modes[s.form-1]||0:0
   const kindNow=boss&&s.form===4?10:kind
   for(const pair of boss?[9,10]:[kind])cast[pair].root.visible=shown&&pair===kindNow&&(!boss||!!s.form)
   if(double){
    double.visible=shown&&!s.form
    double.position.set(s.e.x,44*2.215/96,s.e.y)
    double.material.map.offset.x=isoFacing(s.p.x-s.e.x,s.p.y-s.e.y)/8
   }
   const rig=cast[kindNow]
   if(rig.root.visible){
    const scale=boss?[1,.89,1.32,1.78,2.05][s.form]:kind===7?.96:.86
    rig.update(s,scale,style)
    if(boss){
     const t=Math.min(1,s.age/.92),rise=t*t*(3-2*t)
     const v=s.phase==='recover'?Math.max(.38,1-s.age*1.2):s.phase==='pursuit'?.29+.71*rise:s.phase==='unmake'?.38:1
     rig.root.scale.multiplyScalar(v)
    }
   }
   cut.visible=shown&&s.phase==='recover'&&s.age>=.28
   cut.position.set(s.e.x,.115,s.e.y)
   shadow.visible=shown&&s.phase!=='unmake'
   shadow.position.set(s.e.x,.061,s.e.y);shadow.scale.set(.68,.47,1);shadow.material.opacity=.33/(1+Math.max(0,s.height))
   ribbon.visible=shown&&boss&&s.form>0&&s.phase!=='unmake'
   if(ribbon.visible){
    ribbon.rotation.y=Math.PI/4;ribbon.position.set(s.e.x+.32,.16,s.e.y+.32)
    const a=ribbon.geometry.attributes.position
    for(let j=0;j<=16;j++)for(let f=0;f<=1;f++){
     const v=j/16
     a.setXYZ(j*2+f,(f-.5)*.26+.37*Math.sin(s.t*4+v*6)*v,(1-v)*(1.2+s.height),v*.63)
    }
    a.needsUpdate=true;ribbon.frustumCulled=false
   }
   warnings.forEach(([edge,disk],j)=>{
    const h=s.hazards[j]
    // Redout locks the third target during the strike. Never show a false target.
    const waiting=boss&&s.form===4&&j===2&&!s.locked
    edge.visible=disk.visible=shown&&!!h&&!h.fired&&!waiting
    if(!edge.visible)return
    edge.position.set(h.at.x,.117+j*.005,h.at.y);disk.position.copy(edge.position)
    edge.scale.setScalar(h.r+(h.ring?.53:0))
    disk.visible=!h.ring;disk.scale.setScalar(h.r)
    edge.material.opacity=.76+.24*Math.sin(s.t*14+j);disk.material.opacity=.2+.085*Math.sin(s.t*9)
    if(h.ring){disk.visible=true;disk.geometry=ringGeometry[j];disk.scale.setScalar(1)}
   })
  }
  const ringGeometry=[2.13,4.67,1].map(r=>new T.RingGeometry(r-.53,r+.53,48))
  const discs=warnings.map(m=>m[1].geometry)
  return {...hunt,draw:()=>{warnings.forEach((a,j)=>a[1].geometry=discs[j]);draw()}}
 })
 function reset(){for(const h of list){h.reset(!!api.flags()[h.s.flag]);h.draw()}}
 reset()
 return {list,reset,
  get active(){return list.some(h=>!['sleep','gone','unmake'].includes(h.s.phase))},
  get held(){return list.some(h=>h.s.phase==='held')},
  get style(){const s=list[0].s;return boss&&s.phase!=='gone'&&s.phase!=='sleep'?modes[s.form-1]||0:0},
  update(P,dt,evading){
   const flags=api.flags()
   if(!api.allowed()||boss&&!(flags.tideEast&&flags.tideWest))return
   for(const h of list){
    let time=Math.min(.24,dt)
    while(time>.00001){
     const d=Math.min(1/60,time)
     h.step(d,{x:P.x-O,y:P.z-O},evading)
     time-=d
    }
    h.draw()
   }
  },
  swing({P,spec,hasCrowbar}){
   const p={x:P.x-O,y:P.z-O},reach=hasCrowbar?spec?.reachCrowbar||3:spec?.reachBare||2.15
   const h=list.find(q=>q.cut(p,{x:P.hx||0,y:P.hz||0},reach))
   return h?{hit:true,shake:.07,hitStop:.045,point:{x:h.s.e.x+O,y:1,z:h.s.e.y+O}}:null
  }
 }
}
