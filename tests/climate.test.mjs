import test from 'node:test';
import assert from 'node:assert/strict';
import {createMoisture} from '../src/env/moisture.js';
import {butterflyActivity} from '../src/env/climate.js';
import {nearbyCover} from '../src/env/companion_site.js';
import {resolveProfile} from '../src/env/site.js';

const sky=(rain,hour=6.5)=>({
  wx:{wet:0,rain,storm:rain},sun:{dir:{y:.6}},cloud:{coverage:rain},
  wind:{speed:.5,dirx:1,dirz:0},time:{hour}
});
test('pressure falls, wildlife shelters and a wet dawn clears across maps',()=>{
  const m=createMoisture(),forest=m.state(1),c=forest.climate;
  m.step(1,sky(0));
  assert.ok(butterflyActivity(c,0,.5)>.5);
  m.step(10,sky(1));
  assert.ok(c.trend<0 && m.state(4).climate.trend<0);
  assert.equal(butterflyActivity(c,forest.disturbance,.5),0);
  const paused={...c};
  m.step(0,sky(0));
  assert.deepEqual(c,paused);
  m.step(120,sky(1));
  m.step(1,sky(0));
  assert.ok(c.haze>0 && c.trend>0 && butterflyActivity(c,forest.disturbance,.5)<.1);
  m.step(180,sky(0,12));
  assert.equal(c.haze,0);
  assert.ok(butterflyActivity(c,forest.disturbance,.5)>.5);
});
test('authored black weather overrides activity without rewriting pressure',()=>{
  const m=createMoisture(),c=m.state(1).climate;
  m.step(5,sky(0));
  const saved={...c},event=sky(1);
  event.wx.name='black';
  m.step(50,event);
  assert.equal(c.pressure,saved.pressure);
  assert.equal(c.alarm,1);
  m.step(1,sky(0));
  assert.equal(c.alarm,0);
});
test('climate agrees at 30 and 60 Hz',()=>{
  function run(hz){
    const m=createMoisture();
    m.step(1,sky(0));
    for(const rain of [1,0])for(let i=0;i<hz*12;i++)m.step(1/hz,sky(rain));
    return m.state(1).climate;
  }
  const a=run(30),b=run(60);
  for(const k of Object.keys(a)) assert.ok(Math.abs(a[k]-b[k])<1e-10,k);
});
test('companions skip obstructed shelter',()=>{
  const profile=resolveProfile({environment:{zones:[{kind:'shelter',center:[2,0],radius:.45,strength:1}]}});
  const find=col=>nearbyCover(profile,sky(1),{x:0,z:0},col,()=>{},.3);
  assert.deepEqual(find(()=>{}),{x:2,z:0});
  assert.equal(find(p=>p.x++),null);
});

test('future forest profile recovers off camera and remains frozen on pause',()=>{
  const m=createMoisture([{id:700,biome:'temperate_forest'},{id:701,biome:'meadow'}]);
  m.step(120,sky(1));
  const forest=m.state(700);
  const humidity=forest.climate.humidity;
  const wet=forest.open[0];
  m.sample(701,sky(0),0,0,{});
  m.step(0,sky(0));
  assert.equal(forest.open[0],wet);
  m.step(90,sky(0));
  assert.ok(forest.open[0]>0 && forest.open[0]<wet);
  assert.ok(forest.climate.humidity<humidity);
  assert.ok(forest.climate.humidity>m.state(701).climate.humidity);
});
