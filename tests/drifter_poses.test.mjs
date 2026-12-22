import T from '../lib/three-r187/bootstrap.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {poseAt} from '../src/station/drifter_poses.js';

test('gestures finish and petting holds a longer kneel than a floor pickup',()=>{
  for(const action of ['gather','reach','pet']){
    assert.equal(poseAt(action,0),0);
    assert.equal(poseAt(action,2),-1);
  }
  assert.equal(poseAt('gather',1),-1);
  assert.equal(poseAt('pet',1),8);
});

test('the bundled Three texture needs no custom fields for pose caching',async t=>{
  const {poseTexture}=await import('../src/station/drifter_poses.js');

  const ctx={translate(){},drawImage(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>{delete globalThis.document});
  const idle=new T.CanvasTexture({});
  const pose=poseTexture(T,idle,2,'pet',0);
  assert.equal(pose.image.width,98);
  assert.equal(poseTexture(T,idle,2,'pet',0),pose);
});
