import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PAINTED_FURNITURE,FURN_DEFS,furnitureFolder} from '../src/station/furniture.js';
import {hubAssetPath} from '../src/station/interiors_hub_layout.js';

function size(folder,k){
  const data=fs.readFileSync(new URL('../assets/game/'+folder+k+'.png',import.meta.url));
  assert.equal(data.toString('hex',0,8),'89504e470d0a1a0a');
  return [data.readUInt32BE(16),data.readUInt32BE(20)];
}
test('painted furniture has a source and retains existing dimensions and anchors',()=>{
  assert.equal(new Set(PAINTED_FURNITURE).size,8);
  for(const k of PAINTED_FURNITURE){
    assert.equal(furnitureFolder(k),'furniture_restyle/');
    assert.equal(hubAssetPath(k),'assets/game/furniture_restyle/'+k+'.png');
    assert.deepEqual(size('furniture_restyle/',k),size('furniture/',k));
    assert.deepEqual(size('furniture_restyle/',k),[FURN_DEFS[k].w,FURN_DEFS[k].h]);
    assert.ok(FURN_DEFS[k].ax>0 && FURN_DEFS[k].c>0);
  }
});
test('other furniture and native art still route to their original files',()=>{
  assert.equal(hubAssetPath('chair_wood_ne'),'assets/game/furniture/chair_wood_ne.png');
  assert.equal(hubAssetPath('cottage_p_table'),'assets/game/interior_hub/cottage_p_table.png');
  assert.equal(hubAssetPath('crowbar',true),'assets/game/props/crowbar.png');
});
