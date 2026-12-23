import {readFileSync} from 'node:fs';
import test from 'node:test';import assert from 'node:assert/strict';import T from '../lib/three-r187/bootstrap.js';
import {waterWeatherState,createWaterMotion,WATER_MOTION_GLSL,shoreOffshoreDistance,shoreSwellPhase,shoreBreakerDistance} from '../src/station/water_motion.js';
test('still dry is exactly the legacy grade; wind and real precipitation independently raise roughness',()=>{
 const calm=waterWeatherState({windNow:.5,rain:0,cloud:1});assert.equal(calm.rough,0);assert.equal(calm.rain,0);
 const rain=waterWeatherState({windNow:.5,rain:1}),wind=waterWeatherState({windNow:4,rain:0}),storm=waterWeatherState({windNow:4,rain:1});
 assert.equal(rain.wind,0);assert.equal(rain.rough,.21);assert.equal(wind.rough,.79);assert.equal(storm.rough,1);
 const normalized=waterWeatherState({windNow:NaN,wdx:3,wdz:4,rain:10});assert.deepEqual([normalized.dx,normalized.dz,normalized.rain],[.6,.8,1]);
});
test('water uses integrated real wind and bounds the paused-frame advance',()=>{
 const {uniforms:u,update}=createWaterMotion(T);const a={windNow:2,wdx:1,wdz:0,rain:.25};update(a,10);assert.deepEqual(u.uWaterDrift.value.toArray(),[0,0]);
 update(a,10.1);assert.ok(Math.abs(u.uWaterDrift.value.x-.158)<1e-10);assert.equal(u.uWaterDrift.value.y,0);
 update({...a,wdx:0,wdz:1},10.2);assert.ok(Math.abs(u.uWaterDrift.value.y-.158)<1e-10);
 const before=u.uWaterDrift.value.y;update({...a,wdx:0,wdz:1},1000);assert.ok(u.uWaterDrift.value.y-before<.24);
 update({windNow:0,rain:0},1000.1);assert.deepEqual(u.uWaterMotion.value.toArray(),[0,0,0,0]);
 assert.match(WATER_MOTION_GLSL,/if\(rain<\.012\|\|fade<\.001\)return vec3\(0\.\)/);assert.match(WATER_MOTION_GLSL,/p-uWaterDrift/);
});


test('ocean swell fronts move toward their opposite, actual curved coastlines, independently of wind',()=>{
 const profiles=[
  {name:'city',sign:1,coast:x=>122+.9+Math.sin(x*.13)*.75+Math.sin(x*.047+2)*.55,
   layers:[[.52,.55],[1.1,.80],[.15,.17],[.48,.52],[2.6,1.3]]},
  {name:'overlook',sign:-1,coast:x=>-284-14*Math.sin(x*.021)-8*Math.sin(x*.067+1)-3*Math.sin(x*.19),
   layers:[[.23,.40],[.62,.65],[.05,.06],[.22,.36],[.5,.55]]}
 ];
 for(const profile of profiles){
  for(const x of [-80,-15,0,25,93])for(const [freq,rate] of profile.layers){
   const coast=profile.coast(x),t=3.1,dt=.25,z0=coast+profile.sign*18;
   const off0=shoreOffshoreDistance(z0,coast,profile.sign),phase=shoreSwellPhase(off0,freq,rate,t);
   const off1=(phase-rate*(t+dt))/freq,z1=coast+profile.sign*off1;
   assert.ok(off1<off0,`${profile.name} swell must approach land`);
   assert.ok((z1-z0)*profile.sign<0,`${profile.name} actual world motion reversed`);
   assert.ok(Math.abs(shoreSwellPhase(shoreOffshoreDistance(z1,coast,profile.sign),freq,rate,t+dt)-phase)<1e-10);
   for(const wind of [-1,1]){
    const state=waterWeatherState({windNow:4,wdx:wind,wdz:0,rain:1});
    assert.ok(state.rough>.99);
    assert.ok((z1-z0)*profile.sign<0,'opposed lateral storm winds cannot reverse swell');
   }
  }
 }
 for(const [span,base] of [[12,1],[15,2]]){
  assert.ok(shoreBreakerDistance(.55,span,base)<shoreBreakerDistance(.30,span,base));
  assert.equal(shoreBreakerDistance(0,span,base),span+base);
  assert.equal(shoreBreakerDistance(1,span,base),base);
 }
});
test('the real city and overlook shader programs use signed shore-normal phase and separate wind chop',()=>{
 const city=readFileSync(new URL('../src/station/city_sea.js',import.meta.url),'utf8');
 const cliff=readFileSync(new URL('../src/station/cliff.js',import.meta.url),'utf8');
 assert.match(WATER_MOTION_GLSL,/off\*frequency\.y\+clock\*rate/);
 assert.match(WATER_MOTION_GLSL,/\(z-coastZ\)\*seaSign/);
 assert.match(city,/shoreOffshore\(w\.z,coast,1\.\)/);
 assert.match(cliff,/shoreOffshore\(p\.y,coast\(p\.x\),-1\.\)/);
 for(const s of [city,cliff]){
  assert.ok((s.match(/shoreSwellUV\(p\.x,swellOff/g)||[]).length>=4);
  assert.match(s,/shoreBreaker\(roll,/);
  assert.match(s,/broadSlope[^;]*=[^;]*landward/);
  assert.match(s,/vec3 chop=waterChop\(/);
  assert.doesNotMatch(s,/n\(p\*vec2\([^)]*\)\+vec2\(uT\*\.[0-9]+,-uT\*/);
 }
});
