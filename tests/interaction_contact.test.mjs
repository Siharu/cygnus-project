import test from 'node:test';
import assert from 'node:assert/strict';
import {observationContact,actualContact,projectContact,socketWorld,approachContact,canReachContact,beginPairedLift,lowerPairedLift,samplePairedLift} from '../src/station/interaction_contact.js';
test('observations have actual displayed art position, never an aisle grip',()=>{
  const c=observationContact({id:'op-control',x:20,z:20},{room:0,ix:100,iz:200});
  assert.deepEqual(c,{mode:'look',x:99.8,y:1.45,z:194.8});
  for(const id of ['op-equipment','op-briefing','relay','map'])assert.equal(observationContact({id,x:0,z:0},{room:1}).mode,'look');
});
test('resource contact is real and reachable without inventing hand location',()=>{
 const c=actualContact({x:1,z:2,p:{y:1.1}},{ground:.2,kind:'reach'});
 assert.ok(Math.abs(c.y-1.3)<1e-6);
 assert.ok(canReachContact({x:1,z:2.5},c,1));
 assert.ok(!canReachContact({x:1,z:4},c,1));
});
test('projecting a pose-space socket round-trips exactly on the actor plane',()=>{
 const a={x:2,y:1.55,z:-.5},h=3.1;
 for(let d=0;d<8;d++){
  const angle=d*Math.PI/4,rx=Math.cos(angle),rz=Math.sin(angle);
  const right={x:rx,y:0,z:rz},up={x:-rz*.5,y:Math.sqrt(.75),z:rx*.5};
  for(const grip of [{x:-13,y:78},{x:13,y:51},{x:0,y:83}]){
   const world=socketWorld(grip,a,right,up,h);
   const back=projectContact(world,a,right,up,h);
   assert.ok(Math.abs(back.x-grip.x)<1e-9);
   assert.ok(Math.abs(back.y-grip.y)<1e-9);
  }
 }
});
test('approach preserves valid stance rather than snapping and can back up from overlapping',()=>{
 const c={x:2,z:3};
 assert.equal(approachContact({x:-10,z:0},c,1).blocked,true);
 assert.equal(approachContact({x:2,z:2},c,1).ready,true);
 assert.ok(approachContact({x:2,z:1},c,1).vector[1]>0);
 assert.ok(approachContact({x:2,z:2.8},c,1).vector[1]<0);
});
test('lift completes before dialogue-ready, stays held, and commits only on fully lowered pair',()=>{
 const ground={x:4,z:6,y:0},p=beginPairedLift(1,ground);
 assert.equal(samplePairedLift(p,1.6).ready,undefined);
 assert.equal(samplePairedLift(p,2.51).ready,true);
 assert.deepEqual(samplePairedLift(p,7),{action:'hold',frame:0,amount:1});
 const finish=()=>42;
 lowerPairedLift(p,7,finish);
 assert.equal(samplePairedLift(p,7.2).done,undefined);
 const done=samplePairedLift(p,8.51);
 assert.equal(done.done,true);assert.equal(done.finish,finish);
 assert.deepEqual(p.ground,ground);assert.equal(samplePairedLift(p,9),null);
});
test('cancel partial lift reverses from same keyframe, with no commit or ground displacement',()=>{
 const p=beginPairedLift(0,{x:3,z:8,y:.2});
 const l=samplePairedLift(p,.6);
 lowerPairedLift(p,.6);
 const r=samplePairedLift(p,.6);
 assert.equal(l.frame+r.frame,17);
 assert.equal(samplePairedLift(p,1.3).finish,null);
 assert.deepEqual(p.ground,{x:3,z:8,y:.2});
});
