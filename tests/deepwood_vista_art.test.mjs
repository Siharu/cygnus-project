import test from 'node:test';
import assert from 'node:assert/strict';
import {planDeepwoodVistaArt} from '../src/station/deepwood_vista_art.js';
import {dwElevation,DW_BOUNDS,DW_Z} from '../src/station/deepwood_layout.js';
test('Tsingy composition sits beyond the playable rim, varied and grounded',()=>{
 const a=planDeepwoodVistaArt();
 assert.deepEqual(a,planDeepwoodVistaArt());
 assert.ok(a.length>170&&a.length<260);
 for(const p of a){
  assert.ok(p.z<DW_BOUNDS.z0-DW_Z-15);
  assert.ok(p.z>=-442);
  assert.ok(p.w>0&&p.h>0);
  assert.ok(p.y<=dwElevation(p.x,p.z)+.1&&p.y>=dwElevation(p.x,p.z)-2.1);
 }
 const tiers=new Set(a.map(p=>p.tier));
 for(const tier of ['blade','ridge','skirt','fissure','horizon','horizonWooded'])assert.ok(tiers.has(tier));
});
test('far horizon is broad painted limestone with low forest clumps, not an upright tree row',()=>{
 const a=planDeepwoodVistaArt(),horizon=a.filter(p=>p.tier==='horizon'||p.tier==='horizonWooded');
 assert.ok(horizon.every(p=>p.w>p.h*1.7));
 assert.ok(horizon.every(p=>p.h<34&&p.z<-397&&p.key.startsWith('mountain_forested_ridge_')));
 assert.ok(horizon.length>=12);
 assert.ok(a.filter(p=>p.tier==='ridge').length>=30);
 assert.ok(a.filter(p=>p.tier==='blade').length>=80);
});
