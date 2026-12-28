import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {buildArrivalSet,checkpointPose,withArrivalSet} from '../src/station/arrival_set.js';
import {META} from '../src/station/meta.js';
import {arrivalFrame,descentPose,flight,T_POV_START,T_POV_END,T_LAND,T_END} from '../src/station/story/intro.js';
const text=fs.readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
const defs=Function('return '+text.match(/const BLD=(\{[^]*?\n\});/)[1])();
function fixture(){
  const buildings=structuredClone(defs),sources=[];
  for(const b of Object.values(buildings)){const {w,h}=META['bld_'+b.k];b.s=new T.Sprite(new T.SpriteMaterial({map:new T.Texture({width:w,height:h})}));b.s.position.set(b.x,0,b.z);sources.push(b.s);}
  const gmat=new T.MeshStandardMaterial({map:new T.Texture({width:128,height:128}),depthWrite:false,depthTest:false});
  const sharedUniform={value:1};
  gmat.onBeforeCompile=s=>{s.uniforms.weather=sharedUniform};gmat.customProgramCacheKey=()=> 'wet_source';
  const ground=new T.Mesh(new T.PlaneGeometry(98,98).rotateX(-Math.PI/2),gmat);
  const outerGround=new T.Mesh(new T.PlaneGeometry(420,420).rotateX(-Math.PI/2),gmat);outerGround.position.y=-.05;
  const sourceFence=new T.Mesh(new T.BoxGeometry(1,3,.05),new T.MeshBasicMaterial({map:new T.Texture({width:32,height:32}),transparent:true,depthWrite:false}));sourceFence.position.set(3,0,12.8);sourceFence.userData={key:'fence_p28',x:3,z:12.8};sourceFence.material.onBeforeCompile=s=>{s.uniforms.fade={value:.2}};
  const prop=(key,x,z,h,w=h)=>{const mat=new T.SpriteMaterial({map:new T.Texture({width:128,height:128})});const s=new T.Sprite(mat);s.userData={key,x,z,h,w,ax:.48,c:.03,mat};s.position.set(x,0,z);return s};
  const scenery=[sourceFence,prop('fol_banyan_tree',5,-36,12),prop('fol_sapling',-19,15,5),prop('fol_dense_bush',-3,22,2),prop('rok_28',9,-25,3),prop('street_lamp',-2.4,-7.2,4.3),prop('bench_wood_se',-2.1,2.2,2.15),prop('barrel_metal_rust',-24.4,-5.9,1.1)];
  const depot=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());depot.position.set(buildings.depot.x,0,buildings.depot.z);
  const cottage=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());cottage.position.set(buildings.cottage.x,0,buildings.cottage.z);cottage.visible=false;
  return {T,buildings,ground,outerGround,scenery,depot,cottage,sourceFence,sharedUniform,sources};
}
test('opening uses exact runtime wet ground geometry, transform, map and live shader hook',()=>{
  const f=fixture(),s=buildArrivalSet(f);
  const ground=s.group.getObjectByName('actual station ground'),outer=s.group.getObjectByName('actual station outer ground');
  assert.equal(ground.geometry,f.ground.geometry);assert.equal(ground.material.map,f.ground.material.map);
  assert.notEqual(ground.material,f.ground.material);assert.equal(ground.material.onBeforeCompile,f.ground.material.onBeforeCompile);
  const shader={uniforms:{}};ground.material.onBeforeCompile(shader);assert.equal(shader.uniforms.weather,f.sharedUniform);
  assert.equal(ground.material.depthWrite,true);assert.equal(f.ground.material.depthWrite,false);assert.equal(outer.geometry,f.outerGround.geometry);
  assert.equal(outer.position.y,f.outerGround.position.y);s.dispose();
});
test('all four painted shells use own live gameplay atlas at source position; original models shared safely',()=>{
  const f=fixture(),s=buildArrivalSet(f);
  for(const id of ['station','shed','wtch','ruin']){
    const m=s.group.getObjectByName('Painted arrival '+id),b=f.buildings[id];
    assert.ok(m?.isMesh,id);assert.equal(m.material.map,b.s.material.map);
    assert.equal(m.material.color,b.s.material.color);assert.deepEqual(m.position.toArray(),[b.x,0,b.z]);
    const uv=m.geometry.attributes.uv.array;
    for(const a of uv)assert.ok(Number.isFinite(a)&&a>=0&&a<=1,id+' UV');
    m.geometry.computeBoundingBox();assert.ok(m.geometry.boundingBox.max.y>2,id+' real height');
  }
  const depot=s.group.getObjectByName('maintenance depot model'),cottage=s.group.getObjectByName('cottage physical shell');
  assert.equal(depot.geometry,f.depot.geometry);assert.equal(cottage.geometry,f.cottage.geometry);
  assert.equal(cottage.visible,true);assert.equal(f.cottage.visible,false);s.dispose();
});
test('native fence, placed greenery, rocks and yard props are carried into POV, not invented scatter',()=>{
  const f=fixture(),s=buildArrivalSet(f),panel=s.group.getObjectByName('arrival fence_p28');
  assert.equal(panel.geometry,f.sourceFence.geometry);assert.equal(panel.material.map,f.sourceFence.material.map);assert.equal(panel.material.opacity,1);
  assert.deepEqual(panel.position.toArray(),f.sourceFence.position.toArray());assert.notEqual(panel.material,f.sourceFence.material);
  assert.equal(s.stats.trees,2);assert.equal(s.stats.foliage,1);assert.equal(s.stats.rocks,1);assert.equal(s.stats.props,3);assert.equal(s.stats.fences,1);
  let k=0;for(const m of s.group.children){if(!m.isInstancedMesh)continue;k+=m.count;for(const x of m.instanceMatrix.array)assert.ok(Number.isFinite(x));}
  assert.equal(k,s.stats.instances);s.dispose();
});
test('render exception and normal return restore stage and original scene every time',()=>{
  const f=fixture(),s=buildArrivalSet(f),scene=new T.Scene(),keep=new T.Group(),light=new T.PointLight(),hidden=new T.Group();
  hidden.visible=false;scene.add(s.group,f.ground,keep,light,hidden);
  assert.throws(()=>s.render(scene,[keep],()=>{assert.equal(s.group.visible,true);assert.equal(f.ground.visible,false);assert.equal(keep.visible,true);assert.equal(light.visible,true);throw Error('draw')}));
  assert.equal(s.group.visible,false);assert.equal(f.ground.visible,true);assert.equal(hidden.visible,false);
  assert.equal(s.render(scene,[keep],()=>42),42);assert.equal(s.group.visible,false);assert.equal(f.ground.visible,true);s.dispose();
});
test('dispose cannot release shared source texture, geometry or material',()=>{
  const f=fixture(),s=buildArrivalSet(f);let original=0,candidate=0;
  for(const o of [f.ground.geometry,f.ground.material,f.ground.material.map,f.sourceFence.geometry,f.sourceFence.material.map,f.depot.geometry,f.cottage.material,...f.sources.map(o=>o.material.map)])o.addEventListener('dispose',()=>original++);
  s.group.getObjectByName('Painted arrival shed').geometry.addEventListener('dispose',()=>candidate++);
  s.dispose();assert.equal(original,0);assert.equal(candidate,1);assert.equal(s.group.children.length,0);
});
test('first person timing, shared feet trajectory, no early landing, reduced-motion skip',()=>{
  const d={x:-6.5,z:13.5},st=defs.station;
  assert.equal(arrivalFrame(T_POV_START-.001,d,st).perspective,false);
  assert.equal(arrivalFrame(T_POV_START+.01,d,st).perspective,true);
  assert.equal(arrivalFrame(T_POV_END,d,st).perspective,false);
  assert.equal(arrivalFrame(T_POV_START+.1,d,st,true).perspective,false);
  assert.ok(descentPose(T_LAND-.1,d).y>0);assert.equal(descentPose(T_LAND,d).y,0);assert.equal(T_END,64.2);
  assert.ok(flight(T_POV_START).y>8);
});
