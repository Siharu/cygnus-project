import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveBarrierInspection,barrierInspectionEligible,STATION_ROAD_BARRIERS} from '../src/station/station_barrier_inspection.js';
import {createInteractionFocus} from '../src/station/interaction_focus.js';
const circles=[-34,34].flatMap(sx=>[[-.6,13.2],[.5,16.4],[-.3,19.6]].map(([dx,z])=>({x:sx+dx,z,r:1.3})));
function col(p,r){
 for(const c of circles){const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz),m=c.r+r;if(d<m){p.x+=d?dx/d*(m-d):m;p.z+=d?dz/d*(m-d):0}}
}
test('east and west inspection anchors are roadward, legal, close to actual obstructions and focusable',()=>{
 for(const side of ['west','east']){
  const a=resolveBarrierInspection(side,col),b=STATION_ROAD_BARRIERS[side];
  assert.ok(a,side);assert.equal(a.barrierSide,side);assert.ok(b.sign*a.x<b.sign*b.x-1.9+.01);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<=5.7);
  const p={x:a.x,z:a.z};col(p,.52);assert.ok(Math.hypot(p.x-a.x,p.z-a.z)<.015);
  const focus=createInteractionFocus();assert.equal(focus.update([a],p,{eligible:q=>barrierInspectionEligible(q,p,col)}).target,a);
  assert.equal(barrierInspectionEligible(a,{x:b.x,z:b.z},col),false);
 }
});
test('inward path obstructed completely does not create an unreachable stand point',()=>{
 const block=(p,r)=>{if(Math.abs(p.x)>=26&&Math.abs(p.x)<=27)p.x+=2};
 assert.equal(resolveBarrierInspection('west',block),null);
 assert.equal(resolveBarrierInspection('east',block),null);
});
test('non-barrier interactions unaffected; barrier requires near clear path',()=>{
 assert.equal(barrierInspectionEligible({x:10,z:10},{x:10,z:10},col),true);
 const a=resolveBarrierInspection('east',col);
 assert.equal(barrierInspectionEligible(a,{x:a.x-3,z:a.z},col),false);
 const wall=(p,r)=>{if(p.x>a.x-.6&&p.x<a.x-.3)p.x-=1};
 assert.equal(barrierInspectionEligible(a,{x:a.x-1,z:a.z},wall),false);
});

import {isEastRoadInspection,verifyRidgeRoad} from '../src/station/story/ridge_route.js';
import {createStory} from '../src/station/story/core.js';
test('resolved east inspection preserves ridge progression; west cannot falsely earn it',()=>{
 const e={...resolveBarrierInspection('east',col),n:'Road blockade'};
 const w={...resolveBarrierInspection('west',col),n:'Road blockade'};
 const s=createStory();s.flag('chapterOne');
 assert.equal(isEastRoadInspection(e),true);
 assert.equal(isEastRoadInspection(w),false);
 assert.equal(verifyRidgeRoad(s,w,{map:0,room:-1}),false);
 assert.equal(verifyRidgeRoad(s,e,{map:0,room:-1}),true);
 assert.equal(s.S.flags.ridgeRoadObserved,true);
 assert.equal(verifyRidgeRoad(s,e,{map:0,room:-1}),false);
});
