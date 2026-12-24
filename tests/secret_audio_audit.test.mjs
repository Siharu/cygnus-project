import test from 'node:test';
import assert from 'node:assert/strict';
import {createSfx} from '../src/station/sfx.js';
import {SECRET_EFFECT_CUES,SECRET_MUSIC_CUES} from '../src/station/secret_audio.js';
import {computeDucking,stepDucking} from '../src/env/ambience.js';
const p=()=>({value:0,events:[],setValueAtTime(v,t){this.value=v;this.events.push(['set',v,t]);},linearRampToValueAtTime(v,t){this.value=v;this.events.push(['linear',v,t]);},exponentialRampToValueAtTime(v,t){this.value=v;this.events.push(['exp',v,t]);},cancelScheduledValues(t){this.events.push(['cancel',t]);},cancelAndHoldAtTime(t){this.events.push(['hold',t]);}});
function fakeAudio(){
 const nodes=[];
 const node=(extra={})=>{const n={...extra,connect(x){this.to=x;},disconnect(){this.disconnected=true;}};nodes.push(n);return n;};
 const source=(extra={})=>node({...extra,start(t){this.started=t;},stop(t){this.stopped=t;}});
 const AC={sampleRate:8000,currentTime:10,createBuffer:(_,n)=>({sampleRate:8000,getChannelData:()=>new Float32Array(n)}),createGain:()=>node({gain:p()}),createBiquadFilter:()=>node({frequency:p(),Q:p()}),createOscillator:()=>source({frequency:p()}),createBufferSource:()=>source()};
 const amb={name:'amb'},fx={name:'fx'},music={name:'music'},radio={name:'radio'};let live=true;
 const S=createSfx({ctx:()=>AC,out:()=>fx,amb:()=>amb,radio:()=>radio,music:()=>music,live:()=>live,quiet:()=>live,physical:{play:()=>false,prepare(){}}});
 return {AC,nodes,fx,music,radio,S,silence:()=>{live=false;},sources:()=>nodes.filter(n=>n.started!==undefined)};
}

test('encounter cancellation clears scheduled and in-progress voices only; a later cue still works',()=>{
 const {AC,S,sources}=fakeAudio();
 S.sfx('secretResolve',.84);S.sfx('secretLand',.96);const privateVoices=sources().slice();
 S.sfx('paperInspect',.75);const regular=sources().slice(privateVoices.length),regStops=regular.map(o=>o.stopped);
 AC.currentTime=10.08;S.sfx.stopSecret();
 assert.ok(privateVoices.length>5);
 assert.ok(privateVoices.every(o=>o.stopped<=10.11500001));
 assert.ok(privateVoices.some(o=>o.started>AC.currentTime&&o.stopped===AC.currentTime));
 assert.ok(privateVoices.some(o=>o.started<=AC.currentTime&&o.to.to.gain.events.some(e=>e[0]==='linear'&&e[1]===0)));
 assert.deepEqual(regular.map(o=>o.stopped),regStops);
 const oldStops=privateVoices.map(o=>o.stopped);AC.currentTime=10.1;S.sfx.stopSecret();assert.deepEqual(privateVoices.map(o=>o.stopped),oldStops);
 for(const o of privateVoices){o.onended();o.onended();assert.ok(o.disconnected&&o.to.disconnected&&o.to.to.disconnected);}
 S.sfx('secretPulse3',.86);assert.ok(sources().slice(privateVoices.length+regular.length).every(o=>o.stopped>10.2));
});

test('all private cues use independent selected buses and numeric envelope peak matches level * requested volume',()=>{
 const {S,sources,fx,music,silence}=fakeAudio();
 for(const [name,layers] of Object.entries({...SECRET_EFFECT_CUES,...SECRET_MUSIC_CUES})){
  const before=sources().length;S.sfx(name,.73);const made=sources().slice(before);assert.equal(made.length,layers.length,name);
  for(const [i,o] of made.entries()){
   const g=o.to.to;assert.equal(g.to,name in SECRET_MUSIC_CUES?music:fx);
   const peak=g.gain.events.find(e=>e[0]==='linear')[1];assert.ok(Math.abs(peak-layers[i].level*.73)<1e-8,name);
   assert.ok(o.stopped-o.started>0&&o.stopped-o.started<=2);
  }
 }
 const before=sources().length;silence();S.sfx('secretLand',1);S.sfx('secretPulse1',1);assert.equal(sources().length,before);
});

test('local ambience ducks to near silence in .18 seconds and ordinary map/cinematic mix returns',()=>{
 assert.deepEqual(computeDucking({}),{gain:1,lp:18000});
 assert.deepEqual(computeDucking({cine:true}),{gain:.35,lp:2600});
 assert.deepEqual(computeDucking({encounter:true,cine:true}),{gain:.035,lp:1250});
 assert.deepEqual(computeDucking({radio:true,encounter:false}),{gain:.28,lp:1400});
 const onset=stepDucking(1,.035,.18);assert.ok(onset<.09,onset);
 const after=stepDucking(.035,1,1.8);assert.ok(after>.99,after);
});
