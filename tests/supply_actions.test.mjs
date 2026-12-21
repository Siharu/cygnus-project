import test from 'node:test';
import assert from 'node:assert/strict';
import {serving,supplyAction} from '../src/station/story/items.js';
import {poseAt} from '../src/station/drifter_poses.js';

test('mixed supplies use the dominant action and report only missing nutrition',()=>{
 const juice={use:{water:.3,food:.05}};
 assert.equal(supplyAction(juice),'Drink');
 assert.equal(supplyAction({use:{water:.02,food:.25}}),'Eat');
 assert.equal(supplyAction({cat:'Equipment'}),'Use');
 assert.deepEqual(serving(juice,{food:1,water:1}),{food:0,water:0});
 assert.deepEqual(serving(juice,{food:.5,water:.875}),{food:.05,water:.125});
});
test('eating and drinking have distinct finite gestures',()=>{
 for(const action of ['eat','drink']){
   assert.equal(poseAt(action,0),0);
   assert.ok(poseAt(action,.7)>0);
   assert.equal(poseAt(action,1.5),-1);
 }
 assert.notEqual(poseAt('eat',1.1),poseAt('drink',1.1));
});
