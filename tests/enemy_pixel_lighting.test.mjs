import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {createWorldLightFrame,updateWorldLightFrame} from '../src/env/world_lighting.js';
import {creatureSurface,shoreActors,spriteLight} from '../src/station/enemy_light.js';
import {rigPixelCapture,DRIFTER_RIG_PPM,RIG_PIXEL_LIMIT} from '../src/station/tide/rig_pixels.js';
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} vs ${b}`);
const makeRig=()=>{const group=new T.Group(),root=new T.Group(),bone=new T.Mesh(new T.BoxGeometry(1,2,1),creatureSurface(T));group.add(root);root.add(bone);bone.position.y=1;bone.updateMatrix();return {group,root,bone}};
const point=(m,x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(m);
function frame(body='sun',weather={}){
 return updateWorldLightFrame(createWorldLightFrame(),{sunDir:body==='sun'?[1,.7,0]:[1,-.7,0],moonDir:[-1,.6,0],moonPhase:.5,daylight:body==='sun'?1:0,activeBody:body},weather,Math.PI)
}
test('Shore rigs share actual once-attenuated source, including canonical yaw, phase, storm and opposing cast',()=>{
 const {group,root,bone}=makeRig();
 group.position.set(12000,0,12000);
 const u={uLamps:{value:0},uCastStrength:{value:.5},uCast:{value:new T.Texture()},uLightPath:{value:new T.Vector2(1,0)}};
 const sync=shoreActors(T,group,{id:12,O:12000,props:[]},u),layer=group.children[1],copy=layer.children[0],v=bone.material.uniforms;
 const sun=frame('sun',{cloud:.65,rain:.3,flash:.5});
 sync({}, {},true,sun);
 assert.equal(v.direct.value,sun.key.direct);assert.equal(v.flash.value,.5);assert.equal(v.daylight.value,sun.skyDay);approx(v.sun.value.x,sun.key.dir.x);
 const p=point(copy.matrix,0,1,0);assert.ok(p.x>0);approx(p.y,.028);assert.equal(copy.geometry,bone.geometry);
 const moon=frame('moon');u.uLightPath.value.set(-1,0);
 sync({}, {},true,moon);
 assert.equal(v.moon.value,1);assert.equal(v.direct.value,moon.key.direct);assert.ok(point(copy.matrix,0,1,0).x<0);
 bone.position.x=2;bone.updateMatrix();sync({}, {},true,moon);
 assert.ok(point(copy.matrix,0,0,0).x>0);
 sync({}, {},false,moon);assert.equal(layer.visible,false);assert.equal(v.occlusionK.value,0);
 root.visible=false;sync({}, {},true,moon);assert.equal(layer.visible,false);
});
test('Rig-local pixel render retains camera depth and grid density, restores native meshes / renderer',()=>{
 const {group,root,bone}=makeRig();group.position.x=12000;
 const capture=rigPixelCapture(T,group,root);
 const cam=new T.OrthographicCamera(-5,5,5,-5,.1,100);
 cam.position.set(12000,3,10);cam.lookAt(12000,1,0);cam.updateMatrixWorld(true);
 let target=null,color=new T.Color(.1,.2,.3),alpha=.9,renders=0;
 const mock={autoClear:false,getRenderTarget:()=>target,getClearAlpha:()=>alpha,getClearColor:out=>out.copy(color),
 setRenderTarget:t=>target=t,setClearColor:(c,a)=>{color.set(c);alpha=a},render(scene,camera){
  renders++;scene.updateMatrixWorld(true);
  assert.ok(target.depthTexture);assert.equal(target.texture.magFilter,T.NearestFilter);
  assert.ok(target.viewport.z<=RIG_PIXEL_LIMIT&&target.viewport.w<=RIG_PIXEL_LIMIT);
  assert.equal(scene.children[0].geometry,bone.geometry);
  const u=new T.Vector3(12000,1,0).project(camera),v=new T.Vector3(12000,1,0).project(cam);
  approx(u.z,v.z);assert.equal(alpha,0);
 }};
 const before=capture.bounds(cam);
 assert.ok(before.h>50&&before.w>40);
 approx((before.right-before.left)/before.w,2/(10*DRIFTER_RIG_PPM));
 capture.render(mock,cam);assert.equal(renders,1);assert.equal(target,null);assert.equal(alpha,.9);assert.equal(mock.autoClear,false);
 assert.equal(bone.layers.test(cam.layers),false);assert.ok(capture.inspect());
 const proxy=group.children.at(-1);assert.ok(proxy.visible&&proxy.material.fragmentShader.includes('gl_FragDepth='));
 capture.restore();assert.ok(bone.layers.test(cam.layers));assert.equal(proxy.visible,false);
 root.position.x=1000;capture.render(mock,cam);assert.equal(renders,1);assert.equal(capture.inspect(),null);
 capture.dispose();
});
test('Sprite cast uses current animation texture; canonical opposite direction, no invisible-source or special cast',()=>{
 const mat=new T.MeshLambertMaterial({map:new T.Texture()}),mesh=new T.Mesh(new T.PlaneGeometry(2,3),mat);
 mesh.position.set(4,1.5,5);mesh.rotation.set(-.615,.78,0,'YXZ');
 const a={mesh,mat,w:2,h:3,x:4,z:5,sh:{visible:true,material:{opacity:.75}},kind:'infected_talk'};
 const sun=frame('sun');const ctx={actorFrame:{light:{castStr:1,shadowAng2:0},length:1,enabled:true,worldLight:sun},lights:[],map:2};
 spriteLight(T,a,ctx,0,true);mesh.updateMatrixWorld(true);
 const foot=point(a.portCast.matrixWorld,0,-1.5,0),head=point(a.portCast.matrixWorld,0,1.5,0);
 approx(foot.x,4);approx(foot.z,5);assert.ok(head.x>foot.x);
 mat.map=new T.Texture();ctx.actorFrame.worldLight=frame('moon');
 spriteLight(T,a,ctx,0,true);mesh.updateMatrixWorld(true);
 assert.equal(a.portCast.material.map,mat.map);assert.ok(point(a.portCast.matrixWorld,0,1.5,0).x<4);
 ctx.actorFrame.worldLight.key.direct=0;spriteLight(T,a,ctx,0,true);assert.equal(a.portCast.visible,false);
 for(const kind of ['noire','aquatic']){const other={...a,kind,portCast:null};spriteLight(T,other,ctx,0,true);assert.equal(other.portCast,null)}
 ctx.actorFrame.worldLight=sun;ctx.actorFrame.enabled=false;spriteLight(T,a,ctx,0,true);assert.equal(a.portCast.visible,false);
});

import {rigCastMask} from '../src/station/tide/rig_cast_mask.js';
test('Animated projected cast uses one opacity union and keeps original matrices intact',()=>{
 const group=new T.Group(),layer=new T.Group(),shadowMat=new T.MeshBasicMaterial({color:0x080d19,transparent:true,opacity:.42});
 group.add(layer);
 const geo=new T.BoxGeometry(2,2,2);
 for(let i=0;i<2;i++){
  const m=new T.Mesh(geo,shadowMat);m.matrixAutoUpdate=false;
  m.matrix.set(1,1,0,i*.25,0,0,0,.028,0,.3,1,0,0,0,0,1);layer.add(m);
 }
 const raw=layer.children.map(m=>m.matrix.clone()),capture=rigCastMask(T,group,layer,shadowMat);
 let target=null,alpha=.9,color=new T.Color(0x334455),renders=0;
 const mock={autoClear:false,getRenderTarget:()=>target,getClearAlpha:()=>alpha,getClearColor:out=>out.copy(color),
 setRenderTarget:t=>target=t,setClearColor:(c,a)=>{color.set(c);alpha=a},render(scene,camera){
  renders++;assert.ok(target&&!target.depthBuffer);assert.equal(target.texture.magFilter,T.LinearFilter);
  for(let i=0;i<scene.children.length;i++){const m=scene.children[i];assert.equal(m.geometry,geo);
   assert.equal(m.material.transparent,false);assert.equal(m.material.depthTest,false);assert.equal(m.material.color.getHex(),0xffffff);
   assert.ok(m.matrix.equals(raw[i]));}
 }};
 capture.render(mock);
 assert.equal(renders,1);assert.equal(target,null);assert.equal(alpha,.9);
 assert.equal(layer.visible,false);assert.equal(group.children.length,2);
 const plane=group.children.at(-1),grid=capture.inspect();assert.ok(grid&&grid.w>0&&grid.h>0);
 assert.equal(plane.visible,true);assert.equal(plane.material.opacity,.42);
 assert.equal(plane.material.depthWrite,false);assert.equal(plane.material.blendSrcAlpha,T.ZeroFactor);assert.equal(plane.material.blendDstAlpha,T.OneFactor);approx(plane.position.y,.028);
 for(let i=0;i<2;i++)assert.ok(layer.children[i].matrix.equals(raw[i]));
 capture.restore();assert.equal(plane.visible,false);layer.visible=true;
 layer.children[0].matrix.elements[12]+=1;raw[0].elements[12]+=1;capture.render(mock);assert.equal(renders,2);
});
