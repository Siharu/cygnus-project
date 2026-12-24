import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SECRET_MAP, SECRET_BOUNDS, SECRET_SPAWN, SECRET_EXIT, SECRET_ENTRY_RANGE,
 SECRET_DEFEATED, SECRET_VISITED, secretEdgeAllowed, secretResumePosition,locateSecretPassage } from '../src/station/secret_access.js';
import { specimenPosition,SECRET_SPECIMEN,SECRET_SPECIMEN_POS } from '../src/station/secret_reward.js';
import { MAP_ENV } from '../src/env/maps_env.js';
import { REGION } from '../src/station/story/map3d.js';
import { travelBlock } from '../src/station/story/travel.js';
import { fresh,migrate } from '../src/station/story/core.js';
import { netSignal } from '../src/station/story/radio.js';
import { canRollInScene,isOpenCityCombat } from '../src/station/combat_melee.js';
import {DW_X,DW_Z,dwClampLocal} from '../src/station/deepwood_layout.js';
import { SA_BOUNDS,SA_EXIT,SA_SPAWN,SA_CENTER,clampArenaWorld } from '../src/station/secret_arena.js';

test('isolated map descriptor matches actual arena edges and spawn; not chart mapped',()=>{
 assert.deepEqual(MAP_ENV[SECRET_MAP].bounds,SA_BOUNDS);
 assert.deepEqual(SECRET_BOUNDS,SA_BOUNDS);
 assert.deepEqual(SECRET_EXIT,SA_EXIT);
 assert.deepEqual(SECRET_SPAWN,SA_SPAWN);
 assert.equal(REGION[SECRET_MAP],undefined);
 assert.equal(netSignal({map:SECRET_MAP}).bars,0);
});
test('only the physically reached side door and exit permit normal travel',()=>{
 const gate={x:DW_X-54,z:DW_Z-120};
 assert.equal(secretEdgeAllowed(0,SECRET_MAP,gate,gate),false);
 assert.equal(secretEdgeAllowed(8,SECRET_MAP,gate,gate),true);
 assert.equal(secretEdgeAllowed(8,SECRET_MAP,{x:gate.x+SECRET_ENTRY_RANGE+.1,z:gate.z},gate),false);
 assert.equal(secretEdgeAllowed(8,SECRET_MAP,gate,null),false);
 assert.equal(secretEdgeAllowed(SECRET_MAP,8,SECRET_EXIT,gate),true);
 assert.equal(secretEdgeAllowed(SECRET_MAP,8,SA_CENTER,gate),false);
 assert.equal(secretEdgeAllowed(SECRET_MAP,0,SECRET_EXIT,gate),false);
 assert.equal(secretEdgeAllowed(0,SECRET_MAP,null,null,{restoring:true}),true);
 assert.equal(secretEdgeAllowed(5,6,null,null),true);
 const post={settings:{},flags:{chapterOne:true,escaped:true,cityCall:false}};
 assert.equal(travelBlock(post,SECRET_MAP,8),undefined); // always let player retreat
 assert.match(travelBlock(post,8,SECRET_MAP),/report/);
});
test('entrance resolver samples the actual movement path and return, never masks collision',()=>{
 const intended={x:DW_X-54,z:DW_Z-120},from={x:DW_X-52,z:DW_Z-115};
 const col=(p,r)=>{const q=dwClampLocal({x:p.x-DW_X,z:p.z-DW_Z},r);p.x=q.x+DW_X;p.z=q.z+DW_Z;};
 const tucked=locateSecretPassage(col,{intended,from});
 assert.deepEqual(tucked.gate,intended);
 assert.ok(Math.hypot(tucked.returnAt.x-intended.x,tucked.returnAt.z-intended.z)>SECRET_ENTRY_RANGE);
 assert.equal(locateSecretPassage((p)=>{p.x+=1;},{intended,from}),null);
 // A solid that pushes only midpoint blocks the whole path.
 assert.equal(locateSecretPassage(p=>{if(p.z<from.z-1&&p.z>from.z-3)p.x+=5;},{intended,from}),null);
});
test('map9 save loads safely with old and defeated flags, and malformed indoor state rejected',()=>{
 const q={map:9,room:-1,x:8001,z:7999};
 const s=fresh();s.player=q;s.flags[SECRET_VISITED]=true;s.flags[SECRET_DEFEATED]=true;
 s.flags[SECRET_SPECIMEN_POS]={x:8001,z:7998};s.flags[SECRET_SPECIMEN]=true;
 const m=migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(m.flags[SECRET_DEFEATED],true);
 assert.deepEqual(m.flags[SECRET_SPECIMEN_POS],s.flags[SECRET_SPECIMEN_POS]);
 assert.equal(m.flags[SECRET_SPECIMEN],true);
 assert.deepEqual(secretResumePosition(q,false),SECRET_SPAWN);
 assert.deepEqual(secretResumePosition(q,true),{x:q.x,z:q.z});
 assert.deepEqual(secretResumePosition({...q,x:5},true),SECRET_SPAWN);
 assert.equal(migrate({...s,player:{...q,room:9}}),null);
 const old=migrate(fresh());assert.equal(old.player.map,0);assert.equal(old.flags[SECRET_DEFEATED],undefined);
});
test('specimen location is physically clamped on corrupt or edge save inputs',()=>{
 const area={center:SA_CENTER,col:clampArenaWorld};
 assert.deepEqual(specimenPosition(null,area),SA_CENTER);
 assert.deepEqual(specimenPosition({x:8002,z:8003},area),{x:8002,z:8003});
 assert.deepEqual(specimenPosition({x:99999,z:12},area),SA_CENTER);
 const edge=specimenPosition({x:8030,z:7970},area);
 assert.ok(Math.hypot(edge.x-SA_CENTER.x,edge.z-SA_CENTER.z)<17);
});
test('ordinary combat and optional roll capability are kept separate',()=>{
 assert.equal(canRollInScene({map:SECRET_MAP}),true);
 assert.equal(canRollInScene({map:SECRET_MAP,indoors:true}),false);
 assert.equal(isOpenCityCombat({map:SECRET_MAP,cityAllowed:true}),false);
 assert.equal(canRollInScene({map:1,cityAllowed:true}),false);
 assert.equal(canRollInScene({map:8,cityAllowed:true}),false);
});
