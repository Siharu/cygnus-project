import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {paintedRelief} from '../src/station/deepwood_native_art.js';
import fs from 'node:fs';
const base=new URL('../assets/game/deepwood_art/',import.meta.url);
test('sprite relief retains the painted image UVs on dimensional geometry',()=>{
 const g=paintedRelief(T,.14),p=g.getAttribute('position'),uv=g.getAttribute('uv');let depth=0;
 for(let i=0;i<p.count;i++){assert.ok(Math.abs(p.getX(i)+.5-uv.getX(i))<1e-6);assert.ok(Math.abs(p.getY(i)-uv.getY(i))<1e-6);depth=Math.max(depth,p.getZ(i));}
 assert.ok(depth>.1);assert.ok(g.index.count>100);
});
test('all painted forest, mountain, and ground textures are included with native provenance',()=>{
 for(const name of ['ancient_trunk_0','ancient_tree_1','ancient_crown_2','mountain_tower_5','mountain_ridge_2','mountain_cliff_0','mountain_erratic_0']){
  const p=fs.readFileSync(new URL(name+'.png',base));assert.equal(p.subarray(1,4).toString(),'PNG');assert.equal(p[25],6);assert.ok(p.readUInt32BE(16)>70);assert.ok(p.readUInt32BE(20)>70);
 }
 for(const name of ['dw_floor_loam','dw_floor_trail','dw_floor_moss']){
  const p=fs.readFileSync(new URL(name+'.png',base));assert.equal(p[25],2);assert.equal(p.readUInt32BE(16),512);assert.equal(p.readUInt32BE(20),512);
 }
 for(const name of ['manifest.json','ground_manifest.json','mountain_manifest.json'])assert.ok(JSON.parse(fs.readFileSync(new URL(name,base),'utf8')));
});
