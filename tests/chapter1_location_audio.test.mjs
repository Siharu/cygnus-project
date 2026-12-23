import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAudioMix, createMixState } from '../src/env/ambience.js';
import { surfEnvelope } from '../src/env/ambience_sites.js';
import { applyCaveAcoustics } from '../src/env/cave_acoustics.js';
import { DIEGETIC_SOURCE_CUES, hostileWindupCue, createSfx } from '../src/station/sfx.js';
import { AMBIENCE_CUES,withdrawalEnvelope } from '../src/env/ambience_cues.js';
const field={wx:{rain:0,storm:0,wet:0},wind:{speed:.7,gust:.2},exposure:{roofed:0}};
const mix=(map,other={})=>computeAudioMix({map,env:field,...other});
test('real world distance, not biome alone, controls river and shore wash',()=>{
 assert.ok(mix(1,{riverDist:2}).riverGain>.19);
 assert.ok(mix(1,{riverDist:16}).riverGain<mix(1,{riverDist:3}).riverGain);
 assert.equal(mix(1,{riverDist:40}).riverGain,0);
 assert.equal(mix(8).riverGain,0);
 assert.ok(mix(2,{player:{x:15,z:1132},cityUrban:.8}).surfGain>.1);
 assert.equal(mix(2,{player:{x:15,z:1002},cityUrban:.8}).surfGain,0);
 assert.ok(mix(2,{player:{x:0,z:1125},cityUrban:.8}).cityGain<mix(2,{player:{x:0,z:1001},cityUrban:.8}).cityGain);
 assert.equal(mix(0,{player:{x:15,z:1132}}).surfGain,0);
 assert.equal(mix(2).surfGain,0);
});
test('sound sources fade under canopy, do not leak into cave or unrelated rooms',()=>{
 const river=mix(1,{riverDist:4});
 assert.ok(mix(1,{riverDist:4,env:{...field,exposure:{roofed:.95}}}).riverGain<river.riverGain*.7);
 const relay=mix(0,{env:{...field,interior:{id:'relay1',openness:.15}},mastDist:500});
 const cottage=mix(0,{env:{...field,interior:{id:'cottage',openness:.15}},mastDist:4});
 assert.ok(relay.mastHumGain>.1);
 assert.equal(cottage.mastHumGain,0);
 assert.ok(mix(0,{mastDist:4}).mastHumGain>.09);
 assert.equal(mix(0,{mastDist:100}).mastHumGain,0);
 const coastIndoor=mix(2,{player:{x:0,z:1134},cityUrban:1,env:{...field,interior:{id:'shop',openness:.15}}});
 assert.equal(coastIndoor.surfGain,0);
 const cave=applyCaveAcoustics({...createMixState(),surfGain:.3,riverGain:.2,cityGain:.4,mastHumGain:.1},{roomTone:.005,thunderGain:.02,thunderLP:100});
 for(const k of ['surfGain','riverGain','cityGain','mastHumGain'])assert.equal(cave[k],0);
});
test('shore envelope remains slow and bounded without periodic stutter',()=>{
 const values=Array.from({length:601},(_,i)=>surfEnvelope(i/20,.8));
 assert.ok(Math.min(...values)>=.36);
 assert.ok(Math.max(...values)<=1);
 assert.ok(Math.max(...values)-Math.min(...values)>.35);
 assert.ok(Math.max(...values.slice(1).map((v,i)=>Math.abs(v-values[i])))<.06);
});
test('Erina withdrawal holds through private quiet moment and fully restores',()=>{
 const erina=AMBIENCE_CUES.erina;
 assert.ok(withdrawalEnvelope(erina,2.8)>.8);
 assert.equal(withdrawalEnvelope(erina,4.21),0);
});
test('hostile warning sounds distinguish human breaths from speech, Talk never attacks',()=>{
 assert.equal(hostileWindupCue('infected_talk'),null);
 assert.equal(hostileWindupCue('infected_trick'),'strayedCloth');
 assert.equal(hostileWindupCue('infected_see'),'strayedBreath');
 assert.equal(hostileWindupCue('infected_think'),'strayedGruff');
 assert.equal(hostileWindupCue('skoth'),undefined);
 assert.equal(hostileWindupCue('infected_glitch'),undefined);
 for(const cue of Object.values(DIEGETIC_SOURCE_CUES)){
  for(const layer of cue)assert.ok(layer.at+layer.len<.5&&layer.attack>0&&layer.attack<layer.len);
  for(let t=0;t<.5;t+=.01)assert.ok(cue.filter(l=>l.at<=t&&l.at+l.len>=t).reduce((s,l)=>s+l.level,0)<.1);
 }
});
test('new one-shot cues use existing Effects volume, stereo direction and finite cleanup',()=>{
 const nodes=[];
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(v){assert.ok(v>0)}});
 const node=x=>{const n={...x,outputs:[],connect(dest){this.outputs.push(dest)},disconnect(){this.done=true}};nodes.push(n);return n}
 const source=x=>node({...x,start(t){this.begin=t},stop(t){this.end=t}});
 const ac={sampleRate:44100,currentTime:4,createBuffer:(_c,n,r)=>({duration:n/r,getChannelData:()=>new Float32Array(n)}),
  createGain:()=>node({gain:param()}),createBiquadFilter:()=>node({frequency:param(),Q:param()}),
  createOscillator:()=>source({frequency:param()}),createBufferSource:()=>source({}),createStereoPanner:()=>node({pan:param()})};
 const effects={},amb={},sound=createSfx({ctx:()=>ac,out:()=>effects,amb:()=>amb,live:()=>true,quiet:()=>true});
 sound.sfx('distantFootstep',.85,{pan:-.42});
 const sources=nodes.filter(n=>n.start);assert.equal(sources.length,DIEGETIC_SOURCE_CUES.distantFootstep.length);
 for(const source of sources){
  const f=source.outputs[0],g=f.outputs[0],p=g.outputs[0];assert.equal(p.pan.value,-.42);
  assert.equal(p.outputs[0],effects);assert.ok(source.end-source.begin<.5);
  source.onended();assert.ok(source.done&&f.done&&g.done&&p.done);
 }
});
