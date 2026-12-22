import test from 'node:test';
import assert from 'node:assert/strict';
import { createEcosystem } from '../src/station/enemy_ecosystem.js';
import { createMemory, stepAlert } from '../src/station/enemy_senses.js';
import { ENEMY_PROFILES } from '../src/station/enemy_roster.js';

const actor=(kind,x)=>({kind,x,z:0,homeX:x,homeZ:0,hx:1,hz:0,mapId:2,mesh:{visible:true},mem:createMemory(x,0)});
const hunter=()=>{const a=actor('skoth',0); a.mem.alert='chase';a.mem.lastX=29;return a;};
test('one nearby listener searches the disturbance, then must warn independently',()=>{
  const a=hunter(),b=actor('jawie',6),c=actor('disabled_blind',9);
  const tick=createEcosystem();
  tick([a,c,b],2,.1,{});
  a.x=1;
  tick([a,c,b],2,.1,{});
  assert.equal(b.mem.alert,'idle'); // reaction is deliberately delayed
  tick([a,c,b],2,.65,{});
  assert.equal(b.mem.alert,'search');
  assert.equal(b.mem.lastX,0);
  assert.equal(c.mem.alert,'idle');
  stepAlert(b.mem,{sensed:true,seen:false,heard:true},ENEMY_PROFILES.jawie,.1,
    {actorX:6,actorZ:0,playerX:7,playerZ:0,homeX:6,homeZ:0,safeZones:[]});
  assert.equal(b.mem.alert,'notice');
  assert.ok(b.mem.noticeT>=1.5);
});
test('rain masks distant sound and deaf watchers need a visual cue',()=>{
  for(const [kind,rain,hx,expected] of [['disabled_blind',1,-1,'idle'],['disabled_blind',0,1,'search'],
    ['disabled_deaf',0,1,'idle'],['disabled_deaf',0,-1,'search']]){
    const b=actor(kind,10);b.hx=hx;
    const a=hunter(),tick=createEcosystem(),env={wx:{rain},key:{body:'sun',intensity:1}};
    tick([a,b],2,.1,env);assert.equal(b.mem.alert,'idle');
    tick([a,b],2,.7,env);
    assert.equal(b.mem.alert,expected);
  }
});
test('packmate impact sends Jawie on an offset sweep, then cooldown prevents repetition',()=>{
  const a=actor('jawie',0), b=actor('jawie',7);
  a.pack=b.pack='east';a.stun=1;
  const tick=createEcosystem();
  tick([a,b],2,.1,{});assert.equal(b.mem.alert,'idle');
  tick([a,b],2,.7,{});
  assert.equal(b.mem.sweepIdx,1);
  b.mem.alert='idle';a.stun=0;tick([a,b],2,10,{});
  a.stun=1;tick([a,b],2,.1,{});
  assert.equal(b.mem.alert,'idle');
});
test('no new reactions on pause, safe maps, hidden actors or scripted weather',()=>{
  for(const [map,dt,visible,black] of [[0,1,true,0],[1,1,true,0],[2,0,true,0],[2,1,false,0],[2,1,true,1]]){
    const b=actor('jawie',5);b.mesh.visible=visible;
    createEcosystem()([hunter(),b],map,dt,{wx:{black}});
    assert.equal(b.mem.alert,'idle');
  }
});

test('pack steering stays on the same side after distance order changes and closes at melee range',async()=>{
  const {stepEcosystem}=await import('../src/station/enemy_ecosystem.js');
  const a=actor('jawie',-2), b=actor('jawie',2);
  for(const [i,h] of [a,b].entries()){
    h.id='pack_'+i;
    Object.assign(h.mem,{alert:'chase',hasLast:true,lastX:0,lastZ:10});
  }
  const first=stepEcosystem([a,b],.1);
  const swapped=stepEcosystem([b,a],.1);
  assert.ok(first.get(a).pushX*first.get(b).pushX<0);
  assert.equal(first.get(a).pushX,swapped.get(a).pushX);
  a.mem.lastZ=b.mem.lastZ=1;
  assert.equal(stepEcosystem([a,b],.1).get(a).pushX,0);
});
