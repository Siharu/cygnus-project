import {test} from 'node:test';import assert from 'node:assert/strict';
import {bakeCityLight,cityLightVisible,cityVisibilityAt,updateCityRoadOcclusion,CITY_LIGHT_RES} from '../src/station/city_light_occlusion.js';
const lamp={x:0,z:0,y:4,R:11},wall={x:3,z:0,rx:.25,rz:2,ht:7};
test('solid footprint blocks behind it, clear street remains, face is not shadowed before its wall',()=>{
 assert.equal(cityLightVisible(lamp,6,0,.04,[wall]),0);
 assert.equal(cityLightVisible(lamp,6,7,.04,[wall]),1);
 assert.equal(cityLightVisible(lamp,2.7,0,2,[wall]),1);
 assert.equal(cityLightVisible(lamp,3,0,.04,[wall]),0);
});
test('low obstacle projects a finite shadow, not one stretching forever; high lamp clears roof',()=>{
 const low={...wall,ht:1.5};
 assert.equal(cityLightVisible(lamp,3.7,0,.04,[low]),0);
 assert.equal(cityLightVisible(lamp,11,0,.04,[low]),1);
 assert.equal(cityLightVisible({...lamp,y:14},12,0,11,[wall]),1);
});
test('baked field follows footprint and orientation on both sides of world origin',()=>{
 const f=bakeCityLight(lamp,[wall]);
 assert.equal(cityVisibilityAt(f,6,-.5),0);
 assert.equal(cityVisibilityAt(f,-6,.5),1);
 assert.equal(cityVisibilityAt(f,6,7),1);
 assert.equal(cityVisibilityAt(f,25,0),0);
 const north={x:0,z:-3,rx:2,rz:.4,ht:7},f2=bakeCityLight(lamp,[north]);
 assert.equal(cityVisibilityAt(f2,0,-6),0);assert.equal(cityVisibilityAt(f2,0,6),1);
});
test('post atlas preserves matching occlusion slot and avoids redundant upload',()=>{
 const n=CITY_LIGHT_RES,tex={image:{data:new Uint8Array(n*n*6)},userData:{selected:[]},needsUpdate:false};
 const l={...lamp,occlusion:bakeCityLight(lamp,[wall])};
 updateCityRoadOcclusion(tex,[l]);assert.ok(tex.needsUpdate);assert.deepEqual(tex.image.data.subarray(0,n*n),l.occlusion.data);
 assert.equal(tex.image.data[n*n],255);
 tex.needsUpdate=false;updateCityRoadOcclusion(tex,[l]);assert.equal(tex.needsUpdate,false);
 updateCityRoadOcclusion(tex,[null,l]);assert.ok(tex.needsUpdate);assert.equal(tex.image.data[0],255);
 assert.deepEqual(tex.image.data.subarray(n*n,n*n*2),l.occlusion.data);
});
