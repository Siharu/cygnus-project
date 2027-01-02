import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {sampleMeadowPlantLight,buildMeadowPlantShadows} from '../src/station/meadow_plant_light.js';
test('sunlight follows actual solar heading, night weather and settings',()=>{
 const dawn={daylight:.6,sunDir:[1,.16,0]},noon={daylight:1,sunDir:[0,.65,1]};
 const d=sampleMeadowPlantLight(dawn),n=sampleMeadowPlantLight(noon);
 assert.ok(d.direct>.9&&d.stretch>n.stretch&&d.warmth>n.warmth);
 assert.ok(n.dir[2]>.8&&n.dir[0]===0);
 assert.equal(sampleMeadowPlantLight({sunDir:[1,-.4,0]}).direct,0);
 assert.equal(sampleMeadowPlantLight({sunDir:[1,-.4,0]}).nightGlow,1);
 assert.equal(d.nightGlow,0);
 assert.equal(sampleMeadowPlantLight({sunDir:[1,-.4,0]},{black:1}).nightGlow,0);
 assert.equal(sampleMeadowPlantLight({sunDir:[1,-.4,0]},{},{specialSky:true}).nightGlow,0);
 assert.equal(sampleMeadowPlantLight(noon,{black:1}).shadow,0);
 assert.equal(sampleMeadowPlantLight(noon,{}, {shadows:false}).shadow,0);
 assert.ok(sampleMeadowPlantLight(noon,{cloud:.7,rain:.8}).direct<.15);
});
test('projected foliage shadows use one instanced mesh and skip unrelated plants',()=>{
 const group=new T.Group(),bloom={value:0};
 const sites=[{planting:'wildflower_meadow',x:95,z:25,h:.6,w:.8,recovery:0},{planting:'meadow_recovery',x:96,z:25,h:.5,w:.6,recovery:.6},{planting:'flowerbed:house',x:2,z:2,h:1,w:1}];
 const o=buildMeadowPlantShadows({T,group,sites,elevLocal:(x,z)=>x*.02,bloom});
 assert.equal(o.count,2);assert.equal(o.mesh.geometry.instanceCount,2);assert.equal(group.children.length,1);assert.equal(o.mesh.material.uniforms.uBloom,bloom);
 const s=sampleMeadowPlantLight({sunDir:[1,.2,0],daylight:.5});o.update(s);
 assert.ok(o.mesh.visible);assert.equal(o.mesh.material.uniforms.uDirect.value,s.shadow);
 o.update(sampleMeadowPlantLight({sunDir:[1,-.2,0]}));assert.equal(o.mesh.visible,false);o.dispose();assert.equal(group.children.length,0);
});
