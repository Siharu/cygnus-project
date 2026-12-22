import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import { highDaylight, daylightSpriteState, installDaylightSprite, DAYLIGHT_ACCENT_GLSL } from '../src/station/daylight_sprite.js';
import { createDayNight } from '../src/station/day_night.js';
import { daylightAdaptation } from '../src/env/light.js';

test('sprite sun shaping starts with open daylight, fades under rain/cloud and stays off at night',()=>{
  const env={key:{body:'sun',dir:{x:.6,y:.72,z:.34}},cloud:{coverage:.18}};
  const clear={cloud:.18,rain:0,black:0},right=[1,0,0];
  assert.equal(highDaylight(.25),0);
  assert.deepEqual(daylightSpriteState({sunDir:{y:.1}},env,clear,right),[0,0,0,0]);
  assert.deepEqual(daylightSpriteState({sunDir:{y:.8}},{key:{body:'moon'}},clear,right),[0,0,0,0]);
  const day=daylightSpriteState({sunDir:{y:.8}},env,clear,right);
  const cloud=daylightSpriteState({sunDir:{y:.8}},env,{cloud:.95,rain:.7,black:0},right);
  assert.equal(day[0],1); assert.equal(day[3],1);
  assert.ok(daylightSpriteState({sunDir:{y:.25}},env,clear,right,6)[0]>0);
  assert.deepEqual(daylightSpriteState({sunDir:{y:.25}},env,clear,right,0),[0,0,0,0]);
  assert.equal(daylightSpriteState({sunDir:{y:.25}},{...env,events:[{}]},clear,right)[0],0); assert.equal(day[1],1); assert.equal(day[2],.6);
  assert.ok(cloud[1]<day[1]);
  assert.equal(daylightSpriteState({sunDir:{y:.8}},env,{cloud:.95,rain:1,black:1},right)[1],0);
});

test('day shaping composes with existing r187 SpriteMaterial hooks, using transformed map UVs',()=>{
  const mat=new T.SpriteMaterial({map:new T.Texture()});
  mat.onBeforeCompile=s=>{s.uniforms.prior={value:1};s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n// existing foliage dropout');};
  mat.customProgramCacheKey=()=> 'existing-wind';
  const state={value:new T.Vector4(1,1,.5,.7)};
  installDaylightSprite(mat,'foliage',state,true);
  const shader={uniforms:{},vertexShader:T.ShaderLib.sprite.vertexShader,fragmentShader:T.ShaderLib.sprite.fragmentShader};
  mat.onBeforeCompile(shader);
  assert.equal(shader.uniforms.prior.value,1);
  assert.equal(shader.uniforms.uDaySprite,state);
  assert.equal(shader.uniforms.uDaySpriteFlip.value,-1);
  assert.match(shader.fragmentShader,/existing foliage dropout/);
  assert.match(shader.fragmentShader,/vMapUv\.x/);
  assert.match(shader.fragmentShader,/if\(uDaySprite\.x>\.0001\)/);
  assert.match(mat.customProgramCacheKey(),/existing-wind\|daylight-card/);
});

test('additional atmospheric distance separation is midday-only and respects mood mode',()=>{
  const tod=createDayNight({T});
  const wx={rain:0,black:0,cloud:.15,fogT:[.1,.15,.2]};
  tod.setHour(12);tod.moody=false;tod.update(0,wx);
  const base=tod.mapLook(6,wx).fogD, station=tod.mapLook(0,wx).fogD;
  tod.moody=true;tod.update(0,wx);
  assert.ok(tod.mapLook(6,wx).fogD>base*1.2);
  assert.equal(tod.mapLook(0,wx).fogD,station*1.2);
  for(const hour of [.5,18.8]){
    tod.setHour(hour);tod.moody=false;tod.update(0,wx);
    const plain=tod.mapLook(0,wx).fogD;
    tod.moody=true;tod.update(0,wx);
    assert.equal(tod.mapLook(0,wx).fogD,plain*1.2);
  }
});


test('high-sun accent excludes indoor and sky pixels and does not lift approved night or golden values',()=>{
  assert.match(DAYLIGHT_ACCENT_GLSL,/if\(uAir\.x==2\. && uExperimentGrade>\.5\)/);
  assert.match(DAYLIGHT_ACCENT_GLSL,/smoothstep\(\.31,\.61,uTerrainSun\.z\)\*uHighSun/);
  assert.match(DAYLIGHT_ACCENT_GLSL,/1\.-smoothstep\(\.9975,\.99995,texture2D\(uReceiverDepth,u\)\.r\)/);
  assert.match(DAYLIGHT_ACCENT_GLSL,/smoothstep\(\.13,\.42,lumaDay\)\*\(1\.-smoothstep\(\.61,\.86,lumaDay\)\)/);
  const tod=createDayNight({T});
  const amount=(hour,coverage=.18,mist=0)=>{
    tod.setHour(hour);tod.update(0,{cloud:coverage,rain:0,black:0});
    const env={sun:{dir:tod.sunDir},cloud:{coverage},wx:{mist}};
    return highDaylight(tod.sunDir.y)*daylightAdaptation(env);
  };
  for(const hour of [.5,5.5,6.3,7,7.5,17.5,18,18.7,20,23])assert.equal(amount(hour),0,'hour '+hour);
  assert.ok(amount(12)>.9);
  assert.equal(amount(12,.97),0);
  assert.equal(amount(12,.18,1),0);
});
