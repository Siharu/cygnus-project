import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {HUB,hubAssetPath,RESTYLED_SHELLS,interiorTextureVariant} from '../src/station/interiors_hub_layout.js';
test('each revised painted shell has two local WebP finishes and preserves existing asset keys',()=>{
 for(const k of RESTYLED_SHELLS){
  for(let v=0;v<2;v++){
   const f=readFileSync(new URL('../'+hubAssetPath(k,false,v),import.meta.url));
   assert.equal(f.toString('ascii',0,4),'RIFF',k);assert.equal(f.toString('ascii',8,12),'WEBP',k);assert.ok(f.length>1500,k);
  }
  assert.ok(hubAssetPath(k).endsWith(k+'.png'));assert.ok(HUB.DEFS[k],k);
 }
});
test('room shell variants are consistent across preload and rendering, prop sources remain intact',()=>{
 for(const id of ['city_shop','city_office','army_command','army_mess','army_stores']){
  const a=HUB.ROOMS[id].items.filter(i=>RESTYLED_SHELLS.has(i.k));
  assert.ok(a.length>0);const variants=a.map(interiorTextureVariant);
  assert.ok(variants.includes(0)&&variants.includes(1));assert.deepEqual(a.map(interiorTextureVariant),variants);
 }
 assert.equal(interiorTextureVariant({k:'school_floor',prop:true,x:0,z:0}),null);
 assert.equal(interiorTextureVariant({k:'desk_phone',x:0,z:0}),null);
});
