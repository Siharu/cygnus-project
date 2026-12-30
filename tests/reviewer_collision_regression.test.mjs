import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {HUB} from '../src/station/interiors_hub_layout.js';
import {FURN} from '../src/station/furniture.js';
import {interiorItemColliders,interiorPartitionCollider} from '../src/station/interior_collision.js';
import {playerMotorSlices} from '../src/station/player_motor.js';
import {stationPositionClear,moveStationPlayer} from '../src/station/station_collision.js';
import {safeStationRestorePosition} from '../src/station/story/travel.js';
import {analyzeAssetCandidates,collectAssetCandidates,footprintOverlap} from '../src/station/dev_asset_diagnostics.js';
const items=id=>[...HUB.ROOMS[id].items,...(FURN[id]||[])];
const rows=id=>items(id).flatMap(i=>interiorItemColliders(i)).concat((HUB.ROOMS[id].partitions||[]).map(w=>interiorPartitionCollider(w)));
const repros=[
 ['city_shop',2.59,2.49,1,0],
 ['city_flat',1.25857864,-5.15857864,Math.SQRT1_2,-Math.SQRT1_2],
 ['city_office',-4.86857864,-2.25142136,-Math.SQRT1_2,Math.SQRT1_2]
];
for(const [id,x,z,ix,iz] of repros)test(id+' reviewer wall/furniture wedge stays legal at 20/30/60 fps',()=>{
 const room=HUB.ROOMS[id],solid=rows(id),bounds=[-room.irx,room.irx,-room.irz,room.irz];
 const clear=(x,z)=>stationPositionClear(x,z,.4,solid,[],...bounds);
 for(const fps of [20,30,60])for(const speed of [4.6,9.4]){
  const p={x,z,vx:0,vz:0};assert.ok(clear(x,z),'fixture initially legal');
  for(let f=0;f<fps*2;f++){
   const dt=1/fps,old={...p};
   const m=playerMotorSlices({vx:p.vx,vz:p.vz,tx:ix*speed,tz:iz*speed,dt,clock:(f+1)*dt});
   p.vx=m.vx;p.vz=m.vz;
   for(const q of m.slices)moveStationPlayer(p,q.dx,q.dz,.4,solid,[],...bounds);
   const dx=p.x-old.x,dz=p.z-old.z;
   if(Math.abs(dx-m.dx)>.0001)p.vx=dx/dt;if(Math.abs(dz-m.dz)>.0001)p.vz=dz/dt;
   assert.ok(clear(p.x,p.z),'penetrated at '+fps+' fps / '+speed+' / '+f);
   assert.ok(Math.hypot(dx,dz)<=Math.hypot(m.dx,m.dz)+1e-7,'collision ejected player');
  }
 }
 const block=solid.find(s=>Math.abs(s.x)<room.irx&&Math.abs(s.z)<room.irz);
 const [sx,sz]=room.spawn;
 const valid=safeStationRestorePosition({x,z},{x:sx,z:sz},clear);
 assert.equal(valid.relocated,false);
 const restored=safeStationRestorePosition(block,{x:sx,z:sz},clear);
 assert.equal(restored.relocated,true);assert.ok(clear(restored.x,restored.z));
});
test('native painted cottage table and two chair ground contacts are covered',()=>{
 const table=HUB.ROOMS.cottage.items.find(i=>i.k==='cottage_p_table');
 const boxes=interiorItemColliders(table);
 assert.equal(boxes.length,3);
 for(const [x,z] of [[-.393,2.404],[.430,2.361],[1.429,-.918],[1.040,1.481],[0,0]])
  assert.ok(boxes.some(b=>Math.abs(table.x+x-b.x)<=b.rx+.001&&Math.abs(table.z+z-b.z)<=b.rz+.001),'uncovered measured foot '+x+','+z);
 const other=rows('cottage').filter(b=>b.owner!==boxes[0].owner);
 for(const a of boxes)for(const b of other)assert.ok(a.rx+b.rx-Math.abs(a.x-b.x)<=.03||a.rz+b.rz-Math.abs(a.z-b.z)<=.03,a.name+' intersects '+b.name);
});
function diagnostics(id,old=false){
 const scene=new T.Scene(),solid=[];
 for(const item of items(id)){
  const i=old&&item.k==='spare_parts_pile'?{...item,z:-.4}:item;
  const colliders=interiorItemColliders(i);
  if(!colliders.length)continue;
  solid.push(...colliders);
  const sprite=new T.Sprite(new T.SpriteMaterial());sprite.position.set(i.x,0,i.z);sprite.scale.set(2,3,1);
  sprite.name=i.k;sprite.userData.colliders=colliders;
  scene.add(sprite);
 }
 const result=collectAssetCandidates(T,{scene,sol:solid,mapKey:'0:9:'+id});
 return {candidates:result.candidates,review:analyzeAssetCandidates(result.candidates)};
}
test('developer indoors reports real misplaced furniture and excludes intentionally stacked stock',()=>{
 const old=diagnostics('depot',true),now=diagnostics('depot');
 function indices(r){return [r.candidates.findIndex(c=>c.name==='depot_p_engine_on_rolling'),r.candidates.findIndex(c=>c.name==='spare_parts_pile')];}
 const [a,b]=indices(old);
 assert.ok(a>=0&&b>=0,'engine and pile explicit physical candidates');
 assert.ok(old.review.checks>0);assert.ok(old.review.overlap.has(a)&&old.review.overlap.has(b));
 const [c,d]=indices(now);assert.ok(!footprintOverlap(now.candidates[c],now.candidates[d]));
 const pallet=now.candidates.find(c=>c.name==='pallet'),carton=now.candidates.find(c=>c.name==='box_card_open');
 assert.ok(pallet&&carton&&footprintOverlap(pallet,carton));
 assert.equal(analyzeAssetCandidates([pallet,carton]).pairs,0);
 const cottage=diagnostics('cottage');assert.equal(cottage.candidates.filter(c=>c.name.startsWith('cottage_p_table')).length,3);
});
