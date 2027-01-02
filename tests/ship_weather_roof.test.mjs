import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lib/three-r187/build/three.module.js'
import {vessel} from '../src/station/drift/vessel.js'
import {rects,size,weatherPlans,weatherPlanUV} from '../src/station/drift/ship_5d_atlas.js'
import {SHIP_DECKS} from '../src/station/drift/decks.js'
const inside=(n,u,v)=>{const [x,y,w,h]=rects[n];return u>=x/size&&u<=(x+w)/size&&v>=1-(y+h)/size&&v<=1-y/size}
const ship=(deck)=>vessel(T,!!deck,null,new T.Texture(),new T.Texture(),new T.Texture(),deck)
const art=v=>v.group.getObjectByName('Five-direction painted ship surfaces').geometry.attributes
const samples=(v,key)=>{
 const {uv,position}=art(v),out=[]
 for(let i=0;i<uv.count;i++)if(inside(key,uv.getX(i),uv.getY(i)))out.push([position.getX(i),position.getY(i),position.getZ(i),uv.getX(i),uv.getY(i)])
 return out
}
test('weather plans share metre anchors, cover intended surfaces without repeated tile coordinates',()=>{
 const exterior=ship(null),roof=ship(SHIP_DECKS[20])
 for(const [key,[x,z,w,d]] of Object.entries(weatherPlans)){
  assert.deepEqual(weatherPlanUV(key,x,z+d).map(n=>Math.round(n)),[0,0])
  assert.deepEqual(weatherPlanUV(key,x+w,z).map(n=>Math.round(n)),[1,1])
  const ext=samples(exterior,key)
  assert.equal(ext.length,6,key+' exterior plan must be one quad')
  for(const [a,,b,u,v] of ext) {
   const [i,j]=weatherPlanUV(key,a,b),[rx,ry,rw,rh]=rects[key]
   assert.ok(Math.abs((rx+.5+i*(rw-1))/size-u)<1e-6)
   assert.ok(Math.abs(1-(ry+.5+j*(rh-1))/size-v)<1e-6)
   assert.ok(i>=-1e-5&&i<=1.00001&&j>=-1e-5&&j<=1.00001)
  }
 }
 const s=samples(roof,'weather_roof_plan'); assert.equal(s.length,6,'playable roof must be one uniquely mapped quad')
 assert.equal(samples(roof,'deck_flat').length,0,'no repetitive deck scrap remains on roof surface')
 assert.ok(s.every(([,y])=>Math.abs(y+.006)<1e-6))
 // All collision boxes are still finite; both roof fan footprints remain.
 assert.equal(roof.solid.filter(([x,z])=>[-32.5,-27.2].includes(x)&&z===-4.3).length,2)
 for(const [id,key] of [[18,'weather_officers_plan'],[19,'weather_bridge_plan']]){
  const v=ship(SHIP_DECKS[id]),s=samples(v,key)
  assert.equal(s.length,12,id+' two unique outside strips, no new batch')
  assert.ok(s.every(([,y])=>Math.abs(y-.006)<1e-6))
 }
})
