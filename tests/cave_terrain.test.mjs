import test from 'node:test';import assert from 'node:assert/strict';import T from '../lib/three-r187/bootstrap.js';
import {CAVE_LAYOUT,caveWallEdges,caveCanStand} from '../src/station/cave_layout.js';
import {buildCaveTerrain,caveEdges,caveFloorHeight,CAVERN_OUTCROPS} from '../src/station/cave_terrain.js';
test('terrain meshes use the exact collision perimeter and local visibility data',()=>{
 assert.equal(caveEdges(CAVE_LAYOUT).length,caveWallEdges().length);
 const old=globalThis.document;globalThis.document={createElement(){return {width:1,height:1,getContext(){return {fillRect(){},drawImage(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}}}}}};
 try{
  const p=new T.Group();
  const im={width:64,height:64},r=buildCaveTerrain(T,p,CAVE_LAYOUT,{tile_asphalt2:im,tile_soil0:im,rok_08:im});
  assert.equal(r.group.children.filter(o=>o.isMesh).length,5);
  for(const m of r.group.children){assert.equal(m.geometry.attributes.position.count,m.geometry.attributes.caveCell.count);assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));}
  assert.ok(r.pathDistance(...CAVE_LAYOUT.spawn)<2);
  assert.ok(r.pathDistance(28,-8)>24);
  r.update(1,{x:28,z:-8},0);assert.ok(r.pathDistance(28,-8)<2);
  assert.ok(r.pathDistance(...CAVE_LAYOUT.spawn)>24);
  assert.ok(r.group.children.find(m=>m.name==='standing seep water').visible);
 }finally{globalThis.document=old;}
});

test('vast limestone floor actually rises and dips, and outcrops block movement',()=>{
 const relief=CAVE_LAYOUT.tiles.filter(([x,z])=>x>48).map(([x,z])=>caveFloorHeight(x,z));
 assert.ok(Math.max(...relief)-Math.min(...relief)>.65);assert.ok(Math.abs(caveFloorHeight(69,-7))<.001);
 for(const o of CAVERN_OUTCROPS)assert.equal(caveCanStand(o.x,o.z),false);
});
