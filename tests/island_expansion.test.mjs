import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as T from '../lib/three-r187/build/three.module.js'
import {layout} from '../src/station/drift/layout.js'
import {buildDrift} from '../src/station/drift/build.js'
import {surface} from '../src/station/tide/banks.js'
import {ISLAND_BOUNDS,ISLAND_OUTER_PATHS,ISLAND_OUTER_SIGHTS,ISLAND_RESERVED_APPROACHES,ISLAND_VISTAS} from '../src/station/drift/island_expansion.js'
import {MAP_ENV} from '../src/env/maps_env.js'
import {fresh,migrate} from '../src/station/story/core.js'
import {recordExploration,surveyCells,regionSurveyed} from '../src/station/story/chart_exploration.js'
const hash=q=>createHash('sha256').update(JSON.stringify(q)).digest('hex')
const L=layout(17)
const noop=()=>{}
function makeCanvas(width,height){
 const g=new Proxy({getImageData:()=>({data:new Uint8ClampedArray(width*height*4)})},{get:(o,k)=>o[k]??noop})
 return {width,height,getContext:()=>g}
}
test('expanded envelope preserves exact legacy island landing, seven observations and 413 footprint/art entries',()=>{
 assert.deepEqual(L.bounds,ISLAND_BOUNDS)
 assert.deepEqual(MAP_ENV[17].bounds,ISLAND_BOUNDS)
 assert.equal(L.bounds.x1-L.bounds.x0,372)
 assert.equal(L.span,420)
 assert.deepEqual(L.spawn,{x:18000,z:18106})
 assert.deepEqual(L.entry,[0,110])
 assert.equal(hash(L.solid.slice(0,413)),'c645b1e4cba439e7e1a0f538b07f8a9975b5f5789dca821284f0c1014e7871d9')
 assert.equal(hash(L.decor.slice(0,413)),'2e09a373c9b2e60af231644cb7465168864591d5ff5292d8bc8571ee4b4bf3f5')
 assert.equal(hash(L.nodes),'7b8a19312fdef310838a7bca4fbbd712fa8e41641ea66d8ba4bd75ac33ed63ab')
 assert.deepEqual(L.paths.slice(7),ISLAND_OUTER_PATHS)
 for(const [x,z,rx,rz] of L.solid.slice(413))for(let i of [-1,0,1])for(let j of [-1,0,1]){
  assert.ok(L.legacyDistance(x+i*rx,z+j*rz)>0,'a new blocker enters old land')
 }
})
test('outer loop has 3× previous dry surface, continuous shelves and all 13 recovered landmarks fit',()=>{
 let before=0,after=0,raised=0,peak=0
 for(let x=-186;x<=186;x+=1.5)for(let z=-186;z<=186;z+=1.5){
  const old=L.legacyDistance(x,z)<-.42,now=L.distance(x,z)<-.42
  if(old){before++;assert.ok(now);assert.equal(L.elevation(x,z),0)}
  if(now){after++;const y=L.elevation(x,z);peak=Math.max(peak,y);if(y>.2)raised++}
 }
 assert.ok(after>before*3)
 assert.ok(raised>before)
 assert.ok(peak>3&&peak<6)
 const scenic=L.decor.filter(q=>['rib','bell','wreck','husk','spindle'].includes(q[0])&&q[3]>10)
 assert.equal(scenic.length,ISLAND_OUTER_SIGHTS.length)
 for(const [k,x,z,h] of scenic){
  assert.ok(L.distance(x,z)<-h*.18)
  assert.ok(L.road(x,z)>h*.18+1.9)
 }
})
test('real island collision connects every new scenic turnout, reserved entrance/return and old evidence to tender',()=>{
 const targets=[...ISLAND_VISTAS,...ISLAND_RESERVED_APPROACHES,...ISLAND_RESERVED_APPROACHES.map(p=>({x:p.x,z:p.z+2.65})),...L.nodes.map(([x,z])=>({x,z}))]
 const step=.9,seen=new Set(),queue=[L.spawn]
 for(let i=0;i<queue.length&&targets.length;i++){
  const {x,z}=queue[i]
  for(let j=targets.length-1;j>=0;j--)if(Math.hypot(x-(targets[j].x+L.O),z-(targets[j].z+L.O))<1.27)targets.splice(j,1)
  for(let [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
   const p={x:x+dx,z:z+dz},key=Math.round((p.x-L.O)/step)+','+Math.round((p.z-L.O)/step)
   if(seen.has(key))continue;seen.add(key);L.col(p,.42)
   if(Math.hypot(p.x-x-dx,p.z-z-dz)<.00001)queue.push(p)
  }
 }
 assert.deepEqual(targets,[])
 for(const q of ISLAND_RESERVED_APPROACHES){
  for(const oz of [0,2.65]){
   const p={x:q.x+L.O,z:q.z+L.O+oz},a={...p};L.col(p,.42);assert.deepEqual(p,a)
  }
 }
})
test('chart reprojects the existing entries and saves at old or expanded island positions',()=>{
 const S=fresh(),a={x:18000,z:18106,map:17,room:-1,started:true},oldBounds={x0:17876,x1:18124,z0:17876,z1:18124}
 assert.ok(recordExploration(S,a,oldBounds))
 const prev=surveyCells(S.exploration[17]);assert.equal(prev.length,1)
 const b={x:18000,z:17835,map:17,room:-1,started:true}
 assert.ok(recordExploration(S,b,L.bounds))
 const cells=surveyCells(S.exploration[17])
 assert.ok(cells.some(p=>Math.hypot(p.x-a.x,p.z-a.z)<18));assert.ok(cells.some(p=>Math.hypot(p.x-b.x,p.z-b.z)<18))
 S.player=b;const out=migrate(JSON.parse(JSON.stringify(S)))
 assert.equal(out.player.map,17);assert.deepEqual(out.player,b);assert.ok(regionSurveyed(out.exploration,17))
})
test('real native ground stores the same shelf heights without raising triangle budget; legacy ship exit and the ruined pier reef route only',async()=>{
 const A=await buildDrift({T,sc:new T.Scene(),IM:{},api:{flags:()=>({}),notify:noop,save:noop},id:17,makeCanvas})
 assert.deepEqual(A.bounds,ISLAND_BOUNDS)
 assert.deepEqual(A.objects.filter(o=>o.t==='f').map(o=>o.to),[14,26])
 assert.equal(A.ground.geometry.index.count/3+A.water.geometry.index.count/3,495616)
 assert.match(A.ground.material.fragmentShader,/uniform vec3 shade,uSunWorld,uMoonWorld;uniform float uT,uRain,uDay,uTwil,uCov,uMoonPower,uSunActive;/)
 assert.match(A.ground.material.fragmentShader,/authoredSurfaceIrradiance\(incidence,visibility,sunPower,uTwil\)/)
 assert.equal(A.ground.material.userData.directIrradiance,true)
 for(const key of ['uSunWorld','uMoonWorld','uDay','uMoonPower'])assert.ok(A.ground.material.uniforms[key])
 const pos=A.ground.geometry.attributes.position
 let high=0
 for(let i=0;i<pos.count;i+=5){
  const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i)
  if(y>.1){high++;assert.ok(Math.abs(y-(A.elev(x+L.O,z+L.O)-.034))<.00002)}
 }
 assert.ok(high>2500)
 assert.equal(A.elev(A.spawn.x,A.spawn.z),0)
 assert.ok(A.elev(18000,17835)>1)
 const scenic=['drift_rib','drift_bell','drift_wreck','drift_spindle','drift_husk']
 for(const k of scenic){
  const family=A.group.children.filter(o=>o.name===k||new RegExp('^'+k+'_[0-7]$').test(o.name));
  assert.ok(family.length>0,k+' must remain visible')
  assert.ok(family.every(o=>o.isInstancedMesh&&o.userData.shadowStatic),k+' must retain actual world shadow registration')
  if(k==='drift_bell'||k==='drift_wreck')assert.ok(family.every(o=>o.material.userData.spriteSurfaceDepth?.isTexture),k+' must bind the actual paired depth texture')
 }
 assert.ok(L.decor.some(q=>q[0]==='pier'&&q[1]===3.6&&q[2]===104.3));
 assert.ok(A.groundingFootprints.some(q=>Math.abs(q.x-18003.6)<.01));
 assert.ok(Math.abs(surface(L,3.6,104.3).edge)<.65,'pier foundation straddles the physical waterline');
})
