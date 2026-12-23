import test from 'node:test';
import assert from 'node:assert/strict';
import {factionOf,opposing,factionPlan,stepFaction,isPlayerExitDanger,cooperativeApproach} from '../src/station/creature_faction.js';
import {ENEMY_PROFILES} from '../src/station/enemy_roster.js';

const actor=(kind,x,z,extra={})=>({kind,x,z,homeX:x,homeZ:z,hx:1,hz:0,hp:3,cool:0,atkT:0,
  profile:ENEMY_PROFILES[kind],mem:{alert:'idle'},...extra});
const ctx=(x=100,z=100,extra={})=>({map:2,env:{daylight:1,windSpeed:1,lampFactor:0},world:{},safeZones:[],
  player:{x,z,player:true,moving:false},...extra});
test('Husk considers immune player and afflicted living prey equally, never another Husk',()=>{
 const s=actor('skoth',0,0),v=actor('infected_think',5,0),other=actor('skoth',2,0);
 assert.equal(factionOf(v),'afflicted');
 assert.ok(opposing(s,v));assert.ok(opposing(s,{player:true}));assert.ok(!opposing(s,other));
 assert.equal(factionPlan([s,v,other],.016,ctx(7,0)).get(s)?.target,v);
 assert.equal(factionPlan([s,v,other],.016,ctx(3,0)).has(s),false);
});
test('behind wall or outside vision does not reveal another living target',()=>{
 const s=actor('skoth',0,0),v=actor('infected_think',5,0);
 assert.equal(factionPlan([s,v],.016,ctx(100,100,{world:{boxes:[{x:2,z:0,rx:.4,rz:2}]}})).has(s),false);
 v.x=-5;
 assert.equal(factionPlan([s,v],.016,ctx()).has(s),false);
});
test('blind listeners can acquire audible, unobstructed movement but not a silent distant actor',()=>{
 const s=actor('disabled_blind',0,0),v=actor('infected_think',3,0);
 assert.equal(factionPlan([s,v],.016,ctx()).has(s),false);
 v.factionMoving=true;v.factionRunning=true;
 assert.equal(factionPlan([s,v],.016,ctx()).get(s)?.target,v);
});
test('human roles distinguish caution and defense; no fight when scripted/calm/safe/view/map gates',()=>{
 const s=actor('skoth',3,0),v=actor('infected_talk',0,0);
 assert.equal(factionPlan([s,v],.016,ctx()).get(v)?.mode,'withdraw');
 s.x=1;assert.equal(factionPlan([s,v],.016,ctx()).get(v)?.mode,'withdraw');
 for(const extra of [{map:0},{map:1},{scripted:true},{calm:true},{view:1},{safeZones:[[[-2,-2],[2,-2],[2,2],[-2,2]]]}])
  assert.equal(factionPlan([s,v],.016,ctx(100,100,extra)).size,0);
});
test('faction committed strike warns, spends one actual actor hit, never redirects to player',()=>{
 const s=actor('skoth',0,0),v=actor('infected_think',1.5,0);
 let hits=0;
 const cb={world:{},chooseClip:()=> 'attack_primary',move:()=>{},hit:(a,b)=>{assert.equal(a,s);assert.equal(b,v);hits++;}};
 const d={target:v,mode:'fight'};
 stepFaction(s,d,.1,cb);assert.equal(s.factionSwing,undefined);
 for(let i=0;i<30&&!s.factionSwing;i++)stepFaction(s,d,.1,cb);
 assert.ok(s.factionSwing);assert.equal(s.atkT,0);
 assert.equal(factionPlan([s,v],.016,ctx(.5,0)).get(s)?.target,v);
 for(let i=0;i<10&&s.factionSwing;i++)stepFaction(s,{target:v,mode:'swing'},.1,cb);
 assert.equal(hits,1);assert.equal(s.atkT,0);assert.ok(s.cool>0);
});
test('a blocked contact spends committed swing without damaging any actor',()=>{
 const s=actor('skoth',0,0),v=actor('infected_think',1.5,0);
 let hits=0;
 const cb={world:{},chooseClip:()=> 'attack_primary',move:()=>{},hit:()=>hits++};
 const d={target:v,mode:'fight'};
 for(let i=0;i<30&&!s.factionSwing;i++)stepFaction(s,d,.1,cb);
 const wall={boxes:[{x:.75,z:0,rx:.2,rz:2}]};
 stepFaction(s,{target:v,mode:'swing'},1,{...cb,world:wall});
 assert.equal(hits,0);assert.ok(s.cool>0);
});
test('a cautious retreat retains only the last sensed point, not an unseen Husk position',()=>{
 const s=actor('skoth',5,0),v=actor('infected_talk',0,0);
 assert.equal(factionPlan([s,v],.1,ctx()).get(v)?.mode,'withdraw');
 // Retreat facing away, the Husk moves to a different unseen location.
 v.hx=-1;s.x=8;
 const q=factionPlan([s,v],.1,ctx()).get(v);
 assert.equal(q?.mode,'withdraw');assert.equal(q?.remembered,true);
 assert.deepEqual(q.target,{x:5,z:0});
 assert.equal(factionPlan([s,v],1.3,ctx()).has(v),false);
});
test('exit danger preserves Husk semantics without treating ordinary social or cross-faction actors as threat',()=>{
 const p={x:0,z:0}, v=actor('infected_think',2,0,{mesh:{visible:true}}), s=actor('skoth',3,0,{mesh:{visible:true}});
 assert.equal(isPlayerExitDanger(v,p),false);
 assert.equal(isPlayerExitDanger(s,p),true);
 v.factionSwing={target:s,left:.6};assert.equal(isPlayerExitDanger(v,p),false);
 v.factionSwing=null;v.atkT=.4;assert.equal(isPlayerExitDanger(v,p),true);
 v.atkT=0;v.turned=true;v.afflictedMind={mode:'defend'};assert.equal(isPlayerExitDanger(v,p),true);
 v.factionNotice={target:s};assert.equal(isPlayerExitDanger(v,p),false);
 s.x=15;s.mesh.visible=false;s.mem.alert='chase';assert.equal(isPlayerExitDanger(s,p),true);
 s.x=25;assert.equal(isPlayerExitDanger(s,p),false);
});

