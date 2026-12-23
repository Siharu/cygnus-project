import test from 'node:test';
import assert from 'node:assert/strict';
import { createContactWitness } from '../src/station/contact_witness.js';
import { opaqueContactId } from '../src/station/strayed_contacts.js';
import { recordContact,finishContact,contactResolved,contactExperience } from '../src/station/story/contact_review.js';

const person=(id='figure',x=2,z=0,kind='infected_think')=>({id,kind,x,z,profile:{friendlyAtRange:true,category:'infected'},mesh:{visible:true},atkT:0});
const husk=(id='creature',x=4,z=1)=>({id,kind:'skoth',x,z,profile:{category:'husk'},mesh:{visible:true}});
function harness() {
  const S={play:10,contacts:[]};
  const witness=createContactWitness({onRecord:o=>recordContact(S,o),onFinish:id=>finishContact(S,id)});
  const ctx={eligible:true,P:{x:0,z:0},world:{boxes:[],circles:[]},isOnScreen:()=>true,actors:[]};
  return {S,witness,ctx,step:(actors,more={})=>witness.step(.1,{...ctx,...more,actors})};
}
const rec=(S,a)=>S.contacts.find(c=>c.id===opaqueContactId(a.id));
test('actual rendered player strike, not telegraph or hidden identity; dedupes and preserves role neutrality',()=>{
  const {S,step}=harness(),a=person();
  a.contactWarning=true;step([a]);assert.equal(S.contacts.length,0);
  a.atkT=.4;a.contactHostile=true;step([a]);step([a]);
  const r=rec(S,a);assert.equal(r.facts.length,1);
  assert.equal(r.facts[0].kind,'attack');assert.equal(r.resolved,true);
  assert.doesNotMatch(JSON.stringify(r),/infected|Strayed|figure/i); // neutral opaque ID; copy says person
});
test('never consumes a possible dialogue or overwrites an active session fact',()=>{
  const {S,step}=harness(),a=person('talker',2,0,'infected_trick');
  a.atkT=.6;a.contactHostile=true;
  step([a],{activeActorId:a.id});assert.equal(S.contacts.length,0);
  step([a]);assert.equal(rec(S,a).facts[0].kind,'attack');assert.equal(contactResolved(S,opaqueContactId(a.id)),false);
  // Talk cannot produce a player attack observation from even stale invalid state.
  const t=person('genuine-caller',2,0,'infected_talk');t.atkT=.6;t.contactHostile=true;
  step([t]);assert.equal(rec(S,t),undefined);
});
test('a witnessed action never overwrites a fact already recorded in dialogue',()=>{
  const {S,step,witness}=harness(),a=person('caller',2,0,'infected_trick');
  const id=opaqueContactId(a.id);
  recordContact(S,{contactId:id,kind:'attack',text:'The stranger moved to strike when I came closer.',location:'city'});
  finishContact(S,id);
  a.atkT=.4;a.contactHostile=true;step([a]);
  witness.reset();step([a]);
  assert.equal(S.contacts.length,1);
  assert.equal(rec(S,a).facts.length,1);
  assert.equal(rec(S,a).facts[0].text,'The stranger moved to strike when I came closer.');
  assert.equal(rec(S,a).resolved,true);
});
test('clash requires actual committed swing and both participants visible / line of sight; not a player strike',()=>{
  const {S,step}=harness(),a=person(),b=husk();
  a.factionNotice={target:b};step([a,b]);assert.equal(S.contacts.length,0);
  a.factionSwing={target:b,left:.5};b.mesh.visible=false;step([a,b]);assert.equal(S.contacts.length,0);
  b.mesh.visible=true;step([a,b],{isOnScreen:q=>q!==b});assert.equal(S.contacts.length,0);
  step([a,b],{world:{boxes:[{x:3,z:.5,rx:.45,rz:.4}],circles:[]}});assert.equal(S.contacts.length,0);
  step([a,b]);assert.deepEqual(rec(S,a).facts.map(x=>x.kind),['husk-clash']);
  assert.match(rec(S,a).facts[0].text,/swing at a creature/);
  const c=person('talker',2,0,'infected_talk');b.factionSwing={target:c,left:.3};step([b,c]);
  assert.deepEqual(rec(S,c).facts.map(x=>x.kind),['husk-clash']);assert.equal(rec(S,c).resolved,false);
  assert.match(rec(S,c).facts[0].text,/creature swing at/);
});
test('withdrawal requires continuous witnessed actual movement; visibility break, player movement and teleport are not a departure',()=>{
  const {S,step}=harness(),a=person('talker',2,0,'infected_talk');
  a.afflictedMind={mode:'withdraw'};
  step([a]);step([a],{P:{x:-3,z:0}});assert.equal(S.contacts.length,0);
  a.x=9;step([a]);assert.equal(S.contacts.length,0);
  a.x=9.3;step([a]);a.mesh.visible=false;step([a]);a.mesh.visible=true;a.x=9.7;step([a]);assert.equal(S.contacts.length,0);
  a.x=10.1;step([a]);a.x=10.5;step([a]);assert.equal(rec(S,a).facts[0].kind,'withdrawal');
  assert.equal(rec(S,a).resolved,false);
});
test('observations from separate actual outcomes broaden familiarity without repeat farming',()=>{
  const {S,step,witness}=harness(),a=person('a'),b=person('b'),c=husk();
  a.atkT=.4;a.contactHostile=true;step([a]);
  b.factionSwing={target:c,left:.5};step([b,c]);
  assert.equal(contactExperience(S),2);
  witness.reset();step([a]);step([b,c]);assert.equal(contactExperience(S),2);
});
test('not running or not eligible safely suppresses observations and resets movement samples',()=>{
  const {S,ctx,witness,step}=harness(),a=person();a.atkT=.4;a.contactHostile=true;
  witness.step(0,{...ctx,actors:[a]});step([a],{eligible:false});step([a],{isOnScreen:()=>false});assert.equal(S.contacts.length,0);
});

