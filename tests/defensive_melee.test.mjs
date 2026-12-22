import test from 'node:test';
import assert from 'node:assert/strict';
import {MELEE_CFG,createMeleeState,beginCharge,releaseCharge,stepMelee,beginDefensiveRoll,canRollInScene,isOpenCityCombat,playerCombatPace} from '../src/station/combat_melee.js';
import {rollEvadesAt,advanceSwing} from '../src/station/enemy_contact.js';

test('every repel or stagger pays the full stamina cost; tired heavy holds become quick only',()=>{
 const m=createMeleeState();
 m.stamina=.12;
 assert.equal(beginCharge(m,true),false);
 assert.equal(m.phase,'idle');assert.equal(m.stamina,.12);
 m.stamina=.22;assert.ok(beginCharge(m,true));
 stepMelee(m,.38);const swing=releaseCharge(m);
 assert.equal(swing.tier,'quick');
 assert.ok(Math.abs(m.stamina-.07)<1e-8);
 stepMelee(m,2,{rolling:true});
 assert.equal(m.phase,'idle');assert.ok(Math.abs(m.stamina-.07)<1e-8);
 assert.equal(beginCharge(m,false),false);
 m.stamina=MELEE_CFG.heavy.staminaCost;beginCharge(m,true);stepMelee(m,.38);
 assert.equal(releaseCharge(m).tier,'heavy');assert.equal(m.stamina,0);
});
test('roll input buffers through legitimate recovery, spends once, and never regenerates mid-roll',()=>{
 const m=createMeleeState();beginCharge(m,true);releaseCharge(m);
 const q=MELEE_CFG.quick;
 stepMelee(m,q.windup+q.active+q.recovery*.55);
 const before=m.stamina;
 assert.equal(beginDefensiveRoll(m),false);
 assert.equal(m.stamina,before);
 assert.equal(m.phase,'recovery');
 assert.equal(stepMelee(m,.15).bufferedRoll,true,'valid crossing before buffer expiration at low FPS');
 assert.equal(m.stamina,before);
 assert.equal(beginDefensiveRoll(m),true);
 assert.ok(Math.abs(m.stamina-(before-MELEE_CFG.rollCost))<1e-8);
 const spent=m.stamina;
 stepMelee(m,MELEE_CFG.rollDuration,{rolling:true});
 assert.equal(m.stamina,spent);
 stepMelee(m,.2);assert.ok(m.stamina>spent);
 m.stamina=.1;assert.equal(beginDefensiveRoll(m),false);
 assert.equal(m.stamina,.1);
});
test('windup, contact, recovery and paused charge advance deterministically without frame rounding drift',()=>{
 for(const fps of [10,30,60,144]){
   const dt=1/fps,m=createMeleeState();beginCharge(m,true);
   stepMelee(m,0);assert.equal(m.chargeT,0);
   releaseCharge(m);let time=0,contacts=0,contactAt=0;
   for(let i=0;i<fps*2&&m.phase!=='idle';i++){
     const ev=stepMelee(m,dt);time+=dt;
     if(ev.enterActive){contacts++;contactAt=time;}
   }
   assert.equal(contacts,1);
   assert.ok(contactAt>=MELEE_CFG.quick.windup-1e-8&&contactAt<MELEE_CFG.quick.windup+dt+1e-8);
   const duration=MELEE_CFG.quick.windup+MELEE_CFG.quick.active+MELEE_CFG.quick.recovery;
   assert.ok(time>=duration-1e-8&&time<duration+dt+1e-8);
 }
});
test('roll protection covers only a committed middle window, and only one real contact crosses it',()=>{
 const start=1,end=start+MELEE_CFG.rollDuration;
 for(const [age,evades] of [[-.01,false],[0,false],[.079,false],[.08,true],[.23,true],[.38,true],[.381,false],[.56,false]]){
   assert.equal(rollEvadesAt(start,end,start+age),evades,'roll age '+age);
 }
 assert.equal(rollEvadesAt(-99,-99,0),false);
 const profile={attackDur:.64,attackCool:1.2,attackRange:2.5},recovery=.24;
 for(const fps of [10,30,60,144])for(const [age,evades] of [[.03,false],[.2,true],[.43,false]]){
   let time=start+age-(profile.attackDur-recovery),hits=0,dodges=0;
   const a={x:0,z:0,hx:0,hz:1,atkT:profile.attackDur,cool:0};
   while(a.atkT>0){
     time+=1/fps;advanceSwing(a,profile,1/fps,{P:{x:0,z:1.5},isPlayerEvading:ago=>rollEvadesAt(start,end,time-ago),
       onPlayerEvade:()=>dodges++,onPlayerHit:()=>hits++},recovery);
   }
   assert.equal(hits,evades?0:1,'fps '+fps+' age '+age);
   assert.equal(dodges,evades?1:0);
   assert.equal(a.cool,profile.attackCool,'valid contact, including evade, consumes full cooldown');
 }
});

test('city rolls unlock for ordinary exploration, not story chase, safe maps or interiors',()=>{
  assert.equal(canRollInScene({map:2,cityAllowed:true}),true);
  assert.equal(isOpenCityCombat({map:2,cityAllowed:true}),true);
  assert.equal(canRollInScene({map:2,cityAllowed:true,pursuit:true}),false);
  assert.equal(canRollInScene({map:2,cityAllowed:false}),false);
  assert.equal(canRollInScene({map:2,cityAllowed:true,indoors:true}),false);
  for(const map of [0,1,7])assert.equal(canRollInScene({map,cityAllowed:true}),false);
  for(const map of [3,4,5,6])assert.equal(canRollInScene({map}),true);
  assert.equal(canRollInScene({map:3,rope:true}),false);
});
test('committed contact and recovery trade sprint freedom for weight without affecting story chase',()=>{
  assert.equal(playerCombatPace('idle',true),1);
  assert.ok(playerCombatPace('active',true)<playerCombatPace('windup',true));
  assert.ok(playerCombatPace('windup',true)<playerCombatPace('recovery',true));
  for(const phase of ['charge','windup','active','recovery'])assert.equal(playerCombatPace(phase,false),1);
});
