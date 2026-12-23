import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {sampleDayNight,rotateDomeDir} from '../src/station/day_night.js';
import {deepwoodIrradiance,createDeepwoodNaturalLighting} from '../src/station/deepwood_natural_light.js';

test('Deepwood uses the ephemeris directions rather than a fixed direction or screen grade',()=>{
 const morning=sampleDayNight(8),noon=sampleDayNight(12.5),dusk=sampleDayNight(17);
 const m=deepwoodIrradiance(morning),n=deepwoodIrradiance(noon),d=deepwoodIrradiance(dusk);
 assert.deepEqual(n.sun,rotateDomeDir(noon.sunDir,Math.PI));
 assert.deepEqual(n.moon,rotateDomeDir(noon.moonDir,Math.PI));
 assert.notDeepEqual(m.sun,d.sun);
 assert.ok(n.sunI>0&&n.ambientI>=1.2&&n.ambientI>deepwoodIrradiance(sampleDayNight(0)).ambientI*5);
});
test('night depends on moon visibility and phase; no light from below horizon',()=>{
 const full=deepwoodIrradiance(sampleDayNight(.5,{moonPhase:.5}));
 const dark=deepwoodIrradiance(sampleDayNight(.5,{moonPhase:0}));
 assert.equal(full.sunI,0);
 assert.equal(dark.moonI,0);
 assert.ok(full.moonI>.3&&full.ambientI>dark.ambientI);
 assert.ok(full.ambientI<.18);
});
test('clouds dim direct sunlight more than skylight, storm darkens, thunder flashes locally',()=>{
 const tod=sampleDayNight(12.5);
 const clear=deepwoodIrradiance(tod),overcast=deepwoodIrradiance(tod,{cloud:1}),storm=deepwoodIrradiance(tod,{cloud:1,rain:1,black:.45,flash:.8});
 assert.ok(overcast.sunI<clear.sunI*.25);
 assert.ok(overcast.ambientI>clear.ambientI*.8);
 assert.ok(storm.ambientI<overcast.ambientI&&storm.sunI<overcast.sunI);
 assert.equal(storm.flash,.8);
});
test('lighting reads synchronized sky uniforms and preserves existing material shader patches and per-material settings',()=>{
 const shade={value:.5},fakeCanopy={texture:new T.Texture(),bounds:new T.Vector4(-10,-10,.05,.05)};
 const skyU={uSun:{value:new T.Vector3(.3,.5,.8)},uMoonDir:{value:new T.Vector3(0,.23,-1)},uMoonPhase:{value:.5},uCloud:{value:.1}};
 const l=createDeepwoodNaturalLighting(T,{skyU,canopy:fakeCanopy,shadeWeight:shade,origin:[7000,7000]});
 l.update(sampleDayNight(12.5),{windNow:1.8},9);
 assert.ok(l.uniforms.uDWNLSun.value.x<0);
 assert.equal(l.uniforms.uDWNLLocalOrigin.value.x,7000);
 assert.equal(l.uniforms.uDWNLCanopyWeight,shade);
 const mat=new T.MeshBasicMaterial();
 mat.onBeforeCompile=sh=>{sh.vertexShader='// original vertex patch\n'+sh.vertexShader;sh.fragmentShader='// original fragment patch\n'+sh.fragmentShader;};
 const built={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};
 l.bind(mat,{kind:'ground'});mat.onBeforeCompile(built);
 assert.match(built.vertexShader,/original vertex patch/);
 assert.match(built.fragmentShader,/original fragment patch/);
 assert.match(built.vertexShader,/instanceMatrix\*dwnPosition/);
 assert.match(built.fragmentShader,/dwnOcclusion\(vDWNLXZ\)/);
 assert.ok(built.fragmentShader.includes('#include <opaque_fragment>'));
 assert.equal(built.uniforms.uDWNLCanopyWeight,shade);
 const foliage=new T.MeshBasicMaterial();
 const sh2={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};
 l.bind(foliage,{kind:'foliage',wind:true});foliage.onBeforeCompile(sh2);
 assert.match(sh2.vertexShader,/transformed.x\+=sin\(uDWNLClock/);
 assert.match(sh2.fragmentShader,/abs\(dot\(dwnN,normalize\(uDWNLSun\)\)\)/);
 assert.notEqual(mat.customProgramCacheKey(),foliage.customProgramCacheKey());
});

test('actual crown anchors cast directional footprints onto terrain, including at zenith',async()=>{
 const {projectDeepwoodCrown}=await import('../src/station/deepwood_atmosphere.js');
 const q={x:4,z:6,y:8,h:4,w:9,ry:.3};
 const zenith=projectDeepwoodCrown(q,{x:0,y:1,z:0});
 assert.equal(zenith.x,4);assert.equal(zenith.z,6);assert.ok(zenith.width>7&&zenith.depth>6);
 const west=projectDeepwoodCrown(q,{x:.6,y:.8,z:0});
 const east=projectDeepwoodCrown(q,{x:-.6,y:.8,z:0});
 assert.ok(west.x<q.x&&east.x>q.x&&west.depth>zenith.depth);
 const hillside=projectDeepwoodCrown(q,{x:.6,y:.8,z:0},()=>2);
 assert.ok(hillside.x>west.x);
 assert.equal(projectDeepwoodCrown(q,{x:0,y:-1,z:0}),null);
});

test('Deepwood forest sky cover and contact remain independent of the directional shadow weight',()=>{
 const shade={value:.0},fakeCanopy={texture:new T.Texture(),coverTexture:new T.Texture(),bounds:new T.Vector4(-10,-10,.05,.05)};
 const light=createDeepwoodNaturalLighting(T,{canopy:fakeCanopy,shadeWeight:shade});
 const mat=new T.MeshBasicMaterial({fog:true});
 light.bind(mat,{kind:'ground',receiveCanopy:true});
 const sh={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};
 mat.onBeforeCompile(sh);
 assert.equal(sh.uniforms.uDWNLForestCover.value,fakeCanopy.coverTexture);
 assert.equal(sh.uniforms.uDWNLCanopyWeight.value,0);
 assert.match(sh.fragmentShader,/max\(\.36,1\.-dwnCover\.x\*\.48-dwnCover\.y\*\.36\)/);
 assert.match(sh.fragmentShader,/1\.-dwnOcc\*\.97/);
 assert.match(sh.fragmentShader,/dwnDistance=length\(vDWNLWorld-cameraPosition\)/);
 assert.match(sh.fragmentShader,/mix\(gl_FragColor.rgb,fogColor,clamp\(dwnHaze/);
 light.update(sampleDayNight(12),{rain:1,mist:1},0);
 assert.ok(sh.uniforms.uDWNLHumidity.value>.8);
});

test('sunlit crown leaves are not darkened by their own ground projection',()=>{
 const shade={value:1},fakeCanopy={texture:new T.Texture(),coverTexture:new T.Texture(),bounds:new T.Vector4(-10,-10,.05,.05)};
 const l=createDeepwoodNaturalLighting(T,{canopy:fakeCanopy,shadeWeight:shade});
 const m=new T.MeshBasicMaterial({fog:true});l.bind(m,{kind:'foliage',receiveCanopy:false});
 const sh={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};m.onBeforeCompile(sh);
 assert.match(sh.fragmentShader,/float dwnOcc=0\./);
 assert.doesNotMatch(sh.fragmentShader,/dwnCover\.x\*\.48/);
 assert.match(sh.fragmentShader,/dwnHaze/);
});
