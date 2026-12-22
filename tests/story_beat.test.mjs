import {test} from 'node:test';
import assert from 'node:assert/strict';
import { REACTION_DURATION, REACTION_ZOOM, reactionWeight, playReactionTension } from '../src/station/story_beat.js';

test('story camera blends in, holds and returns exactly to normal without blocking movement',()=>{
  assert.equal(reactionWeight(-1),0);
  assert.equal(reactionWeight(0),0);
  assert.equal(reactionWeight(.95),1);
  assert.equal(reactionWeight(2.55),1);
  assert.equal(reactionWeight(REACTION_DURATION),0);
  assert.equal(reactionWeight(Infinity),0);
  for(let t=0;t<REACTION_DURATION;t+=.01) {
    const w=reactionWeight(t);
    assert.ok(w>=0&&w<=1);
    assert.ok(1+(REACTION_ZOOM-1)*w<=1.18+1e-10);
    assert.ok(Math.abs(reactionWeight(t+.01)-w)<.018);
  }
  assert.equal(REACTION_ZOOM,1.18);
});

function mockAudio(){
  const nodes=[];
  const param=(v=1)=>({value:v,events:[],cancelScheduledValues(t){this.events.push(['cancel',t])},setValueAtTime(v,t){this.events.push(['set',v,t])},linearRampToValueAtTime(v,t){this.events.push(['linear',v,t])},exponentialRampToValueAtTime(v,t){this.events.push(['exp',v,t])}});
  function node(type={}){const n={...type,connections:[],connect(x){this.connections.push(x)},disconnect(){this.disconnected=true}};nodes.push(n);return n}
  const ac={state:'running',currentTime:10,createGain:()=>node({gain:param()}),createBiquadFilter:()=>node({frequency:param()}),createOscillator:()=>node({frequency:param(),start(t){this.started=t},stop(t){this.stopped=t}})};
  return {ac,nodes,param};
}
test('tension is a bounded three-tone cue on its own audio bus; dedicated ambience duck fully recovers',()=>{
  const {ac,nodes,param}=mockAudio(), effects={}, duck={gain:param()};
  assert.ok(playReactionTension(ac,effects,duck));
  const tones=nodes.filter(n=>n.start), gains=nodes.filter(n=>n.gain);
  assert.equal(tones.length,3);assert.equal(gains.length,3);
  const levelSum=gains.reduce((sum,g)=>sum+Math.max(...g.gain.events.filter(e=>e[0]==='linear').map(e=>e[1])),0);
  assert.ok(levelSum<.1,'leave headroom for the rest of the mix');
  for(const tone of tones) {
    assert.equal(tone.started,10);
    assert.ok(tone.stopped>10+REACTION_DURATION);
    assert.ok(tone.stopped<10+REACTION_DURATION+.1);
    const filter=tone.connections[0],gain=filter.connections[0];
    assert.equal(gain.connections[0],effects);
    tone.onended();
    assert.ok(tone.disconnected&&filter.disconnected&&gain.disconnected);
  }
  assert.deepEqual(duck.gain.events.at(-1),['linear',1,10+REACTION_DURATION]);
  assert.ok(duck.gain.events.some(e=>e[1]===.55));
});
test('suspended or unavailable audio does not schedule a cue or interfere with story',()=>{
  const {ac,nodes,param}=mockAudio();
  ac.state='suspended';
  assert.equal(playReactionTension(ac,{}, {gain:param()}),false);
  assert.equal(playReactionTension(null,{},null),false);
  assert.equal(nodes.length,0);
});
