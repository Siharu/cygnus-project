import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStory,createSaves,selectCheckpoint} from '../src/station/story/core.js';
import {checkpointPlayerPosition,stationRestorePlan,safeStationRestorePosition,resumeRelocationActive,STATION_BUILDINGS} from '../src/station/story/travel.js';
import {stationPositionClear} from '../src/station/station_collision.js';
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
test('every known Station interior survives slot serialization with room identity and progress',()=>{
 const saves=createSaves(memory()), story=createStory();
 story.flag('chapterOne');story.search('control');
 const points=[{room:0,x:302.6,z:296.15},{room:1,x:301,z:302},{room:2,x:301.7,z:303},
 ...Object.keys(STATION_BUILDINGS).map(building=>({room:9,building,x:294.1,z:302.1})),{room:-1,x:-8,z:-12}];
 for(const a of points){
   story.S.player=checkpointPlayerPosition({map:0,...a});
   assert.ok(saves.write('slot1',story.S));
   const loaded=saves.read('slot1');
   assert.deepEqual(loaded.player,{map:0,...a});
   assert.equal(loaded.flags.searched.control,true);
   const p=stationRestorePlan(loaded.player,0);
   assert.equal(p.kind,a.room===9?'building':a.room===-1?'exterior':'relay');
   assert.deepEqual(p.position,{x:a.x,z:a.z});
   if(a.room===9)assert.equal(p.id,a.building);
 }
});
test('legacy shared room coordinates are never interpreted as any building; floors remain recoverable',()=>{
 for(const building of [undefined,'station','__proto__','toString','rain_cabin','city_underground']){
   const plan=stationRestorePlan({map:0,room:9,building,x:294.1,z:302.1},0);
   assert.equal(plan.kind,'legacy');assert.match(plan.message,/progress retained/);
 }
 assert.equal(stationRestorePlan({map:0,room:2,x:301.7,z:303},0).kind,'relay');
 assert.equal(stationRestorePlan({map:0,room:40},0).kind,'legacy');
 assert.equal(stationRestorePlan({map:0,x:1,z:2},0).kind,'exterior');
 assert.equal(stationRestorePlan({map:0,room:1},2),null);
});
test('exact safe position preserved, blocked save recovers near actual room spawn',()=>{
 const clear=(x,z)=>stationPositionClear(x,z,.4,[{x:300,z:300,rx:1,rz:1}],[],294,306,294,306);
 assert.deepEqual(safeStationRestorePosition({x:303,z:303},{x:296,z:296},clear),{x:303,z:303,relocated:false});
 for(const bad of [{x:300,z:300},{x:999,z:300},{x:NaN,z:300},undefined]){
  assert.deepEqual(safeStationRestorePosition(bad,{x:296,z:296},clear),{x:296,z:296,relocated:true});
 }
 const p=safeStationRestorePosition({x:303,z:333},{x:300,z:300},clear);assert.ok(p.relocated&&clear(p.x,p.z));
 assert.equal(safeStationRestorePosition(null,{x:300,z:300},()=>false),null);
});
test('a forced reposition alone cannot discover anything until meaningful local movement or transition',()=>{
 const a={map:0,room:-1,x:-9.85,z:-15.07};assert.ok(resumeRelocationActive(a,{...a,building:null}));
 assert.ok(resumeRelocationActive(a,{...a,x:a.x+.49}));
 assert.equal(resumeRelocationActive(a,{...a,x:a.x+.51}),false);
 assert.equal(resumeRelocationActive(a,{...a,room:0}),false);
 assert.equal(resumeRelocationActive(a,{...a,map:1}),false);
});
test('explicit backup/manual slot never silently falls through to latest or a fresh opening',()=>{
 const saves=createSaves(memory()),s=createStory();
 s.S.player={map:0,room:0,x:302.6,z:296.15};saves.write('auto',s.S);saves.write('slot1',s.S);
 s.S.player={map:0,room:2,x:301.7,z:303};saves.write('auto',s.S);
 assert.equal(selectCheckpoint(saves,'slot1').state.player.room,0);
 assert.equal(selectCheckpoint(saves,'backup').state.player.room,0);
 assert.equal(selectCheckpoint(saves,null).state.player.room,2);
 assert.deepEqual(selectCheckpoint(saves,'slot3'),{state:null,missing:true,explicit:true});
 assert.deepEqual(selectCheckpoint(saves,'tmp'),{state:null,missing:true,explicit:true});
});
test('City and Base checkpoints keep their original identity rules',()=>{
 for(const [map,ids] of [[2,['city_shop','city_flat','city_office','city_underground']],[7,['army_command','army_mess','army_stores']]]){
  for(const building of ids){
   const a={map,room:9,building,x:301,z:302};
   assert.deepEqual(checkpointPlayerPosition(a),a);
   assert.equal(stationRestorePlan(a,map),null);
  }
 }
 assert.deepEqual(checkpointPlayerPosition({map:2,room:9,building:'shed',x:301,z:302}),{map:2,room:9,x:301,z:302});
});
