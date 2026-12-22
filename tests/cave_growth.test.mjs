import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {buildCaveGrowth,rootPath} from '../src/station/cave_growth.js';
import {CAVE_ROOT_RUNS,CAVE_GROWTH_PATCHES} from '../src/station/cave_ecosystem.js';
import {caveFloorHeight} from '../src/station/cave_terrain.js';
import {caveWalkable,CAVE_SOLIDS} from '../src/station/cave_layout.js';

test('root runs are anchored in actual cave floor and climbs leave rising rocky wall trace',()=>{
 let climbing=0;
 for(let i=0;i<CAVE_ROOT_RUNS.length;i++){
  const run=CAVE_ROOT_RUNS[i],flat=rootPath(run.points,run.width,17+i*9.87,caveFloorHeight);
  const path=rootPath(run.points,run.width,17+i*9.87,caveFloorHeight,run);
  assert.ok(flat.length>=3,run.id);
  for(const [x,y,z] of flat){
   assert.ok(caveWalkable(x,z),run.id+' anchored');
   assert.ok(Math.abs(y-caveFloorHeight(x,z))<.07,run.id+' no floating root');
  }
  if(run.height&&path.length>flat.length){
   climbing++;const end=path.at(-1),toe=flat.at(-1);
   assert.ok(end[1]>toe[1]+run.height-.03);
   assert.ok((end[0]-toe[0])*run.wallNormal[0]+(end[2]-toe[2])*run.wallNormal[1]>.18);
  }
 }
 assert.ok(climbing>=3);
});
test('understory is batched textured geometry with terrain-seated alien forms and limited budget',()=>{
 const parent=new T.Group(),g=buildCaveGrowth(T,parent);
 assert.ok(parent.children.includes(g.group));
 assert.ok(g.stats.plants>=150);
 assert.ok(g.stats.colonies>=15&&g.stats.rootRuns>=5&&g.stats.veinRuns>=4);
 for(const k of ['bells','cups','rosettes','blades','tendrils','shelf'])assert.ok(g.stats.kinds[k]>4,k);
 assert.ok(g.group.children.length<=8);
 assert.ok(g.stats.triangles<180000,'bounded terrain-local mesh count');
 assert.ok(g.sites.every(p=>caveWalkable(p.x,p.z)&&Math.abs(p.y-caveFloorHeight(p.x,p.z))<1e-7&&!CAVE_SOLIDS.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<s.r)));
 for(const m of g.group.children){
  assert.ok(m.isMesh&&!m.isSprite&&m.material.map.isTexture);
  const a=m.geometry.attributes;assert.ok(a.position.count>0&&a.position.array.every(Number.isFinite));
  assert.equal(a.position.count,a.color.count);assert.equal(a.position.count,a.normal.count);assert.ok(a.normal.array.every(Number.isFinite));
  const ys=a.position.array.filter((v,i)=>i%3===1);
  assert.ok(Math.max(...ys)-Math.min(...ys)>(m.name.includes('vein band')?.005:.3),'nonflat volume');
 }
});
test('violet signal travels through four distance-banded materials, reduced motion is steady',()=>{
 const g=buildCaveGrowth(T,new T.Group());
 const levels=t=>{g.update(t,null,1,false);return g.veinMaterials.map(m=>m.emissiveIntensity)};
 assert.notDeepEqual(levels(1),levels(6));
 assert.ok(new Set(levels(1)).size>1);
 g.update(1,null,1,true);const still=g.veinMaterials.map(m=>m.emissiveIntensity);
 g.update(6,null,1,true);assert.deepEqual(still,g.veinMaterials.map(m=>m.emissiveIntensity));
 assert.ok(still.every(v=>v>.1&&v<.4));
});
