import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContactSession,opaqueContactId,actualContactDoor} from '../src/station/strayed_contacts.js';
import {CONTACT_LINES as L} from '../src/station/strayed_contact_lines.js';
import {CITY_INTERIOR_DOORS} from '../src/station/city_interiors.js';

const door=CITY_INTERIOR_DOORS.city_shop;
const P=(x=door.x-.6,z=door.z+8.3)=>({x,z});
const actor=(extra={})=>({actorId:'city_infected_trick_shop_contact',kind:'infected_trick',x:door.x-.6,z:door.z+2,
 eligible:true,visible:true,seenPlayer:true,heardPlayer:false,actualHuskThreat:false,...extra});
const context=(a=actor(),p=P(),extra={})=>({eligible:true,P:p,actors:[a],world:{boxes:[],circles:[]},
 flags:{cityCall:true},env:{rain:0},isOnScreen:()=>true,...extra});
const delay=(m,ctx,sec)=>{let d;for(let t=0;t<sec;t+=.1)d=m.step(.1,ctx);return d;};

function make(){
 const used=new Set(),notes=[];
 const m=createContactSession({onRecord:o=>notes.push(o),isResolved:id=>used.has(id),onResolve:id=>used.add(id)});
 return {m,used,notes};
}

test('opening requires actual visible/audible unprotected local contact after world gate',()=>{
 const variants=[
  context(actor(),P(),{eligible:false}),
  context(actor({seenPlayer:false,heardPlayer:true})),
  context(actor({visible:false})),
  context(actor({eligible:false})),
  context(actor({actualHuskThreat:true})),
  context(actor({contactWarning:true})),
  context(actor(),P(),{threatened:true}),
  context(actor(),P(),{playerFighting:true}),
  context(actor(),P(),{isOnScreen:()=>false}),
  context(actor(),P(),{world:{boxes:[{x:door.x-.6,z:door.z+4,rx:1,rz:1}],circles:[]}}),
  context(actor(),P(),{world:null}),
  context(actor(),P(door.x-.6,door.z+4)),
 ];
 for(const ctx of variants){
  const {m,notes}=make();
  assert.equal(m.step(.1,ctx),null);assert.deepEqual(notes,[]);assert.equal(m.display.line,'');
 }
 const {m,notes,used}=make();
 assert.deepEqual(m.step(.1,context()),{actorId:'city_infected_trick_shop_contact',mode:'hold'});
 assert.equal(m.display.line,L.operatorOpening);assert.equal(notes[0].kind,'greeting');
 assert.equal(notes[0].contactId,opaqueContactId('city_infected_trick_shop_contact'));
 assert.equal(used.size,1);
 assert.doesNotMatch(notes[0].contactId,/fixture|trick|infect/);
});

test('operator branch uses real doorway only after the explicit spoken question',()=>{
 const {m,notes}=make(),ctx=context();
 m.step(.1,ctx);
 assert.ok(m.display.choices.some(c=>c.id==='identify'));
 assert.ok(!notes.some(n=>n.kind==='claim'));
 assert.equal(m.choose('identify'),true);
 m.step(.1,ctx);
 assert.equal(m.display.line,L.operatorQuestion);
 assert.equal(m.display.speaker,'010');
 assert.ok(!notes.some(n=>n.kind==='claim'));
 delay(m,ctx,1.5);
 assert.equal(m.display.line,L.operatorClaim+' '+L.doorwayInvite);
 assert.ok(notes.some(n=>n.kind==='claim'&&n.text===L.operatorClaim));
 assert.ok(notes.some(n=>n.kind==='invitation'&&n.text===L.doorwayInvite));
 assert.equal(m.choose('followup'),true);m.step(.1,ctx);
 assert.equal(m.display.line,L.operatorFollowup);
 delay(m,ctx,1.25);
 assert.equal(m.display.line,L.operatorEvasion);
 assert.ok(notes.some(n=>n.kind==='unanswered'&&n.text.includes(L.operatorFollowup)));
 assert.equal(notes.some(n=>n.kind==='attack'),false);
});

