import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lib/three-r187/build/three.module.js'
import {vessel} from '../src/station/drift/vessel.js'
import {rects,size} from '../src/station/drift/ship_5d_atlas.js'
test('every five-view fixture and vessel UV rectangle has a non-overlapping atlas allocation',()=>{
 const names=['deck_winch','watertight_door','bridge_console','marine_pump','captain_bunk','galley_stove','crew_lockers','diesel_generator','captain_desk','mess_table','mess_bench','provisions_rack']
 for(const n of names)for(const f of ['front','back','left','right','top'])assert.ok(rects[n+'_'+f],n+' '+f)
 for(const n of ['hull_port','hull_starboard','hull_bow','hull_stern','deck_plan'])assert.ok(rects[n])
 const rs=Object.entries(rects)
 for(let i=0;i<rs.length;i++){const [n,[x,y,w,h]]=rs[i];assert.ok(x>=2&&y>=2&&w>0&&h>0&&x+w+2<=size&&y+h+2<=size,n)
  for(let j=i+1;j<rs.length;j++){const [m,[a,b,c,d]]=rs[j];assert.ok(x+w<=a||a+c<=x||y+h<=b||b+d<=y,n+' '+m)}
 }
})
test('both actual ship meshes use a single additional painted static batch and real 3D coordinates',()=>{
 for(const inside of [false,true]){
  const {group,solid,artPaint}=vessel(T,inside,null,new T.Texture(),new T.Texture())
  assert.ok(artPaint&&artPaint.alphaTest===.5&&artPaint.map.magFilter===T.NearestFilter)
  assert.equal(group.children.filter(o=>!o.userData.exhaustTop).length,inside?5:3)
  const mesh=group.getObjectByName('Five-direction painted ship surfaces')
  const p=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv
  assert.ok(p.count>1000);assert.equal(p.count,uv.count)
  assert.ok([...p.array].every(Number.isFinite))
  assert.ok([...uv.array].every(v=>v>0&&v<1))
  assert.ok(solid.length>15)
  const b=new T.Box3().setFromBufferAttribute(p)
  assert.ok(b.max.x-b.min.x>(inside?40:100)&&b.max.y-b.min.y>(inside?2.2:12)&&b.max.z-b.min.z>20)
 }
})

import {wallCutawayDecision} from '../src/station/drift/ship_wall_cutaway.js'
test('bulkhead cutaway only cuts camera-side walls; rotations update occlusion and full view remains available',()=>{
 const wall=[0,4,5,.2],p={x:0,z:0}
 assert.equal(wallCutawayDecision(wall,p,{x:0,z:1},1),true)
 assert.equal(wallCutawayDecision(wall,p,{x:0,z:-1},1),false)
 assert.equal(wallCutawayDecision(wall,p,{x:1,z:0},1),false)
 assert.equal(wallCutawayDecision(wall,{x:40,z:0},{x:0,z:1},1),false)
 assert.equal(wallCutawayDecision(wall,p,{x:0,z:1},0),false)
 assert.equal(wallCutawayDecision(wall,p,{x:0,z:-1},2),true)
 const ship=vessel(T,true,null,new T.Texture(),new T.Texture())
 const wallMesh=ship.group.getObjectByName('Full height bulkheads'),p0=wallMesh.geometry.attributes.position
 assert.equal(p0.count,wallMesh.geometry.attributes.wallInfo.count);assert.equal(p0.count,wallMesh.geometry.attributes.wallCap.count)
 assert.ok(new T.Box3().setFromBufferAttribute(p0).max.y>=3.5)
 assert.ok(ship.wallView)
})

import {SHIP_DECKS} from '../src/station/drift/decks.js'
import {marineRects} from '../src/station/drift/ship_maritime_atlas.js'
test('new maritime atlas includes 28 complete five-face families without overlapping allocations',()=>{
 const list=Object.entries(marineRects)
 assert.equal(list.length,140)
 for(let i=0;i<list.length;i++){const [id,[x,y,w,h]]=list[i];assert.ok(x>=0&&y>=0&&x+w<=2048&&y+h<=2048&&w>0&&h>0,id)
  for(let j=i+1;j<list.length;j++){const [n,[a,b,c,d]]=list[j];assert.ok(x+w<=a||a+c<=x||y+h<=b||b+d<=y, id+' '+n)}}
})
test('each designed room principal fixture fits the footprint without intersecting another fixture or bulkhead',()=>{
 for(const D of Object.values(SHIP_DECKS))for(const r of D.rooms){const [,,w,d]=r.rect;for(let i=0;i<r.props.length;i++){
  const a=r.props[i],aw=(a.turn?a.d:a.w)/2,ad=(a.turn?a.w:a.d)/2
  assert.ok(a.x-aw>=.07&&a.x+aw<=w-.07&&a.z-ad>=.07&&a.z+ad<=d-.07,r.label+' '+a.id)
  if(a.id!=='deck_crate')for(const f of ['front','back','left','right','top'])assert.ok(rects[a.id+'_'+f]||marineRects[a.id+'_'+f],a.id+' '+f)
  for(const b of r.props.slice(i+1)){const bw=(b.turn?b.d:b.w)/2,bd=(b.turn?b.w:b.d)/2;assert.ok(Math.abs(a.x-b.x)>=aw+bw||Math.abs(a.z-b.z)>=ad+bd,r.label+' '+a.id+' '+b.id)}
 }}
})
test('bridge has real transparent panes, all fitted deck batches have finite geometry, engine and catwalk retain level structure',()=>{
 for(const D of Object.values(SHIP_DECKS)){
  const v=vessel(T,true,null,new T.Texture(),new T.Texture(),new T.Texture(),D)
  assert.ok(v.artPaint||v.marinePaint)
  for(const node of v.group.children)if(node.geometry?.attributes?.position){const arr=node.geometry.attributes.position;assert.ok([...arr.array].every(Number.isFinite));}
  if(D.id===19)assert.equal(v.group.children.filter(m=>m.name==='Wheelhouse transparent window'&&m.material.transparent&&m.material.opacity<1).length,6)
  if(D.catwalk){const b=new T.Box3().setFromObject(v.group);assert.ok(b.min.y<-3.3&&b.max.y>1)}
 }
})
