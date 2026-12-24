import test from 'node:test';
import assert from 'node:assert/strict';
import {chartExteriorAnchor} from '../src/station/story/chart_exterior_anchor.js';
import {baseDoorPosition} from '../src/station/base_interiors_layout.js';
import {CITY_INTERIOR_DOORS,cityInteriorDoor} from '../src/station/city_interiors.js';
import {CITY_COLLAPSE} from '../src/station/city_underground.js';
import {CABIN} from '../src/station/rain_cabin.js';
test('interior locate uses real exterior entrances on the correct map',()=>{
 const station={x:4,z:2};
 for(let room=0;room<=2;room++) assert.deepEqual(chartExteriorAnchor({map:0,room,stationDoor:station}),{map:0,...station,indoors:true});
 for(const id of Object.keys(CITY_INTERIOR_DOORS)){
  const door=cityInteriorDoor(id);assert.deepEqual(chartExteriorAnchor({map:2,room:9,building:id,door}),{map:2,...door,indoors:true});
 }
 for(const [map,door] of [[2,CITY_COLLAPSE.returnAt],[5,CABIN.entrance],[7,baseDoorPosition('army_command')]]){
  assert.deepEqual(chartExteriorAnchor({map,room:9,door}),{map,x:door.x,z:door.z,indoors:true});
 }
 assert.equal(chartExteriorAnchor({map:2,room:9,stationDoor:station}),null);
 assert.equal(chartExteriorAnchor({map:2,room:-1,door:station}),null);
 assert.equal(chartExteriorAnchor({map:2,room:9,door:{x:NaN,z:4}}),null);
});
