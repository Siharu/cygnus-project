import {landmarks,furnishings,fixtures,buildings} from './native.js'
// Each shore has a loop with a channel down the centre and three crossovers.
// Chapter 1 ends at the north checkpoint. Story flags from later previews
// cannot grant access. Change this release gate only when the chapter ships.
export const FINAL_AREA_OPEN=false
export const isTide=m=>m===12||m===13
export const origin=id=>id===12?11000:12000
import {planPort} from './low_water_plan.js'
export function layout(id){
 const a=id===12,O=origin(id),open=FINAL_AREA_OPEN,locked=!a&&!open
 const paths=a?[
 [[0,48],[0,33],[-7,25],[-19,16],[-20,-4],[-12,-19],[0,-30],[0,-48]],
 [[0,33],[14,26],[22,13],[18,-5],[19,-19],[0,-30]],
 [[-20,-4],[-7,0],[7,0],[18,-5]],[[14,26],[24,32],[32,32]],[[-12,-19],[-27,-22],[-33,-31]]
 ]:[
 [[0,48],[0,29],[-15,22],[-24,10],[-20,-8],[0,-21],[0,-47]],
 [[0,29],[19,22],[25,4],[18,-10],[0,-21]],
 [[-24,10],[-7,10],[0,3],[9,5],[25,4]],[[18,-10],[29,-16],[31,-29]], [[-20,-8],[-30,-18],[-31,-27]]
 ]
 const zones=a?[[0,31,9],[-20,0,10],[20,5,11],[0,-31,11],[31,32,6],[-32,-30,6]]:[[0,29,9],[-23,10,9],[24,4,9],[0,-29,17],[29,-28,7],[-31,-27,7]]
 const nodes=a?[
  [-32,-31,'North gauge','The glass is dry. The float is still rising.','tideGauge'],
  [32,32,'Listen to the cable','Four clicks. Then my breath, a moment before I take it.','tideWire'],
  [18,-16,'Read the ferry board','Last departure struck out. Underneath, someone wrote “Wait for the second sunset.”','tideFerry']
 ]:[
  [-31,-27,'Align the west receiver','A quiet room. A chair scraping back.','tideWest'],
  [31,-28,'Align the east receiver','That same chair, from the other side of the room.','tideEast'],
  [0,3,'Open the service log','The entry for today is in my handwriting. I left the date blank.','tideLog']
 ]
 if(locked){
  paths[0].splice(-2,2,[0,-10.6])
  paths[1].splice(-1,1,[0,-10.6])
  zones.splice(3,1)
 }
 const segments=paths.flatMap(path=>path.slice(1).map(([u,v],i)=>{
  const [x,z]=path[i],dx=u-x,dz=v-z;return {x,z,dx,dz,inv:1/(dx*dx+dz*dz)}
 }))
 function distance(x,z){
  let d=Infinity
  for(const s of segments){
   const u=Math.max(0,Math.min(1,((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv))
   d=Math.min(d,(x-s.x-u*s.dx)**2+(z-s.z-u*s.dz)**2)
  }
  let v=Math.sqrt(d)-(a?3.42:4.15)
  for(const [u,w,r] of zones)v=Math.min(v,Math.sqrt((x-u)**2+(z-w)**2)-r)
  return locked?Math.max(v,17.1-Math.hypot(x,z+30)):v
 }
 const bounds={x0:O-40,x1:O+40,z0:O-51,z1:O+51}
 const spawn={x:O,z:O+45},spawnEnd={x:O,z:O-(locked?10:44)}
 const structures=landmarks(id,open),props=furnishings(id,nodes,open)
 if(a)planPort(structures,props,segments,zones)
 const solid=structures.map(([name,x,z])=>[x,z,...buildings[name].slice(0,2)])
 for(const [name,x,z] of props){
  const r=fixtures[name][3]
  if(r)solid.push(name==='lw_bench'?[x,z,.35,1.02]:[x,z,r,name==='bench_wood_se'?.9:r])
 }
 // The native terminal canopy has two physical support posts. The centre remains open.
 if(a){const [,x,z]=structures.find(q=>q[0]==='bld_ruined_building');for(const dx of [-2.3,2.3])solid.push([x+dx,z+5.72,.075,.075]);}
 function col(p,r=.4){
  let x=p.x-O,z=p.z-O
  if(!Number.isFinite(x+z)||Math.abs(x)>55||Math.abs(z)>65){Object.assign(p,spawn);return}
  for(let i=0;i<5;i++){
   for(const [cx,cz,w,h] of solid){
    const a=x-cx,b=z-cz,dx=w+r-Math.abs(a),dz=h+r-Math.abs(b)
    if(dx>0&&dz>0){if(dx<dz)x+=Math.sign(a||1)*dx;else z+=Math.sign(b||1)*dz}
   }
   const d=distance(x,z)+r
   if(d<.0001)break
   const dx=distance(x+.01,z)-distance(x-.01,z),dz=distance(x,z+.01)-distance(x,z-.01)
   const h=Math.hypot(dx,dz)||1
   x-=dx/h*(d+.005);z-=dz/h*(d+.005)
  }
  if(distance(x,z)>0){Object.assign(p,spawn);return}
  if(a)z=Math.max(-50,Math.min(50,z))
  p.x=O+x;p.z=O+z
 }
 // Old review saves could start anywhere in the former arena.
 function resume(p){
  if(locked&&Math.hypot(p.x-O,p.z-O+30)<17.5)Object.assign(p,spawnEnd)
  col(p)
 }
 return {id,O,locked,port:a,resume,structures,props,paths,segments,zones,nodes,distance,col,bounds,spawn,spawnEnd}
}
