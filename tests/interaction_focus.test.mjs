import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInteractionFocus} from '../src/station/interaction_focus.js';
const q=(n,x,z)=>({n,x,z});
test('nearby focus favors facing in a close tie, but an obvious nearest object wins',()=>{
 const F=createInteractionFocus(),a=q('behind',0,-1.5),b=q('ahead',0,1.55),P={x:0,z:0,hx:0,hz:1};
 assert.equal(F.update([a,b],P).target,b);
 const veryClose=q('near',0,-.25);
 assert.equal(F.update([a,b,veryClose],P).target,veryClose);
});
test('hysteresis avoids jitter; explicit cycle remains locked until movement or range loss',()=>{
 const F=createInteractionFocus(),a=q('A',-1,0),b=q('B',1,0),P={x:0,z:0,hx:0,hz:1};
 assert.equal(F.update([a,b],P,{scene:'0'}).target,a);
 assert.equal(F.update([a,b],{...P,x:.025},{scene:'0'}).target,a);
 assert.equal(F.cycle().target,b);
 assert.ok(F.update([a,b],P,{scene:'0'}).manual);
 assert.equal(F.update([a,b],P,{scene:'0'}).target,b);
 assert.equal(F.update([a,b],{...P,x:-.91},{scene:'0'}).target,a);
 assert.equal(F.state.manual,false);
});
test('cannot cycle to forbidden or out-of-reach objects or stale choices after load',()=>{
 const F=createInteractionFocus(),a=q('door',1,0),b=q('behind wall',0,1),far=q('far',3.01,0),P={x:0,z:0,hx:1,hz:0};
 let r=F.update([a,b,far],P,{scene:'1',eligible:x=>x===a||x===far});
 assert.equal(r.count,1);assert.equal(r.target,a);
 F.pin();const newRoom=q('new door',2,0);
 r=F.update([newRoom],P,{scene:'2'});
 assert.equal(r.target,newRoom);assert.equal(r.manual,false);
 assert.equal(F.update([],P).target,null);
});

test('captured displayed selection still acts on the same eligible target after a focus reorder',()=>{
 const F=createInteractionFocus(),a=q('Relay racks',0,0),b=q('Sign-in log',1.2,0),c=q('Server racks',-1.4,0),p={x:.25,z:1,hx:0,hz:-1};
 assert.equal(F.update([a,b,c],p,{scene:'0:1'}).target,a);
 const captured=F.state.target;
 F.update([a,b,c],{...p,x:1.1},{scene:'0:1'});
 assert.equal(F.select(captured).target,a);assert.equal(F.state.manual,true);
 assert.equal(F.update([a,b,c],{...p,x:1.1},{scene:'0:1'}).target,a);
 assert.notEqual(F.cycle().target,a);
 F.update([a,b,c],{x:8,z:8},{scene:'0:1'});assert.equal(F.select(captured),null);
 F.update([q('new room',.25,1)],p,{scene:'0:2'});assert.equal(F.select(captured),null);
 F.update([a,b,c],p,{scene:'0:1',eligible:o=>o!==a});assert.equal(F.select(captured),null);
});

test('known cottage table is preferred at its real spawn, without hiding the side exit or changing manual focus', async()=>{
 const {roomObjectiveProp}=await import('../src/station/interaction_focus.js');
 const {createStory}=await import('../src/station/story/core.js');
 const {guide}=await import('../src/station/story/guide.js');
 const {HUB}=await import('../src/station/interiors_hub_layout.js');
 const room=HUB.ROOMS.cottage,p={x:300+room.spawn[0],z:300+room.spawn[1]};
 const objects=[...room.io.map(q=>({...q,x:q.dx+300,z:q.dz+300})),{n:room.exitLabel,x:300+room.exit[0],z:300+room.exit[1]}];
 const exit=objects.at(-1),table=objects.find(q=>q.n==='Kitchen table');
 const story=createStory();story.flag('chapterOne');story.flag('arrived');
 const where={map:0,room:9,building:'cottage'},scene='0:9:cottage';
 const target=guide(story.S,where).target;
 const F=createInteractionFocus();
 assert.equal(F.update(objects,p,{scene}).target,exit,'original ambiguity at real spawn');
 const preferred=roomObjectiveProp(target,objects,where);
 assert.equal(preferred,table);
 let focus=F.update(objects,p,{scene,preferred});
 assert.equal(focus.target,table);assert.equal(focus.count,2);
 assert.equal(F.cycle().target,exit,'X still reaches the exit');
 focus=F.update(objects,p,{scene,preferred});assert.equal(focus.target,exit);assert.equal(focus.manual,true);
 focus=F.update(objects,{...p,x:p.x-.9},{scene,preferred});assert.equal(focus.target,table);assert.equal(focus.manual,false);
 assert.equal(F.update(objects,p,{scene,preferred,eligible:q=>q!==table}).target,exit,'no new eligibility');
 assert.equal(F.update(objects,{x:300+room.exit[0]-.1,z:300+room.exit[1]},{scene,preferred}).target,exit,'no extended reach');
 assert.equal(roomObjectiveProp(target,objects,{...where,building:'shed'}),null);
 assert.equal(roomObjectiveProp(target,objects,{...where,map:2}),null);
 story.search('cottage');
 assert.equal(roomObjectiveProp(guide(story.S,where).target,objects,where),null,'after recording evidence no clue priority');
});

test('room fades synchronously clear old focus and prompt before accepting another input',async()=>{
 const {readFileSync}=await import('node:fs');
 const main=readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 const clear=main.slice(main.indexOf('function clearWorldFocus()'),main.indexOf('const capturePrompt='));
 const calls=[];let near={n:'Old stairs'},focusMark={hidden:false};
 const interactionFocus={clear:()=>calls.push('focus')},setPr=v=>calls.push(v);
 const reset=new Function('interactionFocus','setPr','focusMark', 'let near={n:"old stairs"};'+clear+'clearWorldFocus();return near;');
 assert.equal(reset(interactionFocus,setPr,focusMark),null);assert.deepEqual(calls,['focus','']);assert.equal(focusMark.hidden,true);
 for(const start of ['function go(to','async function goB(id,q)']){
  const at=main.indexOf(start),section=main.slice(at,main.indexOf('fd.style.opacity=0;setTimeout',at)+95);
  assert.match(section,/return;clearWorldFocus\(\);crouchDodge\.cancel/);
  assert.match(section,/setTimeout\(\(\)=>\{clearWorldFocus\(\);busy=false\},350\)/);
 }
});
