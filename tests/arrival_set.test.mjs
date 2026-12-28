import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import T from '../lib/three-r187/bootstrap.js';
import {buildArrivalSet,checkpointPose,withArrivalSet} from '../src/station/arrival_set.js';

const B={
 booth:{x:-11.5,z:9.9,rx:3,rz:3},
 station:{x:-14,z:-14,rx:3.2,rz:3.2},
 shed:{x:0,z:-16,rx:3,rz:3},
 depot:{x:-33,z:-8,rx:6,rz:3.2},
 cottage:{x:15,z:-3,rx:4,rz:3.6},
 wtower:{x:9,z:-30,rx:2.4,rz:2.4},
 wtch:{x:-27,z:6,rx:2.2,rz:2.2}
};

test('the physical arrival set uses the actual checkpoint anchors and leaves the rope drop between the gate posts',()=>{
 const p=checkpointPose(B.booth);
 assert.deepEqual(p.booth,{x:-11.5,z:9.9});
 assert.ok(Math.abs(p.post.x+8.0125)<.001);
 assert.ok(Math.abs(p.farpost.x+2.7990)<.001);
 assert.ok(p.post.x<-6.5&&p.farpost.x>-6.5);
 assert.ok(p.post.z<13.5&&p.farpost.z<13.5);
 assert.ok(Math.hypot(p.booth.x+6.5,p.booth.z-13.5)>5);
});

test('all local architecture and canopy are mesh volume, with a bounded native render budget',()=>{
 const treeList=Array.from({length:30},(_,i)=>({x:-34+Math.floor(i/5)*8,z:-25+(i%5)*6,key:'fol_round_canopy_tree',h:8.5}));
 const set=buildArrivalSet({T,buildings:B,trees:treeList});
 assert.equal(set.group.visible,false);
 let sprites=0,meshes=0,instanced=0;
 set.group.traverse(o=>{if(o.isSprite)sprites++;if(o.isMesh)meshes++;if(o.isInstancedMesh)instanced++;});
 assert.equal(sprites,0);assert.ok(meshes>20&&meshes<80);assert.ok(instanced>15);
 // Preserve all authored trees and their dimensional canopy, not an arbitrary
 // minimum count from the older procedural architecture.
 assert.equal(set.stats.trees,treeList.length);assert.ok(set.stats.instances>treeList.length*40);
 assert.ok(set.stats.triangles<600000,set.stats.triangles);
 assert.ok(set.stats.batches<40);
 assert.ok(set.group.getObjectByName('world-space chain link').isLineSegments);
 assert.ok(set.group.getObjectByName('actual station ground').isMesh);
 set.dispose();
 assert.equal(set.group.children.length,0);
});

test('scoped draw hides original sprite planes and groups, preserves lights/effects and always restores exact prior visibility',()=>{
 const scene=new T.Scene(),sprites=new T.Group(),sprite=new T.Sprite(),originalHidden=new T.Mesh(),light=new T.PointLight(),sky=new T.Mesh(),set=new T.Group();
 sprites.add(sprite);originalHidden.visible=false;sprite.layers.disable(0);
 scene.add(sprites,originalHidden,light,sky,set);set.visible=false;
 const before=scene.children.map(o=>[o.visible,o.layers.mask]);
 const layers=sprite.layers.mask;
 assert.equal(withArrivalSet(scene,set,[sky],()=>{assert.equal(set.visible,true);assert.equal(sprites.visible,false);assert.equal(sky.visible,true);assert.equal(light.visible,true);assert.equal(originalHidden.visible,false);return 45;}),45);
 assert.deepEqual(scene.children.map(o=>[o.visible,o.layers.mask]),before);
 assert.throws(()=>withArrivalSet(scene,set,[sky],()=>{throw Error('renderer failure');}),/renderer failure/);
 assert.deepEqual(scene.children.map(o=>[o.visible,o.layers.mask]),before);
 assert.equal(sprite.layers.mask,layers);
});

test('the independent set shares existing ground/depot/cottage images without disposing gameplay-owned resources',()=>{
 const geometry=new T.PlaneGeometry(98,98).rotateX(-Math.PI/2),texture=new T.Texture();
 const ground=new T.Mesh(geometry,new T.MeshStandardMaterial({map:texture}));
 const depot=new T.Mesh(new T.BoxGeometry(2,3,4),new T.MeshBasicMaterial());
 const cottage=new T.Mesh(new T.BoxGeometry(2,3,4),new T.MeshBasicMaterial());
 let disposed=0;
 for(const o of [geometry,texture,depot.geometry,depot.material,cottage.geometry,cottage.material])o.addEventListener('dispose',()=>disposed++);
 const set=buildArrivalSet({T,ground,buildings:B,depot,cottage});
 assert.equal(set.group.getObjectByName('actual station ground').material.map,texture);
 assert.equal(set.group.getObjectByName('maintenance depot model').geometry,depot.geometry);
 assert.equal(set.group.getObjectByName('cottage physical shell').geometry,cottage.geometry);
 set.dispose();assert.equal(disposed,0);
});

test('the opening renders the set only in POV, with ordinary world render and weather in the alternate path',()=>{
 const intro=readFileSync(new URL('../src/station/story/intro.js',import.meta.url),'utf8');
 const main=readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 assert.match(main,/else if\(!CINE\?\.renderPov\(\)\)\{?ren\.render\(sc,cam\)/);
 assert.match(main,/weatherMeshes:\(\)=>WX\.fxMeshes\|\|\[\]/);
 assert.match(intro,/if\(ended\|\|!pov\.perspective\|\|!povSet\)return false/);
 assert.match(intro,/povSet\.render\(sc,\[[^\n]*weatherMeshes/);
 assert.match(intro,/sc\.remove\(povSet\.group\);povSet\.dispose\(\)/);
});
