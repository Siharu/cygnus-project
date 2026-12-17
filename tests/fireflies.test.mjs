import test from 'node:test';
import assert from 'node:assert/strict';
import {createFireflies} from '../src/env/fireflies.js';
import {createMoisture} from '../src/env/moisture.js';

function fixture(cap=128) {
  const history=createMoisture(), update=createFireflies(cap,history);
  const env={wx:{rain:0},wind:{speed:.4,dirx:1,dirz:0}};
  const pos=new Float32Array(3*cap), rgb=new Float32Array(3*cap);
  const frame=(map=1,x=1000,day=0,dt=0)=>{
    const count=update(8,dt,map,env,day,{x,z:0},pos,rgb);
    return {count,pos:pos.slice(0,count*3),rgb:rgb.slice(0,count*3)};
  };
  return {history,env,frame};
}

test('individual flash rhythms are seeded and stay in world space',()=>{
  const {frame}=fixture(), a=frame(), b=frame(1,1000.01);
  assert.ok(a.count>5);
  assert.deepEqual(a.pos,b.pos);
  assert.deepEqual(a,fixture().frame());
  assert.ok(new Set(a.rgb).size>5);
  assert.ok(a.rgb.every(Number.isFinite));
});

test('night activity respects biome, particle cap, wind, rain and disturbance',()=>{
  for(const cap of [0,44,128]){
    const {frame,history,env}=fixture(cap);
    assert.ok(frame().count<=cap);
    assert.equal(frame(0,0).count>0,cap>0);
    assert.equal(frame(1,1000,1).count,0);
    assert.equal(frame(2,0).count,0);
    env.wx.rain=.95;
    assert.equal(frame().count,0);
    env.wx.rain=0;
    history.state(1).disturbance=1;
    assert.equal(frame().count,0);
    history.state(1).disturbance=0;
    env.wind.speed=20;
    assert.equal(frame().count,0);
  }
});

test('full cover excludes insects and a nearby player disrupts flight',()=>{
  const {frame,history}=fixture();
  const sample=history.sample;
  history.sample=(...args)=>Object.assign(sample(...args),{shelter:1});
  assert.equal(frame().count,0);
  history.sample=sample;
  let displaced=false;
  for(let x=980;x<1020;x++){
    const a=frame(1,x), b=frame(1,x,0,.2);
    if(a.pos.some((v,i)=>i%3===1 && b.pos[i]>v+.1)){displaced=true;break;}
  }
  assert.ok(displaced);
});
