import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {bindSpriteSurfaceLight,SPRITE_SURFACE_LIGHT_GLSL} from '../src/env/sprite_surface_light.js';
test('native depth material inherits shared sun/moon/weather uniforms and preserves previous hooks',()=>{
 const material=new T.MeshBasicMaterial();
 let prior=0;material.onBeforeCompile=()=>prior++;
 const U={uSunWorld:{value:new T.Vector3()},uMoonWorld:{value:new T.Vector3()},uDay:{value:1},uRain:{value:0},uTwil:{value:0}};
 assert.equal(bindSpriteSurfaceLight(T,material,{width:160,height:160},U),true);
 assert.equal(bindSpriteSurfaceLight(T,material,{width:160,height:160},U),false);
 const sh={uniforms:{},fragmentShader:T.ShaderLib.basic.fragmentShader};
 material.onBeforeCompile(sh,null);
 assert.equal(prior,1);
 assert.equal(sh.uniforms.uSpriteSurfaceSun,U.uSunWorld);
 assert.equal(sh.uniforms.uSpriteSurfaceRain,U.uRain);
 assert.equal(sh.uniforms.uSpriteSurfaceDepth.value.colorSpace,T.NoColorSpace);
 assert.match(sh.fragmentShader,/diffuseColor.rgb\*=plateIrradiance\(vMapUv\)/);
 assert.match(material.customProgramCacheKey(),/physical-sprite-surface-v2/);
});
test('transparent depth neighbors do not invent a surface; normal and height use encoded authored data',()=>{
 assert.match(SPRITE_SURFACE_LIGHT_GLSL,/step\(.5,p.a\)/);
 assert.match(SPRITE_SURFACE_LIGHT_GLSL,/transpose\(basis\)\*uSpriteSurfaceSun/);
 assert.match(SPRITE_SURFACE_LIGHT_GLSL,/\(m.g\*255.-16.\)/);
 assert.doesNotMatch(SPRITE_SURFACE_LIGHT_GLSL,/gl_FragCoord/);
});
