import test from 'node:test';
import assert from 'node:assert/strict';
import {DAILY_ROLES,createDailyLife,dailyPeriod,stepDailyLife,noteDailyDanger,enemyRoute} from '../src/station/enemy_daily.js';
import {ENEMY_PROFILES,resolveClip} from '../src/station/enemy_roster.js';
import {createTemperament} from '../src/station/enemy_individual.js';
import {createMemory,stepAlert,inSafeZones} from '../src/station/enemy_senses.js';
import {canCommitHuskSwing} from '../src/station/enemies.js';
import {collisionSegmentClear} from '../src/station/collision_navigation.js';
function actor(kind,id=kind,x=0,z=0){
 const trait=createTemperament(id,kind);
 return {id,kind,trait,profile:ENEMY_PROFILES[kind],x,z,homeX:x,homeZ:z,mem:createMemory(x,z,trait),dailyLife:createDailyLife(id,kind,trait),mesh:{visible:true}};
}
const world={bounds:{x0:-30,x1:30,z0:-30,z1:30},boxes:[],circles:[]};
function run(a,{seconds=30,hour=12,env={},actors=[],w=world,opts={}}={}){
 const modes=new Set(),trace=[];let distance=0;
 for(let i=0;i<seconds*10;i++){
  const p=stepDailyLife(a,.1,{hour:typeof hour==='function'?hour(i/10):hour,env,world:w,opts,actors});
  modes.add(p.mode);
  if(p.goal){
   const goal=enemyRoute(a,p.goal,w,opts,.1);
   if(goal){const d=Math.hypot(goal.x-a.x,goal.z-a.z);if(d>.01){const m=Math.min(.1*p.speed*1.5,d);a.x+=(goal.x-a.x)/d*m;a.z+=(goal.z-a.z)/d*m;distance+=m;}}
  }
  assert.ok(!inSafeZones(a.x,a.z,opts.safeZones));
  assert.ok(collisionSegmentClear(a,a,w.boxes||[],w.circles||[],.45));
  assert.ok(Math.hypot(a.x-a.homeX,a.z-a.homeZ)<=DAILY_ROLES[a.kind].radius+1.01);
  assert.ok(resolveClip(a.kind,p.anim));
  if(i%10===0)trace.push([p.phase,p.mode,a.x,a.z]);
 }
 return {modes:[...modes],distance,trace};
}
test('all ordinary land species have explicit daily profiles; aquatic and Ghuul keep authored sightings',()=>{
 const kinds=Object.keys(ENEMY_PROFILES).filter(k=>!ENEMY_PROFILES[k].presenceOnly&&!ENEMY_PROFILES[k].sightingOnly);
 assert.deepEqual(Object.keys(DAILY_ROLES).sort(),kinds.sort());
 assert.equal(createDailyLife('ocean','aquatic'),null);assert.equal(createDailyLife('avenue','ghuul_specimen_b'),null);
 assert.deepEqual([3,6,12,18,23].map(dailyPeriod),['night','dawn','day','dusk','night']);
});
test('day-long player-independent simulated routines have multiple modes and moving species roam',()=>{
 for(const kind of Object.keys(DAILY_ROLES)){
  const a=actor(kind,kind+'-day'),r=run(a,{seconds:960,hour:t=>t/40});
  if(kind!=='glowbub'){assert.ok(r.modes.length>=2,kind);assert.ok(r.distance>4,kind);}
  else assert.deepEqual(r.modes,['anchor']);
 }
});
test('individuals are stable by ID but diverge visibly in decisions',()=>{
 const a=actor('jawie','A'),b=actor('jawie','B'),c=actor('jawie','A');
 const ra=run(a,{seconds:120}),rb=run(b,{seconds:120}),rc=run(c,{seconds:120});
 assert.deepEqual(ra.trace,rc.trace);assert.notDeepEqual(ra.trace,rb.trace);
});
test('the same simulation responds to actual cover during heavy rain, rather than inventing shelter',()=>{
 const dry=actor('skoth','rain'),wet=actor('skoth','rain'),exposed=actor('skoth','rain');
 const covered=run(wet,{seconds:160,env:{rain:1},w:{...world,coverAt:()=>1}});
 const absent=run(exposed,{seconds:160,env:{rain:1},w:{...world,coverAt:()=>0}});
 assert.ok(covered.modes.includes('shelter'));assert.ok(!absent.modes.includes('shelter'));
 assert.ok(!run(dry,{seconds:160}).modes.includes('shelter'));
});
test('local path avoids an obstruction, keeps expanded collision clearance',()=>{
 const a=actor('jawie','route',-4,0),w={...world,boxes:[{x:0,z:0,rx:.6,rz:2}]};
 let moved=0;
 for(let i=0;i<200;i++){
  const t=enemyRoute(a,{x:4,z:0},w,{},.1);
  if(!t)continue;const d=Math.hypot(t.x-a.x,t.z-a.z);if(d<.015)continue;
  const n=Math.min(.18,d),p={x:a.x+(t.x-a.x)/d*n,z:a.z+(t.z-a.z)/d*n};
  assert.ok(collisionSegmentClear(a,p,w.boxes,[],.45));moved+=n;Object.assign(a,p);
 }
 assert.ok(a.x>3.6);assert.ok(moved>8);
});
test('daily goals are bounded and respect actual safe zones',()=>{
 const a=actor('disabled_deaf','wall',-5,0),zones=[[[0,-20],[20,-20],[20,20],[0,20]]];
 const r=run(a,{seconds:140,w:{...world,boxes:[{x:-2,z:3,rx:1,rz:2}]},opts:{safeZones:zones}});
 assert.ok(r.distance>3);
});
test('recorded threats affect an individual without acquiring player coordinates',()=>{
 const a=actor('skoth','trauma');a.x=3;a.z=2;a.stun=.3;noteDailyDanger(a.dailyLife,a,.1);
 assert.equal(a.dailyLife.encounters,1);assert.deepEqual(a.dailyLife.lastDanger,{x:3,z:2});assert.ok(a.dailyLife.alarm>.4);
 noteDailyDanger(a.dailyLife,a,.1);assert.equal(a.dailyLife.encounters,1);
 a.stun=0;noteDailyDanger(a.dailyLife,a,.1);a.stun=.2;noteDailyDanger(a.dailyLife,a,.1);assert.equal(a.dailyLife.encounters,2);
});
test('Jawie and blind Husk complete audible tells with intermittent noise, never need visual confirmation',()=>{
 for(const kind of ['jawie','disabled_blind']){
  const a=actor(kind),p=a.profile,at={actorX:0,actorZ:0,homeX:0,homeZ:0,playerX:2,playerZ:.1};
  let first=null,retreats=0;
  for(let i=0;i<600;i++){
   const heard=i%18<6;
   const r=stepAlert(a.mem,{sensed:heard,heard,seen:false,confidence:1},p,1/30,at);
   if(r.alert==='return')retreats++;
   if(canCommitHuskSwing(a)&&first===null)first=i/30;
   if(!heard)assert.equal(canCommitHuskSwing(a),false);
  }
  assert.ok(first>=1.5&&first<9,kind+' first '+first);assert.equal(retreats,0);
 }
});
test('continuous hearing does not force blind hunters to retreat after ten seconds',()=>{
 for(const kind of ['jawie','disabled_blind']){
  const a=actor(kind),at={actorX:0,actorZ:0,homeX:0,homeZ:0,playerX:2,playerZ:0};
  for(let i=0;i<600;i++)assert.notEqual(stepAlert(a.mem,{sensed:true,heard:true,seen:false,confidence:1},a.profile,1/30,at).alert,'return');
  assert.equal(canCommitHuskSwing(a),true);
 }
});

test('pack approach spreads active Jawies around their own estimated sound position',async()=>{
 const {jawieApproach}=await import('../src/station/enemy_daily.js');
 const a=actor('jawie','a',-6,0),b=actor('jawie','b',0,-6),c=actor('jawie','c',6,0);
 for(const x of [a,b,c]){x.pack='east';x.mem.alert='chase';x.mem.hasLast=true;}
 const point={x:0,z:0};
 assert.deepEqual(jawieApproach(a,point,[a,b,c],world),point);
 assert.notDeepEqual(jawieApproach(b,point,[a,b,c],world),point);
 assert.notDeepEqual(jawieApproach(c,point,[a,b,c],world),point);
 assert.deepEqual(jawieApproach(b,point,[b],world),point);
});

test('black rain stillness overrides ordinary shelter and daily movement',()=>{
 const a=actor('skoth','obsedia');
 const r=run(a,{seconds:30,hour:21,env:{rain:.85,black:.8}});
 assert.deepEqual(r.modes,['obsedia']);assert.equal(r.distance,0);
});
