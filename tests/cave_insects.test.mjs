import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {buildCaveInsects,caveInsectSites} from '../src/station/cave_insects.js';
import {caveCanStand} from '../src/station/cave_layout.js';
import {caveFloorHeight} from '../src/station/cave_terrain.js';

test('a sparse distribution of independently modeled cave invertebrates uses actual wet-floor locations',()=>{
 const sites=caveInsectSites();
 assert.ok(sites.length>=8&&sites.length<=14);
 assert.ok(sites.some(s=>s.kind==='crawler')&&sites.some(s=>s.kind==='beetle'));
 assert.deepEqual(sites,caveInsectSites());
 assert.ok(sites.every(s=>s.size>=.10&&s.size<.18&&caveCanStand(s.x,s.z,.2)));
 const root=new T.Group(),r=buildCaveInsects(T,root);
 assert.equal(r.stats.groundInsects,sites.length);
 assert.ok(r.stats.gnats<=2&&r.stats.batches<=3);
 for(const mesh of r.group.children) {
  assert.ok(mesh.isInstancedMesh);
  assert.equal(mesh.material.emissive.getHex(),0);
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
 }
 for(const bug of r.bugs)assert.ok(Math.abs(caveFloorHeight(bug.x,bug.z))<2);
});
test('a disturbed crawler scuttles away safely on solid terrain, motion can be disabled',()=>{
 const r=buildCaveInsects(T,new T.Group()),s=r.bugs[0];
 const player={x:s.x-.25,z:s.z};
 const d0=Math.hypot(player.x-s.x,player.z-s.z);
 for(let i=1;i<60;i++)r.update(i*.05,player,2,false);
 const d1=Math.hypot(player.x-s.x,player.z-s.z);
 assert.ok(d1>d0+.45, d1+' > '+d0);
 assert.ok(r.bugs.every(b=>caveCanStand(b.x,b.z,.13)));
 r.update(4,player,2,true);
 const mats=r.group.children.map(m=>Array.from(m.instanceMatrix.array));
 r.update(8,player,2,true);
 // Matrix slots beyond the active instance count are not drawn.
 r.group.children.forEach((m,i)=>assert.deepEqual(Array.from(m.instanceMatrix.array),mats[i]));
 assert.equal(r.group.children[2].count,0);
 r.update(8.1,player,0,false);
 assert.equal(r.group.visible,false);
 r.update(8.2,player,1,false);
 assert.equal(r.group.visible,true);
 assert.equal(r.group.children[2].count,0);
});
