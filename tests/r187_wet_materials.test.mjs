import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createWet} from '../src/station/wet.js';

test('wet asphalt, pool and terrain shaders share live mirror, day/night and actual fog uniforms',()=>{
 const oldDocument=globalThis.document;
 globalThis.document={createElement:()=>({width:1,height:1})};
 try{
   const wet=createWet(T),mirror=new T.WebGLRenderTarget(240,135);
   const asphalt=new T.MeshBasicMaterial(),city=new T.MeshBasicMaterial(),forest=new T.MeshBasicMaterial();
   wet.puddles(asphalt,[{x:3,z:4,c:0xffcc80}],new T.Texture(),100,mirror.texture);
   wet.patch(city,[0,1000],true);wet.patch(forest,[1000,0],false);
   const hook=material=>{
     const sh={vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader,uniforms:{}};
     material.onBeforeCompile(sh);
     assert.match(sh.vertexShader,/vWetW=\(modelMatrix\*vec4\(position,1\.\)\)\.xyz/);
     assert.match(sh.fragmentShader,/#include <fog_fragment>/);
     assert.match(sh.fragmentShader,/groundWater\(/);
     return sh;
   };
   const a=hook(asphalt),c=hook(city),f=hook(forest);
   assert.match(a.fragmentShader,/texture2D\(uRefl,/);
   assert.match(c.fragmentShader,/#define LIVE_BASINS/);
   assert.doesNotMatch(f.fragmentShader,/#define LIVE_BASINS/);
   assert.equal(a.uniforms.uRefl.value,mirror.texture);
   assert.equal(c.uniforms.uRefl.value,mirror.texture);
   assert.equal(c.uniforms.uDay,a.uniforms.uDay);
   const dayFog=new T.Color(0x9faeb6);
   const wx={wet:.9,rain:.8,cloud:.9,black:0,flash:0,amb:[.9,1,1.1],fogM:1.8};
   const tod={daylight:.95,twilight:.1,lampFactor:.05,day:2,hour:13,moonLight:.4,moonPhase:.5,
     sunDir:new T.Vector3(.2,.9,.2),moonDir:new T.Vector3(-.2,-.9,-.2)};
   wet.update(wx,0,480,270,true,tod,dayFog);
   assert.ok(a.uniforms.uFog.value.equals(dayFog));
   assert.ok(c.uniforms.uFog.value.equals(dayFog));assert.ok(f.uniforms.uFog.value.equals(dayFog));
   assert.equal(a.uniforms.uDay.value,.95);assert.equal(c.uniforms.uReflOn.value,1);
   assert.equal(a.uniforms.uWet.value,.9);assert.ok(a.uniforms.uPour.value>.9);
   const nightFog=new T.Color(0x0d1620);
   wet.update({...wx,rain:0,wet:.5},0,480,270,false,{...tod,daylight:0,twilight:0,lampFactor:1,hour:1},nightFog);
   assert.ok(a.uniforms.uFog.value.equals(nightFog));
   assert.equal(c.uniforms.uReflOn.value,0);assert.equal(f.uniforms.uDay.value,0);
   assert.equal(a.uniforms.uLampK.value,1);assert.equal(a.uniforms.uPour.value,0);assert.equal(a.uniforms.uWet.value,.5);
 }finally{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;}
});
