import assert from 'node:assert/strict';
import {test} from 'node:test';
import T from '../lib/three-r187/bootstrap.js';
import {createWeather,experimentalRainReadability} from '../src/station/weather.js';

test('experimental rain can be read at low screen resolution without affecting other maps',()=>{
  for(const m of [0,1,2,3,4,5]) assert.deepEqual(experimentalRainReadability(m,false,.9),{pixels:0,alpha:1,splashAlpha:1,wetFloor:0,len:1});
  const iso=experimentalRainReadability(7,false,.78,1);
  const perspective=experimentalRainReadability(6,true,.78,1);
  assert.ok(iso.pixels>perspective.pixels&&perspective.pixels>1);
  assert.ok(iso.alpha>1.15&&iso.wetFloor>0.18&&iso.len<1);
  assert.ok(experimentalRainReadability(7,false,.78,0).alpha<iso.alpha);
  assert.equal(experimentalRainReadability(7,false,.78,1,1).alpha,1);
});
test('actual weather meshes respond to rain instantly while indoors, dry, and graphics off stay dry',()=>{
  const scene=new T.Scene(),W=createWeather({T,sc:scene,FXK:{rn:1450,sp:280,ff:0},search:'?weather=rain'});
  const rain=W.fxMeshes.find(o=>o.material.uniforms.uFall);
  const impact=W.fxMeshes.find(o=>o.material.uniforms.uSquash);
  const ctx={map:7,daylight:.85,sunY:1,cx:6000,cz:6000,hw:20,hh:11,ppu:15,out:true};
  W.wet=.01;W.update(0,2,ctx);
  assert.ok(rain.visible&&impact.visible);
  assert.ok(rain.material.uniforms.uReadPixels.value>1);
  assert.equal(rain.material.uniforms.uRainPPU.value,15);
  W.update(0,2,{...ctx,out:false});assert.ok(!rain.visible&&!impact.visible);
  W.setOpts({rain:false});W.update(0,2,ctx);assert.ok(!rain.visible&&!impact.visible);
  W.setOpts({rain:true});W.rain=0;W.update(0,2,ctx);assert.ok(!rain.visible&&!impact.visible);
  W.rain=.78;W.update(0,2,{...ctx,map:0});assert.ok(rain.visible&&!impact.visible);
  assert.equal(rain.material.uniforms.uReadPixels.value,0);
});
