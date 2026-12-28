import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createAvatarOcclusion} from '../src/station/avatar_occlusion.js';

function fixture(){
 const target={depthBuffer:true},camera=new T.PerspectiveCamera(),
  map=new T.DataTexture(new Uint8Array(4*8*16),8,16);
 map.offset.set(.1,.2);map.repeat.set(.5,.5);
 const material=new T.MeshBasicMaterial({map,alphaTest:.45,depthWrite:true});
 const actor=new T.Mesh(new T.PlaneGeometry(1,2),material);
 const world=new T.Scene(),group=new T.Group();
 world.add(group);group.add(actor);group.position.x=7;actor.position.set(2,3,4);actor.rotation.y=.35;actor.scale.set(1.2,.9,1);world.updateMatrixWorld(true);
 const renderer={autoClear:true,target,getRenderTarget(){return this.target;},calls:[],
  render(scene,camera){assert.equal(this.autoClear,false);scene.updateMatrixWorld(true);this.calls.push({scene,camera});}};
 return {target,camera,map,material,world,actor,group,renderer,pass:createAvatarOcclusion(T)};
}
test('occluded pass copies actual world-space sprite and atlas sampling, draws only greater-depth pixels and never writes depth/stencil',()=>{
 const f=fixture(),{pass,renderer,camera,actor,target,map,world}=f;
 const before=actor.matrixWorld.clone();
 assert.equal(pass.render(renderer,camera,actor,target),true);
 assert.equal(renderer.autoClear,true);
 const scene=renderer.calls[0].scene,sprite=scene.children[0],m=sprite.material;
 assert.notEqual(scene,world);assert.equal(m.depthFunc,T.GreaterDepth);
 assert.equal(m.depthTest,true);assert.equal(m.depthWrite,false);assert.equal(m.stencilWrite,false);
 assert.equal(m.polygonOffset,true);assert.ok(m.polygonOffsetUnits<0);
 assert.equal(sprite.geometry,actor.geometry);assert.ok(sprite.matrixWorld.equals(before));
 assert.equal(m.uniforms.spriteMap.value,map);assert.ok(m.uniforms.spriteUV.value.equals(map.matrix));
 assert.deepEqual(m.uniforms.texel.value.toArray(),[1/8,1/16]);assert.equal(m.uniforms.cutoff.value,.45);
 assert.equal(actor.material,f.material);assert.equal(actor.parent,f.group);assert.ok(actor.matrixWorld.equals(before));
});
test('rejects disabled/hidden actor, wrong or depthless target, incompatible material, or disposed pass',()=>{
 const {pass,renderer,camera,actor,target,group}=fixture();
 assert.equal(pass.render(renderer,camera,actor,target,false),false);
 actor.visible=false;assert.equal(pass.render(renderer,camera,actor,target),false);actor.visible=true;
 group.visible=false;assert.equal(pass.render(renderer,camera,actor,target),false);group.visible=true;
 assert.equal(pass.render(renderer,camera,actor,{}),false);
 target.depthBuffer=false;assert.equal(pass.render(renderer,camera,actor,target),false);target.depthBuffer=true;
 renderer.capabilities={reversedDepthBuffer:true};assert.equal(pass.render(renderer,camera,actor,target),false);
 renderer.capabilities={logarithmicDepthBuffer:true};assert.equal(pass.render(renderer,camera,actor,target),false);renderer.capabilities={};
 renderer.target=null;assert.equal(pass.render(renderer,camera,actor,target),false);renderer.target=target;
 actor.material.alphaTest=0;assert.equal(pass.render(renderer,camera,actor,target),false);
 actor.material.alphaTest=.5;
 actor.layers.disable(0);assert.equal(pass.render(renderer,camera,actor,target),false);actor.layers.enable(0);
 pass.dispose();assert.equal(pass.render(renderer,camera,actor,target),false);assert.equal(renderer.calls.length,0);
});
test('restores renderer autoclear even on error and never disposes shared gameplay resources',()=>{
 const {pass,renderer,camera,actor,target,map}=fixture();
 let disposed=0;[map,actor.geometry,actor.material].forEach(o=>o.addEventListener('dispose',()=>disposed++));
 renderer.render=()=>{throw Error('context failed');};
 renderer.autoClear=true;
 assert.throws(()=>pass.render(renderer,camera,actor,target),/context failed/);assert.equal(renderer.autoClear,true);
 renderer.autoClear=false;
 assert.throws(()=>pass.render(renderer,camera,actor,target),/context failed/);assert.equal(renderer.autoClear,false);
 pass.dispose();pass.dispose();assert.equal(disposed,0);
});
