import test from 'node:test';
import assert from 'node:assert/strict';
import {DW_PATHS,DW_LANDMARKS,DW_BOUNDS,DW_X,DW_Z,DW_LAKE,DW_SPAWN,DW_EXIT,dwNearest,dwClampLocal,dwElevation,dwLakeDistance,dwRoutePoint,deepwoodThought,nextDeepwoodThought} from '../src/station/deepwood_layout.js';
import {MAP_ENV} from '../src/env/maps_env.js';
import {travelBlock,savedWorldPosition} from '../src/station/story/travel.js';
import {project} from '../src/station/story/map3d.js';
test('all landmarks are in the reachable connected trail network, safely away from the water',()=>{
 for(const [n,q] of Object.entries(DW_LANDMARKS)){const a=dwClampLocal({...q});assert.ok(Math.hypot(a.x-q.x,a.z-q.z)<.001,n);assert.ok(dwLakeDistance(q.x,q.z)>1,n);}
 for(const p of DW_PATHS)for(let i=1;i<p.points.length;i++){const [ax,az]=p.points[i-1],[bx,bz]=p.points[i];for(let t=0;t<=1;t+=.1){const x=ax+(bx-ax)*t,z=az+(bz-az)*t,q=dwClampLocal({x,z});assert.ok(Math.hypot(q.x-x,q.z-z)<.01,p.id);}}
});
test('each side path can route back to the hidden entry using actual junction coordinates',()=>{
 for(const q of Object.values(DW_LANDMARKS)){
  let p={...q};for(let i=0;i<60;i++){const a=dwRoutePoint(p.x,p.z,0,20);if(a.final){assert.deepEqual([a.x,a.z],[0,20]);p=a;break;}assert.ok(Math.hypot(a.x-p.x,a.z-p.z)>2.5);p=a;}
  assert.deepEqual([p.x,p.z],[0,20]);
 }
});
test('ridge slopes are walkable and the stone basin falls away beyond the walk boundary',()=>{
 assert.ok(dwElevation(14,-240)>20);assert.ok(dwElevation(14,-280)<0);
 const p=dwClampLocal({x:14,z:-300});assert.ok(p.z>=-244.5);
 for(let z=-150;z>-239;z-=.5)assert.ok(Math.abs(dwElevation(14,z-.5)-dwElevation(14,z))<.42);
});
test('lake has a carved bank below the real waterline outside the trail',()=>{
 assert.ok(dwElevation(DW_LAKE.x,DW_LAKE.z)<DW_LAKE.y);
 assert.ok(dwLakeDistance(DW_LANDMARKS.lake.x,DW_LANDMARKS.lake.z)>1);
});
test('map eight descriptor, world save and chart coordinates are coherent',()=>{
 assert.deepEqual(MAP_ENV[8].bounds,DW_BOUNDS);
 const q={map:8,room:-1,x:DW_X+1,z:DW_Z-91};
 assert.deepEqual(savedWorldPosition(q,8,{}),{x:q.x,z:q.z});
 assert.ok(project(8,q.x,q.z,{8:DW_BOUNDS}).every(Number.isFinite));
 const state={settings:{},flags:{chapterOne:true,escaped:true,cityCall:false},done:{}};
 assert.equal(travelBlock(state,8,1),undefined);
 assert.match(travelBlock(state,1,8),/report/);
});
test('Drifter does not spoil the missing operators, city or Husk observation before the city is visited',()=>{
 assert.match(deepwoodThought({}),/small island in the Pacific/);
 assert.doesNotMatch(deepwoodThought({}),/operators|entire city|Husk/);
 assert.match(deepwoodThought({beyond:true}),/entire city/i);
 assert.doesNotMatch(deepwoodThought({beyond:true}),/operators|Husk|WNCORE/);
 assert.doesNotMatch(deepwoodThought({cityVisited:true}),/operators|Husk|WNCORE/);
 const post={cityVisited:true,chase:true,escaped:true,treeLine:true};
 assert.match(deepwoodThought(post),/pack of Husks/);
 assert.doesNotMatch(deepwoodThought(post),/operators|WNCORE/);
 assert.match(deepwoodThought({...post,cityCall:true}),/WNCORE/);
 assert.doesNotMatch(deepwoodThought({...post,cityCall:true}),/operators/);
 assert.match(deepwoodThought({...post,cityCall:true,erinaReacted:true}),/operators are missing/);
 assert.match(deepwoodThought({cityVisited:true}),/great vacation/);
});

test('Deepwood appends only newly earned clauses, never repeats vista or vacation',()=>{
 const state={flags:{}};
 const initial=nextDeepwoodThought(state);assert.equal(initial.id,'deepwood-vista');
 state.flags.deepwoodThoughtParts=initial.parts;
 assert.equal(nextDeepwoodThought(state),null);
 state.flags.beyond=true;
 const next=nextDeepwoodThought(state);assert.equal(next.text,'An entire city.');assert.notEqual(next.id,initial.id);
 state.flags.deepwoodThoughtParts=next.parts;
 assert.equal(nextDeepwoodThought(state),null);
 state.flags.cityCall=true;
 const hq=nextDeepwoodThought(state);assert.match(hq.text,/WNCORE/);assert.doesNotMatch(hq.text,/operators/);
});
