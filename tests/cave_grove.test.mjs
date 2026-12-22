import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {groveSites,groveSiteSafe,groveAisleDistance,groveGroundCover,grovePoolClear} from '../src/station/cave_grove_plan.js';
import {buildCaveGrove} from '../src/station/cave_grove.js';
import {CAVE_FUNGI,CAVE_SOLIDS,CAVE_LAYOUT,caveCanStand,caveRouteToExit,caveWalkable} from '../src/station/cave_layout.js';
import {CAVERN_DRIPS} from '../src/station/cave_cavern_fx.js';
import {fungalPulse} from '../src/station/cave_fungi.js';
import {caveFloorHeight} from '../src/station/cave_terrain.js';

test('living grove blankets all quadrants, dense under old canopy and varied along the root network',()=>{
 const sites=groveSites(),kinds={},quadrants=[0,0,0,0],near=[0,0,0,0];
 assert.equal(sites,groveSites(),'stable authored-by-seed layout');
 assert.ok(sites.length>=920&&sites.length<=1300);
 for(const s of sites){
  assert.ok([s.x,s.z,s.s,s.r,s.a].every(Number.isFinite));kinds[s.kind]=(kinds[s.kind]||0)+1;
  const dx=s.x-69,dz=s.z+7,i=2*(dx>0)+(dz>0);quadrants[i]++;
  if(Math.hypot(dx,dz)<15)near[i]++;
 }
 assert.ok(quadrants.every(n=>n>=175),quadrants.join(','));
 assert.ok(near.every(n=>n>=55),near.join(','));
 assert.ok(kinds.cap>=350&&kinds.flower>=140&&kinds.moss>=300&&kinds.cup>=50);
 const capHeights=sites.filter(s=>s.kind==='cap').map(s=>s.s);
 assert.ok(Math.min(...capHeights)<.22&&Math.max(...capHeights)>1.65,'juvenile and mature fungi');
 assert.ok(new Set(sites.filter(s=>s.kind==='cap').map(s=>s.variant)).size===4);
});

test('grove preserves pool boundaries, rock collisions, inspection approaches and existing walk-out path',()=>{
 const sites=groveSites();
 for(const p of sites){
  const carpet=p.kind==='moss';
  assert.ok(groveSiteSafe(p.x,p.z,p.r,{carpet}));
  assert.ok(grovePoolClear(p.x,p.z,p.r));
  assert.ok(caveWalkable(p.x,p.z,p.r+.17));
  assert.ok(CAVE_SOLIDS.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>s.r+p.r));
  assert.ok(CAVE_FUNGI.every(f=>!f.inspect||Math.hypot(f.inspect.x-p.x,f.inspect.z-p.z)>p.r+1.3));
  assert.ok(groveAisleDistance(p.x,p.z)>p.r+(carpet?.62:1.35));
 }
 for(const pool of CAVERN_DRIPS)assert.equal(groveGroundCover(pool.x,pool.z),0);
 assert.equal(groveGroundCover(52,-9.9),0,'the arrival lane remains bare');
 const eligible=CAVE_LAYOUT.tiles.filter(([x,z])=>Math.hypot(x-69,z+7)<18&&caveCanStand(x,z)&&grovePoolClear(x,z));
 assert.ok(eligible.filter(([x,z])=>groveGroundCover(x,z)>.26).length>eligible.length*.36);
 const inspect=CAVE_FUNGI.find(p=>p.kind==='tower').inspect;
 let pos=inspect;
 for(let i=0;i<40;i++){const n=caveRouteToExit(pos.x,pos.z);assert.ok(n);pos=n;if(n.final)break;}
 assert.deepEqual([pos.x,pos.z],CAVE_LAYOUT.exit);
});

test('grove geometry has dimensional gills, petals, rooted stems, moss and texel skin in a bounded seven draws',()=>{
 const parent=new T.Group(),g=buildCaveGrove(T,parent);
 assert.ok(parent.children.includes(g.group));
 assert.equal(g.stats.plants,groveSites().length);
 assert.ok(g.stats.triangles>140000&&g.stats.triangles<190000,g.stats.triangles);
 assert.equal(g.stats.draws,7);
 assert.ok(g.group.children.every(o=>o.isMesh&&!o.isSprite&&!o.isLight));
 for(const mesh of g.group.children){
  const a=mesh.geometry.attributes;
  assert.ok(mesh.geometry.index&&a.position.count===a.normal.count&&a.position.count===a.color.count&&a.position.count===a.uv.count);
  assert.ok(a.position.array.every(Number.isFinite)&&a.normal.array.every(Number.isFinite));
  assert.equal(mesh.material.map.magFilter,T.NearestFilter);
  assert.equal(mesh.material.flatShading,false);
  assert.ok(mesh.material.bumpMap.isDataTexture);
  // No flat, facing card stands in for a fruiting body.
  mesh.geometry.computeBoundingBox();
  assert.ok(mesh.geometry.boundingBox.max.y-mesh.geometry.boundingBox.min.y>.80);
 }
 const stems=g.group.getObjectByName('grove bent rooted stems').geometry.attributes.position;
 let contacts=0;
 for(let i=0;i<stems.count;i++)if(Math.abs(stems.getY(i)-caveFloorHeight(stems.getX(i),stems.getZ(i)))<.035)contacts++;
 assert.ok(contacts>3000,'real ground-seated bases');
 g.dispose();assert.equal(parent.children.length,0);
});

test('gill and petal radiance breathes in phase bands following the mature fungus, with reduced motion steady',()=>{
 const g=buildCaveGrove(T,new T.Group());
 assert.equal(g.dynamic.length,4);
 for(const row of g.dynamic){
  g.update(row.delay,{x:69,z:-7},1);const low=row.mat.emissiveIntensity;
  g.update(row.delay+4.1,{x:69,z:-7},1);const high=row.mat.emissiveIntensity;
  assert.ok(high>low*2);
  assert.ok(Math.abs(high-(.11+.45*fungalPulse(row.delay+4.1,row.delay)))<1e-8);
 }
 g.update(0,{x:0,z:0},0,true);assert.equal(g.group.visible,false);
 const steady=g.dynamic.map(v=>v.mat.emissiveIntensity);
 g.update(29,{x:69,z:-7},0,true);assert.equal(g.group.visible,true);
 assert.deepEqual(steady,g.dynamic.map(v=>v.mat.emissiveIntensity));
 assert.ok(steady.every(v=>v<.4));g.dispose();
});
