import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeExploration,recordExploration,regionSurveyed,explorationBounds,surveyCells,positionSurveyed,SURVEY_GRID} from '../src/station/story/chart_exploration.js';
import {chartModel} from '../src/station/story/chart_model.js';
import {CHART_PLACES,buildExplorationCoverage,project,trackedChartPoint} from '../src/station/story/map3d.js';
const B={x0:100,x1:260,z0:1000,z1:1320};
const exterior=(map,x,z,extra={})=>({started:true,map,room:-1,x,z,...extra});

test('only actual outdoor survey samples add bounded cells, including across revisits',()=>{
 const S={exploration:{},settings:{}};
 assert.equal(recordExploration(S,exterior(1,105,1010),B),true);
 assert.equal(recordExploration(S,exterior(1,105,1010),B),false);
 assert.equal(recordExploration(S,exterior(1,255,1315),B),true);
 assert.equal(surveyCells(S.exploration[1]).length,2,'disjoint visits do not invent a line or flood the map');
 assert.equal(positionSurveyed(S,1,105,1010),true);
 assert.equal(positionSurveyed(S,1,180,1150),false);
 for(const extra of [{room:9},{busy:true},{started:false},{rope:true},{fainted:true}]){
  assert.equal(recordExploration(S,exterior(1,150,1150,extra),B),false);
 }
 assert.equal(recordExploration(S,exterior(9,105,1010),B),false,'secret map never recorded');
 assert.equal(recordExploration(S,exterior(1,50,1150),B),false,'outside bounds rejected');
 S.settings.dev=true;
 assert.equal(recordExploration(S,exterior(1,150,1150),B),true,'diagnostic overlay does not disable ordinary survey evidence');
 S.developerSandbox=true;
 assert.equal(recordExploration(S,exterior(2,105,1010),B),false,'developer jump not survey evidence');
 S.settings.dev=false;
 assert.equal(recordExploration(S,exterior(2,105,1010),B),false,'sandbox remains latched after diagnostics are hidden');
 assert.deepEqual(Object.keys(S.exploration),['1']);
});

test('out-of-order exploration survives JSON and preserves exact projected position through unloaded map bounds',()=>{
 const S={exploration:{},places:{city:{state:'scouted',source:'Bimo',dx:7,dy:0}},settings:{}};
 // Enter a later known map, then return to forest; no fabricated story flags.
 recordExploration(S,exterior(2,245,1310),B);
 recordExploration(S,exterior(5,105,1010),B);
 recordExploration(S,exterior(1,105,1100),B);
 const R={...JSON.parse(JSON.stringify(S))};
 R.exploration=normalizeExploration(R.exploration,R.places,R.flags);
 assert.deepEqual(R.exploration,S.exploration);
 assert.deepEqual(explorationBounds(R,5),B);
 const M=chartModel(R,CHART_PLACES);
 assert.equal(M.st.city,'V');
 assert.equal(M.st.wetroad,'V');
 assert.equal(M.st.silvan,'V');
 assert.ok(M.marks.some(q=>q.id==='wetroad'));
 assert.ok(!M.marks.some(q=>q.id==='deepwood'));
 assert.equal(M.off.city,undefined);
 assert.equal(S.places.city.state,'scouted','chart-only lift never advances plot state');
 const p=trackedChartPoint({map:5,room:-1,x:105,z:1010},M,{5:explorationBounds(R,5)});
 assert.deepEqual(p,project(5,105,1010,{5:B}));
 assert.equal(trackedChartPoint({map:9,room:-1,x:105,z:1010},M,{9:B}),null);
});

test('Bimo scouting and reports are not player walk records, old established visit records stay intact',()=>{
 const E=normalizeExploration(undefined,{silvan:{state:'scouted'},city:{state:'reported'},meadow:{state:'visited'}},{deepwoodVisited:true});
 assert.equal(regionSurveyed(E,1),false);
 assert.equal(regionSurveyed(E,2),false);
 assert.equal(regionSurveyed(E,4),true);
 assert.equal(regionSurveyed(E,8),true);
 assert.equal(surveyCells(E[8]).length,0);
 assert.equal(positionSurveyed({exploration:E},4,0,0),false,'legacy knowledge cannot reveal exact optional objects');
 const unknown=normalizeExploration({9:{bounds:B,rows:Array(SURVEY_GRID).fill(0xffffffff)},5:{bounds:B,rows:[NaN,-1,0xffffffff+1]},6:{bounds:{},rows:[1]}});
 assert.deepEqual(unknown,{});
});

test('actual walking reveals local ground, leaves intervening unexplored region concealed and cache robust',()=>{
 const S={exploration:{},places:{},settings:{}};
 recordExploration(S,exterior(1,105,1010),B);
 recordExploration(S,exterior(1,255,1315),B);
 const rec=S.exploration[1],cells=surveyCells(rec);
 const footprint=buildExplorationCoverage(S.exploration);
 assert.equal(footprint.samples,2);
 for(const q of cells)assert.ok(footprint.at(...project(1,q.x,q.z,{1:B}))>.95);
 assert.equal(footprint.at(...project(1,180,1160,{1:B})),0);
 assert.equal(footprint.at(...project(2,180,1160,{2:B})),0);
 assert.equal(buildExplorationCoverage({9:rec}).samples,0);
});

import {fresh,migrate,createSaves,exportSaveData,parseSaveImport} from '../src/station/story/core.js';
test('real save slots, export/import and legacy migration retain survey alongside quest flags',()=>{
 const S=fresh();
 S.flags.chapterOne=true;
 S.flags.testQuestFlag=true;
 S.places.city={state:'scouted',source:'Bimo',dx:7,dy:0};
 recordExploration(S,exterior(2,245,1310),B);
 recordExploration(S,exterior(5,105,1010),B);
 const storage=new Map();
 const saves=createSaves({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)});
 assert.equal(saves.write('auto',S),true);
 const R=saves.read('auto');
 assert.deepEqual(R.exploration,S.exploration);
 assert.equal(R.flags.testQuestFlag,true);
 assert.equal(R.places.city.state,'scouted');
 assert.equal(chartModel(R,CHART_PLACES).src.city,'My own field survey');
 const imported=parseSaveImport(exportSaveData(R));
 assert.equal(imported.ok,true);
 assert.deepEqual(imported.state.exploration,S.exploration);
 const old=fresh();delete old.exploration;
 old.places.silvan={state:'visited',source:'My own observation'};
 old.places.city={state:'scouted',source:'Bimo'};
 const migrated=migrate(JSON.parse(JSON.stringify(old)));
 assert.equal(regionSurveyed(migrated.exploration,1),true);
 assert.equal(regionSurveyed(migrated.exploration,2),false);
 assert.equal(surveyCells(migrated.exploration[1]).length,0);
 assert.equal(recordExploration(migrated,exterior(0,43,43),null),true);
});
