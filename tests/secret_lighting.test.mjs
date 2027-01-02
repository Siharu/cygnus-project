import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {sampleDayNight,rotateDomeDir} from '../src/station/day_night.js';
import {deepwoodIrradiance} from '../src/station/deepwood_natural_light.js';
import {secretIrradiance,createSecretNaturalLighting} from '../src/station/secret_lighting.js';

test('native lighting keeps Deepwood orientation but aligns clearing with its unrotated sky',()=>{
 const tod=sampleDayNight(8),natural=deepwoodIrradiance(tod);
 const secret=secretIrradiance(tod);
 assert.ok(Math.hypot(...natural.sun.map((v,i)=>v-rotateDomeDir(tod.sunDir,Math.PI)[i]))<1e-8);
 assert.ok(Math.hypot(...secret.sun.map((v,i)=>v-rotateDomeDir(tod.sunDir,0)[i]))<1e-8);
 assert.ok(Math.hypot(...secret.moon.map((v,i)=>v-rotateDomeDir(tod.moonDir,0)[i]))<1e-8);
 assert.deepEqual(secret.ambient,natural.ambient);
 assert.deepEqual(secret.solar,natural.solar);
});
test('event incident light remains playable in daylight and moonless darkness',()=>{
 for(const time of [.5,8,12.5,17,20]){
  const tod=sampleDayNight(time,{moonPhase:0}),wx={cloud:.4,rain:.2};
  const normal=secretIrradiance(tod,wx),e1=secretIrradiance(tod,wx,null,{threat:1}),e3=secretIrradiance(tod,wx,null,{threat:1,phase3:1});
  assert.ok(e1.ambient[1]>=.429&&e3.ambient[1]>=.429);
  assert.ok(e3.solar[0]/e3.solar[1]>e1.solar[0]/e1.solar[1]);
  assert.ok(e3.ambient[0]/e3.ambient[1]<1.65,"red ambient preserves painted greens");
  assert.ok((e3.solar[0]+e3.ambient[0])/(e3.solar[1]+e3.ambient[1])<2.2,"ground never becomes a red monochrome wash");
  assert.deepEqual(e3.sun,normal.sun);
  assert.ok(e3.ambient.every(Number.isFinite));
  if(time===12.5)assert.ok(e1.ambient[0]<normal.ambient[0]);
  assert.deepEqual(secretIrradiance(tod,wx,null,{threat:NaN}),normal);
 }
});
test('bound shader keeps native albedo and actual scene normals; phase resets without residual grade',()=>{
 const light=createSecretNaturalLighting(T,{origin:[8000,8000]}),mat=new T.MeshBasicMaterial({color:0xaeb49c});
 const color=mat.color.clone();light.bind(mat,{kind:'ground'});
 const shader={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};mat.onBeforeCompile(shader);
 assert.match(shader.vertexShader,/vDWNLNormal=normalize/);
 assert.match(shader.vertexShader,/dot\(dwnModel\[1\],dwnModel\[1\]\)/);
 assert.match(shader.fragmentShader,/outgoingLight\*=dwnLight/);
 const tod=sampleDayNight(12.5),wx={cloud:.2};light.update(tod,wx,0);
 const normal=light.uniforms.uDWNLDiffuseSky.value.clone();light.update(tod,wx,1,{threat:1,phase3:1});
 assert.ok(!light.uniforms.uDWNLDiffuseSky.value.equals(normal));assert.ok(mat.color.equals(color));
 light.update(tod,wx,2,{threat:0,phase3:0});assert.ok(light.uniforms.uDWNLDiffuseSky.value.equals(normal));
});

test('arena crown field projects moving light onto terrain, roots stay independent',()=>{
 const l=createSecretNaturalLighting(T,{field:{width:128,height:128,x0:-20,z0:-20,x1:20,z1:20}});
 l.populate([{x:0,z:0,y:6,w:7,h:3,ry:0}],[{x:0,z:0,r:1.3}]);
 const c=l.canopy;
 assert.equal(c.count,1);assert.ok(c.sample(0,0).contact>.8);assert.ok(c.sample(0,0).cover>.6);assert.equal(c.sample(18,18).cover,0);
 c.update({x:0,y:1,z:0},0,1);assert.ok(c.sample(0,0).shadow>.5);
 c.update({x:.6,y:.8,z:0},1,1);assert.ok(c.sample(-5.5,0).shadow>c.sample(0,0).shadow);
 c.update({x:.6,y:.8,z:0},2,0);assert.equal(c.sample(-5.5,0).shadow,0);assert.ok(c.sample(0,0).contact>.8);
 l.dispose();
});