test('painted/far or obstructed doorway cannot yield come-inside line',()=>{
 const b=actor({actorId:'city_infected_trick_alley',x:-40,z:928}),p=P(-40,934);
 const ctx=context(b,p);
 assert.equal(actualContactDoor(b,p,ctx.world),null);
 const {m,notes}=make();m.step(.1,ctx);
 m.choose('identify');m.step(.1,ctx);delay(m,ctx,1.5);
 assert.equal(m.display.line,L.operatorClaim+' '+L.publicInvite);
 assert.equal(notes.find(n=>n.kind==='invitation').text,L.publicInvite);
 const blocked={boxes:[{x:door.x,z:door.z+.9,rx:.8,rz:.3}],circles:[]};
 assert.equal(actualContactDoor(actor(),P(),blocked),null);
});

test('voluntary approach only after heard invitation authorizes normal combat, never direct damage or premature attack',()=>{
 const {m,notes}=make();const a=actor(),ctx=context(a,P());
 m.step(.1,ctx);m.choose('identify');m.step(.1,ctx);
 // Close movement while awaiting claim is not attack authorization.
 const close=P(a.x,a.z+2.9);
 assert.equal(m.step(.1,context(a,close)).mode,'hold');
 delay(m,ctx,1.5);
 assert.equal(m.display.line.includes(L.doorwayInvite),true);
 assert.equal(m.step(.1,ctx).mode,'hold');
 assert.equal(m.step(.1,context(a,close)).mode,'attack');
 assert.equal(m.display.line,'');
 assert.equal(notes.some(n=>n.kind==='attack'),false);
 // Actual warning is not an invented strike. Only actual visible attack records.
 assert.equal(m.step(.1,context(actor({contactWarning:true,eligible:false}),close)).mode,'attack');
 assert.equal(notes.some(n=>n.kind==='attack'),false);
 assert.equal(m.step(.1,context(actor({contactHostile:true,attacking:true,eligible:false}),close)),null);
 assert.equal(notes.filter(n=>n.kind==='attack').length,1);
});

test('moving actor towards stationary Drifter cannot count as voluntary approach',()=>{
 const {m}=make(),a=actor(),ctx=context(a,P());
 m.step(.1,ctx);m.choose('identify');m.step(.1,ctx);delay(m,ctx,1.5);
 const moved=actor({z:ctx.P.z-2.5});
 assert.notEqual(m.step(.1,context(moved,ctx.P))?.mode,'attack');
});

test('refusal or silence leaves encounter consumed; reload does not replay',()=>{
 const {m,notes,used}=make(),ctx=context();
 m.step(.1,ctx);m.choose('leave');
 assert.equal(m.step(.1,ctx).mode,'withdraw');assert.equal(m.display.line,'');
 delay(m,ctx,5);
 assert.equal(m.phase,null);
 m.reset();assert.equal(m.step(.1,ctx),null);
 assert.equal(used.size,1);assert.deepEqual(notes.map(n=>n.kind),['greeting']);
 const x=make();x.m.step(.1,ctx);delay(x.m,ctx,12.5);assert.equal(x.m.phase,'withdraw');
});

test('unknown operator context and generic question cannot produce affiliation claim',()=>{
 const {m,notes}=make(),ctx=context(actor(),P(),{flags:{}});
 m.step(.1,ctx);
 assert.equal(m.display.choices.some(c=>c.id==='identify'),false);
 assert.equal(m.choose('identify'),false);
 m.choose('question');m.step(.1,ctx);delay(m,ctx,1.2);
 assert.equal(m.display.line,L.otherReply);assert.deepEqual(notes.map(n=>n.kind),['greeting']);
});

test('blocked line, danger and lost visibility abort queued lines without leaking evidence',()=>{
 for(const modify of [
  c=>({...c,threatened:true}),c=>({...c,eligible:false}),c=>({...c,actors:[actor({actualHuskThreat:true})]}),
  c=>({...c,actors:[actor({visible:false})]}),c=>({...c,world:{boxes:[{x:door.x-.6,z:door.z+4,rx:1,rz:1}],circles:[]}}),
 ]){
  const {m,notes}=make(),ctx=context();
  m.step(.1,ctx);m.choose('identify');m.step(.1,ctx);
  m.step(.1,modify(ctx));delay(m,modify(ctx),2);
  assert.deepEqual(notes.map(n=>n.kind),['greeting']);
  assert.equal(m.display.line,'');
 }
});

