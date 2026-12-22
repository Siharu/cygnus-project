import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_INTERIORS, BASE_INTERIOR_ENV, baseDoorObjects, baseDoorPosition, baseRoomRestore, isBaseInterior } from '../src/station/base_interiors_layout.js';
import { getInteriorEnv } from '../src/env/maps_env.js';
import { createInteriorMood } from '../src/env/interior_mood.js';
import { HUB, hubAssetPath } from '../src/station/interiors_hub_layout.js';
import { FURN_DEFS } from '../src/station/furniture.js';
import { stationPositionClear, moveStationPlayer } from '../src/station/station_collision.js';
import { savedWorldPosition } from '../src/station/story/travel.js';
import { fresh,createSaves,exportSaveData,parseSaveImport } from '../src/station/story/core.js';
import { pickSurface } from '../src/station/sfx.js';
import { existsSync } from 'node:fs';

const ids=Object.keys(BASE_INTERIORS), exits=baseDoorObjects(), entranceIds=exits.map(q=>q.b);
const args={stationExit:{x:0,z:1},cabinEntrance:{x:4025,z:4000}};
const locals=r=>r.items.filter(i=>i.solid).map(i=>({x:i.x,z:i.z,rx:i.solid[0],rz:i.solid[1]}));
const clear=(r,x,z)=>stationPositionClear(x,z,.4,locals(r),[],-r.irx,r.irx,-r.irz,r.irz);

test('the three surviving roofs have real local entry prompts and matching exterior returns',()=>{
  assert.deepEqual(entranceIds,ids);
  assert.deepEqual(ids,['army_command','army_mess','army_stores']);
  for(const o of exits){
    assert.equal(o.t,'b');assert.match(o.n,/^Enter /);assert.ok(o.note&&o.src);
    assert.deepEqual({x:o.x,z:o.z},o.returnAt);assert.deepEqual(baseDoorPosition(o.b),o.returnAt);
    assert.ok(o.x>=5971&&o.x<=6029&&o.z>=5971&&o.z<=6027);
  }
  assert.ok(!isBaseInterior('cottage'));assert.ok(!isBaseInterior('__proto__'));
});
test('the HUB renderer uses actual existing painted assets and unpowered room lighting',()=>{
  for(const id of ids){
    const r=BASE_INTERIORS[id];assert.equal(HUB.ROOMS[id],r);
    assert.equal(r.glows.length,0,'abandoned base has no active lamps');
    assert.ok(r.io.length>=3 && r.io.every(q=>q.t==='n'&&q.note));
    for(const i of r.items){
      assert.ok(i.k in HUB.DEFS || i.k in FURN_DEFS,id+' unknown asset '+i.k);
      assert.ok(existsSync(new URL('../'+hubAssetPath(i.k,i.prop),import.meta.url)),id+' missing '+i.k);
      assert.ok(!/_on$/.test(i.k),id+' energized piece '+i.k);
    }
    assert.ok(clear(r,...r.spawn),id+' spawn');
    assert.ok(clear(r,...r.exit),id+' exit');
  }
});
test('all base rooms receive their own distinct shelter and acoustic floor descriptors',()=>{
  assert.deepEqual(BASE_INTERIOR_ENV.map(x=>x.id),ids);
  ids.forEach((id,i)=>{
    const env=getInteriorEnv(7,id);assert.ok(env);assert.equal(getInteriorEnv(0,id),null);
    assert.equal(env,BASE_INTERIOR_ENV[i]);assert.ok(env.door.exterior);
    const state=createInteriorMood().compute(.016,12,{interior:{id}},{x:300,z:300});
    assert.equal(state.desc,env,'live controller must use Map7 weather/door descriptor');
  });
  assert.equal(pickSurface({map:7,room:9,building:'army_command'}),'concrete');
  assert.equal(pickSurface({map:7,room:9,building:'army_mess'}),'wood');
});
test('a real save slot and JSON export preserve each exact valid indoor map7 position',()=>{
  const mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  const saves=createSaves(storage);
  for(const id of ids){
    const r=BASE_INTERIORS[id],state=fresh();
    const at={map:7,room:9,building:id,x:300+r.spawn[0],z:300+r.spawn[1]};
    state.player=at;
    assert.ok(saves.write('auto',state));assert.deepEqual(saves.read('auto').player,at);
    const imported=parseSaveImport(exportSaveData(state));assert.ok(imported.ok);
    assert.deepEqual(baseRoomRestore(imported.state.player,300,300),{id,x:at.x,z:at.z});
    // If the room loader cannot restore the interior, its exact world door is safe.
    assert.deepEqual(savedWorldPosition(at,7,args),baseDoorPosition(id));
  }
});
test('bad or old saved Map7 indoor coordinates recover locally or safely outside',()=>{
  const q={map:7,room:9,building:'army_stores',x:100000,z:300};
  const r=BASE_INTERIORS.army_stores;
  assert.deepEqual(baseRoomRestore(q,300,300),{id:q.building,x:300+r.spawn[0],z:300+r.spawn[1]});
  const box=locals(r)[0];assert.deepEqual(baseRoomRestore({...q,x:300+box.x,z:300+box.z},300,300),{id:q.building,x:300+r.spawn[0],z:300+r.spawn[1]});
  for(const id of [undefined,'cottage','__proto__']){
    const old={...q,building:id,x:300,z:300};
    assert.equal(baseRoomRestore(old,300,300),null);
    assert.deepEqual(savedWorldPosition(old,7,args),{x:6000,z:6020});
  }
  assert.equal(savedWorldPosition(q,0,args),undefined);
  assert.equal(baseRoomRestore({...q,map:0},300,300),null);
});
test('each room’s solid prop prevents a sprint through its centre',()=>{
  for(const id of ids){
    const r=BASE_INTERIORS[id],p={x:r.spawn[0],z:r.spawn[1]},b=locals(r);
    const obstacle=b.slice().sort((o,v)=>Math.hypot(o.x-p.x,o.z-p.z)-Math.hypot(v.x-p.x,v.z-p.z))[0];
    const d=Math.hypot(obstacle.x-p.x,obstacle.z-p.z),dx=(obstacle.x-p.x)/d*.42,dz=(obstacle.z-p.z)/d*.42;
    for(let i=0;i<30;i++){
      moveStationPlayer(p,dx,dz,.4,b,[],-r.irx,r.irx,-r.irz,r.irz);
      assert.ok(clear(r,p.x,p.z),id+' collided');
    }
  }
});

