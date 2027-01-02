import {layout} from '../../../src/station/tide/layout.js'
import {buildings} from '../../../src/station/tide/native.js'
import {createHunt} from '../../../src/station/tide/hunt.js'
const L=layout(12),{O}=L
console.log('Structures', JSON.stringify(L.structures.map(([name,x,z])=>[name,x,z,...buildings[name].slice(0,2)])))
const boxes=L.structures.map(([name,x,z])=>({name,x,z,w:buildings[name][0],d:buildings[name][1]}))
for(const [kind,x,z] of [[7,-20,0],[8,20,5]]){
 let tested=0,clipped=0,water=0,first=null,firstWater=null
 for(let dx=-8;dx<=8;dx+=.5)for(let dz=-8;dz<=8;dz+=.5){
  if(Math.hypot(dx,dz)>8.7)continue
  const p={x:x+dx,y:z+dz},q={x:p.x+O,z:p.y+O};L.col(q,.4);if(Math.hypot(q.x-O-p.x,q.z-O-p.y)>1e-5)continue
  const h=createHunt({kind,x,z,flag:'test',fx(){},notify(){},hurt(){return 'ok'},save(){}})
  let clip=false,wet=false;tested++
  for(let j=0;j<20*60;j++){
   h.step(1/60,p,false);const e=h.s.e
   const b=boxes.find(b=>Math.abs(e.x-b.x)<b.w-.05&&Math.abs(e.y-b.z)<b.d-.05)
   if(b){if(!clip)clipped++;clip=true;first??={p,frame:j,phase:h.s.phase,e:{...e},building:b}}
   if(L.distance(e.x,e.y)>.45){if(!wet)water++;wet=true;firstWater??={p,frame:j,phase:h.s.phase,e:{...e},distance:L.distance(e.x,e.y)}}
  }
 }
 console.log(JSON.stringify({kind,tested,clipped,water,first,firstWater}))
}
