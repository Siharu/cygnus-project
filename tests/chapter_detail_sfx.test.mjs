import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DETAIL_SFX,createSfx} from '../src/station/sfx.js';

const KEYS=['distantDoor','strangerDetail','relayCheck','paperInspect'];

function fakeAudio(){
 const nodes=[];
 function param(){return {value:0,events:[],setValueAtTime(v,t){this.events.push(['set',v,t]);},
 linearRampToValueAtTime(v,t){this.events.push(['linear',v,t]);},
 exponentialRampToValueAtTime(v,t){assert.ok(v>0);this.events.push(['exp',v,t]);}};}
 const node=extra=>{const n={...extra,outputs:[],connect(x){this.outputs.push(x);},disconnect(){this.disconnected=true;}};nodes.push(n);return n;};
 const source=extra=>node({...extra,start(t,offset=0){this.started=t;this.offset=offset;},stop(t){this.stopped=t;}});
 const ac={currentTime:5,sampleRate:44100,createBuffer(_ch,n,rate){return{duration:n/rate,getChannelData:()=>new Float32Array(n)};},
 createGain:()=>node({gain:param()}),createBiquadFilter:()=>node({frequency:param(),Q:param()}),
 createOscillator:()=>source({frequency:param()}),createBufferSource:()=>source({buffer:null})};
 return {ac,nodes};
}
test('all four diegetic chapter effects have short layered envelopes and conservative overlap',()=>{
 assert.deepEqual(Object.keys(DETAIL_SFX),KEYS);
 for(const [key,layers] of Object.entries(DETAIL_SFX)){
  assert.ok(layers.length>=4,key);
  for(const layer of layers){
   assert.ok(layer.at>=0&&layer.attack>0&&layer.attack<layer.len,key);
   assert.ok(layer.at+layer.len<.65,key);
   assert.ok(layer.hz>=60&&layer.hz<=3300,key);
   assert.ok(layer.level>0&&layer.level<=.04,key);
  }
  for(let t=0;t<.65;t+=.005)
   assert.ok(layers.filter(l=>l.at<=t&&l.at+l.len>=t).reduce((s,l)=>s+l.level,0)<.10,key+' peak envelope headroom');
 }
 assert.ok(DETAIL_SFX.distantDoor.some(l=>l.hz<120&&l.to<l.hz),'muffled steel body');
 assert.ok(DETAIL_SFX.distantDoor.some(l=>l.at>.4&&l.level<.006),'fading distant reflection');
});
test('effects route through the existing effects bus only, with ordered finite nodes and cleanup',()=>{
 for(const key of KEYS){
  const {ac,nodes}=fakeAudio(),effects={},ambience={};
  const S=createSfx({ctx:()=>ac,out:()=>effects,amb:()=>ambience,live:()=>true,quiet:()=>true});
  S.sfx(key,.8);
  const sources=nodes.filter(n=>n.start);
  assert.equal(sources.length,DETAIL_SFX[key].length,key);
  for(const [i,s] of sources.entries()){
   const layer=DETAIL_SFX[key][i],f=s.outputs[0],g=f.outputs[0];
   assert.equal(g.outputs[0],effects);
   assert.ok(!g.outputs.includes(ambience));
   assert.equal(s.started,ac.currentTime+layer.at);
   assert.ok(s.stopped>s.started&&s.stopped<ac.currentTime+.7);
   const events=g.gain.events;
   assert.equal(events.length,3);
   assert.equal(events[1][1],layer.level*.8);
   assert.ok(events[0][2]<events[1][2]&&events[1][2]<events[2][2]);
   assert.ok(events[2][1]<events[1][1]);
   if(!layer.shape)assert.ok(s.offset+layer.len<=1);
   s.onended();
   assert.ok(s.disconnected&&f.disconnected&&g.disconnected);
  }
 }
});
test('effects respect mute and zero volume, and unavailable audio remains harmless',()=>{
 const {ac,nodes}=fakeAudio();
 const cfg={ctx:()=>ac,out:()=>({}),amb:()=>({}),live:()=>false,quiet:()=>false};
 const muted=createSfx(cfg);
 for(const key of KEYS)muted.sfx(key,1);
 assert.equal(nodes.length,0);
 const active=createSfx({...cfg,live:()=>true});
 active.sfx('distantDoor',0);
 assert.equal(nodes.length,0);
 assert.doesNotThrow(()=>createSfx({...cfg,ctx:()=>null,live:()=>true}).sfx('distantDoor',.8));
});

test('an unknown footstep surface falls back to concrete rather than falling silent',()=>{
 const {ac,nodes}=fakeAudio(),effects={};
 const S=createSfx({ctx:()=>ac,out:()=>effects,amb:()=>({}),live:()=>true,quiet:()=>true});
 S.footstep(false,true,{surface:'stone',indoor:false,wet:false});
 assert.ok(nodes.some(n=>n.start&&n.started===ac.currentTime));
});
