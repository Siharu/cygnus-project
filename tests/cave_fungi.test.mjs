import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {buildCaveFungi,fungalPulse,fungalPulseDelay,CAVE_PULSE_RADIUS} from '../src/station/cave_fungi.js';
import {CAVE_FUNGI} from '../src/station/cave_layout.js';

test('cave fungi are actual batched textured geometry for all authored species',()=>{
 const parent=new T.Group(),f=buildCaveFungi(T,parent,CAVE_FUNGI);
 assert.equal(f.colonies,CAVE_FUNGI.length);
 const mesh=f.group.children.filter(o=>o.isMesh&&o.name.startsWith('cave-fungi-'));
 assert.ok(mesh.length>=12&&mesh.length<=42);
 let tris=0;
 for(const m of mesh){
  const g=m.geometry,position=g.getAttribute('position'),color=g.getAttribute('color'),uv=g.getAttribute('uv');
  assert.ok(g.index&&position.count===color.count&&uv.count===position.count);
  assert.ok(Number.isFinite(g.boundingSphere.radius));
  assert.ok(position.array.every(Number.isFinite));
  assert.ok(m.material.map?.isDataTexture&&m.material.vertexColors);
  tris+=g.index.count/3;
 }
 assert.ok(tris<210000);
 const canopy=mesh.find(m=>m.name==='cave-fungi-canopy');
 canopy.geometry.computeBoundingBox();
 assert.ok(canopy.geometry.boundingBox.max.y>=20&&canopy.geometry.boundingBox.max.y<24);
 assert.ok(canopy.geometry.boundingBox.max.x-canopy.geometry.boundingBox.min.x>23);
 const gills=mesh.find(m=>m.name==='cave-fungi-canopyGills');
 assert.ok(gills.material.emissiveIntensity>0);
 gills.geometry.computeBoundingBox();
 assert.ok(gills.geometry.boundingBox.min.y>14&&gills.geometry.boundingBox.max.y<19);
 const trunk=mesh.find(m=>m.name==='cave-fungi-canopyStem');trunk.geometry.computeBoundingBox();
 assert.ok(trunk.geometry.boundingBox.min.y<-.15 && trunk.geometry.boundingBox.min.y>-.6);
 assert.ok(trunk.geometry.boundingBox.max.x-trunk.geometry.boundingBox.min.x>8);
 assert.ok(trunk.geometry.boundingBox.max.y>16);
 assert.ok(canopy.material.map.image.width>=256);
 assert.ok(mesh.find(m=>m.name==='cave-fungi-cups').material.transparent);
 f.dispose();assert.equal(parent.children.length,0);
});
test('nearest fungus lighting uses a fixed pool of at most three lights',()=>{
 const parent=new T.Group(),f=buildCaveFungi(T,parent,CAVE_FUNGI);
 assert.equal(f.lights.length,3);
 const hero=CAVE_FUNGI.find(p=>p.kind==='tower');
 f.update(4,{x:hero.x,z:hero.z});
 assert.ok(f.lights.some(l=>l.visible&&l.intensity>1));
 assert.ok(f.lights.filter(l=>l.visible).length<=3);
 f.update(2,{x:0,z:8});
 assert.ok(f.lights.every(l=>!l.visible));
 f.update(3,{x:-26,z:-14});
 assert.ok(f.lights.some(l=>l.visible));
 f.update(4,null);assert.ok(f.lights.every(l=>!l.visible));
 f.dispose();
});

test('hero and nearby fungi breathe in purple with a slow bounded travelling pulse; reduced motion is steady',()=>{
 let lo=2,hi=0,maxStep=0,previous=fungalPulse(0);
 for(let i=1;i<2000;i++){
  const val=fungalPulse(i/60);lo=Math.min(lo,val);hi=Math.max(hi,val);maxStep=Math.max(maxStep,Math.abs(val-previous));previous=val;
 }
 assert.ok(lo>=.22&&lo<.24&&hi>.95&&hi<=1);
 assert.ok(maxStep<.02);
 const delay=fungalPulseDelay(8);assert.ok(delay>.60&&delay<.70);
 assert.equal(fungalPulseDelay(CAVE_PULSE_RADIUS+.1),null);
 assert.ok(Math.abs(fungalPulse(3.5+delay,delay)-fungalPulse(3.5))<1e-9);
 assert.equal(fungalPulse(0,0,true),fungalPulse(80,delay,true));
 const parent=new T.Group(),f=buildCaveFungi(T,parent,CAVE_FUNGI),hero=CAVE_FUNGI.find(p=>p.kind==='tower');
 const mesh=id=>f.group.children.find(o=>o.name===id),canopy=mesh('cave-fungi-canopy'),gill=mesh('cave-fungi-canopyGills'),remote=mesh('cave-fungi-amber');
 const local=f.group.children.find(o=>o.name.startsWith('cave-fungi-pulse-cap'));
 assert.ok(canopy.material.emissive.b>canopy.material.emissive.g*1.8);
 const tex=gill.material.emissiveMap.image.data;
 assert.ok(tex[2]>tex[1]); // inner gills violet
 const lip=(127*128)*4;assert.ok(tex[lip]>tex[lip+2]); // warm apricot lip
 assert.ok(local&&local.material.emissive.b>local.material.emissive.g);
 f.update(0,hero);const dark=canopy.material.emissiveIntensity,amber=remote.material.emissiveIntensity;
 f.update(4.1,hero);
 assert.ok(canopy.material.emissiveIntensity>dark*1.8);
 const bucket=Number(local.name.split('-').at(-1)),delayLocal=bucket*.42;
 f.update(delayLocal,hero);const near=local.material.emissiveIntensity;
 f.update(4.1+delayLocal,hero);assert.ok(local.material.emissiveIntensity>near*1.4);
 assert.equal(remote.material.emissiveIntensity,amber);
 f.update(8,hero,undefined,true);const steady=canopy.material.emissiveIntensity;
 f.update(12,hero,undefined,true);assert.equal(canopy.material.emissiveIntensity,steady);
 assert.ok(f.lights.length<=3);
 f.dispose();
});
