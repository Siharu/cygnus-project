import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lib/three-r187/build/three.module.js'
import {fitShapedShipProp,fitEngineWallDetails,SHAPED_SHIP_PROPS} from '../src/station/drift/ship_prop_geometry.js'
import {rects} from '../src/station/drift/ship_5d_atlas.js'
import {marineRects} from '../src/station/drift/ship_maritime_atlas.js'
import {SHIP_DECKS} from '../src/station/drift/decks.js'
import {vessel} from '../src/station/drift/vessel.js'
const build=(id,w=2.45,d=.94,h=.94,turn=false)=>{
 let faces=[]
 assert.ok(fitShapedShipProp(T,(name,quad,shade,uv)=>faces.push({name,quad,shade,uv}),{id,x:0,y:0,z:0,w,d,h,turn}))
 let values=[]
 for(const {quad} of faces)for(const i of [0,1,2,2,3,0])values.push(...quad[i])
 const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(values,3))
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}))
 mesh.updateMatrixWorld()
 return {faces,mesh}
}
test('shaped props have native atlas crops and nondegenerate real multi-level geometry',()=>{
 for(const id of SHAPED_SHIP_PROPS){
  const {faces,mesh}=build(id)
  assert.ok(faces.length>15,id)
  for(const f of faces){
   assert.ok(rects[f.name]||marineRects[f.name],f.name)
   assert.ok(f.quad.flat().every(Number.isFinite)&&f.uv.flat().every(u=>u>=0&&u<=1))
  }
  const bounds=new T.Box3().setFromObject(mesh)
  assert.ok(bounds.max.y>0.5&&bounds.min.y>=-.07,id)
  assert.ok(new Set(faces.flatMap(f=>f.quad.map(v=>v[1].toFixed(4)))).size>4,id)
 }
})
test('mess has real open under-table volume, while tabletop and raised cup are hit by raycasts',()=>{
 const {mesh,faces}=build('mess_table')
 const ray=(origin,dir)=>new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...dir)).intersectObject(mesh).length
 assert.equal(ray([0,.43,2],[0,0,-1]),0,'line through middle of empty knee space')
 assert.ok(ray([0,.72,2],[0,0,-1])>0,'line hits the tabletop')
 assert.ok(faces.some(f=>f.quad.some(v=>v[1]>.87)),'cups protrude above the table')
 const rotated=build('mess_table',2.45,.94,.94,true)
 const b=new T.Box3().setFromObject(rotated.mesh)
 assert.ok(b.max.z-b.min.z>b.max.x-b.min.x,'rotation changes long axis')
})
test('shaped equipment retains declared collision footprints at each deck fixture',()=>{
 for(const deck of [SHIP_DECKS[15],SHIP_DECKS[18],SHIP_DECKS[21]]){
  const {solid}=vessel(T,true,null,new T.Texture(),new T.Texture(),new T.Texture(),deck)
  for(const room of deck.rooms)for(const f of room.props.filter(f=>SHAPED_SHIP_PROPS.includes(f.id))){
   const [a,b]=room.rect
   assert.ok(solid.some(([x,z,hw,hd])=>x===a+f.x&&z===b+f.z&&hw===(f.turn?f.d:f.w)/2&&hd===(f.turn?f.w:f.d)/2),f.id)
  }
 }
})

test('machinery conduits, valves and louvers protrude on both faces and preserve cutaway binding',()=>{
 const faces=[]
 fitEngineWallDetails(T,(name,quad,shade,uv)=>faces.push({name,quad,shade,uv}),{x:0,z:0,w:5,d:.16,h:4.1})
 assert.ok(faces.length>400)
 const points=faces.flatMap(f=>f.quad)
 assert.ok(points.some(p=>p[2]>.24)&&points.some(p=>p[2]<-.24),'parts project out from both faces')
 assert.ok(points.every(p=>p.every(Number.isFinite)&&p[1]>=0&&p[1]<=4.1))
 const {group}=vessel(T,true,null,new T.Texture(),new T.Texture(),new T.Texture(),SHIP_DECKS[21])
 const wall=group.getObjectByName('Full height bulkheads').geometry.attributes
 assert.equal(wall.position.count,wall.wallInfo.count)
 assert.equal(wall.position.count,wall.wallCap.count)
 assert.ok(wall.position.count>5000,'extra parts belong to the wall cutaway batch')
})
