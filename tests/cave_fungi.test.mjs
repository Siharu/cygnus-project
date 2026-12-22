import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {buildCaveFungi} from '../src/station/cave_fungi.js';
import {CAVE_FUNGI} from '../src/station/cave_layout.js';

test('cave fungi are actual batched textured geometry for all authored species',()=>{
 const parent=new T.Group(),f=buildCaveFungi(T,parent,CAVE_FUNGI);
 assert.equal(f.colonies,CAVE_FUNGI.length);
 const mesh=f.group.children.filter(o=>o.isMesh&&o.name.startsWith('cave-fungi-'));
 assert.equal(mesh.length,8);
 let tris=0;
 for(const m of mesh){
  const g=m.geometry,position=g.getAttribute('position'),color=g.getAttribute('color'),uv=g.getAttribute('uv');
  assert.ok(g.index&&position.count===color.count&&uv.count===position.count);
  assert.ok(Number.isFinite(g.boundingSphere.radius));
  assert.ok(position.array.every(Number.isFinite));
  assert.ok(m.material.map?.isDataTexture&&m.material.vertexColors);
  tris+=g.index.count/3;
 }
 assert.ok(tris<100000);
 const canopy=mesh.find(m=>m.name==='cave-fungi-canopy');
 canopy.geometry.computeBoundingBox();
 assert.ok(canopy.geometry.boundingBox.max.y>4.7&&canopy.geometry.boundingBox.max.y<5.6);
 assert.ok(canopy.geometry.boundingBox.max.x-canopy.geometry.boundingBox.min.x>4);
 const gills=mesh.find(m=>m.name==='cave-fungi-gills');
 assert.ok(gills.material.emissiveIntensity>0);
 assert.ok(mesh.find(m=>m.name==='cave-fungi-cups').material.transparent);
 f.dispose();assert.equal(parent.children.length,0);
});
test('nearest fungus lighting uses a fixed pool of at most three lights',()=>{
 const parent=new T.Group(),f=buildCaveFungi(T,parent,CAVE_FUNGI);
 assert.equal(f.lights.length,3);
 f.update(1,{x:29,z:-6.7});
 assert.ok(f.lights.some(l=>l.visible&&l.intensity>1));
 assert.ok(f.lights.filter(l=>l.visible).length<=3);
 f.update(2,{x:0,z:8});
 assert.ok(f.lights.every(l=>!l.visible));
 f.update(3,{x:-26,z:-14});
 assert.ok(f.lights.some(l=>l.visible));
 f.update(4,null);assert.ok(f.lights.every(l=>!l.visible));
 f.dispose();
});
