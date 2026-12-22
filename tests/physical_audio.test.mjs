import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPhysicalAudio,PHYSICAL_CUES} from '../src/station/physical_audio.js';
import {createSfx} from '../src/station/sfx.js';
function fake(){
 const nodes=[];
 const param=()=>({value:0,setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}});
 const node=(extra={})=>{const n={...extra,connect(x){this.dst=x},disconnect(){this.disconnected=true}};nodes.push(n);return n};
 const ac={currentTime:1,state:'running',sampleRate:44100,
  decodeAudioData:async()=>({duration:.4,decoded:true}),createBuffer:(_,n,r)=>({duration:n/r,getChannelData:()=>new Float32Array(n)}),
  createBufferSource:()=>node({buffer:null,playbackRate:param(),start(){this.started=true},stop(){}}),
  createGain:()=>node({gain:param()}),createBiquadFilter:()=>node({frequency:param(),Q:param()}),
  createOscillator:()=>node({frequency:param(),start(){this.started=true},stop(){}})};
 return {ac,nodes};
}
test('public/default makes no sample fetch; opt-in pack decodes all local paths once per context',async()=>{
 const {ac}=fake();const paths=[];
 const fetcher=async url=>{paths.push(url.href);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}};
 await createPhysicalAudio({enabled:()=>false,fetcher}).prepare(ac);
 assert.equal(paths.length,0);
 const kit=createPhysicalAudio({enabled:()=>true,fetcher});
 await Promise.all([kit.prepare(ac),kit.prepare(ac)]);
 assert.equal(paths.length,6);
 for(const key of Object.keys(PHYSICAL_CUES))assert.ok(paths.some(x=>x.endsWith('/assets/game/audio/physical/'+key+'.wav')));
});
test('missing sample fallback; no delayed duplicate; playback limits and cleanup',async()=>{
 const {ac,nodes}=fake();const dst={};
 const kit=createPhysicalAudio({enabled:()=>true,random:()=>.5,fetcher:async url=>({ok:!url.href.includes('paper'),arrayBuffer:async()=>new ArrayBuffer(8)})});
 const ready=kit.prepare(ac);assert.equal(kit.play(ac,dst,'rusty_door',.5),false);
 await ready;assert.equal(kit.play(ac,dst,'paper',.5),false);
 assert.equal(kit.play(ac,dst,'rusty_door',.5),true);
 const sources=()=>nodes.filter(n=>n.buffer?.decoded);
 assert.equal(sources().length,1);
 assert.equal(sources()[0].dst.dst.dst,dst);
 assert.equal(sources()[0].playbackRate.value,1);
 assert.ok(sources()[0].dst.dst.gain.value>0);
 assert.equal(kit.play(ac,dst,'rusty_door',.5),true);
 assert.equal(sources().length,1);
 ac.currentTime+=.1;kit.play(ac,dst,'rusty_door',.5);
 ac.currentTime+=.1;kit.play(ac,dst,'rusty_door',.5);
 assert.equal(sources().length,2);
 sources()[0].onended();assert.ok(sources()[0].disconnected&&sources()[0].dst.disconnected&&sources()[0].dst.dst.disconnected);
 kit.play(ac,dst,'rusty_door',.5);assert.equal(sources().length,3);
});
test('real event wiring routes radio/FX separately and suppresses dry/indoor wet samples',()=>{
 const {ac,nodes}=fake();const effects={},radio={};const events=[];
 const physical={prepare:()=>Promise.resolve(),play:(_ac,dst,key,vol)=>{events.push({dst,key,vol});return true}};
 const S=createSfx({ctx:()=>ac,out:()=>effects,radio:()=>radio,amb:()=>({}),live:()=>true,quiet:()=>true,physical});
 for(const key of ['rustyDoor','page','paperInspect','radioClick','clothing','distantDoor','strangerDetail','relayCheck'])S.sfx(key,.6);
 assert.deepEqual(events.map(e=>e.key),['rusty_door','paper','paper','radio_click','clothing','distant_metal','clothing','radio_click']);
 assert.equal(events[3].dst,radio);assert.equal(events[7].dst,effects);
 assert.equal(nodes.length,0,'sample replaces procedural cue');
 for(const o of [{surface:'earth',indoor:false,wet:false},{surface:'concrete',indoor:true,wet:true}])S.footstep(false,false,o);
 assert.equal(events.length,8);
 const o={surface:'earth',indoor:false,wet:true};
 S.footstep(true,false,o);S.footstep(false,true,o);
 assert.equal(events.at(-1).key,'wet_footstep');
 assert.ok(events.at(-1).vol<events.at(-2).vol);
 assert.ok(nodes.some(n=>n.started),'retains real ground footstep body');
});
test('all dedicated cues produce audio without optional files; wildlife and enemy clicks never use optional samples',()=>{
 const {ac,nodes}=fake();const out={},radio={};let requests=0;
 const physical={play:()=>{requests++;return false},prepare:()=>Promise.resolve()};
 const S=createSfx({ctx:()=>ac,out:()=>out,radio:()=>radio,amb:()=>({}),live:()=>true,quiet:()=>true,physical});
 for(const kind of ['rustyDoor','page','radioClick','clothing','distantDoor','strangerDetail','relayCheck','paperInspect']){
  const start=nodes.length;S.sfx(kind,.6);
  assert.ok(nodes.slice(start).some(n=>n.started),kind);
  const dst=kind==='radioClick'?radio:out;
  assert.ok(nodes.slice(start).some(n=>n.dst===dst),kind);
 }
 const before=requests;S.sfx('click',.6);S.sfx('rustle',.6);assert.equal(requests,before);
});
