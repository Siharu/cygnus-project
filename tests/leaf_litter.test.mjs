import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { moveLeaf, createLeafLitter } from '../src/env/leaf_litter.js';
import { addSway, updateWalker } from '../src/station/wind.js';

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

test('three minutes of sustained gusts keep leaves falling within the shared cap',()=>{
  const sc=new T.Scene(), ctx=context();
  ctx.env.wx.wet=ctx.env.wx.rain=1;
  ctx.env.wind.speed=3;
  ctx.spr=Array.from({length:100},(_,i)=>({
    userData:{key:'tree',h:5}, scale:{x:4},
    position:{x:i%10-5,y:0,z:Math.floor(i/10)-5}
  }));
  const run=createLeafLitter(T,sc,()=>.85,()=>0);
  const budget={visible:true,activeCount:900,tierScale:1};
  const mesh=sc.getObjectByName('Windborne leaves');
  let peak=0;
  for(let i=0;i<3600;i++){
    const n=run(.05,i*.05,ctx,budget,{},0,0,i,3);
    peak=Math.max(peak,n);
    if(i<=200) continue;
    let air=0;
    for(let k=0;k<n;k++) if(mesh.instanceMatrix.array[k*16+13]>.08) air++;
    assert.ok(air>0, 'no airborne leaves at '+i*.05);
  }
  assert.ok(peak>=120 && peak<=144);
});

test('a river bend uses the map bank and stranded leaves come to rest on land',()=>{
  const ctx=context(), p=leaf();
  ctx.zone={habitat:{river:{ox:0,zc:()=>0,hw:()=>1}},
    riverDist:(x,z)=>Math.max(0,Math.abs(z)-(x<.5?2:1))};
  p.z=1.5;
  moveLeaf(p,.02,0,ctx,1,false);
  assert.equal(p.state,'float');
  moveLeaf(p,.6,0,ctx,1,false);
  assert.equal(p.state,'caught');
  assert.equal(p.y,.035);
});

test('soft plants recover after passage and the trail resets on travel or reduced motion',()=>{
  updateWalker(.05,null,1);
  const p={x:100,z:20};
  const v=updateWalker(.05,p,1);
  assert.equal(v.z,p.x);
  p.x++;
  updateWalker(.05,p,1);
  assert.ok(v.z>100 && v.z<101);
  for(let i=0;i<30;i++) updateWalker(.05,p,1);
  assert.ok(101-v.z<.003);
  updateWalker(.05,{x:102,z:21},2);
  assert.equal(v.z,102);
  updateWalker(.05,null,2);
  assert.ok(v.x>1e4);
});

test('local film controls footing even when regional wetness differs',()=>{
  const ctx=context(), p=leaf();
  p.state='rest';
  p.wet=.85;
  moveLeaf(p,.02,0,ctx,1,true);
  assert.equal(p.state,'rest');
  ctx.env.wx.wet=.95;
  p.wet=.05;
  moveLeaf(p,.02,0,ctx,1,true);
  assert.equal(p.state,'air');
});

test('canopy drops require wet crowns, respect the cap and clear when disabled',async()=>{
  const {createCanopyDrips}=await import('../src/env/canopy_drips.js');
  const sc=new T.Scene(),ctx=context(),run=createCanopyDrips(T,sc);
  ctx.env.wind.speed=1;
  const trees=[{x:3,y:0,z:4,h:8,w:4,shelter:0}];
  const advance=(water,cap=6)=>run(.05,ctx,trees,water,cap);
  for(let i=0;i<40;i++) assert.equal(advance(0),0);
  ctx.env.wx.rain=1;
  for(let i=0;i<40;i++) assert.equal(advance(1),0);
  ctx.env.wx.rain=0;
  let peak=0;
  for(let i=0;i<60;i++) peak=Math.max(peak,advance(1));
  assert.ok(peak>0 && peak<=6);
  assert.ok(sc.children[0].instanceMatrix.array.slice(0,16).every(Number.isFinite));
  ctx.rain=false;
  assert.equal(advance(1),0);
  assert.equal(sc.children[0].visible,false);
});
