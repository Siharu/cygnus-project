import {test} from 'node:test';
import assert from 'node:assert/strict';
import { POUND, DESPERATION, tickSpecialCooldown, cancelSpecial, playerWatches, noUsableGlowLight, poundChance, stepPound, stepDesperation, glowGaitFrame, poundPose } from '../src/station/enemy_specials.js';
const poundCtx={tracked:true,safe:false,calm:false,exposed:true,distance:2,random:()=>0};
const glowCtx={desperate:true,chasing:true,watched:false,exposed:true,safe:false,calm:false,distance:5,attackRange:2.1};

test('Bloater braces, commits one pound, enters recovery and expends its cooldown',()=>{
 const a={state:'idle'};
 assert.equal(stepPound(a,0,poundCtx),undefined);
 assert.equal(stepPound(a,.01,poundCtx),'tell');
 assert.equal(stepPound(a,.8,poundCtx),undefined);
 assert.equal(stepPound(a,.26,poundCtx),'stagger');
 assert.equal(a.specialMove.phase,'recovery');
 assert.equal(stepPound(a,.1,poundCtx),undefined);
 assert.equal(stepPound(a,1,poundCtx),'done');
 assert.ok(a.specialCool>=POUND.cooldown);
 assert.equal(stepPound(a,1,poundCtx),undefined);
 tickSpecialCooldown(a,POUND.cooldown);
 assert.equal(stepPound(a,.1,poundCtx),'tell');
});

test('Pound has bounded probabilistic stagger, cover, range, roll and safe-zone checks',()=>{
 assert.ok(poundChance(0)<1);assert.ok(poundChance(1)>poundChance(4));assert.equal(poundChance(POUND.radius),0);
 for(const [opts,event] of [[{distance:5},'impact'],[{exposed:false},'impact'],[{random:()=>1},'impact'],[{evading:()=>true},'evaded'],[{safe:true},'cancel'],[{calm:true},'cancel']]){
  const a={state:'idle'};stepPound(a,.1,poundCtx);
  assert.equal(stepPound(a,1.1,{...poundCtx,...opts}),event);
  assert.ok(a.specialCool>=POUND.cooldown);
 }
 assert.equal(stepPound({state:'scream'},.1,poundCtx),undefined);
 assert.equal(stepPound({atkT:.5},.1,poundCtx),undefined);
 const a={};stepPound(a,.1,poundCtx);cancelSpecial(a);assert.equal(a.specialMove,null);
 assert.equal(stepPound(a,.1,poundCtx),undefined);
});

test('Glowbub is only desperate without usable daylight or an anchor',()=>{
 assert.equal(noUsableGlowLight({daylight:.1},null),true);
 assert.equal(noUsableGlowLight({daylight:.9},null),false);
 assert.equal(noUsableGlowLight({daylight:.1},{strength:1}),false);
 const a={x:0,z:4};const p={x:0,z:0,hx:0,hz:1};
 assert.ok(playerWatches(a,p,{}));assert.equal(playerWatches(a,{...p,hz:-1},{}),false);
 assert.equal(playerWatches(a,p,{boxes:[{x:0,z:2,rx:1,rz:.1}]}),false);
});

test('Glowbub warns, rushes for a finite interval and commits exactly one slice',()=>{
 const a={};
 assert.equal(stepDesperation(a,.1,glowCtx),'tell');
 assert.equal(stepDesperation(a,.6,glowCtx),undefined);
 assert.equal(stepDesperation(a,.11,glowCtx),'rush');
 assert.ok(DESPERATION.speed>7);
 assert.equal(stepDesperation(a,.2,{...glowCtx,distance:2}),'slice');
 assert.equal(stepDesperation(a,.51,{...glowCtx,distance:2}),'sliceHit');
 assert.equal(stepDesperation(a,.1,{...glowCtx,distance:2}),undefined);
 assert.equal(stepDesperation(a,.5,{...glowCtx,distance:2}),'done');
 assert.equal(stepDesperation(a,.1,{...glowCtx,distance:2}),undefined);
 tickSpecialCooldown(a,DESPERATION.cooldown);
 assert.equal(stepDesperation(a,.1,glowCtx),'tell');
});

test('Watching, cover or regaining light cancels the desperate rush or slice even after commitment',()=>{
 for(const opts of [{watched:true},{exposed:false},{safe:true},{calm:true},{desperate:false}]){
  const a={};assert.equal(stepDesperation(a,.1,{...glowCtx,...opts}),undefined);
  stepDesperation(a,.1,glowCtx);stepDesperation(a,.71,glowCtx);
  assert.equal(stepDesperation(a,.1,{...glowCtx,distance:2}),'slice');
  assert.equal(stepDesperation(a,.51,{...glowCtx,distance:2,...opts}),'cancel');
  assert.equal(a.specialMove,null);assert.ok(a.specialCool>=DESPERATION.cooldown);
 }
 for(const [opts,result] of [[{distance:5},'miss'],[{distance:2,aligned:false},'miss'],[{distance:2,evading:()=>true},'evaded']]){
  const a={};stepDesperation(a,.1,glowCtx);stepDesperation(a,.71,glowCtx);stepDesperation(a,.1,{...glowCtx,distance:2});
  assert.equal(stepDesperation(a,.51,{...glowCtx,...opts}),result);
 }
});

test('Glowbub cannot chase forever at rush speed or skip a fair cue',()=>{
 const a={};stepDesperation(a,.1,glowCtx);stepDesperation(a,.71,glowCtx);
 assert.equal(stepDesperation(a,DESPERATION.rush+.1,glowCtx),'cancel');
 assert.equal(stepDesperation(a,.01,glowCtx),undefined);
});


test('native Glowbub walk cadence follows actual travel distance and stops against cover',()=>{
 const clip={cols:6};const slow={},fast={};
 for(let i=0;i<6;i++) {glowGaitFrame(slow,3.9/60,1/60,clip);glowGaitFrame(fast,DESPERATION.speed/60,1/60,clip);}
 assert.ok(fast.glowFoot>slow.glowFoot);
 const before=fast.glowFoot;glowGaitFrame(fast,0,1/60,clip);assert.equal(fast.glowFoot,before);
});

test('pound holds a braced posture and makes a distinct compressed contact, without the roar frames',()=>{
 const braced=poundPose({phase:'windup',left:.1});
 const contact=poundPose({phase:'recovery',left:POUND.recovery});
 assert.ok(contact.compress>braced.compress);assert.equal(contact.frame,2);
 assert.equal(poundPose({phase:'recovery',left:0}).frame,0);
 assert.equal(poundPose({phase:'recovery',left:.8},true).compress,0);
});


test('rounded rush stopping distance cannot strand the creature just outside slice range',()=>{
 const a={};stepDesperation(a,.1,glowCtx);stepDesperation(a,.71,glowCtx);
 assert.equal(stepDesperation(a,.1,{...glowCtx,distance:glowCtx.attackRange+1e-12}),'slice');
});
