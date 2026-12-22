import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import { moveStationPlayer, stationPositionClear } from '../src/station/station_collision.js';
import { LAYOUT } from '../src/station/interior_layout.js';
import { FURN } from '../src/station/furniture.js';
import { HUB } from '../src/station/interiors_hub_layout.js';
import { relayFootprints } from '../src/station/interior.js';
import { briefingChair, relayGeometry } from '../src/station/relay_models.js';
const R=.4, bounds=[-8,8,-8,8];
function move(p,x,z,b=[],c=[],lim=bounds) {
  const prev={...p};
  moveStationPlayer(p,x,z,R,b,c,...lim);
  assert.ok(stationPositionClear(p.x,p.z,R,b,c,...lim),'must end clear of every solid');
  assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<=Math.hypot(x,z)+1e-7,'collision must not accelerate or eject player');
}
test('station sprint cannot tunnel through thin fence, including repeated diagonal contact',()=>{
  const fence=[{x:0,z:0,rx:.08,rz:7.5}];const p={x:-2,z:-4};
  for(let i=0;i<20;i++)move(p,.47,.15,fence);
  assert.ok(p.x<=-.48+1e-7);
  assert.ok(p.z>-2,'slides tangentially along fence');
});
test('overlapping expanded prop boxes cannot eject the player down the other face',()=>{
  const boxes=[{x:0,z:0,rx:1,rz:.3},{x:.113,z:1.008,rx:.221,rz:.996}];
  const p={x:1.09,z:.713};
  move(p,.168,-.172,boxes);
  for(let i=0;i<20;i++)move(p,-.24,.08,boxes);
  assert.ok(p.x>=.734-1e-6);
});
test('boundary-clamping does not push the player into a circular boulder',()=>{
  const c=[{x:7.63,z:1,r:1.15}];const p={x:8,z:-1};
  for(let i=0;i<25;i++)move(p,.25,.47,[],c);
  assert.ok(p.x<=8);
  // The player cannot squeeze behind the rock at the east walk limit.
  assert.ok(p.z<=-.5+1e-4 || p.x<6.1);
});
test('a real door opening is traversable; near-jamb sliding stays clear',()=>{
  const jambs=[{x:-3.55,z:0,rx:3,rz:.11},{x:3.55,z:0,rx:3,rz:.11}];
  const p={x:0,z:2};
  for(let i=0;i<14;i++)move(p,0,-.35,jambs);
  assert.ok(p.z < -2);
});
test('legacy blocked positions recover to a nearby walkable point, then stay put at rest',()=>{
  const p={x:0,z:0}, b=[{x:0,z:0,rx:1,rz:.3}];
  moveStationPlayer(p,0,0,R,b,[],...bounds);
  assert.ok(stationPositionClear(p.x,p.z,R,b,[],...bounds));
  assert.ok(Math.hypot(p.x,p.z)<=.81);
  const prev={...p};move(p,0,0,b);assert.deepEqual(p,prev);
});
test('briefing chair blockers cover all floor legs of their actual 3D models',()=>{
  for(const it of LAYOUT.ROOMS[2].items.filter(i=>i.k==='folding_chair')){
    const g=relayGeometry(T,briefingChair(it),!!it.flip,true);
    const [b]=relayFootprints([it]),p=g.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)<.45){
      assert.ok(Math.abs(p.getX(i))<=b.rx+1e-7,briefingChair(it)+' x contact');
      assert.ok(Math.abs(p.getZ(i))<=b.rz+1e-7,briefingChair(it)+' z contact');
    }
  }
});
test('bulky station floor props now block while papers, dropped tools and leads stay walkable',()=>{
  for(const [id,key] of [['shed','spare_parts_pile'],['depot','spare_parts_pile'],['depot','toolbox_open'],['depot','box_card_open'],['wtch','box_card_open'],['ruin','box_card_open']]){
    const i=[...HUB.ROOMS[id].items,...FURN[id]].find(i=>i.k===key);
    assert.ok(i.solid?.every(x=>x>0),id+' '+key);
  }
  for(const [id,key] of [['booth','papers_loose'],['shed','crowbar'],['shed','extension_cord_coil']]){
    const i=[...HUB.ROOMS[id].items,...FURN[id]].find(i=>i.k===key);assert.ok(!i.solid,id+' '+key);
  }
});
