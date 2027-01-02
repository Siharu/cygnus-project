import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {updateEnv,ENV,registerSkyEvent,unregisterSkyEvent} from '../src/env/env.js';
import {MAP_ENV} from '../src/env/maps_env.js';
import {sampleDayNight,rotateDomeDir} from '../src/station/day_night.js';
import {createWorldLightFrame,updateWorldLightFrame,readWorldLight} from '../src/env/world_lighting.js';
import {actorLightState} from '../src/env/actor_surface_light.js';
import {sampleMeadowPlantLight} from '../src/station/meadow_plant_light.js';
import {deepwoodIrradiance} from '../src/station/deepwood_natural_light.js';
import {computeKeyLightState} from '../src/env/light.js';
import {shoreUniforms,syncShoreLight} from '../src/station/tide/lighting.js';
const dot=(a,b)=>a[0]*b.x+a[1]*b.y+a[2]*b.z;
test('canonical runtime frame agrees in 25 maps, 144 times, 4 weather states, 4 moon phases',()=>{
 const climates=[{}, {cloud:.85}, {cloud:.72,rain:.8,sun:.01}, {cloud:1,rain:1,black:.7,sun:0}];
 let count=0;
 for(const [id,profile] of Object.entries(MAP_ENV))for(let i=0;i<144;i++)for(const w of climates)for(const moonPhase of [0,.25,.5,.75]){
  const tod=sampleDayNight(i/6,{moonPhase});
  updateEnv(0,0,{tod,wx:w,map:+id,room:-1});
  const f=ENV.worldLight,a=actorLightState(tod,w,{worldLight:f}),m=sampleMeadowPlantLight(tod,w,{worldLight:f});
  const ls=computeKeyLightState(ENV,{tod,wx:w,map:+id});
  assert.equal(ENV.sun,f.sun);assert.equal(ENV.moon,f.moon);assert.equal(ENV.key,f.key);
  assert.ok(dot(a.dir,f.key.dir)>.999999&&dot(m.dir,f.key.dir)>.999999&&dot(a.dir,ls.dlDir)>.999999);
  assert.equal(m.direct,f.key.direct);assert.equal(a.direct,f.key.direct);
  assert.ok(dot(rotateDomeDir(tod.sunDir,profile.skyYaw),f.sun.dir)>.999999);
  if(f.sun.dir.y<=0)assert.equal(f.sun.intensity,0);
  if(f.moon.dir.y<=0||moonPhase===0)assert.equal(f.moon.intensity,0);
  if(!f.key.direct)assert.equal(ls.dlIntensity,0);
  count++;
 }
 assert.equal(count,Object.keys(MAP_ENV).length*144*4*4);
});
test('precipitation power is applied once and not re-read from weather.sun by receivers',()=>{
 const tod=sampleDayNight(12.5),w={cloud:.7,rain:.8,black:.1,sun:.002};
 updateEnv(0,0,{tod,wx:w,map:12,room:-1});
 const f=ENV.worldLight,actual=(1-.82*.7)*(1-.9*.8)*(1-.1);
 assert.ok(Math.abs(f.sun.direct-actual)<1e-9);
 assert.equal(actorLightState(tod,{sun:0},{worldLight:f}).direct,actual);
 const deep=deepwoodIrradiance(tod,{cloud:1,rain:1},null,{worldLight:f});
 assert.ok(Math.abs(deep.sunI-1.18*actual)<1e-9);
 assert.ok(dot(deep.sun,f.sun.dir)>.999999);
 const u=shoreUniforms(T);u.shade={value:new T.Color()};syncShoreLight(u,tod,w,new T.Vector3(),{O:0,id:12},true,f);
 assert.ok(dot(u.uSunWorld.value.toArray(),f.sun.dir)>.999999);
});
test('no zenith handover, no phantom lunar key and event tint remains source-owned',()=>{
 const f=createWorldLightFrame();
 let previous=null;
 for(let i=0;i<1440;i++){const tod=sampleDayNight(i/60,{moonPhase:.5});updateWorldLightFrame(f,tod,{},Math.PI);
    if(previous&&previous.body!==f.key.body){assert.ok(Math.abs(previous.intensity-f.key.intensity)<.02);assert.ok(f.key.intensity<.02);}
    previous={body:f.key.body,intensity:f.key.intensity};
 }
 const tod=sampleDayNight(.5,{moonPhase:.5});
 registerSkyEvent({id:'test-world-tint',apply(env){env.moon.color[0]=.93;}});
 try{updateEnv(0,0,{tod,wx:{},map:12});assert.equal(ENV.worldLight.moon.color[0],.93);assert.equal(ENV.worldLight.key.color[0],.93);}finally{unregisterSkyEvent('test-world-tint');}
});
