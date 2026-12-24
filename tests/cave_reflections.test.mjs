import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {CAVE_WATER_Y,caveMirrorBudget,cavePerspective,mirrorCaveCamera,cavePoolBounds,withCaveReflectionObjects,attachCaveMirrorMaterial,createCaveReflections} from '../src/station/cave_reflections.js';

test('mirror camera reflects position/direction across water and keeps real perspective projection even on ortho camera object',()=>{
 const camera=new T.OrthographicCamera(-10,10,5,-5,.1,100);
 camera.position.set(8,6,12);camera.lookAt(0,1,0);camera.updateMatrixWorld(true);
 const perspective=new T.PerspectiveCamera(64,16/9,.1,300);
 camera.projectionMatrix.copy(perspective.projectionMatrix);
 camera.projectionMatrixInverse.copy(perspective.projectionMatrixInverse);
 assert.equal(cavePerspective(camera),true);
 const mirror=mirrorCaveCamera(T,camera,CAVE_WATER_Y);
 assert.equal(mirror.isPerspectiveCamera,true);
 assert.ok(Math.abs(mirror.position.y-(2*CAVE_WATER_Y-camera.position.y))<1e-9);
 const a=camera.getWorldDirection(new T.Vector3()),b=mirror.getWorldDirection(new T.Vector3());
 assert.ok(Math.abs(a.y+b.y)<1e-8&&Math.abs(a.x-b.x)<1e-8&&Math.abs(a.z-b.z)<1e-8);
 assert.deepEqual(mirror.projectionMatrix.elements,camera.projectionMatrix.elements);
 const plane=new T.Vector3(0,CAVE_WATER_Y,0);
 const original=plane.clone().project(camera),reflected=plane.clone().project(mirror);
 // Reflection reverses horizontal handedness while points on the plane
 // project with the same vertical position, essential for UV lookup.
 assert.ok(Math.abs(original.x+reflected.x)<1e-8);
 assert.ok(Math.abs(original.y-reflected.y)<1e-8);
 camera.updateProjectionMatrix();assert.equal(cavePerspective(camera),false);
 assert.equal(mirrorCaveCamera(T,camera).isOrthographicCamera,true);
});
test('pool fan bounds isolate basins and quality budget never allocates more than one target',()=>{
 const points=[];
 for(const x of [0,25])for(let i=0;i<4;i++){
  const a=i*Math.PI/2,b=(i+1)*Math.PI/2;
  points.push(x,.013,0,x+Math.cos(a)*2,.013,Math.sin(a)*2,x+Math.cos(b)*2,.013,Math.sin(b)*2);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));const mesh=new T.Mesh(geo);
 const bounds=cavePoolBounds(T,mesh);
 assert.equal(bounds.length,2);assert.ok(bounds.every(s=>Math.abs(s.radius-2)<1e-6));
 assert.equal(caveMirrorBudget(0).enabled,false);assert.equal(caveMirrorBudget(1).width,384);
 assert.equal(caveMirrorBudget(2).width,640);assert.equal(caveMirrorBudget(1).interval,.34);assert.equal(caveMirrorBudget(2).interval,.18);
});
test('existing cave mask is applied after the planar surface contribution; reflection is not additive emission',()=>{
 const material=new T.MeshStandardMaterial();
 material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=caveVeil;\n#include <opaque_fragment>')};
 attachCaveMirrorMaterial(material,{uCaveMirrorReady:{value:0}});
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>'};
 material.onBeforeCompile(shader);
 assert.match(shader.vertexShader,/modelMatrix\*vec4\(position,1\.\)/);
 assert.match(shader.fragmentShader,/texture2D\(uCaveMirror/);
 assert.match(shader.fragmentShader,/outgoingLight=mix\(outgoingLight,reflected/);
 assert.ok(shader.fragmentShader.indexOf('outgoingLight=mix')<shader.fragmentShader.indexOf('outgoingLight*=caveVeil'));
 assert.equal(shader.uniforms.uCaveMirrorReady.value,0);
});
test('capture hides pools, unrelated world and haze, preserving room surfaces and restoring on exception',()=>{
 const scene=new T.Scene(),room=new T.Group(),other=new T.Mesh(),pools=new T.Mesh(),rock=new T.Mesh(),haze=new T.Mesh(),shaft=new T.Mesh(),actor=new T.Mesh(),light=new T.PointLight();
 scene.add(room,other,actor,light);room.add(pools,rock,haze,shaft);
 haze.name='low cavern moisture haze';shaft.name='skylight dust volume';
 assert.throws(()=>withCaveReflectionObjects(scene,room,pools,[actor],()=>{
  assert.equal(pools.visible,false);assert.equal(other.visible,false);assert.equal(haze.visible,false);
  assert.ok(room.visible&&rock.visible&&shaft.visible&&actor.visible&&light.visible);
  throw Error('render fail');
 }),/render fail/);
 assert.ok([pools,other,haze,actor,shaft,rock].every(o=>o.visible));
});
function rendererStub(scene,room,pool){
 const clear=new T.Color(.1,.2,.3),prior={id:'main'},viewport=new T.Vector4(1,2,320,180),scissor=new T.Vector4(3,4,100,100);
 return {current:prior,prior,face:3,mip:2,clear,alpha:.43,clippingPlanes:[{}],localClippingEnabled:false,autoClear:false,xr:{enabled:true},shadowMap:{autoUpdate:true,needsUpdate:true},calls:0,
  getRenderTarget(){return this.current;},getActiveCubeFace(){return this.face;},getActiveMipmapLevel(){return this.mip;},
  setRenderTarget(target,face=0,mip=0){this.current=target;this.face=face;this.mip=mip;},
  getClearColor(o){return o.copy(clear);},getClearAlpha(){return this.alpha;},setClearColor(c,a){clear.set(c);this.alpha=a;},
  getViewport(o){return o.copy(viewport);},getScissor(o){return o.copy(scissor);},getScissorTest(){return false;},
  getContext(){return {isContextLost:()=>false};},clear(){},
  render(s,c){this.calls++;assert.equal(s,scene);assert.equal(pool.visible,false);assert.equal(room.visible,true);
   assert.equal(this.xr.enabled,false);assert.equal(this.shadowMap.autoUpdate,false);
   assert.ok(c.position.y<CAVE_WATER_Y);assert.ok(this.clippingPlanes[0].normal.y>0);
   if(this.onDraw)this.onDraw();
  }
 };
}
test('one shared capture is throttled, never recursive, and restores renderer state on success/failure',()=>{
 const scene=new T.Scene(),room=new T.Group(),pool=new T.Mesh(new T.PlaneGeometry(4,4).rotateX(-Math.PI/2).translate(0,CAVE_WATER_Y,0),new T.MeshStandardMaterial());
 scene.add(room);room.add(pool);
 const camera=new T.PerspectiveCamera(60,16/9,.1,150);camera.position.set(0,6,7);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 const renderer=rendererStub(scene,room,pool),planes=renderer.clippingPlanes;
 const mirror=createCaveReflections(T,{room,pools:pool});
 renderer.onDraw=()=>{assert.equal(mirror.capture(renderer,scene,camera,{time:5.0,quality:2}),false);};
 assert.equal(mirror.capture(renderer,scene,camera,{time:1,quality:1}),true);
 assert.equal(mirror.ready,true);assert.equal(mirror.captures,1);
 assert.equal(mirror.capture(renderer,scene,camera,{time:1.05,quality:1}),false);
 assert.equal(renderer.calls,1);assert.equal(pool.visible,true);
 assert.equal(renderer.current,renderer.prior);assert.equal(renderer.face,3);assert.equal(renderer.mip,2);
 assert.equal(renderer.alpha,.43);assert.equal(renderer.xr.enabled,true);assert.equal(renderer.shadowMap.autoUpdate,true);
 assert.equal(renderer.shadowMap.needsUpdate,true);assert.equal(renderer.clippingPlanes,planes);assert.equal(renderer.localClippingEnabled,false);
 renderer.onDraw=()=>{throw Error('GPU lost frame');};
 assert.equal(mirror.capture(renderer,scene,camera,{time:1.4,quality:1}),false);
 assert.equal(mirror.ready,false);assert.equal(pool.visible,true);assert.equal(renderer.current,renderer.prior);
 assert.equal(mirror.capture(renderer,scene,camera,{time:1.5,quality:0}),false);assert.equal(renderer.calls,2);
 mirror.dispose();
});
