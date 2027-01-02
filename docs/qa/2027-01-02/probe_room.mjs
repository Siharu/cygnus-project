import {HUB} from '../../../src/station/interiors_hub_layout.js'
import {FURN} from '../../../src/station/furniture.js'
import {interiorItemColliders,interiorPartitionCollider} from '../../../src/station/interior_collision.js'
import {stationPositionClear} from '../../../src/station/station_collision.js'
let res=[]
for(let [id,R] of Object.entries(HUB.ROOMS)){
 const p=[...(R.items||[]),...(FURN[id]||[])].flatMap(i=>interiorItemColliders(i)),part=(R.partitions||[]).map(w=>interiorPartitionCollider(w)),rows=[...p,...part]
 const violations=[],wall=[],outside=[],touch=[]
 for(let i=0;i<p.length;i++){
  const a=p[i]
  if(Math.abs(a.x)+a.rx>R.irx+.03||Math.abs(a.z)+a.rz>R.irz+.03)outside.push({name:a.name,x:a.x,z:a.z,rx:a.rx,rz:a.rz})
  for(let j=i+1;j<p.length;j++){
   const b=p[j]
   if(a.owner===b.owner||a.overlapGroup&&a.overlapGroup===b.overlapGroup||!a.reviewOverlap||!b.reviewOverlap)continue
   const dx=Math.min(a.x+a.rx,b.x+b.rx)-Math.max(a.x-a.rx,b.x-b.rx),dz=Math.min(a.z+a.rz,b.z+b.rz)-Math.max(a.z-a.rz,b.z-b.rz)
   if(dx>.03&&dz>.03){const ratio=dx*dz/Math.min(4*a.rx*a.rz,4*b.rx*b.rz);violations.push({a:a.name,b:b.name,dx:+dx.toFixed(3),dz:+dz.toFixed(3),ratio:+ratio.toFixed(2),aPos:[a.x,a.z],bPos:[b.x,b.z]})}
  }
  for(let b of part){const dx=Math.min(a.x+a.rx,b.x+b.rx)-Math.max(a.x-a.rx,b.x-b.rx),dz=Math.min(a.z+a.rz,b.z+b.rz)-Math.max(a.z-a.rz,b.z-b.rz);if(dx>.03&&dz>.03)wall.push({a:a.name,x:a.x,z:a.z,dx:+dx.toFixed(3),dz:+dz.toFixed(3),wallPos:[b.x,b.z]})}
 }
 let [x,z]=R.spawn||[0,0]
 let legal=stationPositionClear(x,z,.4,rows,[],-R.irx,R.irx,-R.irz,R.irz)
 res.push({id,n:p.length,partitions:part.length,violations,wall,outside,spawnLegal:legal})
}
console.log(JSON.stringify(res,null,2))
