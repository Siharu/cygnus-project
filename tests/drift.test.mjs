import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lib/three-r187/build/three.module.js'
import {buildDrift} from '../src/station/drift/build.js'
import {fresh,migrate} from '../src/station/story/core.js'
import {recordExploration,regionSurveyed} from '../src/station/story/chart_exploration.js'
import {travelBlock} from '../src/station/story/travel.js'
import {crossing} from '../src/station/drift/layout.js'
import {SHIP_PASSAGES,SHIP_DECK_IDS,SHIP_DECKS,shipDeckSpawn,SHIP_DECK_LAYOUT} from '../src/station/drift/decks.js'
// No browser dependencies for navigation tests. Render tests use the actual atlas.
const noop=()=>{}
function makeCanvas(width,height){
 const g=new Proxy({getImageData:()=>({data:new Uint8ClampedArray(width*height*4)})},{get:(o,k)=>o[k]??noop})
 return {width,height,getContext:()=>g}
}
const graph={2:[14,16],16:[2],17:[14,26],...SHIP_PASSAGES}
test('Both city crossings, tender and story boundaries',()=>{
 const S=fresh();assert.ok(travelBlock(S,2,14));assert.ok(travelBlock(S,2,16));S.flags.cityCall=true;S.flags.chase=true;assert.ok(travelBlock(S,2,14));assert.ok(travelBlock(S,2,16));S.flags.escaped=true;
 assert.deepEqual(Object.keys(crossing).map(Number),graph[2])
 for(let id=14;id<=23;id++)for(let to=0;to<=23;to++){
  const valid=graph[id].includes(to)
  assert.equal(!travelBlock(S,id,to),valid)
  assert.equal(!travelBlock(S,to,id),valid)
 }
 assert.ok(travelBlock(S,2,17))
})
for(let id=14;id<=23;id++)test('Walk, interact, return and restore '+id,async()=>{
 const S=fresh(),sc=new T.Scene(),IM={whiteboard:{width:76,height:53},transmitter_cabinet:{width:60,height:90}}
 const api={flags:()=>S.flags,notify:noop,save:k=>S.flags[k]=true}
 const A=await buildDrift({T,sc,IM,api,id,makeCanvas})
 A.setVisible(true)
 const P={...A.spawn,map:id,room:-1,started:true}
 A.update(.1,new T.Vector3(),{},null,null,P,.016,false)
 assert.ok(recordExploration(S,P,A.bounds));S.player=P
 const saved=migrate(JSON.parse(JSON.stringify(S)))
 assert.equal(saved?.player?.map,id)
 assert.ok(regionSurveyed(saved.exploration,id))
 assert.deepEqual(A.objects.filter(o=>o.t==='f'&&!o.hiddenPassage).map(o=>o.to).sort((a,b)=>a-b),[...graph[id]].sort((a,b)=>a-b))
 const targets=[...A.objects,...Object.values(A.arrivals||{})]
 const seen=new Set(),queue=[A.spawn],step=id===17?.9:.47
 for(let i=0;i<queue.length&&targets.length;i++){
  const {x,z}=queue[i]
  for(let j=targets.length-1;j>=0;j--){
   let q=targets[j];if(Math.hypot(x-q.x,z-q.z)<1.27)targets.splice(j,1)
  }
  for(let [dx,dz] of [[0,step],[0,-step],[step,0],[-step,0]]){
   const p={x:x+dx,z:z+dz},key=Math.round((p.x-A.O)/step)*10000+Math.round((p.z-A.O)/step)
   if(seen.has(key))continue
   seen.add(key);A.col(p,.42)
   if(Math.hypot(p.x-x-dx,p.z-z-dz)<.00001)queue.push(p)
  }
 }
 assert.deepEqual(targets.map(q=>q.n||q),[])
 for(const s of [A.spawn,...Object.values(A.arrivals||{})]){
  const p={...s};A.resume(p);assert.deepEqual(p,s)
 }
 if(id===16){A.objects.at(-1).fn();assert.ok(!S.flags.railSignal)}
 for(const o of A.objects)o.fn?.()
 if(id===16)assert.ok(S.flags.railSignal)
 if(id===15)assert.ok(S.flags.kpMess&&S.flags.kpStores&&S.flags.kpGalley);if(id===18)assert.ok(S.flags.kpLog);if(id===19)assert.ok(S.flags.kpWatch);if(id===21)assert.ok(S.flags.kpMotor)
})
test('Tender and rail markers append to the original city list',async()=>{
 const {installCrossings}=await import('../src/station/drift/port.js')
 const old=globalThis.document
 try{
  globalThis.document={createElement:()=>makeCanvas(300,220)}
  const objs=[{t:'x',x:0,z:1166.5,n:'Pier note'}],g=new T.Group()
  installCrossings(T,g,objs,0,1000)
  assert.deepEqual(objs.slice(1).map(q=>q.to),[16,14])
  assert.equal(g.children.length,2)
  assert.ok(objs[2].z<objs[0].z-7&&Math.abs(objs[2].x)<4.2)
  assert.ok(objs[1].x<150&&objs[1].z===1009.5)
 }finally{if(old===undefined)delete globalThis.document;else globalThis.document=old}
})

