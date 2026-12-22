import test from 'node:test';
import assert from 'node:assert/strict';
import {createTemperament,individualProfile,heardEstimate,chaseCadence} from '../src/station/enemy_individual.js';
import {createMemory,rememberEvidence,stepAlert,evaluateSenses,readEnv,buildSearchArc,litAt,lightLevelAt,biggestLightNear} from '../src/station/enemy_senses.js';
import {ENEMY_PROFILES} from '../src/station/enemy_roster.js';

test('same spawn identity gives a stable temperament; different Husks do not run identical clocks',()=>{
 const traits=Array.from({length:32},(_,i)=>createTemperament('skoth-'+i,'skoth'));
 assert.deepEqual(traits[3],createTemperament('skoth-3','skoth'));
 assert.ok(new Set(traits.map(t=>t.mode)).size>=3);
 assert.ok(new Set(traits.map(t=>t.reaction)).size>20);
 assert.ok(new Set(traits.map(t=>t.pace)).size>20);
 const jawie=Array.from({length:20},(_,i)=>createTemperament('jawie-'+i,'jawie'));
 assert.ok(jawie.some(t=>t.mode==='impulsive'));
});
test('individual variation cannot change species sensory abilities, damage, attack contact or minimum tell',()=>{
 for(const [kind,base] of Object.entries(ENEMY_PROFILES)){
  for(let i=0;i<10;i++){
   const trait=createTemperament(kind+i,kind),p=individualProfile(base,trait);
   assert.ok(p.tellSec>=1.5&&p.tellSec>=(base.tellSec??1.6));
   for(const k of ['sight','hear','hp','attackDur','attackRange','freezeWhenFaced','avoidLight','friendlyAtRange'])assert.equal(p[k],base[k]);
   if(base.chaseSpeed)assert.ok(p.chaseSpeed>=base.chaseSpeed*.86&&p.chaseSpeed<=base.chaseSpeed*1.07);
  }
 }
});
test('audible-only evidence is uncertain and sampled rather than tracking true hidden coordinates',()=>{
 const trait=createTemperament('blind-1','disabled_blind'),mem=createMemory(0,0,trait);
 const sense={seen:false,heard:true,sensed:true,covered:true,confidence:.48};
 const at={actorX:0,actorZ:0,playerX:7,playerZ:2};
 rememberEvidence(mem,sense,.01,at);
 assert.equal(mem.evidence,'hearing');assert.equal(mem.seenNow,false);assert.equal(mem.heardNow,true);
 const first=[mem.lastX,mem.lastZ];
 assert.notDeepEqual(first,[at.playerX,at.playerZ]);
 // The victim moves while the monster is still orienting toward the first noise.
 rememberEvidence(mem,sense,.1,{...at,playerX:2,playerZ:7});
 assert.deepEqual([mem.lastX,mem.lastZ],first);
 rememberEvidence(mem,sense,trait.listenEvery+.1,{...at,playerX:2,playerZ:7});
 assert.notDeepEqual([mem.lastX,mem.lastZ],first);
 // No new noise: walking past behind a wall does not change the last known point.
 const remembered=[mem.lastX,mem.lastZ];
 rememberEvidence(mem,{sensed:false,seen:false,heard:false},3,{...at,playerX:55,playerZ:-55});
 assert.deepEqual([mem.lastX,mem.lastZ],remembered);
 assert.equal(mem.seenNow,false);assert.equal(mem.heardNow,false);
 const other=heardEstimate(createTemperament('blind-2','disabled_blind'),1,0,0,7,2,.48,true);
 assert.notDeepEqual(Object.values(other),first);
});
test('visual sight reacquires exactly; ducking behind cover keeps the visual point before listening again',()=>{
 const mem=createMemory(0,0,createTemperament('skoth-4','skoth')),at={actorX:0,actorZ:0,homeX:0,homeZ:0,playerX:6,playerZ:0};
 const p=individualProfile(ENEMY_PROFILES.skoth,mem.temperament);
 let tr=stepAlert(mem,{sensed:true,seen:true,heard:true,confidence:1},p,.1,at);
 assert.equal(tr.alert,'notice');assert.deepEqual([tr.targetX,tr.targetZ],[6,0]);
 const hidden={sensed:true,seen:false,heard:true,covered:true,confidence:.6};
 stepAlert(mem,hidden,p,.1,{...at,playerX:6,playerZ:3});
 assert.deepEqual([mem.lastX,mem.lastZ],[6,0]);
 stepAlert(mem,hidden,p,.3,{...at,playerX:6,playerZ:3});
 assert.notDeepEqual([mem.lastX,mem.lastZ],[6,3]);
 tr=stepAlert(mem,{sensed:true,seen:true,heard:false,confidence:1},p,.1,{...at,playerX:5,playerZ:4});
 assert.equal(mem.seenNow,true);assert.deepEqual([tr.targetX,tr.targetZ],[5,4]);
});
test('watchful/stalker close approaches have staggered hesitation without blocking a fair attack at contact',()=>{
 const a=createTemperament('skoth-alpha','skoth'),b=createTemperament('skoth-beta','skoth');
 const ma=createMemory(0,0,a),mb=createMemory(0,0,b);let holds=0,divergent=0;
 for(let i=0;i<180;i++){
  const qa=chaseCadence(a,ma,1/30,{distance:5,visible:true,attackRange:2});
  const qb=chaseCadence(b,mb,1/30,{distance:5,visible:true,attackRange:2});
  holds+=Number(qa.hold)+Number(qb.hold);divergent+=Number(qa.hold!==qb.hold);
 }
 assert.ok(holds>0&&divergent>0);
 assert.deepEqual({...chaseCadence(a,ma,.1,{distance:2.2,visible:true,attackRange:2})},{clock:0,hold:false,speedMul:1});
 assert.equal(chaseCadence(a,ma,.1,{distance:5,visible:true,scripted:true}).speedMul,1);
 assert.equal(chaseCadence(a,ma,.1,{distance:5,visible:true,calm:true}).hold,false);
});
test('hysteresis reads memory and searches fan differently for individuals; lamps respect real walls',()=>{
 const p=ENEMY_PROFILES.skoth,actor={x:0,z:0,hx:1,hz:0,alert:'idle',mem:{alert:'idle'}},player={x:10,z:0,moving:false};
 const env=readEnv({daylight:1});
 const idle=evaluateSenses({actor,player,profile:p,env,lights:[]});
 actor.mem.alert='chase';
 const chase=evaluateSenses({actor,player,profile:p,env,lights:[]});
 assert.ok(chase.sightRange>idle.sightRange);
 const a=createTemperament('a','skoth'),b=createTemperament('b','skoth');
 assert.notDeepEqual(buildSearchArc(8,1,1,0,[],a),buildSearchArc(8,1,1,0,[],b));
 const l={x:0,z:0,I:1,R:14,occlusion:{visible:()=>false}};
 assert.equal(litAt(2,0,[l],1),false);assert.equal(lightLevelAt(2,0,[l],1,0),0);
 assert.equal(biggestLightNear(2,0,[l],1),null);
 l.occlusion.visible=()=>true;
 assert.equal(litAt(2,0,[l],1),true);assert.ok(lightLevelAt(2,0,[l],1,0)>0);
});

test('sighted monsters investigating noise cannot attack immediately on first visual contact; blind auditory tell stays valid',()=>{
 const heard={sensed:true,seen:false,heard:true,confidence:1,covered:true};
 const visible={sensed:true,seen:true,heard:false,confidence:1};
 const at={actorX:0,actorZ:0,homeX:0,homeZ:0,playerX:4,playerZ:0};
 for(const kind of ['skoth','disabled_blind']){
  const mem=createMemory(0,0,createTemperament(kind+'-listener',kind)),p=individualProfile(ENEMY_PROFILES[kind],mem.temperament);
  for(let i=0;i<80;i++)stepAlert(mem,heard,p,.05,at);
  assert.equal(mem.alert,'chase');assert.equal(mem.visualWarned,false);
  if(kind==='skoth'){
   assert.equal(stepAlert(mem,visible,p,.05,at).alert,'notice');
   for(let i=0;i<28;i++)assert.equal(stepAlert(mem,visible,p,.05,at).alert,'notice');
   for(let i=0;i<40;i++)stepAlert(mem,visible,p,.05,at);
   assert.equal(mem.alert,'chase');assert.equal(mem.visualWarned,true);
  }else assert.equal(stepAlert(mem,heard,p,.05,at).alert,'chase');
 }
});
