import test from 'node:test';import assert from 'node:assert/strict';
import {AMBIENCE_CUES,withdrawalEnvelope,withdrawalMix,createWithdrawalDirector} from '../src/env/ambience_cues.js';
import {createAmbience} from '../src/env/ambience.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('authored withdrawals have finite attack, hold and recovery',()=>{
 for(const p of Object.values(AMBIENCE_CUES)){
  assert.ok(p.peak>0&&p.peak<1);assert.equal(withdrawalEnvelope(p,0),0);
  assert.ok(withdrawalEnvelope(p,p.attack/2)>0&&withdrawalEnvelope(p,p.attack/2)<p.peak);
  close(withdrawalEnvelope(p,p.attack+p.hold/2),p.peak);
  assert.equal(withdrawalEnvelope(p,p.attack+p.hold+p.release+1),0);
 }
});
test('scope, expiry and menu cancellation restore ambience; cues never stack',()=>{
 const d=createWithdrawalDirector();
 assert.ok(d.cue('cornerLook',10,'2:-1:'));assert.ok(d.cue('behind',11,'2:-1:'));
 assert.ok(d.weight(11.5,'2:-1:')>=.84&&d.weight(11.5,'2:-1:')<=.86);
 assert.equal(d.weight(11.6,'1:-1:'),0);assert.equal(d.weight(11.7,'2:-1:'),0);
 assert.equal(d.cue('behind',12,'2:-1:'),false);assert.ok(d.cue('blackRain',20,'1:-1:'));
 assert.equal(d.weight(22,'1:-1:',true),0);assert.equal(d.weight(23,'1:-1:'),0);
 assert.deepEqual(withdrawalMix(0),{nature:1,air:1,presence:1,airLP:18000});
 const v=withdrawalMix(1);assert.ok(v.nature>0&&v.nature<v.air&&v.air<v.presence);
});
function fakeAudio(){const nodes=[];const param=v=>({value:v,setTargetAtTime(x){this.value=x;},setValueAtTime(x){this.value=x;},linearRampToValueAtTime(x){this.value=x;},exponentialRampToValueAtTime(x){this.value=x;},cancelScheduledValues(){}});const node=x=>{const n={outputs:[],connect(d){this.outputs.push(d);},start(){},stop(){},...x};nodes.push(n);return n};
 const ac={state:'suspended',currentTime:0,sampleRate:8000,createBuffer:(_c,n)=>({duration:n/8000,getChannelData:()=>new Float32Array(n)}),createGain:()=>node({gain:param(1)}),createBiquadFilter:()=>node({type:'lowpass',frequency:param(1000),Q:param(1)}),createBufferSource:()=>node({playbackRate:param(1)}),createOscillator:()=>node({frequency:param(440)})};return {ac,nodes};}
test('live cue graph retracts selective stages without changing weather, radio or slider gains',()=>{
 const {ac,nodes}=fakeAudio(),amb=ac.createGain(),radio=ac.createGain();amb.gain.value=.42;radio.gain.value=.67;
 const eng=createAmbience({ac,amb,radio}),count=nodes.length;eng.setActive(true);
 const master=nodes.find(n=>n.outputs.includes(amb)),duckLP=nodes.find(n=>n.outputs.includes(master)),airLP=nodes.find(n=>n.frequency?.value===18000&&n!==duckLP),airGain=airLP.outputs[0];
 const ctx={map:1,withdrawalScope:'1:-1:',env:{wx:{rain:.55,storm:.2},wind:{speed:1.2},sun:{up:true,intensity:1}}};
 const base={...eng.update(.016,90,ctx)};assert.ok(eng.cueWithdrawal('blackRain',90,'1:-1:'));
 const state=eng.update(.016,91,ctx),w=eng.getWithdrawal(),mix=withdrawalMix(w);assert.ok(w>.4);
 close(airGain.gain.value,mix.air);close(airLP.frequency.value,mix.airLP);
 for(const k of ['rainHissGain','rainBodyGain','rainLowGain','windBodyGain','thunderGain','duckGain'])close(state[k],base[k]);
 close(amb.gain.value,.42);close(radio.gain.value,.67);assert.equal(nodes.length,count);
 eng.update(.016,91.2,{...ctx,duck:{radio:true}});assert.equal(eng.getState().duckGain,.28);
 eng.clearWithdrawal();assert.equal(eng.getWithdrawal(),0);close(airGain.gain.value,1);close(airLP.frequency.value,18000);
});