test('Talk answers a real greeting, falters and only records actually witnessed withdrawal',()=>{
 const {m,notes}=make(),a=actor({actorId:'city_infected_talk_market',kind:'infected_talk'}),ctx=context(a);
 assert.equal(m.step(.1,ctx).mode,'hold');assert.equal(m.display.line,L.talkOpening);
 m.choose('hello');m.step(.1,ctx);delay(m,ctx,1.2);
 assert.equal(m.display.line,L.talkReply);
 assert.equal(delay(m,ctx,3.6).mode,'withdraw');assert.equal(m.display.line,L.talkFarewell);
 assert.equal(notes.some(n=>n.kind==='withdrawal'),false);
 // Player backing away alone is not actor withdrawal.
 m.step(.1,context(a,P(a.x,a.z+8)));
 assert.equal(notes.some(n=>n.kind==='withdrawal'),false);
 const moved=actor({actorId:'city_infected_talk_market',kind:'infected_talk',z:a.z-1.3,eligible:false,seenPlayer:false,withdrawing:true});
 m.step(.1,context(moved));m.step(.1,context(moved));
 assert.equal(notes.filter(n=>n.kind==='withdrawal').length,1);
 assert.equal(notes.some(n=>n.kind==='attack'||n.kind==='claim'),false);
});

test('Talk ignores hostile branch even if crowded, only withdraws',()=>{
 const {m,notes}=make(),a=actor({actorId:'city_infected_talk_market',kind:'infected_talk'});
 m.step(.1,context(a));
 const c=context(a,P(a.x,a.z+2));
 assert.equal(m.step(.1,c).mode,'withdraw');assert.equal(m.display.line,L.talkFarewell);
 assert.ok(notes.every(n=>n.kind!=='attack'));
});

test('dialogue controller and real mind agree through hold, warning and hostile approach',async()=>{
 const {stepAfflictedMind,createAfflictedMind}=await import('../src/station/afflicted_behavior.js');
 const {m,notes}=make(),a=actor(),mind=createAfflictedMind(a.kind,{id:a.actorId});
 const input={actor:{...a,homeX:a.x,homeZ:a.z,health:3,maxHealth:3},player:{...P(),seen:true,heard:false},tellSec:1.7,attackRange:2};
 const first=m.step(.1,context(a));
 assert.equal(first.mode,'hold');
 for(let i=0;i<20;i++){
  const decision=stepAfflictedMind(mind,{...input,contactMode:first.mode},.1);
  assert.equal(decision.mode,'greet');assert.equal(decision.hostile,false);
 }
 m.choose('identify');m.step(.1,context(a));delay(m,context(a),1.5);
 const near=P(a.x,a.z+2.9),nearInput={...input,player:{...near,seen:true,heard:false}};
 let directive=m.step(.1,context(a,near));
 assert.equal(directive.mode,'attack');
 for(let i=0;i<15;i++){
  const decision=stepAfflictedMind(mind,{...nearInput,contactMode:directive.mode},.1);
  assert.equal(decision.mode,'warn');assert.equal(decision.hostile,false);
  directive=m.step(.1,context(actor({eligible:false,contactWarning:true}),near));
  assert.equal(directive.mode,'attack');
 }
 const decision=stepAfflictedMind(mind,{...nearInput,contactMode:directive.mode},.25);
 assert.equal(decision.mode,'hunt');assert.equal(decision.hostile,true);
 assert.equal(notes.some(n=>n.kind==='attack'),false);
 // Still do not assert an attack was seen until the normal enemy lane
 // actually commits its swing.
 assert.equal(m.step(.1,context(actor({eligible:false,contactHostile:true}),near)).mode,'attack');
 assert.equal(m.step(.1,context(actor({eligible:false,contactHostile:true,attacking:true}),near)),null);
 assert.equal(notes.filter(n=>n.kind==='attack').length,1);
});

test('bank-backed generic openings do not alter exact dedicated dialogue, weather statements require current rain',()=>{
 const a=actor({actorId:'city_infected_trick_alley',x:-40,z:928}),p=P(-40,934);
 const {m,notes}=make();m.step(.1,context(a,p,{env:{rain:.6}}));
 assert.equal(m.display.line,"That rain's not letting up.");
 assert.deepEqual(notes.map(n=>n.kind),['greeting']);
 const dedicated=make();dedicated.m.step(.1,context(actor(),P(),{env:{rain:.2}}));
 assert.equal(dedicated.m.display.line,L.operatorOpening);
 const talk=make(),ta=actor({actorId:'city_infected_talk_market',kind:'infected_talk'});
 const wet=context(ta,P(),{env:{rain:.5}});
 talk.m.step(.1,wet);talk.m.choose('hello');talk.m.step(.1,wet);delay(talk.m,wet,1.2);
 assert.equal(talk.m.display.line,"Those drops get through everything, don't they?");
 assert.equal(talk.notes.some(n=>n.kind==='claim'),false);
});

