import assert from 'node:assert/strict';
import test from 'node:test';
import { createMoisture } from '../src/env/moisture.js';

const weather = rain => ({
  wx: { wet: 0, rain }, wind: { speed: 1, dirx: 1, dirz: 0 },
  sun: { dir: { y: .8 } }, cloud: { coverage: rain }
});
const storm = weather(1), dry = weather(0);
const site = (m,x=990) => m.sample(1,dry,x,0,{});

test('storm wetting, canopy interception and closed room isolation', () => {
  const m = createMoisture();
  m.step(20,storm);
  const open=site(m), canopy=site(m,1094);
  assert.ok(open.wetness>open.saturation && open.saturation>0);
  assert.ok(canopy.wetness<open.wetness && canopy.saturation<open.saturation);
  const room=m.sample(1,storm,990,0,{},true);
  assert.equal(room.wetness+room.saturation+room.rain,0);
  assert.equal(storm.wx.wet,0);
});
test('shade dries slower relative to initial water, soil outlasts film', () => {
  const m=createMoisture();
  m.step(240,storm);
  const start=site(m), shaded=site(m,1094);
  m.step(90,dry);
  assert.ok(site(m).saturation>site(m).wetness);
  assert.ok(site(m,1094).wetness/shaded.wetness > site(m).wetness/start.wetness);
});
test('pause and revisiting an unloaded biome preserve history without replay', () => {
  const m=createMoisture();
  m.step(90,storm);
  const start=site(m);
  m.step(0,dry);
  assert.deepEqual(site(m),start);
  m.sample(4,dry,3000,2908,{});
  m.step(30,dry);
  const returned=site(m);
  assert.ok(returned.wetness>0 && returned.wetness<start.wetness);
  m.step(36000,dry);
  assert.ok(site(m).saturation<1e-8);
});
test('same weather trace at 30 and 60 FPS', () => {
  function run(rate) {
    const m=createMoisture();
    for (const env of [storm,dry,storm,dry])
      for(let i=0;i<rate*30;i++)m.step(1/rate,env);
    return site(m,1094);
  }
  const a=run(30), b=run(60);
  for(const key of ['wetness','saturation'])assert.ok(Math.abs(a[key]-b[key])<1e-11);
});
test('future profiles drain independently, with bounded response to repeated storms', () => {
  const m=createMoisture([0,1].map(drainage=>({id:900+drainage,environment:{drainage}})));
  for(let i=0;i<5;i++){m.step(240,storm);m.step(30,dry);}
  const slow=m.sample(900,dry,0,0,{}), fast=m.sample(901,dry,0,0,{});
  for (const key of ['wetness','saturation'])assert.ok(0<fast[key] && fast[key]<slow[key] && slow[key]<=1);
});

test('one reused GPU shelter mask follows world offsets and clears on travel', async () => {
  const { groundUniforms, updateGroundAir } = await import('../src/env/ground_air.js');
  const T = { DataTexture: class { constructor(data) { this.data = data; } } };
  updateGroundAir(T,30,storm,1);
  const tex=groundUniforms.uRoofMask.value;
  const [x,z,sx,sz]=groundUniforms.uSiteBounds.value;
  const size=Math.sqrt(tex.data.length / 4);
  const at=(wx,wz)=>tex.data[4*(Math.floor((wx-x)*sx*size)+size*Math.floor((wz-z)*sz*size))]/255;
  assert.ok(Math.abs(at(1094,0)-.65)<.005);
  assert.equal(at(990,0),0);
  updateGroundAir(T,0,dry,4);
  assert.equal(groundUniforms.uRoofMask.value,tex);
  assert.ok(tex.data.every(v=>v===0));
  updateGroundAir(T,0,dry,1);
  assert.ok(Math.abs(at(1094,0)-.65)<.005);
});

test('canopy runoff and wildlife disturbance fade before deep moisture',()=>{
  const m=createMoisture();
  m.step(60,storm);
  const forest=m.state(1);
  assert.ok(forest.canopyWater>.99 && forest.disturbance>.99);
  m.step(15,dry);
  assert.ok(forest.disturbance<.56 && forest.disturbance>.46);
  assert.ok(forest.canopyWater>.3);
  m.step(100,dry);
  assert.ok(forest.canopyWater<.06 && forest.disturbance<.01);
  assert.ok(forest.open[1]>.15);
});

test('drizzle wets foliage without triggering storm recovery',()=>{
  const m=createMoisture();
  m.step(15,weather(.25));
  assert.ok(m.state(0).canopyWater>0);
  assert.equal(m.state(0).disturbance,0);
});

test('standing water persists in exposed depressions and drains independently of film',()=>{
  const m=createMoisture();
  m.step(180,storm);
  m.step(90,dry);
  const open=site(m);
  assert.ok(open.standingWater>open.wetness);
  assert.ok(site(m,1094).standingWater<open.standingWater);
  assert.equal(m.sample(1,dry,990,0,{},true).standingWater,0);
  m.step(900,dry);
  assert.ok(site(m).standingWater<.01);
});

test('light drizzle does not fill the deep reservoir and timing is frame independent',()=>{
  const a=createMoisture(), b=createMoisture();
  a.step(90,weather(.1));
  assert.equal(site(a).standingWater,0);
  a.step(30,storm);
  for(let i=0;i<1800;i++) b.step(1/60,storm);
  assert.ok(Math.abs(site(a).standingWater-site(b).standingWater)<1e-10);
});
