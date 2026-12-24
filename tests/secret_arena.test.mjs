import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {SECRET_POND_LOCAL,SECRET_POND_BANK_LOCAL,secretPondSites} from '../src/station/secret_pond_layout.js';
import {SA_X,SA_Z,SA_RADIUS,SA_CENTER,SA_TRIGGER,SA_RETREAT,SA_SPAWN,SA_EXIT,SA_ANCHORS,SA_POOLS,SA_BOUNDS,arenaElevationLocal,arenaPoolMetric,clampArenaWorld,arenaSurfaceAt,arenaGroundContact,arenaFloorWeights,buildSecretArena} from '../src/station/secret_arena.js';

test('arena geometry guarantees a dry unobstructed combat disk',()=>{
 let min=Infinity,max=-Infinity;
 for(let x=-16.6;x<=16.6;x+=.2)for(let z=-16.6;z<=16.6;z+=.2){
  if(Math.hypot(x,z)>SA_RADIUS-.4)continue;
  const p=clampArenaWorld({x:x+SA_X,z:z+SA_Z});
  assert.ok(Math.hypot(p.x-x-SA_X,p.z-z-SA_Z)<.00001);
  const y=arenaElevationLocal(x,z);min=Math.min(min,y);max=Math.max(max,y);
 }
 assert.ok(min>-.13);
 assert.ok(max-min<.6,'low, continuous central terrain');
});
test('two anchors sit inside boss reach and cannot obstruct walking',()=>{
 assert.equal(SA_ANCHORS.length,2);
 for(const p of SA_ANCHORS){
  assert.ok(Math.hypot(p.x-SA_X,p.z-SA_Z)<11);
  assert.deepEqual(clampArenaWorld({...p}),p);
  assert.ok(arenaElevationLocal(p.x-SA_X,p.z-SA_Z)>0);
 }
});
test('retreat and approach are continuously traversable without teleporting',()=>{
 for(let z=SA_CENTER.z;z<=SA_EXIT.z;z+=.05){
  const p={x:SA_X,z};clampArenaWorld(p);
  assert.ok(Math.abs(p.x-SA_X)<.005&&Math.abs(p.z-z)<.005);
  assert.ok(arenaElevationLocal(0,z-SA_Z)>-.13);
 }
 for(const p of [SA_TRIGGER,SA_RETREAT,SA_SPAWN,SA_EXIT])assert.deepEqual(clampArenaWorld({...p}),p);
 assert.ok(SA_TRIGGER.z<SA_RETREAT.z&&SA_RETREAT.z<SA_SPAWN.z&&SA_SPAWN.z<SA_EXIT.z);
});
test('out-of-bounds positions clamp to a reachable finite area',()=>{
 for(let z=SA_Z-60;z<SA_Z+60;z+=.89)for(let x=SA_X-60;x<SA_X+60;x+=.91){
  const p=clampArenaWorld({x,z});assert.ok(Number.isFinite(p.x+p.z));assert.ok(p.x>=SA_BOUNDS.x0&&p.x<=SA_BOUNDS.x1&&p.z>=SA_BOUNDS.z0&&p.z<=SA_BOUNDS.z1);
  const copy=clampArenaWorld({...p});assert.ok(Math.hypot(copy.x-p.x,copy.z-p.z)<.004);
 }
});
test('each pool bed is recessed beneath the water plane and outside fight floor',()=>{
 for(const p of SA_POOLS){assert.ok(arenaPoolMetric(p.x,p.z,p)<.1);assert.ok(arenaElevationLocal(p.x,p.z)<-.6);assert.ok(Math.hypot(p.x,p.z)>SA_RADIUS);}
 assert.equal(arenaSurfaceAt(SA_X,SA_Z),'earth');assert.equal(arenaSurfaceAt(SA_X,SA_Z+29),'earth');
});
test('rear pool emergence and recovery bank share actual scene layout without wet combat floor',()=>{
 const rear=SA_POOLS.find(p=>p.blood);
 assert.equal(SA_POOLS.filter(p=>p.blood).length,1);
 assert.deepEqual({...rear,blood:undefined},{...SECRET_POND_LOCAL,blood:undefined});
 const sites=secretPondSites(SA_CENTER);
 assert.deepEqual(clampArenaWorld(sites.bank),sites.bank);
 assert.ok(arenaElevationLocal(SECRET_POND_BANK_LOCAL.x,SECRET_POND_BANK_LOCAL.z)>0);
 assert.ok(arenaElevationLocal(SECRET_POND_LOCAL.x,SECRET_POND_LOCAL.z)<-.6);
 assert.equal(Math.hypot(sites.bank.x-sites.water.x,sites.bank.z-sites.water.z),7);
});
test('build API uses actual Three geometry and survives state/visibility transitions',async()=>{
 // This test uses the production Three module. Only image decode and
 // canvas scaling are replaced; no browser/WebGL driver required.
 const original=T.TextureLoader.prototype.loadAsync,oldDocument=globalThis.document;
 T.TextureLoader.prototype.loadAsync=async function(){return new T.Texture({width:4,height:4});};
 const fakeCanvas=()=>({width:4,height:4,getContext(){return {drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(255)})};}});
 globalThis.document={createElement:fakeCanvas};
 try{
  const scene=new T.Scene(),arena=await buildSecretArena({T,sc:scene,IM:{},ren:{capabilities:{getMaxAnisotropy:()=>1}}});
  assert.equal(arena.group.visible,false);assert.equal(arena.anchors.length,2);
  assert.ok(arena._debug.triangles>20000);assert.ok(arena._debug.sites.length>20);
  const clear=arena.ground.material.color.clone();
  arena.setVisible(true);arena.setThreat(1);assert.equal(arena.ground.material.color.g,clear.g,'threat lighting does not overwrite native albedo');
  const {image}=arena.ground.material.map;assert.equal(image.width,1024);assert.equal(image.height,1024);assert.equal(image.data.length,1024*1024*4);
  assert.ok(arena.ground.geometry.attributes.uv.array.every(v=>v>=0&&v<=1),'actual atlas, no renderer-only procedural ground');
  arena.setVisible(false);assert.ok(arena.ground.material.color.distanceTo?arena.ground.material.color.distanceTo(clear)<.001:Math.abs(arena.ground.material.color.g-clear.g)<.001);
  arena.dispose();assert.ok(!scene.children.includes(arena.group));
 }finally{T.TextureLoader.prototype.loadAsync=original;globalThis.document=oldDocument;}
});