// Integration fixture: actual Three actors and ENEMIES.update execute the
// normal warning/strike/faction lanes. Only image pixel decode is shimmed.
test('live enemy simulation generates the committed strike that the witness records',async t=>{
  const T=await import('../lib/three-r187/build/three.module.js');
  const {createEnemies}=await import('../src/station/enemies.js');
  const oldDoc=globalThis.document,oldImage=globalThis.Image;
  globalThis.document={createElement(){
    const canvas={width:1,height:1};
    const getImageData=(x,y,w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});
    const gradient={addColorStop(){}};
    const g=new Proxy({canvas,getImageData,createImageData:(w,h)=>getImageData(0,0,w,h),
      createRadialGradient:()=>gradient,createLinearGradient:()=>gradient,measureText:()=>({width:1})},
      {get:(o,k)=>k in o?o[k]:()=>{}});
    canvas.getContext=()=>g;return canvas;
  }};
  globalThis.Image=class{width=6;height=8;set src(v){this.onload?.();}};
  t.after(()=>{globalThis.document=oldDoc;globalThis.Image=oldImage;});
  const {S,witness}=harness(),enemies=createEnemies({T,sc:new T.Scene(),say:()=>{},sfx:()=>{}});
  const P={x:0,z:1001.5,hx:0,hz:-1};
  const context={P,here:true,map:2,view:0,origin:{x:0,z:1000},cityVisited:true,
    daylight:1,lampFactor:0,boxes:[],circles:[],lights:[],col:()=>{},elev:()=>0,reduced:true,moving:false};
  enemies.update(.05,context);
  const a=enemies.actors.find(q=>q.kind==='infected_think');assert.ok(a);
  for(let i=0;i<enemies.actors.length;i++){
    const q=enemies.actors[i];if(q!==a){q.x=q.homeX=400+i*20;q.z=q.homeZ=1300+i*20;q.patrol=null;}
  }
  a.x=a.homeX=0;a.z=a.homeZ=1000;a.hx=0;a.hz=1;a.atkT=a.stun=a.retreat=0;a.afflictedMind=null;
  const tick=()=>{enemies.update(.05,context);witness.step(.05,{eligible:true,P,actors:enemies.actors,world:context,isOnScreen:()=>true});};
  for(let i=0;i<10;i++)tick();
  assert.equal(S.contacts.length,0,'visible warning not a strike');
  for(let i=0;i<70&&!rec(S,a);i++)tick();
  assert.ok(a.atkT>0,'normal committed animation was generated');
  assert.deepEqual(rec(S,a).facts.map(f=>f.kind),['attack']);
  assert.equal(rec(S,a).resolved,true);
});
