import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {buildFlowerClusterGeometry,buildMeadowVolumetricFlowers,isVolumetricFlower,MEADOW_VOLUME_LOD_GLSL} from '../src/station/meadow_volumetric_flowers.js';
const variants=['blue','yellow','pink','white','red','lavender','orange','lupine','cream'].flatMap(c=>['a','b'].map(v=>'fol_meadow_'+c+'_'+v)).concat(['red','yellow','pink'].flatMap(c=>['a','b'].map(v=>'fol_rose_'+c+'_'+v)));
test('all 24 existing art families acquire real 3D petal cups, stems and leaf normals',()=>{
 for(const key of variants){
  const g=buildFlowerClusterGeometry(T,key),a=g.attributes.position,k=g.attributes.plantPetal,n=g.attributes.normal;
  assert.ok(a.count>100&&a.count%3===0&&n.count===a.count);
  assert.equal(g.boundingBox.min.y,0);
  assert.ok(g.boundingBox.max.y>.6&&g.boundingBox.max.y<1.35&&g.boundingBox.min.z<-.15&&g.boundingBox.max.z>.15,key);
  assert.ok(k.array.includes(0)&&k.array.includes(1),key);
  const petalNormals=new Set();
  for(let i=0;i<n.count;i++)if(k.getX(i)>.5)petalNormals.add([n.getX(i),n.getY(i),n.getZ(i)].map(x=>x.toFixed(1)).join(','));
  assert.ok(petalNormals.size>8,'not a camera-facing plane');
  g.dispose();
 }
});
test('native near flowers replace only eligible sprites and recycle bounded instance arrays',()=>{
 const u={uVolumeRadius:{value:0},uVolumeEye:{value:new T.Vector2()},uBloom:{value:0}};
 const group=new T.Group(),p={key:'fol_meadow_blue_a',x:95,z:25,groundY:-1.4,w:.9,h:.5,shade:.9,planting:'wildflower_meadow',recovery:0};
 const sites=[p,{...p,x:97,planting:'meadow_recovery',recovery:.5},{...p,x:135,planting:'meadow_horizon'},{...p,x:123},{...p,key:'fol_tall_wild_grass'}];
 assert.equal(sites.filter(isVolumetricFlower).length,3);
 const f=buildMeadowVolumetricFlowers({T,group,sites,uniforms:u});
 assert.equal(f.count,3);assert.equal(f.meshes.length,1);
 f.update({enabled:true,radius:10,x:95,z:25});
 assert.equal(f.getState().activeCount,1);assert.equal(f.meshes[0].geometry.attributes.aGround.getY(0),Math.fround(-1.4));
 u.uBloom.value=1;f.update({enabled:true,radius:10,x:95,z:25});assert.equal(f.getState().activeCount,2);
 assert.ok(f.meshes[0].material.vertexShader.includes(MEADOW_VOLUME_LOD_GLSL));
 assert.match(f.meshes[0].material.vertexShader,/uWind\*gust\*uSway/);
 assert.match(f.meshes[0].material.vertexShader,/uBlightStrength/);
 assert.match(f.meshes[0].material.fragmentShader,/vPetal\*uNight/);
 f.update({enabled:true,radius:10,x:123,z:25});assert.equal(f.getState().activeCount,1);
 f.update({enabled:false,radius:10,x:123,z:25});assert.equal(f.getState().activeCount,0);assert.equal(u.uVolumeRadius.value,0);assert.equal(f.meshes[0].visible,false);
 f.dispose();assert.equal(group.children.length,0);
});
