import test from 'node:test';
import assert from 'node:assert/strict';
import {cityContactBands,paintCityContact} from '../src/station/city_ground_shadows.js';
test('building contact bands have exact footprint, subtle bounded falloff and no baked cast direction',()=>{
 const b={x:10,z:15,rx:3,rz:2,ht:10};
 const bands=cityContactBands(b);
 assert.ok(bands[0].pad>0&&bands[0].pad<=1.25);
 assert.equal(bands.at(-1).pad,0);
 assert.ok(bands.every((q,i)=>i===0||q.pad<bands[i-1].pad));
 assert.ok(bands.every((q,i)=>i===0||q.alpha>bands[i-1].alpha));
 const calls=[];let bounds;
 paintCityContact(b,(...a)=>{bounds=a.slice(0,4);a[4]({beginPath(){},roundRect(...q){calls.push(q)},fill(){}})},v=>v*10);
 assert.deepEqual(calls.at(-1),[70,130,60,40,0]);
 assert.ok(bounds[0]<7&&bounds[2]>13&&bounds[1]<13&&bounds[3]>17);
 assert.deepEqual(cityContactBands({rx:0,rz:1}),[]);
});
