import T from '../lib/three-r187/bootstrap.js';
import {buildGableGeometry} from '../src/station/city_modular.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createObjectShadows,registerShadowCaster} from '../src/env/object_shadows.js';

function setup(world){
  const pass=createObjectShadows(T,world), cam=new T.OrthographicCamera();
  const P={x:0,z:0}, light={dir:new T.Vector3(.6,.8,0),castStr:.8};
  const calls=[], initial={};
  const renderer={
    capabilities:{isWebGL2:true},target:initial,
    getRenderTarget(){return this.target;},
    setRenderTarget(rt){this.target=rt;},
    render(scene){
      scene.updateMatrixWorld();
      calls.push(scene.children.filter(m=>m.visible).map(m=>({
        matrix:m.matrixWorld.clone(), map:m.material.map, instanced:m.isInstancedMesh, count:m.count, instanceMatrix:m.instanceMatrix
      })));
    }
  };
  const sprites=[];
  function frame(map=1,on=true){
    calls.length=0;
    pass.update(renderer,cam,P,0,map,sprites,null,light,on);
    assert.equal(renderer.target,initial);
    return calls;
  }
  return {pass,cam,P,light,renderer,sprites,frame};
}

test('billboard depth retains the art anchor, cutout and cache invalidation',()=>{
  const {cam,P,light,sprites,frame}=setup();
  const map=new T.Texture(), s=new T.Sprite(new T.SpriteMaterial({map}));
  s.userData={key:'fol_tree',h:6}; s.scale.set(4,6,1); s.center.set(.25,0);
  sprites.push(s);
  const [card]=frame()[0];
  assert.equal(card.map,map);
  assert.deepEqual(card.matrix.elements.slice(12,15),[1,3,0]);
  assert.equal(frame().length,1);
  P.x=6;
  assert.equal(frame().length,2);
  cam.rotateY(.3);
  assert.equal(frame().length,2);
  light.dir.x*=-1;
  assert.equal(frame().length,2);
  assert.equal(frame(2).length,2);
  assert.equal(s.material.stencilWrite,false);
});

test('perspective caster descriptors with two-component scale produce finite matrices',()=>{
  const {sprites,frame}=setup();
  sprites.push({visible:true,position:{x:2,y:0,z:3},scale:{x:3,y:6},
    material:{map:new T.Texture()},userData:{key:'tree',h:6}});
  assert.ok(frame()[0][0].matrix.elements.every(Number.isFinite));
});

test('wrapped meshes can cast through a detached local proxy and release on unload',()=>{
  const {frame}=setup(), root=new T.Group(), owner=new T.Group(), proxy=new T.Mesh(new T.BoxGeometry());
  root.add(owner); root.position.x=10; owner.position.y=2; proxy.position.z=3;
  const release=registerShadowCaster(owner,{proxy});
  try {
    assert.deepEqual(frame().at(-1)[0].matrix.elements.slice(12,15),[10,2,3]);
    owner.position.y=4;
    assert.equal(frame().at(-1)[0].matrix.elements[13],4);
    root.visible=false;
    assert.equal(frame().at(-1).length,0);
    assert.equal(proxy.parent,null);
  } finally { release(); }
  assert.equal(frame().at(-1).length,0);
});

test('disabled settings, unsupported renderers and key handover skip both passes',()=>{
  const {pass,renderer,light,frame}=setup();
  frame();
  assert.ok(pass.uniforms.uObjectShade.value>0);
  assert.equal(frame(1,false).length,0);
  assert.equal(pass.uniforms.uObjectShade.value,0);
  renderer.capabilities.isWebGL2=false;
  assert.equal(frame().length,0);
  renderer.capabilities.isWebGL2=true;
  light.castStr=0;
  assert.equal(frame().length,0);
});

test('static geometry reads its shader cutout, invalidates on removal and skips hidden maps',()=>{
  const {frame}=setup();
  const map=new T.Texture(), group=new T.Group();
  const card=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({uniforms:{map:{value:map}}}));
  group.add(card);
  const release=registerShadowCaster(card,{dynamic:false});
  try {
    assert.equal(frame()[0][0].map,map);
    assert.equal(frame().length,1);
    group.visible=false;
    assert.equal(frame(4)[0].length,0);
    group.visible=true;
    assert.equal(frame(5)[0].length,1);
  } finally { release(); }
  assert.equal(frame(5)[0].length,0);
});

test('an offscreen sprite may shade the scene but hidden artwork cannot',()=>{
  const {sprites,frame}=setup();
  const tree=new T.Sprite(new T.SpriteMaterial({map:new T.Texture()}));
  tree.userData={key:'fol_tree',h:10};
  tree.visible=false;
  sprites.push(tree);
  assert.equal(frame()[0].length,1);
  tree.userData.hide=true;
  assert.equal(frame(2)[0].length,0);
});

