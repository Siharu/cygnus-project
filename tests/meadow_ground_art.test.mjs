import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=new URL('../assets/game/village_architecture/meadow_ground/',import.meta.url);
test('Finer meadow turf and path are actual four-tile atlases; grass sprites contain four native animated RGBA cells',()=>{
 for(const n of ['turf_atlas','path_atlas','grass_lush','grass_fine','grass_broad']){
  const b=fs.readFileSync(new URL(n+'.png',root));assert.equal(b.readUInt32BE(0),0x89504e47);
  assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],n.endsWith('atlas')?[512,512]:[416,80]);
  assert.equal(b[25],n.endsWith('atlas')?2:6);
 }
});
