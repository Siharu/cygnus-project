import {buildings,fixtures} from '../tide/native.js'
import {ISLAND_ORIGIN,ISLAND_HALF,ISLAND_SPAN,ISLAND_BOUNDS,ISLAND_OUTER_PATHS,ISLAND_OUTER_LOBES,ISLAND_OUTER_SIGHTS,ISLAND_RESERVED_APPROACHES,ISLAND_VISTAS,islandElevation,indexIslandSolids} from './island_expansion.js'
export const isDrift=id=>Number.isInteger(id)&&id>=14&&id<=23
export const crossing={
 16:{label:'Follow the tracks to East Siding',x:143,z:9.5,back:[139,9.5]},
 14:{label:'Take the tender to the empty ship',x:2.7,z:156,back:[0,152]}
}
export function generator(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
const {abs,min,max,sqrt,sin,cos,hypot}=Math
export function layout(id){
 if(id!==16&&id!==17)throw Error('Invalid city excursion')
 const isle=id===17,O=isle?ISLAND_ORIGIN:17000,rng=generator(1834+id-4)
 const paths=isle?[
  [[0,110],[0,92],[-9,78],[-15,61],[-36,50],[-49,31],[-45,6],[-34,-13],[-13,-31],[0,-48],[0,-77],[6,-98]],
  [[-15,61],[13,60],[38,44],[51,25],[52,4],[38,-16],[16,-29],[-13,-31]],
  [[-45,6],[-21,4],[-6,12],[11,6],[28,6],[52,4]],
  [[-34,-13],[-62,-30],[-76,-45],[-76,-65],[-52,-76],[-32,-68],[0,-48]],
  [[38,-16],[59,-37],[72,-63],[49,-78],[28,-69],[0,-48]],
  [[-49,31],[-70,27],[-84,11]],[[51,25],[78,34],[90,19]]
 ]:[
  [[-74,0],[-53,0],[-29,0],[0,0],[31,0],[55,0],[73,0]],
  [[-53,0],[-42,-18],[-25,-29],[-8,-24],[0,0]],
  [[-29,0],[-22,20],[-3,28],[19,28],[31,0]],
  [[31,0],[36,-18],[54,-28],[65,-13],[55,0]]
 ]
 const makeSegments=rows=>rows.flatMap(p=>p.slice(1).map(([u,v],i)=>{
  const [x,z]=p[i],dx=u-x,dz=v-z;return {x,z,dx,dz,inv:1/(dx*dx+dz*dz)}
 }))
 const originalPaths=paths.slice(),originalSegments=makeSegments(originalPaths)
 if(isle)paths.push(...ISLAND_OUTER_PATHS)
 const segments=isle?makeSegments(paths):originalSegments
 function roadAlong(rows,x,z){
  let q=1e8
  for(const s of rows){
   const k=max(0,min(1,((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv))
   q=min(q,(x-s.x-s.dx*k)**2+(z-s.z-s.dz*k)**2)
  }
  return sqrt(q)
 }
 const road=(x,z)=>roadAlong(segments,x,z)
 const legacyRoad=(x,z)=>roadAlong(originalSegments,x,z)
 // A single signed coastline is shared by walking, wetness, marks and water.
 function coast(x,z,r,expanded){
  const ellipse=(u,v,w,h)=>(sqrt(((x-u)/w)**2+((z-v)/h)**2)-1)*min(w,h)
  const chips=1.7*sin(.25*x+.13*z)+1.2*sin(.31*z-.14*x)+.5*cos(.67*x+.24*z)
  if(!isle){
   let shore=min(ellipse(-47,0,36,18),ellipse(-23,-17,28,22),ellipse(45,-8,36,23),ellipse(5,25,24,12),ellipse(52,-24,17,12))
   return min(r-3.7,max(shore,-ellipse(-20,-13,10,6),-ellipse(45,-12,9,5))+chips)
  }
  let shore=min(ellipse(-9,9,75,86),ellipse(-49,-50,53,46),ellipse(42,-48,54,49),
   ellipse(2,-84,31,30),ellipse(-8,87,21,23),ellipse(73,19,27,31),ellipse(-75,9,21,33))
  if(expanded)for(const [u,v,w,h] of ISLAND_OUTER_LOBES)shore=min(shore,ellipse(u,v,w,h))
  const hollow=min(ellipse(-6,37,26,14),ellipse(4,-13,19,11),ellipse(-49,-48,19,15),
    ellipse(38,-50,19,12),ellipse(0,-76,15,14),ellipse(-74,-10,21,9),ellipse(80,-14,23,12))
  return min(r-3.35,max(shore,-hollow)+chips*1.8)
 }
 const distance=(x,z,r=road(x,z))=>coast(x,z,r,true)
 const legacyDistance=(x,z,r=legacyRoad(x,z))=>coast(x,z,r,false)
 const elevation=(x,z,shore=distance(x,z))=>isle?islandElevation(x,z,shore,legacyDistance(x,z)):0
 const structures=isle?[]:[['bld_checkpoint_booth',-62,-8],['bld_maintenance_depot',-22,-35],['bld_water_tower',-4,20],['bld_utility_shed',52,-34],['bld_ruined_building',65,8]]
 const props=isle?[]:[['crate_stack',-54,-5],['barrel_metal_rust',-52,-5],['bench_wood_se',-28,-3],['pallet',-27,-4],['crate_stack',31,-4],['crate_stack',30,-6],['bench_wood_se',69,3],
 ...[-69,-51,-33,-15,4,22,39,56,72].map(x=>['street_lamp',x,-2.85])]
 const nodes=isle?[
  [-9,78,'Read the brass tag','The tide line is above my head. This was nailed here from a boat.','glassArrival'],
  [-84,11,'Touch the split stone','It feels like sun-warmed glass. Even the side facing away from the sun.','glassWest'],
  [90,19,'Examine the crystal fan','Tiny air bubbles. They all point towards the middle of the island.','glassEast'],
  [-76,-65,'Look into the hanging rock','A shoal of fish, suspended in the stone. One has a hook through its lip.','glassFish'],
  [72,-63,'Examine the violet shelf','There’s a boot print under this layer. Same sole as mine.','glassPrint'],
  [0,-48,'Listen at the fault','The sound changes every time I turn my head.','glassFault'],
  [6,-98,'Look beyond the crown','More peaks out at sea. This whole island might be the tip of something.','glassCrown']
 ]:[
  [-53,0,'Check the timetable','One train east at 06:10. Every date on the board is a Sunday.','railBoard'],
  [-25,-29,'Close the north breaker','One lamp on the switch panel just lit up.','railNorth'],
  [-3,28,'Close the pump breaker','The pump is turning. The water in the channel hasn’t moved.','railSouth'],
  [54,-28,'Read the freight manifest','Fifty-eight crates of optical glass. No sender. The pier number has been scratched out.','railManifest'],
  [73,0,'Operate the end signal','Two open circuits. The diagram shows a depot north of the tracks and a pump to the south.','railSignal']
 ]
 if(!isle)for(const [x,z,,,key] of nodes)props.push([key==='railBoard'||key==='railManifest'?'whiteboard':'transmitter_cabinet',x,z-1.4])
 const decor=[],solid=[]
 for(const [key,x,z] of structures)solid.push([x,z,...buildings[key].slice(0,2)])
 for(const [key,x,z] of props){let r=fixtures[key][3];if(r)solid.push([x,z,r,r])}
 function add(key,x,z,h,rx=0,rz=rx,c=.06,mirror=false){
  decor.push([key,x,z,h,c,.5,1,0,mirror])
  if(rx)solid.push([x,z,rx,rz])
 }
 if(isle){
  add('signal',3,110,4.2,.45)
  for(const [x,z] of nodes)add('shard',x-1.5,z-1.6,3.7,.88)
  const sights=[
   ['arch',-7,89,13],['turq',7,87,9],['violet',-17,73,8],
   ['needle',-23,51,19],['arch',-51,16,20],['cairn',-88,6,17],['turq',-79,6,12],
   ['tilt',-64,-34,16],['cairn',-80,-72,23],['violet',-66,-69,11],
   ['arch',-7,-54,17],['turq',7,-55,13],['needle',-9,-91,26],['violet',14,-100,23],
   ['turq',1,-104,19],['tilt',-3,0,19],['turq',11,-3,10],['cairn',31,35,17],
   ['needle',61,33,17],['turq',81,12,20],['violet',91,10,12],['arch',64,-69,22],['violet',76,-71,16],
   ['tilt',38,-26,21],['cairn',-56,42,17],['turq',-35,39,13]
  ]
  for(const [k,x,z,h] of sights)add(k,x,z,h,h*.16,h*.13)
  // Preserve the legacy random draw sequence and old collidable footprints.
  // The expansion itself adds no new collision on old dry land.
  for(let i=0;i<1950;i++){
   const x=rng()*204-102,z=rng()*224-112,r=legacyRoad(x,z)
   if(r<5.45||legacyDistance(x,z,r)>-.45||solid.some(([u,v,w,h])=>abs(u-x)<w+3&&abs(v-z)<h+3))continue
   const crystal=sin(x*.124)+cos(z*.113)>.18,sz=2+7*rng()**2
   const key=crystal?(x*z>0?'turq':'violet'):rng()<.5?'needle':'tilt',mirror=rng()<.5
   add(key,x,z,sz,sz*.16,sz*.16,.08,mirror)
  }
  for(let p of originalPaths)for(let [x,z] of p)add('shard',x+2.35,z-.45,1.55,.33)
  // New geology stays outside previously walkable ground. The large
  // silhouettes are deliberately concentrated at authored scenic turnouts.
  const reserved=(x,z,pad)=>ISLAND_RESERVED_APPROACHES.some(a=>hypot(x-a.x,z-a.z)<3.5+pad)
  const clear=(x,z,rx,rz)=>legacyDistance(x,z)>max(rx,rz)+.55&&distance(x,z)<-max(rx,rz)-.25&&
   road(x,z)>max(rx,rz)+1.9&&!reserved(x,z,max(rx,rz))&&
   !solid.some(([u,v,w,h])=>abs(u-x)<w+rx+.85&&abs(v-z)<h+rz+.85)
  for(const [k,x,z,h] of ISLAND_OUTER_SIGHTS){
   const rx=h*.18,rz=h*.13
   let at=clear(x,z,rx,rz)?[x,z]:null
   // Fit the recovered silhouette to the actual coast/footprint. Some of
   // the original preview placements straddled water or the trail centre.
   for(let r=1;!at&&r<=15;r++)for(let i=0;!at&&i<24;i++){
    const a=i*Math.PI/12,px=x+r*cos(a),pz=z+r*sin(a)
    if(clear(px,pz,rx,rz))at=[px,pz]
   }
   if(at)add(k,...at,h,rx,rz,.065)
  }
  const outerR=generator(71642)
  for(let i=0;i<3550;i++){
   const x=outerR()*344-172,z=outerR()*350-178,r=road(x,z)
   if(r<5.45||legacyDistance(x,z)<2||distance(x,z,r)>-1||reserved(x,z,1))continue
   const crystal=sin(x*.124)+cos(z*.113)>.18,sz=2+7*outerR()**2,rx=sz*.16
   if(!clear(x,z,rx,rx)||solid.some(([u,v,w,h])=>abs(u-x)<w+2.3&&abs(v-z)<h+2.3))continue
   const key=outerR()<.15?(x<0?'spindle':'husk'):crystal?(x*z>0?'turq':'violet'):outerR()<.5?'needle':'tilt'
   add(key,x,z,sz,rx,rx,.08,outerR()<.5)
  }
  // New path-edge cairns are not obstacles, and never overwrite a legacy
  // landmark or one of the reserved cave approaches.
  for(let p of ISLAND_OUTER_PATHS)for(let [x,z] of p)
   if(legacyDistance(x+2.35,z-.45)>1&&!reserved(x+2.35,z-.45,.5)&&distance(x+2.35,z-.45)<-.3)
    add('shard',x+2.35,z-.45,1.55,0)
  // Keep legacy art entries byte-identical; new pier is an added approach landmark.
  add('pier',3.6,104.3,5.4,0)

 }else{
  for(const x of [-46,-34,-21,24,36])add('coach',x,-5.9,8.05,5.4,1.45,.19)
  for(const [x,z] of [[-59,4],[-11,4],[16,-5],[61,-4]])add('gantry',x,z,10.6,.62,.62,.04)
  for(const x of [-67,-5,72])add('signal',x,2.7,4.6,.35)
  add('turq',68,-6,4,1.1)
 }
 const entry=isle?[0,110]:[-74,0],start=isle?[0,106]:[-70,0]
 const spawn={x:O+start[0],z:O+start[1]},half=isle?ISLAND_HALF:88
 const bounds=isle?ISLAND_BOUNDS:{x0:O-half,x1:O+half,z0:O-half,z1:O+half}
 const nearby=indexIslandSolids(solid)
 function col(p,r=.4){
  let x=p.x-O,z=p.z-O
  if(!Number.isFinite(x+z)||max(abs(x),abs(z))>half+2){Object.assign(p,spawn);return}
  for(let k=0;k<5;k++){
   for(const [u,v,w,h] of nearby(x,z,r)){
    const a=x-u,b=z-v,X=w+r-abs(a),Z=h+r-abs(b)
    if(X>0&&Z>0){if(X<Z)x+=Math.sign(a||1)*X;else z+=Math.sign(b||1)*Z}
   }
   let q=distance(x,z)+r
   if(q<=.0001)break
   let dx=distance(x+.03,z)-distance(x-.03,z),dz=distance(x,z+.03)-distance(x,z-.03),len=hypot(dx,dz)||1
   x-=dx/len*(q+.01);z-=dz/len*(q+.01)
  }
  if(distance(x,z)>0){Object.assign(p,spawn);return}
  p.x=x+O;p.z=z+O
 }
 return {id,O,isle,span:isle?ISLAND_SPAN:200,...(isle?{legacyDistance,elevation,vistas:ISLAND_VISTAS,reservedApproaches:ISLAND_RESERVED_APPROACHES,resolution:352}:{}),paths,segments,structures,props,solid,decor,entry,start,nodes,spawn,bounds,road,distance,col,resume:p=>col(p),look:{amb:[0,0,0],fogT:[0,0,0]}}
}