test('floor contact uses bounded physical footprint shading without darkening the combat clearing',()=>{
 const contacts={rocks:[{x:23,z:-21,r:4}],trees:[{x:-17,z:-14,r:1.5}],anchors:[{x:10,z:4}]};
 assert.equal(arenaGroundContact(0,0,contacts),1);
 assert.ok(arenaGroundContact(23,-21,contacts)<.65);
 assert.ok(arenaGroundContact(-17,-14,contacts)<.75);
 assert.ok(arenaGroundContact(10,4,contacts)<.75);
 assert.equal(arenaGroundContact(30,-21,contacts),1);
 assert.ok(arenaGroundContact(28,-21,contacts)>arenaGroundContact(26,-21,contacts));
});

test('arena resources are disposed once and low tier never captures a mirror',async()=>{
 const original=T.TextureLoader.prototype.loadAsync,oldDocument=globalThis.document;
 T.TextureLoader.prototype.loadAsync=async function(){return new T.Texture({width:4,height:4});};
 const fakeCanvas=()=>({width:4,height:4,getContext(){return {drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(255)})};}});
 globalThis.document={createElement:fakeCanvas};
 try{
  const scene=new T.Scene(),IM=Object.fromEntries(['fol_round_canopy_tree','fol_banyan_tree','fol_wide_branching_tree','fol_fern_clump','fol_low_wide_bush','fol_broadleaf_plant','fol_dense_bush','fol_flowering_bush','fol_white_wildflower_patch','fol_yellow_flower_patch','fol_tall_wild_grass','fol_creeping_groundcover'].map(k=>[k,{width:4,height:4}]));
  const arena=await buildSecretArena({T,sc:scene,IM,ren:{capabilities:{getMaxAnisotropy:()=>1}}});
  const owned=new Map(),shared=new Map();
  const watch=(target,dest=owned)=>{
   if(!target||dest.has(target))return;
   dest.set(target,0);
   target.addEventListener('dispose',()=>dest.set(target,dest.get(target)+1));
  };
  arena.group.traverse(o=>{
   if(o.geometry)watch(o.geometry);
   if(o.material)watch(o.material);
   if(o.isInstancedMesh)watch(o);
   if(o.material?.map)watch(o.material.map,o.name.startsWith('fol_')?shared:owned);
  });
  const pool=arena._debug.pools[0];
  assert.equal(pool.material.uniforms.uMirrorReady.value,0);
  pool.material.uniforms.uMirrorReady.value=1;
  arena.setVisible(true);
  // This would throw if it attempted to access the absent renderer/camera.
  arena.renderReflections(null,null,{quality:0});
  assert.equal(pool.material.uniforms.uMirrorReady.value,0);
  arena.dispose();arena.dispose();
  assert.ok(!scene.children.includes(arena.group));
  assert.ok(owned.size>25&&shared.size>5);
  for(const [resource,n] of owned)assert.equal(n,1,resource.type||resource.name||'texture');
  for(const n of shared.values())assert.equal(n,0,'shared native foliage remains reusable');
 }finally{T.TextureLoader.prototype.loadAsync=original;globalThis.document=oldDocument;}
});

