import T from '../lib/three-r187/bootstrap.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {recessExperimentWindows} from '../src/station/experiment_windows.js';
import {reflectedCameraState} from '../src/station/experiment_glass.js';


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

test('glass prepass clips the reflected yard, uses live lighting and falls back after failed capture', async ()=>{
 const {createExperimentGlass}=await import('../src/station/experiment_glass.js');
 const sc=new T.Scene(),glass=createExperimentGlass(T,sc,0);
 const obj=new T.Group(),pane=new T.Mesh(new T.PlaneGeometry(1,1));
 pane.userData={windowNormal:[1,0,0],windowPoint:[1,1,0],experimentGlass:true};
 obj.add(pane);glass.building(obj,[pane]);
 const ground=new T.Mesh(new T.PlaneGeometry(20,20),new T.ShaderMaterial({
   uniforms:{wet:{value:.8}},
   vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
 }));
 glass.sources(ground,[],[]);
 const camera=new T.OrthographicCamera(-5,5,3,-3,.1,100);
 camera.position.set(10,5,3);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 const hemi=new T.HemisphereLight(0x323944,0x161a25,.14),dl=new T.DirectionalLight(0xcdd9ed,.27);
 dl.position.set(-3,7,4);
 const lighting={hemi,dl};
 glass.update(1,{rain:.6,cloud:.8},null,new T.Color(0x414547),lighting);
 const priorClip=[new T.Plane(new T.Vector3(0,1,0),1)];
 const priorTarget={name:'target'};
 let active=priorTarget,face=4,mip=2,alpha=.75,clear=new T.Color(.2,.3,.4),fail=false,calls=0;
 const renderer={xr:{enabled:true},shadowMap:{autoUpdate:true},clippingPlanes:priorClip,localClippingEnabled:false,
   getRenderTarget:()=>active,getActiveCubeFace:()=>face,getActiveMipmapLevel:()=>mip,
   setRenderTarget:(v,f=0,m=0)=>{active=v;face=f;mip=m;},
   getClearAlpha:()=>alpha,getClearColor:v=>v.copy(clear),setClearColor:(v,a)=>{clear.set(v);alpha=a;},
   clear:()=>{},render:(scene,cam)=>{
     calls++;assert.notEqual(scene,sc);assert.equal(renderer.clippingPlanes.length,1);
     const clip=renderer.clippingPlanes[0];
     assert.ok(clip.distanceToPoint(new T.Vector3(2,1,0))>0);
     assert.ok(clip.distanceToPoint(new T.Vector3(0,1,0))<0);
     assert.ok(Math.abs(cam.position.x-(2-camera.position.x))<1e-8);
     let yard=false,observedHemi=false,observedSun=false;
     scene.traverse(o=>{
       if(o.isMesh&&o.material.uniforms?.wet){
         yard=true;assert.equal(o.material.clipping,true);
         assert.equal(o.material.uniforms.wet,ground.material.uniforms.wet);
         assert.match(o.material.vertexShader,/<clipping_planes_vertex>/);
         assert.match(o.material.fragmentShader,/<clipping_planes_fragment>/);
       }
       if(o.isHemisphereLight){observedHemi=true;assert.equal(o.intensity,hemi.intensity);assert.ok(o.color.equals(hemi.color));}
       if(o.isDirectionalLight){observedSun=true;assert.equal(o.intensity,dl.intensity);assert.ok(o.color.equals(dl.color));const a=o.position.clone().sub(o.target.position).normalize(),b=dl.position.clone().normalize();assert.ok(a.distanceTo(b)<1e-8);}
     });
     assert.ok(yard&&observedHemi&&observedSun);
     if(fail)throw new Error('mock glass capture failure');
   }};
 const assertRestored=()=>{
   assert.equal(active,priorTarget);assert.equal(face,4);assert.equal(mip,2);assert.equal(alpha,.75);
   assert.equal(renderer.clippingPlanes,priorClip);assert.equal(renderer.localClippingEnabled,false);
   assert.equal(renderer.xr.enabled,true);assert.equal(renderer.shadowMap.autoUpdate,true);
 };
 glass.render(renderer,camera);assert.equal(calls,1);assertRestored();
 const u=pane.material.uniforms;assert.equal(u.uGlassReady.value,1);assert.equal(ground.material.clipping,false);
 const oldVP=u.uGlassVP.value.clone();
 fail=true;camera.position.x+=3;camera.updateMatrixWorld();
 glass.update(9,{rain:.6,cloud:.8},null,new T.Color(0x414547),lighting);glass.render(renderer,camera);
 assert.equal(calls,2);assertRestored();assert.equal(u.uGlassReady.value,0);assert.ok(u.uGlassVP.value.equals(oldVP));
 fail=false;
 glass.update(15,{rain:.6,cloud:.8},null,new T.Color(0x414547),lighting);glass.render(renderer,camera);
 assert.equal(calls,3);assertRestored();assert.equal(u.uGlassReady.value,1);assert.ok(!u.uGlassVP.value.equals(oldVP));
});
