import {test} from 'node:test';
import assert from 'node:assert/strict';
import {interactionPoseRig,poseAt} from '../src/station/drifter_poses.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const near=(a,b,t=.12)=>assert.ok(Math.abs(a-b)<=t,`${a} differs from ${b}`);
const pt=(a,b)=>{near(a.x,b.x,1e-6);near(a.y,b.y,1e-6)};
const axes=[0,1,2,3,4,5,6,7];
test('eight-direction lift has an anticipation, attachment, hold and exact reverse release',()=>{
 for(const d of axes){
  const target={x:Math.sin(d*Math.PI/4)*6,y:75};
  const at=i=>interactionPoseRig(d,'lift',i,target);
  for(let f=0;f<=5;f++)assert.equal(at(f).carryWeight,0);
  assert.ok(at(6).carryWeight>0);assert.equal(at(17).carryWeight,1);
  const hold=interactionPoseRig(d,'hold',0,target);
  pt(hold.gripCenter,at(17).gripCenter);assert.equal(poseAt('hold',90),0);
  for(let f=0;f<=17;f++){
   const a=at(17-f),b=interactionPoseRig(d,'lower',f,target);
   pt(a.leftHand,b.leftHand);pt(a.rightHand,b.rightHand);pt(a.gripCenter,b.gripCenter);pt(a.hip,b.hip);near(a.carryWeight,b.carryWeight,1e-6);
  }
 }
});
test('target-aware wrists and two independently articulated arms carry the animal',()=>{
 for(const d of axes){
  const a=interactionPoseRig(d,'lift',5,{x:-5,y:75}),b=interactionPoseRig(d,'lift',5,{x:5,y:75});
  assert.ok(b.gripCenter.x>a.gripCenter.x+1,'rig must follow target instead of arbitrary camera offset');
  for(const r of [a,b,interactionPoseRig(d,'hold',0,{x:0,y:75})]){
   assert.ok(dist(r.leftHand,r.rightHand)>6,'two supporting sockets must remain separate');
   near(r.gripCenter.x,(r.leftHand.x+r.rightHand.x)/2,1e-6);near(r.gripCenter.y,(r.leftHand.y+r.rightHand.y)/2-5,1e-6);
   for(const arm of r.arms)for(const q of arm){assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y));}
  }
 }
});
test('kneel, pet and floor pickup keep both soles planted and do not telescope the arm bones',()=>{
 for(const d of axes){
  const base=interactionPoseRig(d,'lift',0,{x:0,y:76});
  for(const [act,num] of [['lift',18],['lower',18],['pet',16],['gather',10],['reach',8]])for(let f=0;f<num;f++){
   const r=interactionPoseRig(d,act,f,{x:Math.sin(d*Math.PI/4)*9,y:76});
   r.feet.forEach((q,i)=>pt(q,base.feet[i]));
   for(let i=0;i<2;i++)for(let k=0;k<2;k++)near(dist(r.arms[i][k],r.arms[i][k+1]),dist(base.arms[i][k],base.arms[i][k+1]));
  }
 }
});
test('native pet and pickup grip contact are within two pixels of reachable target in every facing',()=>{
 for(const d of axes){
  const target={x:Math.sin(d*Math.PI/4)*9,y:76};
  const lift=interactionPoseRig(d,'lift',5,target),pet=interactionPoseRig(d,'pet',6,target);
  assert.ok(dist(lift.gripCenter,target)<=2,`pickup ${d}`);
  assert.ok(dist(pet.near?pet.rightHand:pet.leftHand,target)<=2,`pet ${d}`);
 }
});