test('predatory Strayed prioritize a visibly perceived human over non-imminent Husk targets',()=>{
  const v=actor('infected_think',0,0),s=actor('skoth',5,0);
  assert.equal(factionPlan([v,s],.1,ctx(4,0)).has(v),false);
  s.x=2;const directive=factionPlan([v,s],.1,ctx(4,0)).get(v);
  assert.equal(directive.target,s);assert.equal(directive.mode,'fight');
  assert.ok(opposing(v,{player:true}));assert.ok(!opposing(actor('infected_talk',0,0),s));
});
test('Talk is incapable of resolving any injected faction swing',()=>{
 const v=actor('infected_talk',0,0),s=actor('skoth',1,0);
 v.factionSwing={target:s,left:.5,contact:.25,hx:1,hz:0,clip:'special'};
 let hits=0,moved=null;
 stepFaction(v,{target:s,mode:'swing'},.4,{world:{},hit:()=>hits++,move:(x,z)=>{moved={x,z}},chooseClip:()=> 'special'});
 assert.equal(hits,0);assert.equal(v.factionSwing,null);assert.ok(moved.x<0);
});
test('local cooperative approach requires independently seeing the player AND the other hostile humanlike actor',()=>{
 const a=actor('infected_think',-6,0,{id:'b',contactHostile:true}),b=actor('infected_glitch',-4,1,{id:'a',contactHostile:true}),p={x:0,z:0,player:true};
 const c=ctx(0,0);
 const q=cooperativeApproach(a,[a,b],p,c);
 assert.ok(q&&q.x>a.x&&q.z<0,'secondary offsets around the visible leader');
 assert.equal(cooperativeApproach(a,[a,b],p,{...c,world:{boxes:[{x:-5,z:.5,rx:.2,rz:.3}]}}),null,'cannot see peer through obstruction');
 b.hx=-1;
 assert.equal(cooperativeApproach(a,[a,b],p,c),null,'peer does not acquire unseen player');
 assert.equal(cooperativeApproach(a,[a,b],p,{...c,playerInSafe:true}),null);
});
test('Talk never creates exit-danger even from stale player attack state',()=>{
 const v=actor('infected_talk',0,0,{mesh:{visible:true},atkT:.4,contactHostile:true,contactWarning:true,turned:true});
 assert.equal(isPlayerExitDanger(v,{x:1,z:0}),false);
});
