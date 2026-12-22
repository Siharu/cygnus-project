import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {CITY_INTERIORS,isCityInterior} from '../src/station/city_interiors.js';
import {HUB,hubAssetPath} from '../src/station/interiors_hub_layout.js';
import {getInteriorEnv,resolveInteriorId} from '../src/env/maps_env.js';

test('city room IDs restore through the saved HUB room and have sealed local exposure',()=>{
 for(const [id,room] of Object.entries(CITY_INTERIORS)){
  assert.equal(isCityInterior(id),true);
  assert.equal(HUB.ROOMS[id],room);
  assert.equal(getInteriorEnv(2,resolveInteriorId(9,id)).door.exterior,true);
  assert.deepEqual(getInteriorEnv(2,id).leaks,[]);
  assert.ok(getInteriorEnv(2,id).baseOpenness<.3);
  for(const it of room.items)assert.ok(existsSync(new URL('../'+hubAssetPath(it.k,it.prop),import.meta.url)),it.k);
 }
 assert.equal(isCityInterior('city_underground'),false);
});
test('each sprite interior has an unblocked return aisle and inspect points connected to its entrance',()=>{
 for(const [id,room] of Object.entries(CITY_INTERIORS)){
  const stands=(x,z)=>Math.abs(x)<room.irx && Math.abs(z)<room.irz &&
    !room.items.some(i=>i.solid&&Math.abs(i.x-x)<i.solid[0]+.36&&Math.abs(i.z-z)<i.solid[1]+.36);
  const [sx,sz]=room.spawn,[ex,ez]=room.exit;
  assert.ok(stands(sx,sz)&&stands(ex,ez),id+' entry/exit');
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]],q=[[0,0]],seen=new Set(['0,0']);
  for(let i=0;i<q.length;i++)for(const [dx,dz] of dirs){
    const [x,z]=[q[i][0]+dx,q[i][1]+dz],k=x+','+z;
    if(!seen.has(k)&&stands(sx+x*.25,sz+z*.25)){seen.add(k);q.push([x,z]);}
  }
  for(const [x,z] of [[ex,ez],...room.io.map(o=>[o.dx,o.dz])]){
    assert.ok(q.some(([a,b])=>Math.hypot(sx+a*.25-x,sz+b*.25-z)<.42),id+' reachable '+[x,z]);
  }
 }
});
test('a stock item is tracked by permanent per-room pickup ID',()=>{
 const supplies=Object.values(CITY_INTERIORS).flatMap(r=>r.io.filter(o=>o.t==='c'));
 assert.equal(new Set(supplies.map(o=>o.takeKey)).size,supplies.length);
 for(const o of supplies)assert.ok(Object.values(CITY_INTERIORS).some(r=>r.items.some(i=>i.id===o.propId)));
});
