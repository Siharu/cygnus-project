import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {updateSunFlare, SUN_FLARE_GLSL} from '../src/env/sun_flare.js';
import {createSky,createSkyUniforms,SKY_FRAG} from '../src/station/city_sea.js';
const cam=new T.PerspectiveCamera(55,16/9,.1,900);
cam.lookAt(0,0,-1);cam.updateMatrixWorld(true);
const dir=new T.Vector3(0,.16,-1).normalize();
const env={sun:{dir},key:{body:'sun'},quality:{tier:1},wx:{rain:0,mist:0,storm:0,black:0},events:[]};
const out=new T.Vector4(),args={env,cam,outdoors:true};
test('flare projects the real solar direction only when the source is in perspective frame',()=>{
  updateSunFlare(out,args);assert.ok(Math.abs(out.x-.5)<1e-9&&out.y>.5&&out.y<1&&out.z>0);
  updateSunFlare(out,{...args,env:{...env,sun:{dir:new T.Vector3(0,.15,1).normalize()}}});assert.deepEqual(out.toArray(),[0,0,0,0]);
  updateSunFlare(out,{...args,env:{...env,sun:{dir:new T.Vector3(.97,.15,-.2).normalize()}}});assert.deepEqual(out.toArray(),[0,0,0,0]);
  updateSunFlare(out,{...args,cam:new T.OrthographicCamera(-2,2,2,-2,.1,30)});assert.deepEqual(out.toArray(),[0,0,0,0]);
});
test('lens cue disabled by night, event, rain, settings and sheltered camera',()=>{
  for(const overrides of [{outdoors:false},{reduced:true},{hang:true},{quality:0},{halos:false},{env:{...env,key:{body:'moon'}}},{env:{...env,events:[{}]}},{env:{...env,quality:{tier:0}}},{env:{...env,wx:{rain:1}}},{env:{...env,wx:{black:1}}},{env:{...env,wx:{mist:1}}}]){
    updateSunFlare(out,{...args,...overrides});assert.deepEqual(out.toArray(),[0,0,0,0]);
  }
});
test('sky writes solar alpha marker only in opted-in render target, reflections untouched',()=>{
  const u=createSkyUniforms(T),sky=createSky(T,u);
  const rt=new T.WebGLRenderTarget(8,8);rt.texture.userData.sunFlareMask=true;
  const reflection=new T.WebGLRenderTarget(8,8);
  sky.onBeforeRender({getRenderTarget:()=>rt});assert.equal(u.uLensSunMask.value,1);
  sky.onBeforeRender({getRenderTarget:()=>reflection});assert.equal(u.uLensSunMask.value,0);
  sky.onBeforeRender({getRenderTarget:()=>null});assert.equal(u.uLensSunMask.value,0);
  assert.match(SKY_FRAG,/1\.0-uLensSunMask\*solarMask/);
  assert.match(SUN_FLARE_GLSL,/uHasDepth/);
});
