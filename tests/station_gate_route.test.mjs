import test from 'node:test';
import assert from 'node:assert/strict';
import { stationGateRoute } from '../src/station/station_gate_route.js';
import { BASE_FENCE_RUNS, fenceSolids } from '../src/station/fences.js';
import { GEO } from '../src/station/checkpoint.js';
import { stationPositionClear } from '../src/station/station_collision.js';

const P={x:-6.5,z:13.5}, cottage={x:16.65,z:1.85}, ridge={x:32,z:33.5};
const world=(u,v)=>{const a=(u-GEO.U0)*GEO.K/.7071,b=(v-GEO.V0)*GEO.K/.4082;return {x:-11.5+(a+b)/2,z:9.9+(b-a)/2};};
const f=GEO.K/.019;
const checkSolids=[
 ...fenceSolids(BASE_FENCE_RUNS),
 {x:-11.5,z:9.9,rx:2.4*f,rz:2.4*f},
 {...world(...GEO.base.post),rx:.9*f,rz:.9*f},
 {...world(...GEO.base.farpost),rx:.9*f,rz:.9*f},
 {...world(...GEO.base.jersey),rx:1.9*f,rz:.9*f},
];
const sign=[{...world(...GEO.base.sign),r:.4*f}];
const [a,b]=GEO.armLine.map(q=>world(...q));
const closedArm={x:(a.x+b.x)/2,z:(a.z+b.z)/2,rx:Math.abs(a.x-b.x)/2+.3*f,rz:Math.abs(a.z-b.z)/2+.6*f};
function checkLeg(from,to,closed=false){
 for(let i=0;i<=100;i++){
  const t=i/100,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t;
  assert.ok(stationPositionClear(x,z,.4,closed?[...checkSolids,closedArm]:checkSolids,sign,-36,36,-36,36),`checkpoint leg intersects collider at ${x.toFixed(2)},${z.toFixed(2)}`);
 }
}
function route(from,to,label){
 let p=from;
 for(let i=0;i<5;i++){
  const step=stationGateRoute(p,to,label,true);
  assert.ok(step);checkLeg(p,step);
  if(step.final)return step;
  assert.ok(Math.hypot(p.x-step.x,p.z-step.z)>.1,'waypoint advanced');
  p=step;
 }
 assert.fail('route did not end');
}

test('initial spawn reaches actual cottage through open checkpoint, not southeast fence',()=>{
 const step=stationGateRoute(P,cottage,'COTTAGE',true);
 assert.equal(step.label,'THROUGH GATE');assert.equal(step.final,false);
 assert.deepEqual(route(P,cottage,'COTTAGE'),{...cottage,label:'COTTAGE',final:true});
});
test('outbound ridge/return to cottage and east-side approach follow road and gate',()=>{
 assert.deepEqual(route(cottage,ridge,'RIDGE'),{...ridge,label:'RIDGE',final:true});
 assert.deepEqual(route(ridge,cottage,'COTTAGE'),{...cottage,label:'COTTAGE',final:true});
 assert.deepEqual(route({x:31,z:-8},cottage,'COTTAGE'),{...cottage,label:'COTTAGE',final:true});
 assert.deepEqual(route(cottage,{x:31,z:-8},'RUIN'),{x:31,z:-8,label:'RUIN',final:true});
});
test('closed arm routes to reachable interaction position, never straight through closed arm',()=>{
 const step=stationGateRoute(P,cottage,'COTTAGE',false);
 assert.equal(step.label,'RAISE BARRIER');assert.equal(step.final,false);
 checkLeg(P,step,true);
 const gp=world(800,650);
 assert.ok(Math.hypot(gp.x-step.x,gp.z-step.z)<3);
 const north={x:-5.45,z:6.15};
 const leaving=stationGateRoute(north,ridge,'RIDGE',false);
 assert.equal(leaving.label,'RAISE BARRIER');checkLeg(north,leaving,true);
 assert.ok(Math.hypot(gp.x-leaving.x,gp.z-leaving.z)<3);
});
test('same-compound goals are direct and waypoint only preserves actual target',()=>{
 assert.deepEqual(stationGateRoute({x:10,z:-6},cottage,'COTTAGE',true),{...cottage,label:'COTTAGE',final:true});
 assert.equal(stationGateRoute({x:NaN,z:1},cottage),null);
});
test('southwest yard corner approaches clear the actual booth and all enclosure legs',()=>{
 for(const from of [{x:-35,z:7},{x:-35,z:11},{x:-14,z:11.8},{x:-13,z:12},{x:18,z:11.6},{x:27,z:13.5},{x:31,z:12}]){
  checkLeg(from,stationGateRoute(from,ridge,'RIDGE',true));
  assert.deepEqual(route(from,ridge,'RIDGE'),{...ridge,label:'RIDGE',final:true});
 }
});