test('rejected first observation cannot consume an actor or emit an unrecordable encounter',()=>{
 let used=0;
 const m=createContactSession({onRecord:()=>false,onResolve:()=>used++});
 assert.equal(m.step(.1,context()),null);assert.equal(m.display.line,'');assert.equal(used,0);
});

function genericQuestion(m,ctx){
 m.step(.1,ctx);assert.equal(m.choose('question'),true);m.step(.1,ctx);delay(m,ctx,1.3);
}
test('wayfinding offer is a separate optional contact with no station disclosure or invented destination',()=>{
 const a=actor({actorId:'city_infected_trick_alley',x:-40,z:928}),p=P(-40,934);
 const ctx=context(a,p,{flags:{}}),{m,notes}=make();
 genericQuestion(m,ctx);
 assert.deepEqual(m.display.choices.map(x=>x.id),['route','leave']);
 assert.equal(m.choose('route'),true);m.step(.1,ctx);delay(m,ctx,1.2);
 assert.equal(m.display.line,L.routeOffer+' '+L.routeInvite);
 assert.deepEqual(notes.map(n=>n.kind),['greeting','help','invitation']);
 assert.equal(m.choose('keepDistance'),true);
 const close=context(a,P(a.x,a.z+2.9));
 assert.equal(m.step(.1,close).mode,'withdraw','explicit refusal wins over simultaneous movement');
 assert.equal(m.display.line,L.distanceReply);
 assert.equal(notes.some(n=>n.kind==='attack'||n.kind==='claim'),false);
});
test('a voluntary route-help approach still requires normal real warning and committed swing',()=>{
 const a=actor({actorId:'city_infected_trick_alley',x:-40,z:928}),ctx=context(a,P(-40,934));
 const {m,notes}=make();genericQuestion(m,ctx);m.choose('route');m.step(.1,ctx);delay(m,ctx,1.2);
 const close=P(a.x,a.z+2.8);assert.equal(m.step(.1,context(a,close)).mode,'attack');
 assert.equal(notes.some(n=>n.kind==='attack'),false);
 assert.equal(m.step(.1,context({...a,contactWarning:true,eligible:false},close)).mode,'attack');
 assert.equal(notes.some(n=>n.kind==='attack'),false);
 m.step(.1,context({...a,attacking:true,contactHostile:true,eligible:false},close));
 assert.equal(notes.filter(n=>n.kind==='attack').length,1);
});
test('shelter variation requires both current rain and an actual approach to a real door when spoken',()=>{
 const a=actor(),ctx=context(a,P(),{env:{rain:.6}});
 const real=make();genericQuestion(real.m,ctx);
 assert.deepEqual(real.m.display.choices.map(x=>x.id),['shelter','leave']);
 real.m.choose('shelter');real.m.step(.1,ctx);delay(real.m,ctx,1.2);
 assert.equal(real.m.display.line,L.shelterOffer+' '+L.shelterInvite);
 assert.equal(real.notes.some(n=>n.kind==='claim'),false);
 for(const changed of [
   {...ctx,env:{rain:0}},
   {...ctx,doors:{fake:{x:100,z:100}}},
   {...ctx,world:{boxes:[{x:door.x-.6,z:door.z+.9,rx:.4,rz:.25}],circles:[]}}
 ]){
   const v=make();genericQuestion(v.m,ctx);v.m.choose('shelter');v.m.step(.1,ctx);delay(v.m,changed,1.2);
   assert.equal(v.notes.some(n=>n.kind==='help'||n.kind==='invitation'),false);
 }
});
test('Talk can continue ordinary conversation once, stumbles, and departs without becoming a lure',()=>{
 const a=actor({actorId:'city_infected_talk_market',kind:'infected_talk'}),ctx=context(a),{m,notes}=make();
 m.step(.1,ctx);m.choose('hello');m.step(.1,ctx);delay(m,ctx,1.15);
 assert.equal(m.choose('continueTalk'),true);
 m.step(.1,ctx);delay(m,ctx,1.2);
 assert.equal(m.display.line,L.talkContinueReply);
 assert.equal(notes.some(n=>n.kind==='unanswered'),true);
 assert.equal(delay(m,ctx,2.6).mode,'withdraw');
 assert.equal(notes.some(n=>n.kind==='attack'||n.kind==='invitation'||n.kind==='claim'),false);
});
