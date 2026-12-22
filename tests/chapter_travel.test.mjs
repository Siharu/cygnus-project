import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStory, createSaves} from '../src/station/story/core.js';
import {travelBlock, entersFarSide, stationReturnGate,savedWorldPosition} from '../src/station/story/travel.js';

function chapter(){const s=createStory();s.flag('chapterOne');return s;}

test('chapter-one exits respect the station assignment and allow solo optional travel',()=>{
  const s=chapter();
  for(const to of [3,4,6])assert.match(travelBlock(s.S,0,to),/station assignment/);
  s.flag('relayChecked');
  assert.equal(travelBlock(s.S,0,6),undefined);
  assert.match(travelBlock(s.S,0,3),/Not yet/);
  s.S.done['OP-07']=1;
  assert.match(travelBlock(s.S,0,3),/station map/);
  s.S.done['OP-08']=2;
  assert.equal(s.S.companion,null);
  for(const to of [3,4,6])assert.equal(travelBlock(s.S,0,to),undefined);
  for(const [from,to] of [[4,1],[1,5],[6,7],[7,6],[5,1]])assert.equal(travelBlock(s.S,from,to),undefined);
});

test('pending city debrief cannot block the route home from any section',()=>{
  const s=chapter();s.flag('escaped');
  for(const [from,to] of [[2,3],[3,0],[5,1],[1,4],[4,0],[7,6],[6,0]])assert.equal(travelBlock(s.S,from,to),undefined);
  for(const [from,to] of [[0,6],[0,4],[3,2],[4,1],[6,7]])assert.match(travelBlock(s.S,from,to),/report to HQ/);
  s.flag('cityCall');s.flag('relayChecked');s.S.done['OP-07']=1;s.S.done['OP-08']=2;
  assert.equal(travelBlock(s.S,0,3),undefined);
});

test('restoring a save is allowed even when normal travel would be gated',()=>{
  const store=new Map();const saves=createSaves({getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)});
  const s=chapter();s.flag('escaped');
  for(const map of [1,2,3,4,5,6,7]){
    s.S.player={map,x:123,z:456,room:-1};
    assert.ok(saves.write('auto',s.S));const loaded=saves.read('auto');
    assert.ok(travelBlock(loaded,0,map));
    assert.equal(travelBlock(loaded,0,map,true),undefined);
    assert.equal(loaded.player.map,map);
    assert.equal(loaded.flags.escaped,true);
  }
});

test('return routes use the matching gate rather than the far end of another map',()=>{
  for(const [from,to] of [[5,1],[1,4],[7,6]])assert.ok(entersFarSide(from,to));
  for(const [from,to] of [[4,1],[1,5],[0,4],[6,7],[0,6]])assert.equal(entersFarSide(from,to),false);
  const gates={overlook:{x:32,z:33.5},meadow:{x:-21,z:33.5},embankment:{x:-11,z:15}};
  assert.equal(stationReturnGate(3,gates),gates.overlook);
  assert.equal(stationReturnGate(4,gates),gates.meadow);
  assert.equal(stationReturnGate(6,gates),gates.embankment);
});

test('failed save travel never places the player at another map’s coordinates',()=>{
  const exits={stationExit:{x:1,z:2},cabinEntrance:{x:3980,z:3970}};
  assert.equal(savedWorldPosition({map:7,x:6000,z:6020,room:-1},0,exits),undefined);
  assert.deepEqual(savedWorldPosition({map:7,x:6000,z:6020,room:-1},7,exits),{x:6000,z:6020});
  assert.deepEqual(savedWorldPosition({map:5,x:300,z:300,room:9},5,exits),{x:3980.48,z:3970});
  assert.deepEqual(savedWorldPosition({map:0,x:300,z:300,room:0},0,exits),{x:1,z:2});
  assert.equal(savedWorldPosition({map:3,x:0,z:0,room:-1},3,exits),null);
});
