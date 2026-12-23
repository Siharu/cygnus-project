import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visibleSkyline} from '../src/station/skyline_observation.js';
const visible={x:0,y:0,z:.93,daylight:1};
test('visible skyline does not equate a daytime visit with power',()=>{
 assert.deepEqual(visibleSkyline(visible),{visible:true,powered:false});
 assert.deepEqual(visibleSkyline({...visible,light:.3}),{visible:true,powered:true});
});
test('fog, storm, offscreen or obscured darkness cannot establish a skyline',()=>{
 for(const values of [{mist:.88},{storm:.9},{x:1.1},{y:-1.1},{z:1.1}])assert.equal(visibleSkyline({...visible,light:.9,...values}),null);
 assert.equal(visibleSkyline({...visible,daylight:0,twilight:0,light:0}),null);
 assert.deepEqual(visibleSkyline({...visible,daylight:0,light:.3}),{visible:true,powered:true});
});
