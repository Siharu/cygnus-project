import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { moveLeaf, createLeafLitter } from '../src/env/leaf_litter.js';
import { addSway } from '../src/station/wind.js';

const T = createRequire(import.meta.url)('../lib/three.min.js');
const context = () => ({
  map: 1, P: {x:0,z:0}, spr: [],
  env: {wind:{dirx:1,dirz:0},wx:{wet:0,rain:0,storm:1}}
});
const leaf = () => ({x:.2,z:0,y:.07,vx:0,vy:-1,vz:0,life:32,phase:0,state:'air'});

test('dry leaves get kicked up, soaked leaves stay until dry', () => {
  const ctx=context(), p=leaf();
  moveLeaf(p,.02,0,ctx,1,false);
  assert.equal(p.state,'rest');
  ctx.env.wx.wet=.9;
  moveLeaf(p,.02,0,ctx,4,true);
  assert.equal(p.state,'rest');
  ctx.env.wx.wet=.1;
  moveLeaf(p,.02,0,ctx,1,true);
  assert.equal(p.state,'air');
  assert.ok(p.vy>0);
});

test('footprints catch litter at wall and rock edges, sheltering it from wind', () => {
  for(const obstacle of [{sol:[{x:0,z:0,rx:.24,rz:1}]},{circ:[{x:0,z:0,r:.24}]}]){
    const ctx={...context(),...obstacle}, p=leaf();
    moveLeaf(p,.02,0,ctx,3,false);
    assert.equal(p.state,'caught');
    assert.ok(p.x>.24);
    moveLeaf(p,.02,.42,ctx,4,false);
    assert.equal(p.state,'caught');
  }
});

test('river follows the moving centerline and does not pick up litter on bridge decks',()=>{
  const ctx=context(), p=leaf();
  ctx.zone={habitat:{river:{ox:0,zc:x=>x*.2,hw:()=>2}}};
  moveLeaf(p,.02,0,ctx,1,false);
  assert.equal(p.state,'float');
  moveLeaf(p,.5,0,ctx,1,false);
  assert.ok(p.x>.5 && p.z>0);
  ctx.zone.elev=()=>.3;
  const deck=leaf();
  moveLeaf(deck,.02,0,ctx,1,false);
  assert.equal(deck.state,'rest');
  assert.ok(deck.y>.3);
});

test('only nearby plants shed, within the particle cap, and travel resets the canopy',()=>{
  const sc=new T.Scene(), ctx=context(), mat=new T.SpriteMaterial();
  addSway(mat,'fol_round_canopy_tree');
  const s=new T.Sprite(mat);
  s.userData={key:'fol_round_canopy_tree',h:8};
  s.scale.set(6,8,1);
  ctx.spr.push(s);
  const run=createLeafLitter(T,sc,()=>1,()=>0);
  const budget={activeCount:100,visible:true,tierScale:1};
  const frame=i=>run(.05,i*.05,ctx,budget,{},0,0,i,3);
  for(let i=0;i<100;i++) assert.ok(frame(i)<=27);
  assert.ok(mat.userData.leafLoss.value>0);
  assert.ok(sc.children[0].count>0);
  ctx.map=2; ctx.spr=[];
  assert.equal(frame(101),0);
  assert.equal(mat.userData.leafLoss.value,0);
  assert.equal(sc.children[0].visible,false);
});

test('wind cards emit in world coordinates and indoor mode clears the pool',()=>{
  const sc=new T.Scene(), ctx=context();
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-2,0,0,2,0,0,2,6,0,-2,6,0],3));
  g.setAttribute('shade',new T.Float32BufferAttribute([1,1,1,1],1));
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{sway:{value:.15},uGustPhase:{value:0}}}));
  m.position.x=ctx.P.x=5000;
  sc.add(m); ctx.persp={};
  const run=createLeafLitter(T,sc,()=>1,()=>0);
  const budget={activeCount:1200,visible:true,tierScale:1};
  const frame=()=>run(.1,1,ctx,budget,{},0,0,1,3);
  assert.ok(frame()>0);
  const mesh=sc.getObjectByName('Windborne leaves');
  assert.ok(Math.abs(mesh.instanceMatrix.array[12]-5000)<3);
  budget.visible=false;
  assert.equal(frame(),0);
  assert.equal(mesh.visible,false);
});
