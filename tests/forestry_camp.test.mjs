import test from 'node:test';
import assert from 'node:assert/strict';
import {takeCampWood, CAMP_KINDLING} from '../src/station/story/forestry_camp.js';
import {computeExposure} from '../src/env/exposure.js';
import {stepExposure} from '../src/station/vitals.js';

test('dry kindling is bounded per game day and full bags do not burn supply',()=>{
 let full=true;const items=[];
 const story={S:{flags:{}},addItem(id){if(full)return false;items.push(id);return true}};
 assert.equal(takeCampWood(story,2),'full');assert.deepEqual(story.S.flags,{});
 full=false;
 assert.equal(takeCampWood(story,2),'taken');assert.equal(takeCampWood(story,2),'taken');
 assert.equal(takeCampWood(story,2),'empty');assert.equal(takeCampWood(story,1),'empty');
 assert.equal(takeCampWood(story,3),'taken');assert.deepEqual(items,[CAMP_KINDLING.id,CAMP_KINDLING.id,CAMP_KINDLING.id]);
});
test('tarp shields rain and allows drying while staying outdoors',()=>{
 const weather={wx:{rain:1},wind:{speed:1}};
 const at={map:1,player:{x:991,z:5},room:-1};
 const outside=computeExposure(weather,at);
 const covered=computeExposure(weather,{...at,localShelter:{roof:.94,lee:.55}});
 assert.equal(covered.outdoors,1);
 assert.ok(covered.wetFall<.07 && covered.wetFall<outside.wetFall);
 const vit={wetness:.6,warmth:.55,food:.8,water:.8};
 stepExposure(vit,covered,15,{resting:true});
 assert.ok(vit.wetness<.6 && vit.warmth>.55);
});
