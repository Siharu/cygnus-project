import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {CITY_UNDERGROUND_ID,CITY_UNDERGROUND_ROOM,CITY_UNDERGROUND_ENV,CITY_COLLAPSE,UNDERGROUND_TRUNK,shouldFallInCity,undergroundRestore} from '../src/station/city_underground.js';
import {HUB,hubAssetPath} from '../src/station/interiors_hub_layout.js';
import {getInteriorEnv} from '../src/env/maps_env.js';
import {savedWorldPosition} from '../src/station/story/travel.js';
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
 const solid=[...r.items.filter(i=>i.solid).map(i=>({x:i.x,z:i.z,rx:i.solid[0],rz:i.solid[1]})),UNDERGROUND_TRUNK];
 const safe=(x,z)=>Math.abs(x)<r.irx&&Math.abs(z)<r.irz&&!solid.some(o=>Math.abs(o.x-x)<o.rx+.4&&Math.abs(o.z-z)<o.rz+.4);
 for(const [x,z] of [r.spawn,r.exit,[r.io[0].dx,r.io[0].dz]])assert.ok(safe(x,z));
 for(let i=0;i<=100;i++){const t=i/100;assert.ok(safe(r.spawn[0]+(r.io[0].dx-r.spawn[0])*t,r.spawn[1]+(r.io[0].dz-r.spawn[1])*t));}
 assert.equal(r.io.length,1);assert.equal(r.io[0].t,'n');
});
test('underground save restores valid interior position and invalid position falls back safely',()=>{
 const q={map:2,room:9,building:CITY_UNDERGROUND_ID,x:303.65,z:303.65};
 assert.deepEqual(undergroundRestore(q,300,300),{id:CITY_UNDERGROUND_ID,x:303.65,z:303.65});
 const wrong={...q,x:298.5,z:298.65};assert.deepEqual(undergroundRestore(wrong,300,300),{id:CITY_UNDERGROUND_ID,x:303.65,z:303.65});
 assert.deepEqual(savedWorldPosition({...q,building:'bad'},2,{}),CITY_COLLAPSE.returnAt);
});
