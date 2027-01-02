import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {actorLightState,createOutdoorActorMaterial} from '../src/env/actor_surface_light.js';

test('actor solar input is world-space and responds to day, cloud, rain and cover',()=>{
 const sun={sunDir:new T.Vector3(1,.65,0).normalize(),daylight:1};
 const light=actorLightState(sun,{cloud:0,rain:0});
 const west=actorLightState({...sun,sunDir:new T.Vector3(-1,.65,0).normalize()},{});
 assert.ok(light.dir[0]>0&&west.dir[0]<0&&light.direct>.9);
 assert.equal(light.direct,west.direct);
 assert.ok(actorLightState(sun,{cloud:.9,rain:1}).direct<.15);
 assert.ok(actorLightState(sun,{}, {blocked:1}).direct<light.direct*.3);
 assert.equal(actorLightState(sun,{}, {specialSky:true}).direct,0);
 assert.equal(actorLightState({sunDir:[0,-1,0],daylight:0},{}).direct,0);
 assert.ok(actorLightState(sun,{}, {lamp:4}).lamp>.5);
});
test('outdoor sprite retains alpha/depth and samples the static shadow map, not its own moving caster',()=>{
 const t=new T.Texture(),depth={value:new T.DepthTexture(8,8)},moving={value:new T.DepthTexture(8,8)};
 const actor=createOutdoorActorMaterial(T,t,{uFixedDepth:depth,uMovingDepth:moving,uFixedVP:{value:new T.Matrix4()},uObjectShade:{value:1},uGroundShadowSoft:{value:1}});
 assert.equal(actor.material.alphaTest,.5);assert.equal(actor.material.depthWrite,true);assert.equal(actor.material.stencilWrite,true);
 const shader={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};
 actor.material.onBeforeCompile(shader,{});
 assert.equal(shader.uniforms.uSurfaceDepth,depth);
 assert.notEqual(shader.uniforms.uSurfaceDepth,moving);
 assert.match(shader.vertexShader,/modelMatrix\*vec4\(position,1\.\)/);
 assert.match(shader.fragmentShader,/surfaceOcclusion\(vActorWorld/);
 assert.match(shader.fragmentShader,/dot\(normal,actorSun\)/);
 const next=new T.Texture();actor.update(actorLightState({sunDir:[1,1,0],daylight:1},{}),next);
 assert.equal(actor.material.map,next);assert.equal(shader.uniforms.actorDay.value,1);
 actor.material.dispose();t.dispose();next.dispose();
});
