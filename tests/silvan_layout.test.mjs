import test from 'node:test';
import assert from 'node:assert/strict';
import {createSilvanTerrain,createSilvanBankCollision,resolveSilvanInspectionStand,SILVAN_WALK_BOUNDS} from '../src/station/silvan_layout.js';
import {createSilvanNavigator} from '../src/station/silvan_navigation.js';
const terrain=createSilvanTerrain(),origin={x:1000,z:0};
const {px,pz}=SILVAN_WALK_BOUNDS,bounds={x0:origin.x-px,x1:origin.x+px,z0:-pz,z1:pz};
const world=([x,z])=>({x:x+origin.x,z});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
test('actual clipped river trail is walkable eastward and westward over its three crossings',()=>{
 const nav=createSilvanNavigator({terrain:{...terrain,trail:terrain.walkTrail},origin,bounds});
 const west=world(terrain.trailAtX(-112)),east=world(terrain.trailAtX(112));
 for(const [start,target] of [[west,east],[east,west]]){
  let p={...start},labels=new Set();
  for(let i=0;i<450;i++){
   const r=nav.route(p,target);assert.ok(r);labels.add(r.label);
   if(r.final&&dist(p,target)<.5)break;
   const d=dist(p,r);assert.ok(d>.1);
   const u=Math.min(.8,d)/d,q={x:p.x+u*(r.x-p.x),z:p.z+u*(r.z-p.z)};
   assert.ok(nav.clear(p,q));assert.ok(q.x>=bounds.x0&&q.x<=bounds.x1);p=q;
  }
  assert.ok(dist(p,target)<.5);
  for(const l of ['PLANK BRIDGE','ROPE BRIDGE','OLD CROSSING'])assert.ok(labels.has(l),l);
 }
});
test('bridge-edge bank collision returns each actor to its local deck independently',()=>{
 const bank=createSilvanBankCollision(terrain,origin);
 for(const b of terrain.BR)for(const side of [-1,1]){
  const p=world([b.cx+b.tx*side*1.7,b.cz+b.tz*side*1.7]);
  const original={...p};assert.ok(bank.blocked(p.x,p.z));
  const distant=world([b.cx+30,terrain.zc(b.cx+30)]);bank.project(distant);
  bank.project(p);assert.ok(!bank.blocked(p.x,p.z));
  assert.ok(dist(p,original)<.24,'lateral step should not jump to the other actor');
  const [u]=terrain.bridgeFrame(b,p.x-origin.x,p.z);assert.ok(Math.abs(u)<1.5);
 }
});
test('inspection standing point near a collidable dry landmark never lies in prop or river',()=>{
 const target=world(terrain.trailAtX(-30)); const c={...target,r:1.2};
 const p=resolveSilvanInspectionStand(target,terrain,[c],origin);
 assert.ok(p);assert.ok(dist(p,target)>=1.66);assert.ok(dist(p,target)<2.55);
 assert.ok(terrain.riverD(p.x-origin.x,p.z)>=.3);
});

test('all four authored forest micro-landmarks and both fishing banks connect to dry side paths',async()=>{
 const {resolveAllSilvanLandmarkSpots}=await import('../src/station/silvan_landmarks.js');
 const {dryTrailSpur}=await import('../src/station/silvan_trail.js');
 const {trailAtX,riverD,zc,hw,cs,BR,walkTrail}=terrain;
 const micro=resolveAllSilvanLandmarkSpots({px:px-5,pz:pz-4,trailAtX,riverD});
 assert.equal(micro.length,4);
 for(const m of micro)assert.ok(dryTrailSpur(walkTrail,[m.lx,m.lz],riverD,24),m.def.id);
 for(const x of [-78,40]){
  const side=x<BR[0].bx?-1:x<BR[1].bx?1:x<BR[2].bx?-1:1;
  const z=zc(x)+side*(hw(x)+1.5)/cs(x);
  assert.ok(dryTrailSpur(walkTrail,[x,z],riverD,13));
 }
});
