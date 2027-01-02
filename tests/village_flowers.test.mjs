import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {VILLAGE_ROSE_KEYS,VILLAGE_MEADOW_FLOWER_KEYS,loadVillageRoses} from '../src/station/village_rose_assets.js';
const root=new URL('../assets/game/village_architecture/roses/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',root),'utf8'));
test('six independent rose clusters and eighteen low meadow flowers are native-sized transparent sprites',async()=>{
 const keys=[...VILLAGE_ROSE_KEYS,...VILLAGE_MEADOW_FLOWER_KEYS];
 assert.equal(keys.length,24);assert.equal(new Set(keys).size,24);
 for(const k of keys){
  const m=manifest.sprites[k],b=fs.readFileSync(new URL(m.file,root));
  assert.equal(b.readUInt32BE(0),0x89504e47);
  assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],m.size);
  assert.equal(b[25],6,'RGBA PNG');
  assert.equal(crypto.createHash('sha256').update(b).digest('hex'),m.sha256);
  assert.ok(m.alpha_bbox[0]>0&&m.alpha_bbox[1]>0&&m.alpha_bbox[2]<m.size[0]&&m.alpha_bbox[3]<m.size[1],k);
 }
 const loaded=await loadVillageRoses({readImage:async(url,opts)=>({url,label:opts.label})});
 assert.deepEqual(Object.keys(loaded),keys);
});
