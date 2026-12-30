import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { companionAudio } from '../assets/companion/reactions.js';
import { updateCompanionVoice } from '../src/station/companion_affection.js';
import { createStory, fresh, BAG_SLOTS, STACK } from '../src/station/story/core.js';
import { collectCrateLoot, remainingCrateLoot, worldSupply, crateKey } from '../src/station/story/items.js';
import { HUB } from '../src/station/interiors_hub_layout.js';
import { samplePickup } from '../src/station/pickup_presentation.js';

const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const main=source('src/station/main.js');
const fn=(from,to)=>main.slice(main.indexOf(from),main.indexOf(to));
test('same animal one voice, real clip routing and priority: urgent alerts interrupt social audio and buffers disconnect once',async()=>{
 const calls=[],nodes=[],decoded=[];
 const original=globalThis.fetch;
 const makeNode=(x={})=>{
  const n={...x,outputs:[],disconnectCount:0,connect(o){this.outputs.push(o)},disconnect(){this.disconnectCount++}};nodes.push(n);return n;
 };
 let serial=0;
 const ac={state:'running',currentTime:0,decodeAudioData:async b=>{decoded.push(b);return{duration:2}},createGain:()=>makeNode({gain:{value:0}}),createStereoPanner:()=>makeNode({pan:{value:0}}),createBufferSource:()=>makeNode({id:++serial,start(){calls.push(this)},stop(){this.stopped=true;this.onended?.()}})};
 const out={};
 try {
  globalThis.fetch=async u=>{
   const file=new URL(u);assert.ok(existsSync(file),file.pathname);
   const bytes=readFileSync(file);assert.equal(bytes.toString('ascii',0,4),'RIFF');
   return{arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
  };
  const play=companionAudio(ac,out);
  await new Promise(r=>setImmediate(r));
  assert.equal(decoded.length,8);
  assert.equal(play('Shu_hiding',0,4,{gain:.25,pan:-.42}),true);
  assert.equal(calls.length,1);
  const first=calls[0],gain=first.outputs[0],pan=gain.outputs[0];
  assert.equal(gain.gain.value,.67*.25);
  assert.equal(pan.pan.value,-.42);
  assert.equal(pan.outputs[0],out);
  assert.equal(play('Shu_soft_reply',0,6),true);assert.equal(calls.length,1); // same actor cannot overlap
  assert.equal(play('Shu-Hiss',0,5),true);assert.equal(calls.length,2);
  assert.equal(first.stopped,true);
  first.onended();assert.equal(first.disconnectCount,1);assert.equal(gain.disconnectCount,1);assert.equal(pan.disconnectCount,1);
  assert.equal(play('Shu-Yowl',0,5),true);assert.equal(calls.length,2); // urgent already audible
  assert.equal(play('Bimo_greeting',0,6),true);assert.equal(calls.length,3); // distinct animal
  calls[1].onended();
  ac.currentTime=3;
  assert.equal(play('Shu_soft_reply',0,6),true);assert.equal(calls.length,4);
  calls[3].onended();
  assert.equal(play('Shu_soft_reply',0,6),true);assert.equal(calls.length,4); // key cooldown
  assert.equal(play('Shu_soft_reply',16,6),false);assert.equal(calls.length,4);
  ac.state='suspended';assert.equal(play('Bimo_warning',0,1),false);
 } finally{globalThis.fetch=original;}
});
test('pen voice is once per visit, not restarted after pet; distinct actual greeting tokens and supported Shu lift',()=>{
 const state={},voices=[],play=(...a)=>(voices.push(a[0]),true);
 const pen='Shu_hiding',lift={};
 for(let n=0;n<4;n++)updateCompanionVoice(state,'Shu',{pen,range:2},play);
 // First airborne/support contact is the earliest allowed voice. No cue on liftoff attempt.
 for(let n=0;n<4;n++)updateCompanionVoice(state,'Shu',{pen,action:'lift',token:lift,range:Infinity},play);
 assert.deepEqual(voices,[pen]);
 for(let n=0;n<100;n++)updateCompanionVoice(state,'Shu',{pen,action:'lift',token:lift,range:1},play);
 updateCompanionVoice(state,'Shu',{pen,action:'lift',token:lift,range:Infinity},play);
 updateCompanionVoice(state,'Shu',{pen,range:1},play);
 assert.deepEqual(voices,[pen,'Shu_soft_reply']);
 for(let n=0;n<8;n++)updateCompanionVoice(state,'Shu',{action:'pet',token:lift,range:1},play);
 assert.deepEqual(voices,[pen,'Shu_soft_reply','Shu_soft_reply']);
 const dog={};
 for(let n=0;n<10;n++)updateCompanionVoice(dog,'Bimo',{action:'pet',token:lift,range:1},play);
 const greet={};
 updateCompanionVoice(dog,'Bimo',{action:'greeting',token:greet,range:1},play);
 assert.deepEqual(voices.slice(-2),['Bimo_greeting','Bimo_greeting']);
 // A real unavailable clip retries only while the same event exists. If
 // player cancels/leaves before loading, there is no delayed ghost reply.
 const waiting={};
 updateCompanionVoice(waiting,'Shu',{action:'lift',token:lift,range:1},()=>false);
 updateCompanionVoice(waiting,'Shu',{range:1},play);
 assert.equal(voices.length,5);
 // New visit after actor is hidden starts a completely fresh pen event.
 updateCompanionVoice({},'Shu',{pen,range:1},play);
 assert.equal(voices.at(-1),pen);
});
test('production story calling owns only exterior clue; inside actors cannot trigger oscillator duplicate; genuine cat clip preferred',()=>{
 const game=source('src/station/story/game.js');
 const stage=game.slice(game.indexOf('function calling(dt, a)'),game.indexOf('function arrive()'));
 const flags={chapterOne:true,barking:true,bimoScoutDemo:true},state={flags,done:{}};
 let oscillator=0,played=[],calls=[];
 const p=(value=0)=>({value,setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}});
 const node=x=>({...x,connect(){},disconnect(){}});
 const ac={state:'running',currentTime:0,createOscillator:()=>{oscillator++;return node({frequency:p(),start(){},stop(){}})},
  createGain:()=>node({gain:p()}),createBiquadFilter:()=>node({frequency:p(),Q:p()}),createStereoPanner:()=>node({pan:p()})};
 const make=new Function('S','api','shutIn','PENS','animalCallProximity', `let callT=0;${stage}return calling;`);
 const api={audioCtx:()=>({ac,out:{}}),animalCall:(...a)=>(played.push(a),true)};
 const pens={Bimo:{noise:'bark'},Shu:{noise:'meow'}};
 const invoke=(a)=>make(()=>state,api,()=>true,pens,()=>({gain:.5,pan:-.2}))(1,a);
 invoke({map:0,room:9,building:'shed'});assert.equal(oscillator,0);assert.equal(played.length,0);
 invoke({map:0,room:-1});assert.equal(oscillator,2);assert.equal(played.length,0); // preserve story bark, not whimper
 state.done['OP-04']=true;
 invoke({map:0,room:9,building:'depot'});assert.equal(oscillator,2);assert.equal(played.length,0);
 invoke({map:0,room:-1});assert.equal(oscillator,2);assert.deepEqual(played,[['Shu_hiding',.5,-.2]]);
 api.animalCall=(...a)=>(calls.push(a),false);
 invoke({map:0,room:-1});assert.equal(oscillator,3);assert.equal(calls.length,1); // failed clip fallback
 assert.match(main,/if\(!palHere\(p\)\|\|hang\)\{p.voiceState=\{\}/);
 assert.match(main,/voiceAction!=='lift'\|\|ctx.pairContact.airborne/);
});
test('real pryCrate transaction selects exact newly accepted items and never animates full/repeated inventory claims',()=>{
 const source=fn('function pryCrate(q){','// Optional encounter uses the same committed melee');
 assert.ok(source);
 const invoke=new Function('G','hasCrowbar','toast','sfx','BI','BQ','IOB','startCratePickup','near',source+';return pryCrate;');
 for(const id of ['shed','depot']){
  const crate=HUB.ROOMS[id].io.find(q=>q.t==='pry');
  const story=createStory(fresh()),calls=[],sounds=[],swaps=[],objects=[crate];
  story.S.bag=Array.from({length:BAG_SLOTS},(_,i)=>({id:i===0?crate.loot[0].id:'test'+i,qty:i===0?STACK-1:STACK,def:{n:'Test'}}));
  const game={story,collectCrate:q=>collectCrateLoot(q,story.S.taken,it=>{
   if(!story.addItem(it.id,worldSupply(it)))return false;
   story.S.taken.push(it.key);return true;
  }),mark(){}};
  let cb=false;
  const pry=invoke(game,()=>cb,()=>{},k=>sounds.push(k),{swapProp:(...a)=>swaps.push(a)},id,objects,(q,items)=>calls.push(items.map(i=>i.id)),crate);
  pry(crate);assert.equal(calls.length,0);assert.equal(swaps.length,0);assert.equal(story.S.taken.length,0);
  cb=true;pry(crate);assert.equal(swaps.length,1);assert.deepEqual(calls,[[crate.loot[0].id]]);assert.equal(objects.length,1);
  pry(crate);assert.equal(calls.length,1);assert.equal(swaps.length,1);
  assert.equal(remainingCrateLoot(crate,story.S.taken).length,crate.loot.length-1);
  story.S.bag.splice(1,1);
  pry(crate);assert.deepEqual(calls[1],[crate.loot[1].id]);assert.equal(new Set(story.S.taken).size,2);
  assert.equal(story.S.taken.filter(x=>x===crateKey(crate,crate.loot[0])).length,1);
  if(!remainingCrateLoot(crate,story.S.taken).length)assert.equal(objects.length,0);
 }
});
test('real native visual queue shows each accepted item in authored order, skips missing art, cancels when scene changes',()=>{
 const snippet=fn('function startCratePickup(q,items){','// Approach only legitimate pickup');
 const invoke=new Function('BQ','MELEE','P','clock','crateRimContact','canReachContact','clearPickupVisual','focusScene','BI','beginPickupVisual',
 snippet+';return startCratePickup;');
 let scene='shed',begun=[],clear=0;
 const args=['shed',{phase:'idle'},{swingUntil:0},1,()=>({x:2,y:1,z:2}),()=>true,()=>clear++,()=>scene,
  {crateLootSprite:(_,id)=>id==='bad'?null:{id,visible:false,material:{dispose(){}}}},
  (art,center,action,opts)=>{begun.push({art,action,opts});return true;}];
 const start=invoke(...args);
 assert.equal(start({},[]),false);assert.equal(clear,0);
 assert.equal(start({},['a','bad','b','c'].map(id=>({id}))),true);assert.equal(clear,1);
 assert.equal(begun[0].art.id,'a');assert.equal(begun[0].art.visible,false);assert.equal(begun[0].opts.hidden,true);
 begun[0].opts.after();assert.equal(begun.length,2);assert.equal(begun[1].art.id,'b');
 scene='elsewhere';begun[1].opts.after();assert.equal(begun.length,2);
 assert.equal(samplePickup({}, {sameScene:false,sameGesture:true,visible:true,action:'reach',age:.7}).phase,'clear');
});
