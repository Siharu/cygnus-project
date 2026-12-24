import test from 'node:test';import assert from 'node:assert/strict';
import {createSecretMusic,SECRET_MUSIC_TRACKS} from '../src/station/secret_music.js';

const settle=()=>new Promise(r=>setImmediate(r));
class FakeAudio{
 constructor(src){Object.assign(this,{src,paused:true,currentTime:0,playCalls:0,pauseCalls:0,pending:[],behavior:'ok'});}
 play(){this.playCalls++;if(this.behavior==='reject')return Promise.reject(new Error('NotAllowedError'));if(this.behavior==='pending')return new Promise((resolve,reject)=>this.pending.push({resolve,reject}));this.paused=false;return Promise.resolve();}
 pause(){this.pauseCalls++;this.paused=true;}
 release(){this.paused=false;this.pending.shift()?.resolve();}
 removeAttribute(k){this[k]='';}load(){this.unloaded=true;}
}
function fixture(){
 const elements=[],connections=[],gains=[],sources=[],listeners=new Map();
 const doc={hidden:false,addEventListener(k,fn){listeners.set(k,fn);},removeEventListener(k,fn){if(listeners.get(k)===fn)listeners.delete(k);}};
 const node=()=>({connect(to){connections.push([this,to]);},disconnect(){this.disconnected=true;}});
 const ac={currentTime:0,state:'running',createMediaElementSource(el){const n={...node(),element:el};sources.push(n);return n;},createGain(){const n={...node(),gain:{value:0,ramps:[],cancels:[],setValueAtTime(v){this.value=v;},cancelScheduledValues(t){this.cancels.push(t);},linearRampToValueAtTime(v,t){this.ramps.push({v,t});}}};gains.push(n);return n;}};
 const controller=createSecretMusic({ac,output:{music:true},document:doc,createAudio:url=>{const el=new FakeAudio(url);elements.push(el);return el;}});
 const update=(phase=1,stage='combat',opts={})=>controller.update({phase,stage},opts);
 async function time(seconds,phase=1,stage='combat',opts={}){for(let t=0;t<seconds-1e-8;t+=.05){const dt=Math.min(.05,seconds-t);ac.currentTime+=dt;for(const el of elements)if(!el.paused)el.currentTime+=dt;update(phase,stage,opts);await settle();}}
 return {controller,ac,doc,listeners,elements,connections,gains,sources,update,time,visibility(){listeners.get('visibilitychange')?.();}};
}
test('user-supplied phase I/II recording streams continuously without phase-II restart or duplicate sources',async()=>{
 const f=fixture();f.update(1,'scenic');assert.equal(f.elements.length,0);f.update(1,'omen');await settle();await f.time(.6,1,'fall');
 const a=f.elements[0],offset=a.currentTime;f.update(2,'transition');await settle();await f.time(.6,2);
 assert.equal(f.elements.length,1);assert.equal(a.src,SECRET_MUSIC_TRACKS[0]);assert.equal(a.playCalls,1);assert.ok(a.currentTime>offset);assert.equal(a.loop,true);assert.equal(a.preload,'none');assert.equal(f.sources.length,1);assert.equal(f.controller.inspect().tracks[0].level,.5);
 f.controller.dispose();
});
test('phase III transition crossfades the independently streamed file without resetting phase I/II prematurely',async()=>{
 const f=fixture();f.update();await settle();await f.time(.4);f.update(3,'transition');await settle();
 assert.equal(f.elements.length,2);assert.equal(f.elements[1].src,SECRET_MUSIC_TRACKS[1]);assert.equal(f.controller.inspect().tracks[0].level,.5);
 await f.time(.4,3,'transition');let s=f.controller.inspect();assert.ok(s.tracks[0].level>0&&s.tracks[0].level<.5&&s.tracks[1].level>0);assert.ok(Math.abs(s.tracks[0].level+s.tracks[1].level-.5)<1e-9);
 await f.time(.55,3);s=f.controller.inspect();assert.equal(s.selected,1);assert.equal(s.tracks[0].paused,true);assert.equal(s.tracks[0].offset,0);assert.equal(s.tracks[1].level,.5);
 assert.equal(f.elements[1].playCalls,1);await f.time(.2,3);assert.equal(f.elements[1].playCalls,1);f.controller.dispose();
});
test('menu, mute, visibility and context suspension preserve offsets and partial crossfade; resume never duplicates track',async()=>{
 const f=fixture();f.update();await settle();await f.time(.2);f.update(3,'transition');await settle();await f.time(.3,3,'transition');
 const before=f.controller.inspect();f.update(3,'transition',{paused:true});await f.time(3,3,'transition',{paused:true});let s=f.controller.inspect();assert.equal(s.fade,before.fade);assert.deepEqual(s.tracks.map(t=>t.offset),before.tracks.map(t=>t.offset));assert.ok(s.tracks.every(t=>t.paused));
 f.update(3,'transition');await settle();await f.time(.1,3,'transition');f.update(3,'transition',{enabled:false});s=f.controller.inspect();assert.ok(s.tracks.every(t=>t.paused));assert.ok(s.fade>before.fade);
 f.update(3,'transition');await settle();f.doc.hidden=true;f.visibility();assert.ok(f.controller.inspect().tracks.every(t=>t.paused));f.doc.hidden=false;f.visibility();await settle();
 f.ac.state='suspended';f.update(3,'transition');assert.ok(f.controller.inspect().tracks.every(t=>t.paused));f.ac.state='running';f.update(3,'transition');await settle();await f.time(.7,3);assert.equal(f.controller.inspect().selected,1);assert.equal(f.sources.length,2);f.controller.dispose();
});
test('rejected or still-pending autoplay is throttled; explicit retry and stop handle stale promises safely',async()=>{
 const f=fixture();f.ac.state='suspended';f.update();assert.equal(f.elements.length,0);f.ac.state='running';f.update();await settle();const a=f.elements[0];
 f.update(1,'combat',{paused:true});a.behavior='reject';f.update();await settle();const calls=a.playCalls;
 await f.time(.5);assert.equal(a.playCalls,calls);a.behavior='ok';f.controller.retry();await settle();assert.equal(a.playCalls,calls+1);assert.equal(a.paused,false);
 f.update(1,'combat',{paused:true});a.behavior='pending';f.update();assert.equal(f.controller.inspect().tracks[0].pending,true);f.controller.stop();a.release();await settle();assert.equal(a.paused,true);assert.equal(f.controller.inspect().selected,-1);
 a.behavior='ok';f.update();await settle();assert.equal(f.controller.inspect().tracks[0].playing,true);assert.equal(f.sources.length,1);f.controller.dispose();
});
test('defeat, retreat, exit and dispose stop/restart from zero and disconnect only owned media nodes',async()=>{
 const f=fixture();f.update();await settle();await f.time(.25);f.update(1,'scenic');assert.equal(f.elements[0].paused,true);assert.equal(f.elements[0].currentTime,0);
 f.update();await settle();await f.time(.25);f.update(3,'transition');await settle();await f.time(.1,3);f.update(3,'victory');assert.ok(f.elements.every(a=>a.paused&&a.currentTime===0));
 f.update(1,'omen');await settle();assert.equal(f.controller.inspect().selected,0);f.controller.stop();f.controller.dispose();f.controller.dispose();f.update();assert.equal(f.listeners.size,0);assert.ok(f.sources.every(n=>n.disconnected));assert.ok(f.gains.every(n=>n.disconnected));assert.ok(f.elements.every(a=>a.unloaded));
});

