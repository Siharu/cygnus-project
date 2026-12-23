import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CITY_SEA_Y,AQUATIC_TIME,aquaticPose,stepAquatic,advanceAquaticOffscreen,aquaticMaterial} from '../src/station/aquatic_motion.js';
const h=2.6;
const dive=AQUATIC_TIME.rise+AQUATIC_TIME.glimpse;
const submerged=dive+AQUATIC_TIME.dive;

test('the ocean plane clips the creature until it surfaces and swallows it fully before the final disappearance',()=>{
 const start=aquaticPose(0,h),peak=aquaticPose(AQUATIC_TIME.rise,h),end=aquaticPose(submerged,h);
 assert.equal(start.visible,false);
 assert.ok(start.centerY+h*.5<CITY_SEA_Y);
 assert.ok(peak.centerY-h*.5<CITY_SEA_Y&&peak.centerY+h*.5>CITY_SEA_Y);
 assert.equal(end.visible,false);
 assert.ok(end.centerY+h*.5<CITY_SEA_Y);
 assert.equal(aquaticPose(submerged+AQUATIC_TIME.settle,h).stage,'gone');
});

test('rise and dive are eased, continuous and retreat seaward instead of dropping in place',()=>{
 for(const boundary of [AQUATIC_TIME.rise,dive,submerged]){
  const a=aquaticPose(boundary-.0001,h),b=aquaticPose(boundary+.0001,h);
  assert.ok(Math.abs(a.centerY-b.centerY)<.001);
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.001);
 }
 const atDive=aquaticPose(dive,h),done=aquaticPose(submerged,h);
 assert.ok(done.z-atDive.z>3);
 assert.ok(Math.abs(aquaticPose(dive+.001,h).centerY-atDive.centerY)<.0001);
 const mid=aquaticPose(dive+AQUATIC_TIME.dive*.5,h);
 assert.ok(Math.abs(mid.centerY-(atDive.centerY+done.centerY)/2)<.01);
});

test('surface rings are bounded, have an anchored emission origin, and fade after the dive',()=>{
 let max=0;for(let t=0;t<submerged+AQUATIC_TIME.settle;t+=.03)max=Math.max(max,aquaticPose(t,h).ripples.length);
 assert.ok(max<=2);
 const p=aquaticPose(1,h).ripples[0],q=aquaticPose(1.2,h).ripples[0];
 assert.deepEqual([p.x,p.z],[q.x,q.z]);assert.ok(q.radius>p.radius);
 assert.ok(aquaticPose(submerged,h).ripples.length>0);
 assert.equal(aquaticPose(submerged+AQUATIC_TIME.settle,h).ripples.length,0);
 const a=aquaticPose(1,h,0,true).ripples[0],b=aquaticPose(1.2,h,0,true).ripples[0];
 assert.equal(a.radius,b.radius);
});

test('sighting transitions once with paused simulation and no attack event',()=>{
 const a={aqState:'waiting',aqT:0,h};
 assert.equal(stepAquatic(a,0,{trigger:true}).stage,'waiting');
 assert.equal(stepAquatic(a,.1,{trigger:false}).stage,'waiting');
 assert.equal(stepAquatic(a,.1,{trigger:true}).event,'start');
 const events=[];
 for(let i=0;i<140;i++){
  const p=stepAquatic(a,.1,{trigger:true});if(p.event)events.push(p.event);
  const t=a.aqT;stepAquatic(a,0,{trigger:true});assert.equal(a.aqT,t);
 }
 assert.deepEqual(events,['break','surfaced','dive']);
 assert.equal(a.aqState,'gone');assert.equal(stepAquatic(a,10,{trigger:true}).visible,false);
});

test('aquatic-only shader clips by transformed world height rather than screen or UV coordinates',()=>{
 const material={};aquaticMaterial(material);
 const shader={uniforms:{},vertexShader:'void main(){ #include <project_vertex> }',fragmentShader:'void main(){ #include <map_fragment> }'};
 material.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uAquaticWaterY.value,CITY_SEA_Y);
 assert.match(shader.vertexShader,/modelMatrix\*vec4\(transformed,1\.\)/);
 assert.match(shader.fragmentShader,/if\(aboveAquaticWater<0\.\) discard/);
 assert.equal(material.customProgramCacheKey(),'aquatic-waterline-1');
});


test('leaving the coast continues a started sighting silently; returning long after the dive cannot resurrect it',()=>{
 const position={set(x,y,z){Object.assign(this,{x,y,z})}};
 const actor={kind:'aquatic',aqState:'waiting',aqT:0,h,homeX:10,homeZ:1150,x:10,z:1150,mesh:{position}};
 advanceAquaticOffscreen(actor,15);
 assert.equal(actor.aqState,'waiting');assert.equal(actor.aqT,0);
 stepAquatic(actor,.1,{trigger:true});
 for(let i=0;i<38;i++)stepAquatic(actor,.1,{trigger:true});
 assert.equal(actor.aqState,'glimpse');
 const time=actor.aqT;
 advanceAquaticOffscreen(actor,0);assert.equal(actor.aqT,time);
 advanceAquaticOffscreen(actor,1);
 assert.ok(actor.aqT>time);assert.ok(actor.z>actor.homeZ);
 assert.equal(stepAquatic(actor,0,{trigger:true}).stage,'glimpse');
 for(let i=0;i<140;i++)advanceAquaticOffscreen(actor,.1);
 assert.equal(actor.aqState,'gone');
 assert.ok(position.y+h*.5<CITY_SEA_Y);
 assert.deepEqual(stepAquatic(actor,.1,{trigger:true}),{stage:'gone',visible:false,ripples:[]});
});

test('offscreen aquatic update is isolated to aquatic actors',()=>{
 const actor={kind:'bloater',aqState:'glimpse',aqT:3,h};
 advanceAquaticOffscreen(actor,20);
 assert.equal(actor.aqT,3);
});
