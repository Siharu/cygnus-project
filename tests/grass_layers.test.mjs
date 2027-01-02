import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lib/three-r187/build/three.module.js'
import {grassPigment,grassShoulders,patchScale} from '../src/station/grass_layers.js'
import {createNativeGrassBatch} from '../src/station/native_grass.js'
import {createGrassClumpGeometry} from '../src/station/deepwood_grass_carpet.js'
test('stable tile details retain alpha and source palette',()=>{
 const src=new Uint8ClampedArray(112*112*4).fill(96)
 const paint=()=>grassPigment(src.slice(),112,112)
 const a=paint();assert.deepEqual(a,paint());assert.notDeepEqual(a,src)
 assert(a.every((v,i)=>i%4===3?v===96:v>=72&&v<132))
})
test('short layer has fixed roots with reduced bending at tips',()=>{
 const g=createGrassClumpGeometry(T,{understory:11})
 const {position:p,aGCBend:b}=g.attributes
 assert.equal(p.count,82)
 for(let i=49;i<p.count;i+=3){
  assert.equal(p.getY(i),0);assert.equal(p.getY(i+1),0)
  assert.equal(b.getX(i),0);assert.equal(b.getX(i+1),0)
  assert(b.getX(i+2)>0&&b.getX(i+2)<.2)
 }
})
test('clearance, slope rejection, deterministic cap and edge taper',()=>{
 const rows=Array.from({length:900},(_,i)=>({x:i/150-3,z:0,h:.6,y:0}))
 const clear=(x,z)=>x>0&&z<.3
 const fill=()=>grassShoulders(rows,clear,x=>x>2?1:0,100)
 const a=fill();assert.equal(a.length,100);assert.deepEqual(a,fill())
 for(const q of a){assert(clear(q.x,q.z)&&q.x<=2);if(q.x<.22)assert(q.h<=.22)}
 assert.equal(grassShoulders(rows,()=>false,()=>0).length,0)
})
test('new batch inherits layers, one mesh per LOD, fixed root and smooth scale',()=>{
 const group=new T.Group()
 const batch=createNativeGrassBatch({T,group,records:[{x:4,z:5,h:.8,y:3}],map:new T.Texture(),chunkSize:32})
 assert.equal(batch.meshes.length,2)
 const [near,far]=batch.meshes
 assert.equal(near.geometry.attributes.position.count,82)
 assert.equal(far.geometry.attributes.position.count,20)
 const m=new T.Matrix4();near.getMatrixAt(0,m)
 assert.deepEqual(m.elements.slice(12,15),[4,3,5])
 assert(Math.abs(m.elements[5]-.8*patchScale(4,5))<1e-6)
 batch.update({x:75,z:100});assert(!near.visible&&far.visible)
})
import {blendBladeAtlas} from '../src/station/grass_layers.js'
import {terrainTileSource} from '../src/station/terrain_pixels.js'
test('palette sample affects roots but not tips, strips remain independent',()=>{
 const make=soil=>blendBladeAtlas({bytes:Uint8Array.from({length:128},(_,i)=>i%4===3?255:i%32<8?200:50),width:8,height:4},soil).bytes
 const a=make([60,42,23,255]),b=make([140,130,125,255])
 assert(a[0]<b[0]);assert.deepEqual(a.slice(-32),b.slice(-32))
 assert.equal(a[104],a[108]);assert(a[96]>a[104]);assert(a[96]<200)
 assert(a.every((x,i)=>i%4!==3||x===255))
})
test('native size paving bypasses grass processing',()=>{
 const image={width:48,height:48}
 assert.equal(terrainTileSource(image,'pave'),image)
})
