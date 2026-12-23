import test from 'node:test';
import assert from 'node:assert/strict';
import {createAfflictedMind,stepAfflictedMind} from '../src/station/afflicted_behavior.js';

const actor={x:0,z:0,homeX:0,homeZ:0,health:3,maxHealth:3,canWithdraw:true};
const person=(x=5,z=0)=>({seen:true,heard:false,x,z});
const run=(m,input={},n=40,dt=.1)=>Array.from({length:n},()=>stepAfflictedMind(m,{actor,...input},dt));

test('the six legacy human-looking keys use independent deterministic minds; no new name or Husk identity',()=>{
  const kinds=['think','talk','trick','build','see','glitch'].map(k=>'infected_'+k);
  for(const k of kinds){
    assert.ok(createAfflictedMind(k,{id:'same'}));
    assert.deepEqual(createAfflictedMind(k,{id:'same'}),createAfflictedMind(k,{id:'same'}));
  }
  assert.equal(createAfflictedMind('skoth'),null);
  const samples=Array.from({length:12},(_,i)=>createAfflictedMind('infected_talk',{id:'caller'+i}));
  assert.ok(new Set(samples.map(m=>m.phase)).size>10);
  assert.ok(new Set(samples.map(m=>m.boundaryScale)).size>10);
});
test('most perceived human prey receives a full warning then predatory intent; Talk withdraws without hostility',()=>{
  for(const name of ['think','trick','build','see','glitch']){
    const m=createAfflictedMind('infected_'+name,{id:name});
    const out=run(m,{player:person(1)},50);
    assert.ok(out.slice(0,15).every(d=>d.mode==='warn'&&!d.hostile));
    assert.ok(out.some(d=>d.mode==='hunt'&&d.hostile&&d.target==='player'),name);
  }
  const talk=run(createAfflictedMind('infected_talk'),{player:person(1)},80);
  assert.ok(talk.some(d=>d.mode==='warn'));
  assert.ok(talk.some(d=>d.mode==='withdraw'));
  assert.ok(talk.every(d=>!d.hostile&&d.mode!=='hunt'&&d.mode!=='defend'));
});
test('retreat heads away from known source instead of rushing into it; cues do not repeat every tick',()=>{
  const m=createAfflictedMind('infected_talk');
  const out=run(m,{player:person(1)},60);
  const d=out.find(q=>q.mode==='withdraw');
  assert.ok(d.goal.x<0);
  assert.equal(d.face.x,1);
  assert.ok(out.filter(o=>o.cue).length<=2);
});
test('individual callers and watchers respond differently to a visible stranger',()=>{
  const p=person(6), say=stepAfflictedMind(createAfflictedMind('infected_talk'),{actor,player:p},.1);
  const mimic=stepAfflictedMind(createAfflictedMind('infected_trick'),{actor,player:p},.1);
  const observer=stepAfflictedMind(createAfflictedMind('infected_see'),{actor,player:p},.1);
  assert.equal(say.mode,'greet');assert.equal(say.anim,'talk'); assert.equal(say.cue,'greeting');
  assert.equal(mimic.cue,'ambiguous_greeting');
  assert.equal(observer.mode,'warn');assert.equal(observer.cue,'visible_warning');
  for(const a of [say,mimic,observer])assert.equal(a.hostile,false);
});
test('the work role has a local work routine interrupted by genuine presence, then resumes',()=>{
  const m=createAfflictedMind('infected_build',{id:'yard'});
  const idle=run(m,{},120);
  assert.ok(idle.some(q=>q.mode==='work'&&q.anim==='build_01'));
  assert.ok(idle.some(q=>q.mode==='routine'));
  assert.equal(stepAfflictedMind(m,{actor,player:person(1)},.1).mode,'warn');
  assert.ok(run(m,{},100).some(q=>q.mode==='work'));
});
test('unseen player movement or coordinates are not silently acquired by listening',()=>{
  const m=createAfflictedMind('infected_think');
  assert.equal(stepAfflictedMind(m,{actor,player:{seen:false,heard:true,x:500,z:100}},.1).mode,'listen');
  assert.equal(m.player.last,null);
  stepAfflictedMind(m,{actor,player:person(5)},.1);
  const old={...m.player.last};
  const out=stepAfflictedMind(m,{actor,player:{seen:false,heard:true,x:99,z:77}},.1);
  assert.equal(out.face,null); assert.deepEqual(m.player.last,old);
  run(m,{},80);
  assert.equal(m.player.last,null);
});
test('an optional sensory estimate may be remembered but does not make an unseen human attackable',()=>{
  const m=createAfflictedMind('infected_think');
  const d=stepAfflictedMind(m,{actor,player:{seen:false,heard:true,x:90,z:80,estimate:{x:3,z:4},threatening:true}},.1);
  assert.deepEqual(m.player.last,{x:3,z:4});assert.equal(m.player.aggression,0);assert.equal(d.hostile,false);
});
test('an injured person facing an actual threat can withdraw without being forced into combat',()=>{
  const m=createAfflictedMind('infected_think');
  const d=stepAfflictedMind(m,{actor:{...actor,health:1},player:{...person(1),threatening:true}},.1);
  assert.equal(d.mode,'withdraw');assert.equal(d.hostile,false);assert.ok(d.goal.x<0);
});
test('cornered Talk always tries to retreat even after actually being struck or threatened',()=>{
  const m=createAfflictedMind('infected_talk');
  const ctx={actor:{...actor,canWithdraw:false},player:{...person(1),threatening:true,attacked:true},tellSec:1.7};
  const ds=Array.from({length:30},()=>stepAfflictedMind(m,ctx,.09));
  assert.ok(ds.every(q=>q.mode==='withdraw'&&!q.hostile));
  assert.ok(ds.every(q=>q.goal.x<0));
});
test('Trick has a genuine non-hostile contact window; hold suspends wind-up until actual approach authorization',()=>{
  const m=createAfflictedMind('infected_trick');
  const open={actor,player:person(6)};
  for(let i=0;i<30;i++)assert.equal(stepAfflictedMind(m,open,.1).mode,'greet');
  const held=run(m,{player:person(3),contactMode:'hold'},100);
  assert.ok(held.every(q=>q.mode==='greet'&&!q.hostile));
  const approach={actor,player:person(2.9),contactMode:'attack'};
  for(let i=0;i<15;i++)assert.equal(stepAfflictedMind(m,approach,.1).mode,'warn');
  const later=Array.from({length:6},()=>stepAfflictedMind(m,approach,.1));
  assert.ok(later.some(q=>q.mode==='hunt'&&q.hostile));
});
test('Trick refusal withdraws, does not restart an immediate attack or greeting; hidden coordinates never authorize attack',()=>{
  const m=createAfflictedMind('infected_trick');
  stepAfflictedMind(m,{actor,player:person(6),contactMode:'hold'},.1);
  const leave=stepAfflictedMind(m,{actor,player:person(5),contactMode:'withdraw'},.1);
  assert.equal(leave.mode,'withdraw');assert.ok(leave.goal.x<0);
  assert.ok(run(m,{player:person(2.9)},30).every(q=>q.mode==='withdraw'&&!q.hostile));
  const hidden=run(createAfflictedMind('infected_trick'),{player:{seen:false,heard:true,x:0.2,z:0},contactMode:'attack'});
  assert.ok(hidden.every(q=>!q.hostile&&!q.goal));
});
test('Talk can genuinely attempt held conversation, but even an injected attack command cannot make it strike',()=>{
  const m=createAfflictedMind('infected_talk');
  assert.equal(stepAfflictedMind(m,{actor,player:person(6),contactMode:'hold'},.1).mode,'greet');
  assert.ok(run(m,{player:person(1),contactMode:'attack'},80).every(q=>!q.hostile));
});
test('a nearby visible Husk interrupts predation but a more distant Husk does not outrank a visible human',()=>{
  const far=stepAfflictedMind(createAfflictedMind('infected_think'),{actor,player:person(5),husk:{seen:true,x:7,z:0}},.1);
  assert.equal(far.target,'player');
  const near=stepAfflictedMind(createAfflictedMind('infected_think'),{actor,player:person(5),husk:{seen:true,x:2,z:0}},.1);
  assert.equal(near.target,'husk');
});
test('loss of sight during a threat cancels combat and keeps only the last known point briefly',()=>{
  const m=createAfflictedMind('infected_think');
  const ctx={actor:{...actor,canWithdraw:false},player:{...person(1),threatening:true}};
  for(let i=0;i<20;i++)stepAfflictedMind(m,ctx,.1);
  const d=stepAfflictedMind(m,{actor,player:{seen:false,heard:false,x:800,z:8}},.1);
  assert.equal(d.mode,'cautious');assert.deepEqual(d.face,{x:1,z:0});assert.equal(d.hostile,false);
  assert.ok(run(m,{},70).every(q=>!q.hostile));
  assert.equal(m.player.last,null);
});
test('a visible Husk is a different threat from a nearby peaceful person, and takes priority',()=>{
  const m=createAfflictedMind('infected_talk');
  const d=stepAfflictedMind(m,{actor,player:person(1),husk:{seen:true,x:4,z:0}},.1);
  assert.equal(d.mode,'withdraw');assert.equal(d.target,'husk');assert.ok(d.goal.x<0);
  assert.equal(m.player.aggression,0);
});
test('cornered afflicted can choose to defend against a nearby Husk, after warning, without turning on 010',()=>{
  const m=createAfflictedMind('infected_see');
  const ctx={actor:{...actor,canWithdraw:false},player:person(1),husk:{seen:true,x:1,z:0}};
  let d;
  for(let i=0;i<15;i++){d=stepAfflictedMind(m,ctx,.1);assert.equal(d.hostile,false);}
  for(let i=0;i<5;i++)d=stepAfflictedMind(m,ctx,.1);
  assert.equal(d.hostile,true);assert.equal(d.target,'husk');assert.equal(m.player.aggression,0);
});
test('calm conditions and protected player suppress hostile intent despite earlier memories',()=>{
  const m=createAfflictedMind('infected_see');
  const ctx={actor:{...actor,canWithdraw:false},player:{...person(1),threatening:true}};
  for(let i=0;i<20;i++)stepAfflictedMind(m,ctx,.1);
  assert.equal(stepAfflictedMind(m,{...ctx,calm:true},.1).hostile,false);
  assert.equal(stepAfflictedMind(m,{...ctx,player:{...ctx.player,safe:true}},.1).hostile,false);
});
