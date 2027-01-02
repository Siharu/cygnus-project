import test from 'node:test'
import assert from 'node:assert/strict'
import {lightAtActor,pursuitLane,checkPerimeter} from '../src/station/field_response.js'
import {generateReefSchools,reefFishPose,reefFloor,REEF_SURFACE_Y} from '../src/station/drift/reef_layout.js'
test('light adapts to weather and local colour',()=>{
 const rgb=[1,.55,.32]
 const day=lightAtActor(1,1,0,0,0,rgb),rain=lightAtActor(1,1,1,0,0,rgb)
 const night=lightAtActor(0,.25,0,0,0,rgb),lamp=lightAtActor(0,.25,0,0,5,rgb)
 assert(day[0]>rain[0]&&rain[0]>night[0]&&lamp[0]>night[0])
})
test('observed pursuit splits, lost sight and melee disable lane offsets',()=>{
 const pack=[0,1,2].map(i=>({id:i,x:i,z:0,mem:{seenNow:true,alert:'chase'},dailyLife:{},trait:{},kind:'test'}))
 const t={x:10,z:0},aim=a=>pursuitLane(a,t,pack,1.5,.1)
 assert(aim(pack[0]).z*aim(pack[1]).z<0)
 pack[0].mem.seenNow=false;assert.deepEqual(aim(pack[0]),t)
 pack[1].x=9;assert.deepEqual(aim(pack[1]),t)
})
test('last clue search has a bounded radius and ends even if blocked',()=>{
 const a={id:'n1',inv:{x:6,z:2,t:4},homeX:0,homeZ:0}
 for(let i=0;i<3;i++){assert(checkPerimeter(a,true));assert(Math.hypot(a.inv.x-6,a.inv.z-2)<2.31)}
 assert(!checkPerimeter(a,true))
})
test('shoals stay inside the water column while evading the swimmer',()=>{
 for(const s of generateReefSchools())for(let i=0;i<6;i++)for(let t=0;t<14;t+=.5){
  const p=reefFishPose(s,i,t,{x:s.x,z:s.z,y:s.y})
  assert(Number.isFinite(p.heading)&&p.y>=reefFloor(p.x,p.z)+.64&&p.y<REEF_SURFACE_Y)
 }
})
import {plateUV} from '../src/station/drift/littoral.js'
test('45-degree steps use 64 unique cells, wrap back without UV drift',()=>{
 const uv={array:new Float32Array([0,0,1,1]),count:2,setXY(i,x,y){this.array.set([x,y],i*2)}}
 const g={attributes:{uv},userData:{}},cells=new Set()
 for(let i=0;i<8;i++){
  let first
  for(let j=0;j<9;j++){
   plateUV(g,i,j)
   const [x,y,u,v]=uv.array
   assert(x>=0&&x<u&&u<=1&&y>=0&&y<v&&v<=1)
   const key=Array.from(uv.array).join()
   if(!j)first=key
   if(j===8)assert.equal(first,key)
   else cells.add(key)
  }
 }
 assert.equal(cells.size,64)
})
import {sampleMarineSwell,MARINE_SWELL_WAVES} from '../src/station/marine_swell.js'
test('swell dispersion and surface gradients agree with sampled water',()=>{
 for(const [,k,w] of MARINE_SWELL_WAVES)assert(Math.abs(Math.sqrt(9.81*k)-w)<.002)
 for(let t=0;t<24;t+=.25){
  const at=(x,z)=>sampleMarineSwell(x,z,t,{windX:.6,windZ:.8,rough:.85,travel:t}).height
  const {dx,dz}=sampleMarineSwell(3,-7,t,{windX:.6,windZ:.8,rough:.85,travel:t})
  const e=.0001
  assert(Math.abs(dx-(at(3+e,-7)-at(3-e,-7))/(2*e))<1e-6)
  assert(Math.abs(dz-(at(3,-7+e)-at(3,-7-e))/(2*e))<1e-6)
 }
})
import {readFileSync} from 'node:fs';
import {groundKind,groundingFootprint,groundedPlacement} from '../src/env/environment_grounding.js';
test('native reef samples true world position without double-transforming visible art',()=>{
 const reef=readFileSync(new URL('../src/station/drift/reef_native.js',import.meta.url),'utf8');
 assert.match(reef,/vec4 w=vec4\(p,1\.\);\s*vLocal=\(modelMatrix\*w\)\.xyz-uReefOrigin/);
 assert.match(reef,/gl_Position=projectionMatrix\*modelViewMatrix\*w/);
 assert.match(reef,/readWorldLight\(tod,weather,\{worldLight,skyYaw:0\}\)/);
 assert.match(reef,/U.uBody.value.set\(body.x,body.y,body.z\)/);
 assert.doesNotMatch(reef,/function makeGate\(/);
 assert.match(reef,/const face=\[0,0,4,6,7,2,4,6\]/,'pier uses an actual oblique isometric view');
});
test('imported directional variants use identical physical grounding and shared shadows',()=>{
 const scene=readFileSync(new URL('../src/station/tide/scenery.js',import.meta.url),'utf8');
 const build=readFileSync(new URL('../src/station/drift/build.js',import.meta.url),'utf8');
 for(let i=0;i<8;i++){
  assert.equal(groundKind('drift_arch_'+i),'rock');
  assert.ok(groundingFootprint('drift_arch_'+i,5,6,4,4));
  assert.equal(groundedPlacement({key:'drift_arch_'+i,x:5,z:6,height:8,terrainY:2}).y,2);
 }
 assert.match(scene,/tagBatchShadow\(mesh\)/);assert.match(scene,/\(\?:_\[0-7\]\)\?\$/);
 assert.match(build,/groundingFootprints:sprites\.groundingFootprints/);
 assert.doesNotMatch(build,/castPlate\(/,'shore art must not add a duplicate per-prop shadow');
 assert.match(scene,/!\/\^drift_pier_/,'approach landmark is not dithered away by the player fade');
});
