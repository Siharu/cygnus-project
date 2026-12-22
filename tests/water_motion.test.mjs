import test from 'node:test';import assert from 'node:assert/strict';import T from '../lib/three-r187/bootstrap.js';
import {waterWeatherState,createWaterMotion,WATER_MOTION_GLSL} from '../src/station/water_motion.js';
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