test('base furnishing groups use detailed worn art, contained solids and reachable observations',()=>{
  const defining={army_command:['filing_cabinet','shelf_archive','wall_clock'],army_mess:['ruin_p_rusted_bed','crate_blanket','mess_table','bench_wood_se'],army_stores:['depot_p_relay_parts','crate_wood_closed']};
  for(const [id,r] of Object.entries(BASE_INTERIORS)){
    assert.ok(defining[id].every(k=>r.items.some(i=>i.k===k)),id+' distinct arrangement');
    const solid=locals(r);
    for(const p of solid){assert.ok(Math.abs(p.x)+p.rx<r.irx+.4&&Math.abs(p.z)+p.rz<r.irz+.4,id+' contained');}
    for(let i=0;i<solid.length;i++)for(let j=i+1;j<solid.length;j++){
      const a=solid[i],b=solid[j];assert.ok(Math.abs(a.x-b.x)>=a.rx+b.rx||Math.abs(a.z-b.z)>=a.rz+b.rz,id+' non-overlapping solids');
    }
    const [sx,sz]=r.spawn,q=[[0,0]],seen=new Set(['0,0']);
    for(let i=0;i<q.length;i++)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=q[i][0]+dx,z=q[i][1]+dz,k=x+','+z;
      if(!seen.has(k)&&clear(r,sx+x*.25,sz+z*.25)){seen.add(k);q.push([x,z]);}
    }
    for(const o of r.io)assert.ok(q.some(([x,z])=>Math.hypot(sx+x*.25-o.dx,sz+z*.25-o.dz)<.45),id+' reachable '+o.n);
  }
});