test('unpublished combined-cutaway save safely migrates only once with story flags',()=>{
 const s=fresh();delete s.shipDeckLayout;s.player={map:15,room:-1,x:15982,z:16004};s.flags.kpLog=true;s.flags.kpMotor=true;
 const restored=migrate(s);assert.equal(restored.shipDeckLayout,SHIP_DECK_LAYOUT);assert.deepEqual(restored.player,{map:15,room:-1,...shipDeckSpawn(15)});assert.ok(restored.flags.kpLog&&restored.flags.kpMotor);
 restored.player.x+=.5;assert.deepEqual(migrate(restored).player,restored.player)
})
test('each authored enclosed ship room and side promenade is reachable with the native collision footprint',async()=>{
 for(const D of Object.values(SHIP_DECKS)){
  const A=await buildDrift({T,sc:new T.Scene(),IM:{},api:{flags:()=>({}),notify:noop,save:noop},id:D.id,makeCanvas})
  const step=.22,seen=new Set(),q=[A.spawn],rooms=new Set(),outside=new Set()
  for(let i=0;i<q.length;i++){
   const {x,z}=q[i],u=x-A.O,v=z-A.O
   for(let j=0;j<D.rooms.length;j++){const [a,b,w,d]=D.rooms[j].rect;if(u>a+.55&&u<a+w-.55&&v>b+.55&&v<b+d-.55)rooms.add(j)}
   for(let j=0;j<(D.outside||[]).length;j++){const[a,b,w,d]=D.outside[j];if(u>a+.25&&u<a+w-.25&&v>b+.25&&v<b+d-.25)outside.add(j)}
   for(let [dx,dz] of [[0,step],[0,-step],[step,0],[-step,0]]){
    const p={x:x+dx,z:z+dz},key=Math.round((p.x-A.O)/step)*100000+Math.round((p.z-A.O)/step)
    if(seen.has(key))continue;seen.add(key);A.col(p,.42)
    if(Math.hypot(p.x-x-dx,p.z-z-dz)<.00001)q.push(p)
   }
  }
  assert.deepEqual(D.rooms.filter((_,i)=>!rooms.has(i)).map(r=>r.label),[], 'deck '+D.id)
  assert.equal(outside.size,(D.outside||[]).length,'promenade '+D.id)
 }
})
test('connected decks load and reuse one set of three atlas textures',async()=>{
 let loads=0
 const Fake={...T,TextureLoader:class {async loadAsync(){loads++;return new T.Texture()}}}
 const sc=new T.Scene(),api={flags:()=>({}),notify:noop,save:noop}
 const a=await buildDrift({T:Fake,sc,IM:{},api,id:15})
 const b=await buildDrift({T:Fake,sc,IM:{},api,id:21})
 assert.equal(loads,3)
 assert.equal(a.group.getObjectByName('Five-direction painted ship surfaces').material.map,b.group.getObjectByName('Five-direction painted ship surfaces').material.map)
 assert.equal(a.group.getObjectByName('Maritime fitted equipment').material.map,b.group.getObjectByName('Maritime fitted equipment').material.map)
})

// Render-light contract: only real solid hull geometry casts shared sunlight.
test('ship uses shared real-geometry shadows and a window-only bridge light rig',async()=>{
 const api={flags:()=>({}),notify:noop,save:noop};
 for(const id of [14,19,22]){
  const A=await buildDrift({T,sc:new T.Scene(),IM:{},api,id,makeCanvas});
  const tagged=[];A.group.traverse(o=>{if(o.userData.shadowStatic)tagged.push(o)});
  if(id===22)assert.equal(tagged.length,0);else assert.ok(tagged.length>=3);
  assert.ok(!tagged.includes(A.water));
  assert.equal(!!A.bridgeLight,id===19);
 }
})
