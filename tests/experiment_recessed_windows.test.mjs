import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {recessExperimentWindows} from '../src/station/experiment_windows.js';
import {reflectedCameraState} from '../src/station/experiment_glass.js';
const T=createRequire(import.meta.url)('../lib/three.min.js');

test('actual window planes sit behind the exterior wall with sheltered door panes',()=>{
 for(const [key,w,d,material,count] of [['command_post',10,8,'paint_807261',18],['mess_hut',6,6,'paint_946944',12]]){
   const obj=new T.Group();
   const body=new T.BoxGeometry(w,2.92,d).translate(0,1.74,0);
   const mat=new T.MeshStandardMaterial();mat.name=material;
   obj.add(new T.Mesh(body,mat));
   // The source kit has two opaque door slabs in front of the wall.
   const trim=new T.MeshStandardMaterial();trim.name=key==='mess_hut'?'paint_694938':'paint_565f46';
   const oldDoor=new T.BoxGeometry(.89,2.1,.048).translate(.5,1.34,d/2+.189);
   obj.add(new T.Mesh(oldDoor,trim));
   const panes=recessExperimentWindows(T,obj,key);
   assert.equal(panes.length,count);
   assert.equal(panes.filter(p=>p.userData.sheltered).length,1);
   for(const p of panes){
     const n=new T.Vector3(...p.userData.windowNormal),point=new T.Vector3(...p.userData.windowPoint);
     const wall=Math.abs(n.x)>.5?w/2:d/2;
     assert.ok(point.dot(n)<wall-.17);
     assert.ok(p.userData.experimentGlass);
     assert.ok(p.geometry.attributes.uv);
   }
   // Ray through an actual side opening, offset from the center mullion.
   obj.updateMatrixWorld(true);
   const pane=panes.find(p=>p.userData.windowNormal[0]===1);
   const n=new T.Vector3(...pane.userData.windowNormal),p=new T.Vector3(...pane.userData.windowPoint);
   p.y+=.22;p.z+=.23;
   const ray=new T.Raycaster(p.clone().addScaledVector(n,1),n.clone().negate());
   const hits=ray.intersectObject(obj,true);
   assert.ok(hits.length);
   assert.equal(hits[0].object,pane,'opening must not be covered by an opaque wall surface');
   const sheltered=panes.find(p=>p.userData.sheltered);
   const doorPoint=new T.Vector3(...sheltered.userData.windowPoint);doorPoint.x=.27;doorPoint.y=1.84;
   const doorRay=new T.Raycaster(doorPoint.clone().add(new T.Vector3(0,0,1)),new T.Vector3(0,0,-1));
   const doorHits=doorRay.intersectObject(obj,true);
   assert.equal(doorHits[0]?.object,sheltered,'old projecting door slab must not cover the sheltered inset glass');
 }
});
test('mirror camera reflects its position and orientation about the recessed plane',()=>{
 const cam=new T.OrthographicCamera(-5,5,3,-3,.1,100);
 cam.position.set(10,5,3);cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
 const normal=new T.Vector3(1,0,0),point=new T.Vector3(4.82,2,0);
 const r=reflectedCameraState(T,cam,point,normal);
 assert.ok(Math.abs(r.position.x-(2*point.x-cam.position.x))<1e-8);
 assert.equal(r.position.y,cam.position.y);
 assert.equal(r.position.z,cam.position.z);
 const dir=cam.getWorldDirection(new T.Vector3());
 assert.ok(Math.abs(r.direction.x+dir.x)<1e-8);
 assert.ok(Math.abs(r.direction.y-dir.y)<1e-8);
 assert.ok(Math.abs(r.direction.z-dir.z)<1e-8);
});