test('muted progression to phase III starts only its recording, and a delayed incoming stream leaves the old one audible',async()=>{
 const f=fixture();f.update(1,'omen',{enabled:false});f.update(2,'combat',{enabled:false});f.update(3,'transition',{enabled:false});f.update(3,'combat');await settle();
 assert.equal(f.elements.length,1);assert.equal(f.elements[0].src,SECRET_MUSIC_TRACKS[1]);assert.equal(f.controller.inspect().selected,1);f.controller.dispose();
 const g=fixture();g.update();await settle();g.update(3,'transition');await settle();
 // Interrupt the incoming play attempt before its buffer/permission resolves.
 g.update(3,'transition',{paused:true});g.elements[1].behavior='pending';g.update(3,'transition');await settle();await g.time(.4,3,'transition');
 const pending=g.controller.inspect();assert.equal(pending.tracks[0].level,.5);assert.equal(pending.tracks[1].level,0);assert.equal(pending.tracks[1].pending,true);
 g.elements[1].release();await settle();await g.time(.9,3,'transition');assert.equal(g.controller.inspect().selected,1);assert.equal(g.elements[0].paused,true);g.controller.dispose();
});

test('a stalled render frame cannot stretch a scheduled audio-clock crossfade; pause resumes only remaining time',async()=>{
 const f=fixture();f.update();await settle();f.ac.currentTime=1;f.update(3,'transition');await settle();
 const end=f.gains[0].gain.ramps.at(-1).t;assert.ok(Math.abs(end-1.85)<1e-9);
 assert.deepEqual(f.gains[0].gain.ramps.at(-1),{v:0,t:end});assert.deepEqual(f.gains[1].gain.ramps.at(-1),{v:.5,t:end});
 // No render updates for a quarter second: inspect derives progress from audio.
 f.ac.currentTime=1.25;let s=f.controller.inspect();assert.ok(Math.abs(s.fade-.25)<1e-9);assert.ok(Math.abs(s.tracks[0].level+s.tracks[1].level-.5)<1e-9);
 f.update(3,'transition',{paused:true});assert.equal(f.gains[0].gain.cancels.at(-1),1.25);assert.equal(f.gains[1].gain.cancels.at(-1),1.25);
 f.ac.currentTime=10;f.update(3,'transition',{paused:true});assert.ok(Math.abs(f.controller.inspect().fade-.25)<1e-9);
 f.update(3,'transition');await settle();const resumedEnd=f.gains[0].gain.ramps.at(-1).t;assert.ok(Math.abs(resumedEnd-10.60)<1e-9);
 f.ac.currentTime=11.5;f.update(3,'combat');assert.equal(f.controller.inspect().selected,1);assert.equal(f.elements[0].paused,true);assert.equal(f.controller.inspect().tracks[1].level,.5);
 f.controller.dispose();
});
