import test from 'node:test';import assert from 'node:assert/strict';import T from '../lib/three-r187/bootstrap.js';
import {CAVE_LAYOUT,CAVE_ROCKS,caveWallEdges,caveCanStand} from '../src/station/cave_layout.js';
import {buildCaveTerrain,caveEdges,caveFloorHeight,CAVERN_OUTCROPS,CAVERN_SHELVES,CAVERN_CREVICE_RUNS} from '../src/station/cave_terrain.js';
test('terrain meshes use the exact collision perimeter and local visibility data',()=>{
 assert.equal(caveEdges(CAVE_LAYOUT).length,caveWallEdges().length);
 const old=globalThis.document;globalThis.document={createElement(){return {width:1,height:1,getContext(){return {fillRect(){},drawImage(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}}}}}};
 try{
  const p=new T.Group();
  const im={width:64,height:64},r=buildCaveTerrain(T,p,CAVE_LAYOUT,{tile_asphalt2:im,tile_soil0:im,rok_08:im});
  for(const name of ['chipped stone cave floor','wet cavern limestone','rough limestone cutaway','fractured limestone strata','colossal near-vault cliff','standing seep water'])assert.ok(r.group.getObjectByName(name)?.isMesh,name);
  for(const m of r.group.children){assert.equal(m.geometry.attributes.position.count,m.geometry.attributes.caveCell.count);assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));}
  const geo=r.group.getObjectByName('fractured limestone strata').geometry.attributes.position;
  const raised=CAVE_ROCKS.map(()=>0);
  for(let i=0;i<geo.count;i++){const x=geo.getX(i),z=geo.getZ(i),y=geo.getY(i);
   if(y-caveFloorHeight(x,z)<=.24)continue;
   const index=CAVE_ROCKS.findIndex(o=>Math.hypot(x-o.x,z-o.z)<=o.r+.02);
   assert.ok(index>=0,'no tall geometry in walkable ground');raised[index]++;
  }
  assert.ok(raised.every(n=>n>70),'each solid rock cluster has actual elevated geometry');
  const water=r.group.getObjectByName('standing seep water').geometry.attributes.position;
  for(let i=0;i<water.count;i++)assert.ok(Math.abs(water.getY(i)-.013)<1e-5,'all seep surfaces share one reflection plane');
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
 for(const o of CAVE_ROCKS)assert.equal(caveCanStand(o.x,o.z),false);
 assert.ok(CAVERN_SHELVES.every(([x,z])=>caveFloorHeight(x,z)>.8),'raised limestone shelves are real floor geometry');
 assert.ok(Math.abs(caveFloorHeight(52,-9))<.15,'cinematic apron remains gently graded');
 for(const run of CAVERN_CREVICE_RUNS)assert.ok(caveFloorHeight(...run[1])<-.15,'seep ribbons have sculpted crevices beneath them');
});
