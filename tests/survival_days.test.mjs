import test from 'node:test';
import assert from 'node:assert/strict';
import { SURVIVAL_HOURS, restoreSurvival, stepSurvival } from '../src/station/vitals.js';
import { fresh, migrate } from '../src/station/story/core.js';

test('three-day thirst and seven-day hunger use independent elapsed in-game hours',()=>{
 const v=fresh().vit;
 assert.deepEqual(stepSurvival(v,71.99).faint,[]);
 assert.deepEqual(stepSurvival(v,.01).faint,['water']);
 restoreSurvival(v,{water:.4});
 stepSurvival(v,60);
 restoreSurvival(v,{water:.4});
 assert.deepEqual(stepSurvival(v,35.99).faint,[]);
 assert.deepEqual(stepSurvival(v,.01).faint,['food']);
 assert.equal(v.survival.food.hours,SURVIVAL_HOURS.food);
 assert.ok(v.food===0 && v.survival.water.hours<72);
});
test('low reserve warning and intake reset affect matching meter only',()=>{
 const v={food:.21,water:.9};
 assert.deepEqual(stepSurvival(v,3).warn,['food']);
 assert.deepEqual(stepSurvival(v,1).warn,[]);
 const elapsed=v.survival.water.hours;
 restoreSurvival(v,{food:.32});
 assert.equal(v.survival.food.hours,0);
 assert.equal(v.survival.water.hours,elapsed);
 assert.ok(v.food<1);
});
test('pass-out repeats after six more in-game hours, not per frame',()=>{
 const v=fresh().vit;
 stepSurvival(v,72,{canFaint:false});
 assert.deepEqual(stepSurvival(v,.001).faint,['water']);
 assert.deepEqual(stepSurvival(v,5.99).faint,[]);
 assert.deepEqual(stepSurvival(v,.01).faint,['water']);
 assert.deepEqual(stepSurvival(v,0).faint,[]);
});
test('older saves keep existing reserve and no invented fasting time; new state round-trips',()=>{
 const legacy=fresh();legacy.vit.food=.4;
 const m=migrate(JSON.parse(JSON.stringify(legacy)));
 assert.equal(m.vit.food,.4);assert.equal(m.vit.survival,undefined);
 stepSurvival(m.vit,72);
 stepSurvival(m.vit,3);
 const next=migrate(JSON.parse(JSON.stringify(m)));
 assert.deepEqual(next.vit.survival,m.vit.survival);
 assert.deepEqual(stepSurvival(next.vit,3).faint,['water']);
});
