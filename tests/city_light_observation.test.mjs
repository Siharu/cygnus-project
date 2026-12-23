import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visibleCityLight} from '../src/station/city_light_observation.js';
const f={distance:6,projection:{x:0,y:0,z:.9},clear:true,lampFactor:.9,renderI:.8};
test('lamp evidence comes from visible nearby real rendered output',()=>{
 assert.deepEqual(visibleCityLight(f),{visible:true,powered:true});
 assert.deepEqual(visibleCityLight({...f,renderI:0}),{visible:true,powered:false});
 for(const q of [{clear:false},{projection:{x:1.1,y:0,z:.8}},{distance:20},{distance:10,mist:.95}])assert.equal(visibleCityLight({...f,...q}),null);
});
test('daytime off lamp or weak ambiguous glow cannot be interpreted as dead grid',()=>{
 assert.equal(visibleCityLight({...f,renderI:0,lampFactor:.03}),null);
 assert.equal(visibleCityLight({...f,renderI:.08}),null);
});