test('final phase witnesses stay in world space beyond combat and vanish on reset',async()=>{
 const original=T.TextureLoader.prototype.loadAsync,oldDocument=globalThis.document;
 T.TextureLoader.prototype.loadAsync=async function(){return new T.Texture({width:4,height:4});};
 globalThis.document={createElement:()=>({width:4,height:4,getContext(){return {drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(255)})};}})};
 try{
  const scene=new T.Scene(),arena=await buildSecretArena({T,sc:scene,IM:{},ren:{capabilities:{getMaxAnisotropy:()=>1}}});
  const {witnessSites,witnessGroup,skyU}=arena._debug;
  const cam={x:SA_X+8,y:9,z:SA_Z+11},player=SA_CENTER,W={cloud:.2},TOD={daylight:1,twilight:0,day:1,hour:14,moonPhase:.4,moonLight:0},fog=new T.Color(.2,.3,.4);
  assert.equal(witnessGroup.visible,false);assert.ok(witnessSites.length>=40&&witnessSites.length<=54);
  for(const s of witnessSites){assert.ok(Math.hypot(s.x,s.z)>SA_RADIUS);assert.ok(s.y>=1.15);assert.ok(!(s.z>15&&Math.abs(s.x)<8));}
  assert.equal(witnessGroup.children.length,3);
  for(const b of witnessGroup.children){assert.equal(b.material.map.magFilter,T.NearestFilter);assert.equal(b.material.depthWrite,false);assert.ok(b.material.map.image.data.some((v,i,a)=>i%4===0&&v<5&&a[i+3]>200));}
  arena.setVisible(true);arena.setThreat(1);arena.update(1,cam,W,TOD,fog,{player});
  const baseHorizon=skyU.uHorizon.value.x,baseGround=arena.ground.material.color.r;
  arena.setPhase3(.5,{time:1});arena.update(1,cam,W,TOD,fog,{player});
  assert.equal(witnessGroup.visible,true);assert.ok(witnessGroup.children[0].material.opacity>0&&witnessGroup.children[0].material.opacity<.94);
  const midHorizon=skyU.uHorizon.value.x;assert.ok(midHorizon>baseHorizon);
  arena.setPhase3(1,{calm:true,time:2});arena.update(2,cam,W,TOD,fog,{player});assert.ok(skyU.uHorizon.value.x>midHorizon&&arena.ground.material.color.r>=baseGround);
  const matrices=witnessGroup.children.map(b=>Array.from(b.instanceMatrix.array));
  arena.update(8,cam,W,TOD,fog,{player});for(let i=0;i<3;i++)assert.deepEqual(Array.from(witnessGroup.children[i].instanceMatrix.array),matrices[i]);
  arena.reset();assert.equal(witnessGroup.visible,false);
  arena.update(9,cam,W,TOD,fog,{player});assert.equal(skyU.uEvent.value,0);
  arena.setThreat(1);arena.setPhase3(1);arena.setVisible(false);assert.equal(witnessGroup.visible,false);
  arena.dispose();assert.ok(!scene.children.includes(arena.group));
 }finally{T.TextureLoader.prototype.loadAsync=original;globalThis.document=oldDocument;}
});

test('native woodland atlas transitions toward grass, shore, and a worn approach without a paved grid',()=>{
 const center=arenaFloorWeights(0,0),meadow=arenaFloorWeights(-12,22),approach=arenaFloorWeights(0,27),water=arenaFloorWeights(.8,-26.1);
 assert.ok(center.worn>.95&&center.rock<.5&&center.approach===0);
 assert.ok(meadow.worn<.05&&meadow.approach<.01);
 assert.ok(approach.approach>.94);
 assert.ok(water.shore>.95&&water.worn===0);
 for(let x=-34;x<34;x+=.91)for(let z=-34;z<34;z+=.97){const f=arenaFloorWeights(x,z);assert.ok(Object.values(f).every(v=>Number.isFinite(v)&&v>=0&&v<=1.1));}
});
