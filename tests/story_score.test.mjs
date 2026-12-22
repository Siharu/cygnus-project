import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MOTIF,SCORE_CUES,PULSE_SECS,createStoryScore,midiHz} from '../src/station/story_score.js';

function fakeAudio(){
 const nodes=[];
 const param=()=>({value:0,events:[],setValueAtTime(v,t){this.events.push(['set',v,t]);},linearRampToValueAtTime(v,t){this.events.push(['lin',v,t]);},exponentialRampToValueAtTime(v,t){assert.ok(v>0);this.events.push(['exp',v,t]);},cancelScheduledValues(t){this.events.push(['cancel',t]);}});
 const node=x=>{const n={...x,to:[],connect(v){this.to.push(v);},disconnect(){this.disconnected=true;}};nodes.push(n);return n;};
 const ac={state:'running',currentTime:1,createOscillator:()=>node({frequency:param(),start(t){this.started=t;},stop(t){this.stopped=t;}}),createGain:()=>node({gain:param()}),createBiquadFilter:()=>node({frequency:param()})};
 return {ac,nodes};
}
test('the chapter theme recurs in three restrained musical variations, not a continuous exploration loop',()=>{
 assert.deepEqual(MOTIF,[62,65,64,58]);
 for(const [key,notes] of Object.entries(SCORE_CUES)){
  assert.ok(notes.some(n=>n.kind==='pad'),key);
  const melody=notes.filter(n=>n.kind==='felt').slice(0,4).map(n=>n.note);
  assert.deepEqual(melody,MOTIF.map(n=>key==='stranger'?n-12:n));
  for(const n of notes){assert.ok(n.at>=0&&n.dur>0&&n.dur+n.at<13&&n.level<=.04,key);}
 }
 assert.equal(midiHz(69),440);
});
test('each cue uses only Music output, ends cleanly, and ordinary exploration adds no notes',()=>{
 const {ac,nodes}=fakeAudio(),music={},score=createStoryScore({ac,output:music});
 score.update(false,true);assert.equal(nodes.length,0);
 assert.ok(score.cue('overlook'));const sources=nodes.filter(n=>n.start);
 assert.equal(sources.length,SCORE_CUES.overlook.length*2);
 for(const o of sources){
  const filter=o.to[0],g=filter.to[0];
  assert.equal(g.to[0],music);
  assert.ok(o.stopped>o.started&&o.stopped<14);
  o.onended();assert.ok(o.disconnected&&g.disconnected&&filter.disconnected);
 }
 const count=nodes.length;
 ac.currentTime=30;score.update(false,true);assert.equal(nodes.length,count);
 assert.equal(score.cue('unknown'),false);
});
test('pursuit pulses are scheduled only close to current play, fade on escape, and do not backlog on reload or tab stalls',()=>{
 const {ac,nodes}=fakeAudio(),score=createStoryScore({ac,output:{}});
 score.update(true,true);assert.ok(score.pursuing);
 const first=nodes.filter(n=>n.start);assert.ok(first.length>0);assert.ok(first.every(o=>o.started<ac.currentTime+.13));
 score.update(true,true);assert.equal(nodes.filter(n=>n.start).length,first.length);
 ac.currentTime+=PULSE_SECS;score.update(true,true);assert.ok(nodes.filter(n=>n.start).length>first.length);
 ac.currentTime=100;const count=nodes.filter(n=>n.start).length;score.update(true,true);
 assert.ok(nodes.filter(n=>n.start).length-count<=4);
 score.update(false,true);assert.equal(score.pursuing,false);
 const stopped=nodes.filter(n=>n.start).length;
 ac.currentTime=101;score.update(false,true);assert.equal(nodes.filter(n=>n.start).length,stopped);
});
test('music disabled or suspended refuses new pulses and can stop a cue without altering ambience',()=>{
 const {ac,nodes}=fakeAudio(),score=createStoryScore({ac,output:{}});
 score.update(true,false);assert.equal(nodes.length,0);
 ac.state='suspended';assert.equal(score.cue('emptyChair'),false);score.update(true,true);assert.equal(nodes.length,0);
 ac.state='running';assert.ok(score.cue('emptyChair'));
 score.update(false,false);const voices=nodes.filter(n=>n.start);
 assert.ok(voices.every(o=>o.stopped<=ac.currentTime+.25));
});
