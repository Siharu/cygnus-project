import test from 'node:test';
import assert from 'node:assert/strict';
import {planDeepwoodUnderstory,DW_UNDERSTORY_KEYS} from '../src/station/deepwood_understory.js';
import {DW_LAKE,dwLakeDistance,dwNearest,dwElevation} from '../src/station/deepwood_layout.js';

const IM=Object.fromEntries(DW_UNDERSTORY_KEYS.map(k=>[k,{width:250,height:180}]));
const trees=[{x:6.5,z:-71,r:1.45,type:'giant'},{x:-6.8,z:0,r:.68,type:'tunnel'},{x:61,z:-119,r:.85,type:'mixed'}];
const rockSites=[{x:15,z:-225,r:1.2}];
const plan=planDeepwoodUnderstory({IM,trees,rockSites});
test('forest floor fills real glades with diverse irregular low native foliage and root colonies',()=>{
 assert.ok(plan.length>9000&&plan.length<=23000);
 assert.ok(new Set(plan.map(q=>q.k)).size>=7);
 assert.ok(plan.filter(q=>q.zone==='root').length>=5);
 // Coverage is full-length, not truncated by a scan-order density budget.
 assert.ok(plan.filter(q=>q.z>0&&dwNearest(q.x,q.z).d>3).length>200);
 assert.ok(plan.filter(q=>q.z<-210&&dwNearest(q.x,q.z).d>3).length>300);
 for(const q of plan){
   assert.ok(Number.isFinite(q.x+q.y+q.z+q.sx+q.sy+q.ry));
   assert.ok(Math.abs(q.y-q.sy*.5+.055-dwElevation(q.x,q.z))<1e-7);
   assert.ok(!trees.some(t=>Math.hypot(q.x-t.x,q.z-t.z)<t.r*1.02));
 }
});
test('lake margin is covered on all quadrants, without submerged plants or obscured approach',()=>{
 const s=plan.filter(q=>q.zone==='shore');
 assert.ok(s.length>700);
 for(let i=0;i<4;i++)assert.ok(s.filter(q=>(Number(q.x>DW_LAKE.x)+2*Number(q.z>DW_LAKE.z))===i).length>100);
 assert.ok(s.some(q=>q.k==='fol_cattails')&&s.some(q=>q.k==='fol_marsh_reeds'));
 for(const q of plan){
  assert.ok(dwLakeDistance(q.x,q.z)>=.55);
  if(dwLakeDistance(q.x,q.z)<3.8)assert.ok(dwElevation(q.x,q.z)>=DW_LAKE.y+.10);
 }
 for(const q of s)if(Math.hypot(q.x-59,q.z+126)<11)assert.ok(q.sy<=.45);
});
test('short creeping margin plants naturalize the path while central tread remains walkable',()=>{
 let encroach=0;
 for(const q of plan){
  const n=dwNearest(q.x,q.z);
  if(n.d<1.2)assert.ok(q.sy<=.16);
  if(n.d>=n.path.width*.60&&n.d<n.path.width*.88&&q.zone==='forest'){
   encroach++;
   assert.ok(['fol_tall_wild_grass','fol_creeping_groundcover'].includes(q.k));
  }
 }
 assert.ok(encroach>100);
});
test('placement is reproducible and cap preserves banks rather than truncating after the first glade',()=>{
 const lim=planDeepwoodUnderstory({IM,trees,rockSites,maxPlants:2400});
 assert.equal(lim.length,2400);
 assert.ok(lim.filter(q=>q.zone==='shore').length>700);
 assert.deepEqual(lim,planDeepwoodUnderstory({IM,trees,rockSites,maxPlants:2400}));
});
test('far bank has taller scrub and irregular vegetation up the hillside, beyond tiny waterline tufts',()=>{
 const shore=plan.filter(q=>q.zone==='shore');
 assert.ok(shore.filter(q=>q.sy>1&&Math.hypot(q.x-59,q.z+126)>11).length>250);
 assert.ok(shore.filter(q=>dwLakeDistance(q.x,q.z)>9&&q.sy>.65).length>100);
 assert.ok(shore.some(q=>q.k==='fol_dense_bush'));
});

test('forested hillside and broad woodland remain dense beyond the visible bare bank',()=>{
 const h=plan.filter(q=>q.zone==='lakeslope'),w=plan.filter(q=>q.zone==='woodland');
 assert.ok(h.length>2200&&w.length>2400);
 assert.ok(h.filter(q=>dwLakeDistance(q.x,q.z)>25&&q.sy>.85).length>500);
 assert.ok(h.filter(q=>q.x<DW_LAKE.x&&q.z<DW_LAKE.z&&q.sy>.65).length>600);
 assert.ok(h.filter(q=>q.k==='fol_sapling').length>80);
 assert.ok(h.every(q=>dwLakeDistance(q.x,q.z)>9.5&&dwLakeDistance(q.x,q.z)<45.5));
 assert.ok(w.every(q=>dwNearest(q.x,q.z).d>23.9));
 assert.ok(w.filter(q=>dwNearest(q.x,q.z).d>50).length>700);
});
