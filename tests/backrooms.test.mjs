import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {BACKROOM_MAP,BACKROOM_HATCH,BACKROOM_PARENT,BACKROOM_ORIGIN,BACKROOM_SPAWN,BACKROOM_CELL,BACKROOM_CHUNK,backroomEdgeAllowed,backroomCollide,edgeWalls,openEdge,visibleBackroomChunks} from '../src/station/backrooms_layout.js';
import {buildBackrooms} from '../src/station/backrooms.js';
import {fresh,createSaves,migrate,exportSaveData,parseSaveImport} from '../src/station/story/core.js';
import {travelBlock} from '../src/station/story/travel.js';
import {checkpointReason} from '../src/station/story/checkpoint_safety.js';
import {REGION_IDS} from '../src/station/story/region_migration.js';
import {netSignal} from '../src/station/story/radio.js';
import {MAP_ENV} from '../src/env/maps_env.js';

test('Hidden passage is one-way; only nearby cargo-hold players may enter; no save or public chart registration',()=>{
 assert.equal(BACKROOM_MAP,27);
 assert.equal(backroomEdgeAllowed(22,27,BACKROOM_HATCH),true);
 assert.equal(backroomEdgeAllowed(22,27,{x:BACKROOM_HATCH.x+1.36,z:BACKROOM_HATCH.z}),false);
 assert.equal(backroomEdgeAllowed(23,27,BACKROOM_HATCH),false);
 for(const m of [0,14,22,23,27,999])assert.equal(backroomEdgeAllowed(27,m,BACKROOM_HATCH),false);
 assert.equal(travelBlock(fresh(),22,27),undefined);
 assert.ok(travelBlock(fresh(),27,22));assert.ok(travelBlock(fresh(),27,0,true,true));
 assert.ok(travelBlock(fresh(),0,27,true,true));
 assert.ok(!REGION_IDS.includes(27));assert.equal(netSignal({map:27}).bars,0);
 assert.equal(MAP_ENV[27].id,27);
});
test('Backroom safety protects pre-entry checkpoint slots against even stale imported/player snapshots',()=>{
 let map=22;
 const m=new Map(),saves=createSaves({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)},'drifter.',()=>map!==27);
 const ship=fresh();ship.player={map:22,room:-1,x:23020,z:23000};
 assert.ok(saves.write('auto',ship));assert.ok(saves.write('slot1',ship));
 ship.flags.kpMess=true;assert.ok(saves.write('auto',ship));const before=[...m.entries()];
 map=27;
 for(const k of ['auto','backup','slot1','slot2'])assert.equal(saves.write(k,ship),false);
 const trapped={...ship,player:{map:27,room:-1,...BACKROOM_SPAWN}};
 assert.equal(saves.write('auto',trapped),false);assert.deepEqual([...m.entries()],before);
 assert.ok(saves.read('auto'));assert.equal(saves.latest().player.map,22);assert.equal(saves.read('slot1').player.map,22);
 assert.equal(migrate(trapped),null);assert.throws(()=>exportSaveData(trapped));assert.equal(parseSaveImport(JSON.stringify(trapped)).ok,false);
 assert.match(checkpointReason({begun:true},{started:true,map:27}),/Load a previous save/);
 map=22;assert.ok(saves.write('slot2',ship));assert.equal(saves.read('slot2').player.map,22);
});
test('Every sampled macroblock is connected and has at least one opening to all four neighbors',()=>{
 const S=4;
 for(let ix=-15;ix<=15;ix++)for(let iz=-15;iz<=15;iz++){
  const xmin=ix*S,zmin=iz*S,seen=new Set(),q=[[xmin,zmin]];
  for(let j=0;j<q.length;j++){
   const [x,z]=q[j],k=x+':'+z;if(seen.has(k))continue;seen.add(k);
   for(const [u,v,open] of [[x-1,z,openEdge(x-1,z,0)],[x+1,z,openEdge(x,z,0)],[x,z-1,openEdge(x,z-1,1)],[x,z+1,openEdge(x,z,1)]]){
    if(open&&u>=xmin&&u<xmin+S&&v>=zmin&&v<zmin+S&&!seen.has(u+':'+v))q.push([u,v]);
   }
  }
  assert.equal(seen.size,16);
  assert.ok(Array.from({length:S},(_,j)=>openEdge(xmin-1,zmin+j,0)).some(Boolean));
  assert.ok(Array.from({length:S},(_,j)=>openEdge(xmin+S-1,zmin+j,0)).some(Boolean));
  assert.ok(Array.from({length:S},(_,j)=>openEdge(xmin+j,zmin-1,1)).some(Boolean));
  assert.ok(Array.from({length:S},(_,j)=>openEdge(xmin+j,zmin+S-1,1)).some(Boolean));
 }
});
test('Generated colliders stop wall penetration and leave every authored doorway playable; same coordinates recreate identical walls',()=>{
 let blocked=0,open=0;
 for(let x=-12;x<=12;x++)for(let z=-12;z<=12;z++)for(const axis of [0,1]){
  const walls=edgeWalls(x,z,axis);assert.deepEqual(walls,edgeWalls(x,z,axis));
  if(walls.length){
   const w=walls[0],p={x:BACKROOM_ORIGIN+w.x,z:BACKROOM_ORIGIN+w.z};backroomCollide(p,.4);
   assert.ok(Math.abs(p.x-BACKROOM_ORIGIN-w.x)>=w.rx+.4-1e-5||Math.abs(p.z-BACKROOM_ORIGIN-w.z)>=w.rz+.4-1e-5);blocked++;
  }
  if(openEdge(x,z,axis)){
   const gap=walls.length?axis===0?(walls[0].z+walls[0].rz+walls[1].z-walls[1].rz)/2:(walls[0].x+walls[0].rx+walls[1].x-walls[1].rx)/2:(axis===0?z+.5:x+.5)*BACKROOM_CELL;
   const p={x:BACKROOM_ORIGIN+(axis===0?(x+1)*BACKROOM_CELL:gap),z:BACKROOM_ORIGIN+(axis===0?gap:(z+1)*BACKROOM_CELL)},before={...p};
   backroomCollide(p,.4);assert.ok(Math.hypot(p.x-before.x,p.z-before.z)<1e-5);open++;
  }
 }
 assert.ok(blocked>100&&open>100);
});
test('Bounded streaming disposes old chunks, regenerates same geometry and places no exit even arbitrarily far from origin',()=>{
 const prev=globalThis.document;
 globalThis.document={createElement:()=>({width:128,height:128,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
 try{
  const A=buildBackrooms({T,sc:new T.Scene()});A.setVisible(true);assert.equal(A.chunkCount,9);
  const first=A.chunkKeys.slice().sort(),group=A.group;
  const geometrySignature=()=>group.children.map(c=>[c.name,c.children.map(m=>{const p=m.geometry.attributes.position.array;return [p.length,p[0],p[1],p[2]]})]).sort((a,b)=>a[0].localeCompare(b[0]));
  const signature=geometrySignature();let disposed=0;group.traverse(n=>n.geometry?.addEventListener('dispose',()=>disposed++));
  const distant={x:BACKROOM_ORIGIN+120000,z:BACKROOM_ORIGIN-240000};
  A.update(1,new T.Vector3(distant.x+10,20,distant.z+10),distant,true);
  assert.equal(A.chunkCount,9);assert.ok(disposed>0);assert.notDeepEqual(A.chunkKeys.slice().sort(),first);
  assert.equal(A.objects.length,0);assert.equal(A.shelteredAt(distant.x,distant.z),true);
  A.reset(BACKROOM_SPAWN.x,BACKROOM_SPAWN.z);assert.deepEqual(A.chunkKeys.slice().sort(),first);assert.deepEqual(geometrySignature(),signature);
  assert.equal(visibleBackroomChunks(distant.x,distant.z).length,9);
  assert.equal(BACKROOM_CHUNK,4);
 }finally{globalThis.document=prev;}
});