for(const geometry of [new T.BoxGeometry(),buildGableGeometry(T)]) test('modular caster preserves painted faces for '+geometry.type,()=>{
  const scene=new T.Scene();
  const faces=Array.from({length:6},()=>new T.MeshLambertMaterial());
  const box=new T.Mesh(geometry,faces);
  box.userData.modularType='warehouse';
  box.scale.set(6,8,5);
  scene.add(box);
  const distant=box.clone();
  distant.userData={modularType:"warehouse",wx:200,wz:30,a:6,b:5};
  distant.position.set(200,4,30);
  scene.add(distant);
  const {frame}=setup(scene);
  const depth=frame(2)[0];
  assert.equal(depth.length,1);
  assert.equal(depth[0].matrix.elements[5],8);
  assert.equal(box.material,faces);
  box.visible=false;
  assert.equal(frame(1)[0].length,0);
});

test('city ground gets independent stronger directional receiver while softening in rain; resets on travel',()=>{
  const {pass,cam,P,light,renderer,sprites}=setup();
  pass.update(renderer,cam,P,0,2,sprites,null,light,true,{rain:0,cloud:.1,groundReceiver:'streamed-flat'});
  const dry=pass.uniforms.uGroundShadowSoft.value;
  assert.ok(pass.uniforms.uFlatGroundShade.value>pass.uniforms.uObjectShade.value);
  pass.update(renderer,cam,P,0,2,sprites,null,light,true,{rain:.8,cloud:.8,groundReceiver:'streamed-flat'});
  assert.ok(pass.uniforms.uGroundShadowSoft.value>dry);
  pass.update(renderer,cam,P,0,0,sprites,null,light,true);
  assert.equal(pass.uniforms.uFlatGroundShade.value,0);
  pass.update(renderer,cam,P,0,2,sprites,null,light,false);
  assert.equal(pass.uniforms.uFlatGroundShade.value,0);
});

test('world-aligned city street lamp projects actual oriented alpha geometry, not a unit billboard',()=>{
 const {sprites,frame}=setup();
 const map=new T.Texture(),geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,6,0, 2,6,0],3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,1,1,1],2));
 const pole=new T.Mesh(geometry,new T.MeshBasicMaterial({map,alphaTest:.4}));
 pole.position.set(6,0,3);pole.rotation.y=Math.PI/2;
 pole.userData={key:'city_p59',h:6,w:2,worldAlignedShadow:true,groundShadowWeight:1};sprites.push(pole);
 const [actual]=frame(2)[0];
 assert.equal(actual.map,map);
 pole.updateMatrixWorld();
 assert.deepEqual(actual.matrix.elements,pole.matrixWorld.elements);
});

import {tagStaticShadow,tagBatchShadow} from '../src/env/shadow_casters.js';
test('a static root registered after loading is discovered without moving map and hidden roots do not cast',()=>{
 const scene=new T.Scene(),{frame}=setup(scene);assert.equal(frame(0)[0].length,0);
 const group=new T.Group(),box=new T.Mesh(new T.BoxGeometry());group.add(box);scene.add(group);
 tagStaticShadow(group,{solid:true});assert.equal(frame(0)[0].length,1);
 group.visible=false;assert.equal(frame(1)[0].length,0);
 group.visible=true;assert.equal(frame(0)[0].length,1);
});

test('registered bounded instance crowns reuse the actual alpha and transforms and vanish on map changes',()=>{
 const scene=new T.Scene(),{frame,P}=setup(scene);
 const parent=new T.Group();parent.position.x=100;scene.add(parent);
 const m=new T.InstancedMesh(new T.PlaneGeometry(3,4),new T.MeshBasicMaterial({map:new T.Texture()}),2);
 m.setMatrixAt(0,new T.Matrix4().makeTranslation(-95,8,0));
 m.setMatrixAt(1,new T.Matrix4().makeTranslation(-91,7,3));
 parent.add(m);tagBatchShadow(m);
 const [a]=frame()[0];assert.equal(a.instanced,true);assert.equal(a.count,2);
 assert.equal(a.instanceMatrix,m.instanceMatrix);assert.equal(a.map,m.material.map);
 assert.equal(a.matrix.elements[12],100);
 P.x=200;assert.equal(frame()[0].length,0);
 P.x=0;assert.equal(frame()[0].length,1);
 parent.visible=false;assert.equal(frame(2)[0].length,0);
});

test('relief batches compact only shape instances touching the light frustum without mutating the visible batch',()=>{
 const scene=new T.Scene(),{frame,light}=setup(scene);
 const m=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:new T.Texture()}),3);
 m.setMatrixAt(0,new T.Matrix4().makeTranslation(0,2,0));
 m.setMatrixAt(1,new T.Matrix4().makeTranslation(170,2,170));
 m.setMatrixAt(2,new T.Matrix4().makeTranslation(-170,2,-170));
 m.userData.shadowRelief=new T.BoxGeometry(2,4,2);m.userData.shadowRelief.computeBoundingSphere();
 const original=m.instanceMatrix;scene.add(m);tagBatchShadow(m);
 const [a]=frame()[0];assert.equal(a.count,1);assert.notEqual(a.instanceMatrix,original);
 assert.equal(a.map,null);assert.equal(m.count,3);assert.equal(m.instanceMatrix,original);
 light.dir.set(-.4,.8,.4).normalize();const [next]=frame()[0];
 assert.equal(next.instanceMatrix,a.instanceMatrix);assert.equal(next.count,1);
});
