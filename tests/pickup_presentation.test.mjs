import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePickup} from '../src/station/pickup_presentation.js';
import {interactionPoseRig} from '../src/station/drifter_poses.js';
const target={x:12,y:82},hand={x:11,y:81},other={x:-15,y:64};
const base={sameGesture:true,sameScene:true,visible:true,age:4/12,action:'gather',target,hands:{left:other,right:hand}};
test('item remains on original prop until actual grip phase then attaches to nearest hand',()=>{
 assert.deepEqual(samplePickup({}, {...base,age:0}),{phase:'ground'});
 assert.deepEqual(samplePickup({},base),{phase:'held',side:'right',hand});
});
test('holding follows same rendered palm, never jumps to competing hand',()=>{
 const moved={x:3,y:59};
 assert.deepEqual(samplePickup({side:'right'},{...base,age:7/12,hands:{right:moved,left:target}}),{phase:'held',side:'right',hand:moved});
 assert.equal(samplePickup({side:'right'},{...base,hands:{left:target}}).phase,'clear');
});
test('unreachable, not yet loaded, wrong legacy hand or missed grasp must not fabricate item position',()=>{
 for(const q of [{hands:null},{target:{x:40,y:95}},{near:'left'},{age:7/12}])
  assert.equal(samplePickup({}, {...base,...q}).phase,'ground');
});
test('reach uses its own gesture clock; cancellation and finish are fail-closed',()=>{
 assert.equal(samplePickup({}, {...base,action:'reach',age:3/12}).phase,'held');
 for(const q of [{sameGesture:false},{sameScene:false},{visible:false},{age:10/12},{age:-1},{action:'look'}])
  assert.equal(samplePickup({side:'right'}, {...base,...q}).phase,'clear');
});
test('legacy gather grip uses solved near-hand joints for all eight directions',()=>{
 for(let dir=0;dir<8;dir++){
  const r=interactionPoseRig(dir,'gather',4,target),near=r.near===0?'left':'right',hands={left:r.leftHand,right:r.rightHand};
  const grip=samplePickup({}, {...base,near,hands,target:hands[near]});
  assert.deepEqual(grip,{phase:'held',side:near,hand:hands[near]});
 }
});

test('B8 exposes the actual selected cell palms (not only a midpoint or target)',async()=>{
 const {createDrifterB8,b8SocketInLegacySpace}=await import('../src/station/drifter_b8.js');
 const {readFile}=await import('node:fs/promises');
 const manifest=JSON.parse(await readFile(new URL('../assets/game/drifter_b8/manifest.json',import.meta.url),'utf8'));
 const sockets=JSON.parse(await readFile(new URL('../assets/game/drifter_b8/'+(manifest.interactionSockets||'interaction-sockets.json'),import.meta.url),'utf8'));
 const b8=createDrifterB8({}, {manifest,sockets});
 for(const kind of ['reach','gather'])for(let dir=0;dir<8;dir++)for(const frame of [0,Math.floor(manifest.motions[kind].frames/2),manifest.motions[kind].frames-1]){
   const row=sockets[kind][dir],authored=row[frame];
   if(row.length!==manifest.motions[kind].frames){
     assert.equal(b8.hasPickupSockets(kind,dir),false);
     assert.equal(b8.pickupHands({kind,dir,frame}),null);
     continue;
   }
   assert.equal(b8.hasPickupSockets(kind,dir),true);
   assert.deepEqual(b8.pickupHands({kind,dir,frame}),{left:b8SocketInLegacySpace(authored.left,manifest.motions[kind]),right:b8SocketInLegacySpace(authored.right,manifest.motions[kind])});
 }
 assert.equal(b8.pickupHands({kind:'idle',dir:0,frame:0}),null);
 assert.equal(b8.pickupHands({kind:'gather',dir:0,frame:999}),null);
 const stale={...sockets,gather:sockets.gather.map(row=>row.slice(0,-1))};
 const staleB8=createDrifterB8({}, {manifest,sockets:stale});
 assert.equal(staleB8.hasPickupSockets('gather',0),false);
 assert.equal(staleB8.pickupHands({kind:'gather',dir:0,frame:0}),null);
});
