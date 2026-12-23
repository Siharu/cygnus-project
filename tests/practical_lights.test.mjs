import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {exteriorLightOrigin,stationPracticalVisibility,spriteReceivesPractical,practicalAttenuation,practicalRadius,stationPoolOpacity,cityPracticalPower,nearestPracticalLights,createCityFacadeLighting} from '../src/station/practical_lights.js';
import {bakeCityLight,cityVisibilityAt,CITY_LIGHT_RES,CITY_LIGHT_SLOTS} from '../src/station/city_light_occlusion.js';

const wall={x:0,z:0,rx:3.2,rz:3.2,ht:24};
const fixture={x:3.13,z:-.97,y:2.4,c:0xffb868,I:2.4,R:16,cc:[1,.7,.4]};

test('window light inside proxy is nudged outside the building only for visibility sampling',()=>{
 const origin=exteriorLightOrigin(fixture,[wall]);
 assert.ok(origin.x>3.2);assert.equal(origin.z,fixture.z);assert.equal(fixture.x,3.13);
 const f=bakeCityLight(origin,[wall]);
 assert.equal(cityVisibilityAt(f,7,-1),1);assert.equal(cityVisibilityAt(f,-7,-1),0);
 const elevated={...fixture,y:26};assert.deepEqual(exteriorLightOrigin(elevated,[wall]),elevated);
});
test('station precomputes static visible fixtures; dynamic beacon and host sprite remain available',()=>{
 const lamp={...fixture},beacon={...fixture,dyn:1};
 const front={userData:{x:7,z:-1,h:2}},back={userData:{x:-7,z:-1,h:2}},host={userData:{x:0,z:0,h:24}};
 stationPracticalVisibility([lamp,beacon],[front,back,host],{station:{x:0,z:0,rx:3.2,rz:3.2,h:24}});
 assert.ok(front.userData.L.includes(lamp));assert.ok(!back.userData.L.includes(lamp));assert.ok(host.userData.L.includes(lamp));
 assert.ok(back.userData.L.includes(beacon));assert.equal(beacon.occlusion,undefined);
});
test('local pools stay strong near a bulb and end smoothly; original gameplay range is untouched',()=>{
 const lamp={...fixture,cone:true};assert.equal(practicalRadius(lamp),11);assert.equal(lamp.R,16);
 assert.equal(practicalAttenuation(0,11),1);assert.equal(practicalAttenuation(11,11),0);
 assert.ok(practicalAttenuation(2,11)>.6);assert.ok(practicalAttenuation(8,11)<.15);
 assert.equal(cityPracticalPower(1,0,1,false),0);assert.equal(cityPracticalPower(.9,.8,1,true),0);
 assert.ok(Math.abs(cityPracticalPower(.8,.5,.75,false)-.3)<1e-8);
});
test('facade receiver is sampled outside its own footprint, not through neighboring buildings',()=>{
 const lamp={x:6,z:0,y:3.4,R:11};
 const facade={x:0,z:0,h:7},own={...wall,ht:7};
 lamp.occlusion=bakeCityLight(lamp,[own]);assert.ok(spriteReceivesPractical(lamp,facade,own));
 const other={x:4.8,z:0,rx:.2,rz:3,ht:5};lamp.occlusion=bakeCityLight(lamp,[own,other]);
 assert.ok(!spriteReceivesPractical(lamp,facade,own));
});
test('actual Three r187 Lambert patch shares bounded light and mask uniforms, no geometry or point shadow passes',()=>{
 const rig=createCityFacadeLighting(T),material=new T.MeshLambertMaterial();rig.install(material);rig.install(material);
 const shader={uniforms:{},fragmentShader:T.ShaderLib.lambert.fragmentShader};material.onBeforeCompile(shader,{});
 assert.match(shader.fragmentShader,/outgoingLight\+=diffuseColor\.rgb\*cityPracticalIrradiance/);
 assert.match(shader.fragmentShader,/\(float\(i\)\+clamp\(uv.y/);
 assert.match(shader.fragmentShader,/transpose\(mat3\(viewMatrix\)\)\*normal/);
 assert.equal(shader.uniforms.uPracticalPos,rig.uniforms.uPracticalPos);
 assert.equal((shader.fragmentShader.match(/vec3 cityPracticalIrradiance\(/g)||[]).length,1);
 assert.match(material.customProgramCacheKey(),/local-city-practical-v1/);
 const lamps=Array.from({length:12},(_,i)=>({x:2+i,z:0,y:4,R:11,renderI:i===0?0:1,cc:[1,.7,.3]}));
 for(const l of lamps)l.occlusion=bakeCityLight(l,[wall]);
 assert.equal(nearestPracticalLights(lamps,{x:0,z:0}).length,CITY_LIGHT_SLOTS);
 assert.equal(nearestPracticalLights(lamps,{x:0,z:0})[0],lamps[1]);
 rig.update(lamps,{x:0,z:0});
 const pos=rig.uniforms.uPracticalPos.value;assert.deepEqual([...pos.subarray(0,4)],[3,4,0,1]);
 assert.equal(pos.length,CITY_LIGHT_SLOTS*4);
 const before=rig.uniforms.uPracticalMask.value.version;rig.update(lamps,{x:0,z:0});assert.equal(rig.uniforms.uPracticalMask.value.version,before);
 assert.equal(rig.uniforms.uPracticalMask.value.image.data.length,CITY_LIGHT_RES**2*CITY_LIGHT_SLOTS);
 assert.equal(rig.uniforms.uPracticalCount.value,6);
 rig.update(lamps,{x:0,z:0},0);assert.equal(rig.uniforms.uPracticalCount.value,2);
 rig.clear();assert.equal(rig.uniforms.uPracticalCount.value,0);assert.ok([...pos].every(v=>v===0));
});

test('station local ground pools strengthen at night without changing diameter or day exposure',()=>{
 const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);
 approx(stationPoolOpacity(true,1.3,1,0,0,0,1),.225*Math.sqrt(1.3));
 approx(stationPoolOpacity(false,1.6,1,0,0,0,1),.15*Math.sqrt(1.6));
 assert.equal(stationPoolOpacity(true,9,1,1,1,1,1),.32);
 assert.equal(stationPoolOpacity(true,9,1,1,1,1,0),0);
 approx(stationPoolOpacity(true,1.3,1,0,0,0,.5),stationPoolOpacity(true,1.3,1,0,0,0,1)*.5);
});
