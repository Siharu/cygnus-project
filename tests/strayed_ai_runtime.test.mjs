import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {createEnemies} from '../src/station/enemies.js';
import {createContactSession,opaqueContactId} from '../src/station/strayed_contacts.js';

// Exercise actual actor update and encounter controller against a small
// deterministic scene. Canvas/Image shims replace only pixel decoding;
// Three objects, sensing, state, movement and melee contact are live.
function simulation(t){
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
  globalThis.Image=class{
    width=6;height=8;
    set src(v){this.onload?.();}
  };
  t.after(()=>{globalThis.document=oldDoc;globalThis.Image=oldImage;});
  const hits=[],messages=[],sightings=[];
  const enemies=createEnemies({T,sc:new T.Scene(),say:text=>messages.push(text),sfx:()=>{}});
  const P={x:-17.7,z:893.4,hx:0,hz:-1};
  const context={P,here:true,map:2,view:0,origin:{x:0,z:1000},cityVisited:true,
    daylight:1,lampFactor:0,boxes:[],circles:[],lights:[],col:()=>{},elev:()=>0,
    reduced:true,moving:false,onPlayerHit:a=>hits.push(a.kind),onSight:kind=>sightings.push(kind)};
  const update=(dt=.05,directive=null)=>enemies.update(dt,{...context,strayedContact:directive});
  update();
  const shop=enemies.actors.find(a=>a.id==='city_infected_trick_shop_contact');
  const talk=enemies.actors.find(a=>a.id==='city_infected_talk_market');
  assert.ok(shop&&talk);
  // Eliminate unrelated ambient combat from this isolated fixture.
  for(let i=0;i<enemies.actors.length;i++){
    const a=enemies.actors[i];
    if(a!==shop){a.x=a.homeX=400+i*20;a.z=a.homeZ=1300+i*20;a.patrol=null;}
  }
  shop.x=shop.homeX=-17.7;shop.z=shop.homeZ=887.4;shop.hx=0;shop.hz=1;
  shop.stun=shop.retreat=shop.atkT=0;shop.afflictedMind=null;shop.factionSwing=shop.factionNotice=null;
  update();
  return {enemies,P,shop,talk,hits,messages,sightings,context,update};
}

test('actual optional operator contact holds real actor, authorizes normal warning only on voluntary approach, and records witnessed commitment',t=>{
  const {enemies,P,shop,hits,sightings,context,update}=simulation(t);
  const records=[],resolved=new Set();
  const session=createContactSession({onRecord:r=>records.push(r),isResolved:id=>resolved.has(id),onResolve:id=>resolved.add(id)});
  function tick(dt=.05){
    const directive=session.step(dt,{eligible:true,P,actors:enemies.contactCandidates,world:context,
      flags:{cityCall:true},isOnScreen:()=>true});
    update(dt,directive);
  }
  tick();
  assert.equal(session.phase,'opening');
  assert.ok(session.choose('identify'));
  for(let i=0;i<40;i++)tick();
  assert.equal(session.phase,'claim');
  assert.match(session.display.line,/Come inside/);
  assert.ok(records.some(r=>r.kind==='claim'));
  assert.equal(shop.atkT,0);
  assert.equal(shop.contactHostile,false);
  assert.ok(Math.hypot(shop.x+17.7,shop.z-887.4)<.1,'held position');
  // An invitation does not cause a hit; player deliberately moves closer.
  P.z=shop.z+2.8;tick();
  assert.equal(session.phase,'attack');
  for(let i=0;i<28;i++)tick();
  assert.equal(hits.length,0);
  assert.ok(shop.contactWarning&&!shop.atkT);
  for(let i=0;i<50&&!records.some(r=>r.kind==='attack');i++)tick();
  assert.ok(records.some(r=>r.kind==='attack'),'controller actually sees the committed normal swing');
  assert.ok(resolved.has(opaqueContactId(shop.id)));
  assert.ok(!sightings.some(k=>k.startsWith('infected_')),'no hidden classification note');
});

test('actual Talk actor withdraws during failed contact and cancels injected stale attack without damage',t=>{
  const {enemies,P,shop,talk,hits,sightings,update}=simulation(t);
  shop.x=shop.homeX=900;shop.z=shop.homeZ=1600;
  talk.x=talk.homeX=0;talk.z=talk.homeZ=1000;talk.hx=0;talk.hz=1;
  talk.stun=talk.retreat=0;talk.atkT=.6;talk.afflictedMind=null;talk.factionSwing=null;
  P.x=0;P.z=1001.2;
  for(let i=0;i<30;i++)update(.05,{actorId:talk.id,mode:'attack'});
  assert.ok(talk.z<999,'Talk attempts actual retreat from perceived human');
  assert.equal(talk.atkT,0);
  assert.equal(talk.contactHostile,false);
  assert.equal(talk.contactWarning,false);
  assert.ok(!hits.includes(talk.kind));
  assert.ok(!sightings.some(k=>k.startsWith('infected_')));
});

test('actual rejected operator invitation sends the actor away and does not manufacture an attack record',t=>{
  const {enemies,P,shop,hits,context,update}=simulation(t);
  const records=[],resolved=new Set();
  const session=createContactSession({onRecord:r=>records.push(r),isResolved:id=>resolved.has(id),onResolve:id=>resolved.add(id)});
  const tick=()=>update(.05,session.step(.05,{eligible:true,P,actors:enemies.contactCandidates,world:context,
    flags:{cityCall:true},isOnScreen:()=>true}));
  tick();assert.ok(session.choose('identify'));
  for(let i=0;i<40;i++)tick();
  assert.equal(session.phase,'claim');
  const initial=Math.hypot(shop.x-P.x,shop.z-P.z);
  assert.ok(session.choose('leave'));
  for(let i=0;i<60;i++)tick();
  assert.ok(Math.hypot(shop.x-P.x,shop.z-P.z)>initial+.6);
  assert.equal(shop.atkT,0);
  assert.equal(hits.length,0);
  assert.ok(!records.some(r=>r.kind==='attack'));
  assert.ok(resolved.has(opaqueContactId(shop.id)));
});

test('actual locally seen Husk interrupts a held Trick exchange without fake claim or hit',t=>{
 const {enemies,P,shop,hits,context,update}=simulation(t);
 const records=[];
 const session=createContactSession({onRecord:r=>records.push(r)});
 const tick=()=>update(.05,session.step(.05,{eligible:true,P,actors:enemies.contactCandidates,
  world:context,flags:{cityCall:true},isOnScreen:()=>true}));
 tick();assert.equal(session.phase,'opening');
 const husk=enemies.actors.find(a=>a.kind==='skoth');
 husk.x=husk.homeX=shop.x;husk.z=husk.homeZ=shop.z+2;
 husk.atkT=husk.stun=husk.retreat=0;husk.hx=0;husk.hz=-1;
 tick();assert.ok(enemies.contactCandidates.find(a=>a.actorId===shop.id)?.actualHuskThreat);
 tick();assert.equal(session.phase,null);
 assert.ok(!records.some(r=>['claim','attack'].includes(r.kind)));
 assert.equal(hits.length,0);
});
