import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {CITY_UNDERGROUND_ID,CITY_UNDERGROUND_ROOM,CITY_UNDERGROUND_ENV,CITY_COLLAPSE,UNDERGROUND_TRUNK,shouldFallInCity,undergroundRestore} from '../src/station/city_underground.js';
import {HUB,hubAssetPath} from '../src/station/interiors_hub_layout.js';
import {getInteriorEnv} from '../src/env/maps_env.js';
import {savedWorldPosition} from '../src/station/story/travel.js';
import {CAVE_LAYOUT,CAVE_FUNGI,CAVE_DISCOVERIES,caveCanStand,caveRouteToExit} from '../src/station/cave_layout.js';
test('hidden collapse triggers only at authored side route before discovery, never during pursuit or indoors',()=>{
 const p=CITY_COLLAPSE,ctx={map:2,room:-1};
 assert.ok(shouldFallInCity(p,{},ctx));
 assert.equal(shouldFallInCity(p,{cityUndergroundFound:true},ctx),false);
 assert.equal(shouldFallInCity(p,{}, {...ctx,pursuit:true}),false);
 assert.equal(shouldFallInCity(p,{}, {...ctx,blocked:true}),false);
 assert.equal(shouldFallInCity(p,{}, {...ctx,map:1}),false);
 assert.equal(shouldFallInCity(CITY_COLLAPSE.returnAt,{},ctx),false);
});
test('native underground layout is dry and its spawn, inspection and exit remain clear',()=>{
 const r=HUB.ROOMS[CITY_UNDERGROUND_ID];assert.equal(r,CITY_UNDERGROUND_ROOM);
 const e=getInteriorEnv(2,CITY_UNDERGROUND_ID);assert.equal(e.id,CITY_UNDERGROUND_ENV.id);
 assert.equal(e.door.exterior,false);assert.equal(e.windows.length,0);
 for(const i of r.items)assert.ok(fs.existsSync(new URL('../'+hubAssetPath(i.k,!!i.prop),import.meta.url)),i.k);
 assert.equal(r.io.length,CAVE_FUNGI.length+CAVE_DISCOVERIES.length);assert.ok(r.io.every(i=>i.t==='n'));
 assert.ok(caveCanStand(...r.spawn,.4));assert.ok(caveCanStand(...r.exit,.4));
 for(const i of r.io){assert.ok(caveCanStand(i.dx,i.dz,.4),i.n);assert.ok(caveRouteToExit(i.dx,i.dz),i.n);}
 assert.equal(r.io.filter(i=>i.undergroundReveal).length,1);
});
test('underground save restores valid interior position and invalid position falls back safely',()=>{
 const q={map:2,room:9,building:CITY_UNDERGROUND_ID,x:300+CAVE_LAYOUT.spawn[0],z:300+CAVE_LAYOUT.spawn[1]};
 assert.deepEqual(undergroundRestore(q,300,300),{id:CITY_UNDERGROUND_ID,x:q.x,z:q.z});
 const wrong={...q,x:300+UNDERGROUND_TRUNK.x,z:300+UNDERGROUND_TRUNK.z};assert.deepEqual(undergroundRestore(wrong,300,300),{id:CITY_UNDERGROUND_ID,x:q.x,z:q.z});
 assert.deepEqual(savedWorldPosition({...q,building:'bad'},2,{}),CITY_COLLAPSE.returnAt);
});
