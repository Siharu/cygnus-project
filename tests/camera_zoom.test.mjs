import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {clampWorldZoom,worldZoomForView,worldZoomFocus,worldZoomCompose,updateOrthographicZoom} from '../src/station/camera_zoom.js';
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('world camera default and scope preserve normal, perspective and cinematic compositions',()=>{
 assert.equal(clampWorldZoom(undefined),1);
 assert.equal(worldZoomForView(1.4),1.4);
 assert.equal(worldZoomForView(1.4,{perspective:true}),1);
 assert.equal(worldZoomForView(1.4,{cinematic:true}),1);
 assert.equal(worldZoomCompose(1,{meeting:2}),2);
 assert.equal(worldZoomCompose(1.5,{meeting:2}),2);
 assert.equal(worldZoomCompose(1.5,{meeting:1.2}),1.5);
 eq(worldZoomCompose(1.5,{caveReveal:1}),.52);
 eq(worldZoomCompose(1.5,{caveReveal:1,portrait:true}),.72);
});
test('fixed room target remains identical at 100% and centers the player at 150%',()=>{
 const p={x:102,z:20};
 assert.deepEqual(worldZoomFocus(87,12,p,1),{x:87,z:12,weight:0});
 assert.deepEqual(worldZoomFocus(87,12,p,1.5),{x:102,z:20,weight:1});
 assert.deepEqual(worldZoomFocus(87,12,p,1.25),{x:94.5,z:16,weight:.5});
});
test('actual Three orthographic projection magnifies objects and markers through landscape/portrait resize',()=>{
 const c=new T.OrthographicCamera(-15,15,15,-15,.1,400);
 const center=new T.Vector3(100,1,20);
 c.position.set(122,23,42);c.lookAt(center);c.updateMatrixWorld(true);
 const spot=new T.Vector3(104,2,20);
 for(const aspect of [16/9,9/16,2.2]){
   c.left=-15*aspect;c.right=15*aspect;c.top=15;c.bottom=-15;updateOrthographicZoom(c,1);c.updateProjectionMatrix();
   const old=spot.clone().project(c);
   assert.ok(updateOrthographicZoom(c,1.5));
   const raised=spot.clone().project(c),same=center.clone().project(c);
   eq(raised.x,old.x*1.5);eq(raised.y,old.y*1.5);
   eq(same.x,0);eq(same.y,0);
   assert.equal(updateOrthographicZoom(c,1.5),false);
   const actual=raised.clone().unproject(c);
   eq(actual.x,spot.x);eq(actual.y,spot.y);eq(actual.z,spot.z);
 }
});
