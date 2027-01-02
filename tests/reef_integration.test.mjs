import test from 'node:test';
import assert from 'node:assert/strict';
import {REEF_ID,REEF_BOUNDS,REEF_SPAWN,ISLAND_REEF_GATE,ISLAND_REEF_RETURN,reefNaturalEdgeAllowed,createReefDive} from '../src/station/drift/reef_layout.js';
import {MAP_IDS,MAP_ENV} from '../src/env/maps_env.js';
import {REGION_IDS} from '../src/station/story/region_migration.js';
import {fresh,migrate,exportSaveData} from '../src/station/story/core.js';
import {travelBlock} from '../src/station/story/travel.js';
import {devAreaById} from '../src/station/story/dev_areas.js';
import {netSignal} from '../src/station/story/radio.js';
import {recordExploration,regionSurveyed} from '../src/station/story/chart_exploration.js';
import {layout} from '../src/station/drift/layout.js';
test('reef is one registered map while cave routes remain reserved',()=>{
 assert.ok(REGION_IDS.includes(26)&&MAP_IDS.includes(26)&&devAreaById(26));
 assert.deepEqual(MAP_ENV[26].bounds,REEF_BOUNDS);
 for(const x of [24,25])assert.ok(!MAP_IDS.includes(x)&&!REGION_IDS.includes(x)&&!devAreaById(x));
 assert.equal(netSignal({map:26}).bars,0);
});
test('natural reef arrival requires city report, no pursuit, and the authored landing',()=>{
 const s=fresh();assert.ok(travelBlock(s,17,26));s.flags.cityCall=true;
 assert.equal(travelBlock(s,17,26),undefined);assert.equal(travelBlock(s,26,17),undefined);
 assert.ok(travelBlock(s,26,25));assert.ok(travelBlock(s,25,26));assert.ok(travelBlock(s,14,26));
 s.flags.chase=true;assert.ok(travelBlock(s,17,26));s.flags.escaped=true;assert.equal(travelBlock(s,17,26),undefined);
 assert.ok(reefNaturalEdgeAllowed(17,26,ISLAND_REEF_GATE));assert.ok(!reefNaturalEdgeAllowed(17,26,{x:18000,z:18110}));
 assert.ok(!reefNaturalEdgeAllowed(26,17,REEF_SPAWN,()=>false));assert.ok(reefNaturalEdgeAllowed(26,17,REEF_SPAWN,()=>true));
 assert.ok(!reefNaturalEdgeAllowed(25,26,REEF_SPAWN,()=>true));
 const p={...ISLAND_REEF_RETURN};layout(17).col(p,.42);assert.deepEqual(p,ISLAND_REEF_RETURN);
});
test('reef saves preserve position and exploration; resume clears local deep state and air',()=>{
 const s=fresh();s.player={...REEF_SPAWN,map:REEF_ID,room:-1,started:true};
 assert.ok(recordExploration(s,s.player,REEF_BOUNDS));const out=migrate(JSON.parse(exportSaveData(s)));
 assert.deepEqual(out.player,s.player);assert.ok(regionSurveyed(out.exploration,REEF_ID));
 assert.equal(migrate({...s,player:{...s.player,room:9}}),null);
 const d=createReefDive();d.toggle();d.step(.1,{});assert.ok(d.state.oxygen<1);d.reset(0,45.65);assert.equal(d.state.deep,false);assert.equal(d.state.oxygen,1);
});
