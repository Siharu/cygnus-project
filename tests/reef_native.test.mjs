import test from 'node:test';
import assert from 'node:assert/strict';
import {
 REEF_ID,REEF_ORIGIN,REEF_BOUNDS,REEF_SPAWN,REEF_SURFACE_Y,REEF_LINKS,REEF_SITES,REEF_REEFS,REEF_WRECK,
 reefFloor,reefObstacleAt,resolveReefSwim,reefPortal,createReefDive,reefRng,generateReefColonies,
 generateReefSchools,reefFishPose,reefOpenHeight,reefBottomHeight
} from '../src/station/drift/reef_layout.js';
test('map IDs and both reciprocal shore/gallery entrances are spatially exact',()=>{
 assert.equal(REEF_ID,26);assert.equal(REEF_ORIGIN,27000);
 assert.deepEqual(REEF_LINKS.map(q=>[q.to,q.other]),[[17,[0,101]],[25,[117,-50]]]);
 for(const l of REEF_LINKS){
  const p=reefPortal(l.to);const x=p.x-REEF_ORIGIN,z=p.z-REEF_ORIGIN;
  assert.equal(reefObstacleAt(x,z,reefBottomHeight(x,z),.42),false);
  assert.equal(reefObstacleAt(l.x,l.z,reefBottomHeight(l.x,l.z),.42),false);
 }
 for(const p of REEF_SITES)assert.equal(reefObstacleAt(p[0],p[1],reefBottomHeight(p[0],p[1]),.42),false,p[3]);
});
test('open water swims over the wreck; deep locomotion resolves around it and reefs',()=>{
 const {x,z}=REEF_WRECK;const high=resolveReefSwim(x,z,reefOpenHeight(x,z),.42);
 assert.deepEqual(high,{x,z});
 const low=resolveReefSwim(x,z,reefBottomHeight(x,z),.42);
 assert.ok(Math.hypot(low.x-x,low.z-z)>1.9);
 assert.equal(reefObstacleAt(low.x,low.z,reefBottomHeight(x,z),.42),false);
 for(const [x,z] of REEF_REEFS){const y=reefFloor(x,z)+.25,q=resolveReefSwim(x,z,y,.42);assert.equal(reefObstacleAt(q.x,q.z,y,.42),false)}
});
test('reef bound and corrupt coordinate recovery remain finite',()=>{
 for(const [x,z] of [[1e4,-2e3],[-1e3,1e4],[NaN,0]]){const p=resolveReefSwim(x,z,6.55,.42);assert.ok(Number.isFinite(p.x+p.z));assert.ok(Math.hypot(p.x,p.z)<=53.58+1e-6)}
});
test('staged descent/rise transitions are smooth, freeze during pause, retain actual heading',()=>{
 const d=createReefDive();d.reset(0,45.65);const s=d.state;assert.equal(s.deep,false);assert.equal(s.y,6.55);
 d.toggle();assert.equal(d.state.deep,true);
 const first=s.y;d.step(.1,{x:0,z:45.65,hx:1,hz:0,vx:3});assert.ok(s.y<first&&s.y>first-.33);
 const snap={...s};d.step(0,{x:9,z:0,vx:2,hx:1});assert.deepEqual(s,snap);
 for(let i=0;i<100;i++)d.step(.1,{x:0,z:45.65,hx:1,hz:0,vx:3});
 assert.ok(Math.abs(s.y-reefBottomHeight(0,45.65))<.01);
 const deepY=s.y;d.toggle();d.step(.1,{x:0,z:45.65,hx:0,hz:1});assert.ok(s.y>deepY&&s.y<deepY+.33);
 d.reset(-28,-36.35,true);assert.equal(s.deep,true);assert.equal(s.y,reefBottomHeight(-28,-36.35));
});
test('local oxygen recovers without permanent death or save changes',()=>{
 const d=createReefDive();d.setDeep(true);
 for(let i=0;i<940&&d.state.deep;i++)d.step(.1,{x:0,z:20});
 assert.equal(d.state.deep,false);
 d.step(.1,{x:0,z:20});const before=d.state.oxygen;
 assert.equal(d.setDeep(true),false);
 for(let i=0;i<160;i++)d.step(.1,{x:0,z:20});
 assert.equal(d.state.oxygen,1);assert.ok(d.setDeep(true));assert.ok(before<.2);
});
test('coral gardens use bounded deterministic clusters with passages and colliders clear',()=>{
 const a=generateReefColonies(),b=generateReefColonies();assert.deepEqual(a,b);assert.equal(a.length,390);
 for(const p of a){
  assert.ok(Math.hypot(p.x,p.z)<=53);
  assert.ok(REEF_LINKS.every(l=>Math.hypot(l.x-p.x,l.z-p.z)>=5.2));
  assert.ok(REEF_SITES.every(l=>Math.hypot(l[0]-p.x,l[1]-p.z)>=2.65));
  assert.equal(reefObstacleAt(p.x,p.z,reefFloor(p.x,p.z)+.4,.15),false);
 }
});
test('schools are independent, remain within water column and avoid low hull/reef geometry',()=>{
 const schools=generateReefSchools();assert.equal(schools.length,29);
 let moving=0,fish=0;
 for(const s of schools)for(let i=0;i<s.n;i++){
  const a=reefFishPose(s,i,0),b=reefFishPose(s,i,12);
  if(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>.2)moving++;fish++;
  for(let t=0;t<90;t+=3.5){const p=reefFishPose(s,i,t);
   assert.ok(p.y>=reefFloor(p.x,p.z)+.65-1e-7&&p.y<=REEF_SURFACE_Y-.9+1e-7);
   assert.equal(reefObstacleAt(p.x,p.z,p.y,.22),false,`${s.id} ${i} ${t}`);
   assert.ok(p.frame>=0&&p.frame<=3);
  }
 }
 assert.ok(fish>=220&&moving>fish*.95);
});
test('nearby swimmer scatters school based on local three-dimensional distance',()=>{
 const s=generateReefSchools()[0],a=reefFishPose(s,0,0),b=reefFishPose(s,0,0,{x:a.x+.5,y:a.y,z:a.z});
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>.25);
 const far=reefFishPose(s,0,0,{x:a.x+.5,y:a.y+10,z:a.z});assert.deepEqual(far,a);
});
