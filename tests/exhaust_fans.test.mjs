import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../lib/three-r187/build/three.module.js'
import {createExhaustFans} from '../src/station/drift/exhaust_fans.js'
import {vessel} from '../src/station/drift/vessel.js'
import {SHIP_DECKS} from '../src/station/drift/decks.js'
import {buildDrift} from '../src/station/drift/build.js'
test('paired exhausts are independent real rotors recessed inside apertured fixed geometry',()=>{
 const root=new T.Group(),fans=createExhaustFans(T,root),unit=fans.add(0,0,0,2.1,1.1,1.1)
 assert.equal(unit.children.length,3)
 const u=fans.units[0],p=u.rotors.map(r=>r.mesh.rotation.z)
 root.updateMatrixWorld(true)
 const ray=new T.Raycaster(new T.Vector3(-2.1*.242+.10,1.1*.295+Math.min(1.1*.33,1.1*.348)+.08,2),new T.Vector3(0,0,-1))
 const hits=ray.intersectObject(u.casing)
 assert.ok(hits.length>0);assert.ok(hits[0].point.z<.42,'recessed open bore, not printed face')
 for(const r of u.rotors){
  const b=new T.Box3().setFromBufferAttribute(r.mesh.geometry.attributes.position)
  assert.ok(b.max.z-b.min.z>.04);assert.ok(b.max.x-b.min.x>.45)
 }
 fans.update(.2,new T.Color(.5,.6,.7));assert.equal(fans.material.color.g,.6)
 assert.ok(u.rotors.every((r,i)=>r.mesh.rotation.z!==p[i]))
 assert.equal(u.casing.rotation.z,0)
 const held=u.rotors.map(r=>r.mesh.rotation.z);fans.update(.9,null,true)
 assert.deepEqual(u.rotors.map(r=>r.mesh.rotation.z),held)
})
test('same two roof fan placements seen from lower weather deck and walkable roof, plus bow unit',()=>{
 const atlas=new T.Texture(),ex=vessel(T,false,null,atlas,atlas,atlas),roof=vessel(T,true,null,atlas,atlas,atlas,SHIP_DECKS[20])
 assert.equal(ex.fans.material.map,atlas);assert.equal(ex.fans.units.length,3);assert.equal(roof.fans.units.length,2)
 const coords=a=>a.fans.units.slice(0,2).map(u=>[u.frame.position.x,u.frame.position.z])
 assert.deepEqual(coords(ex),coords(roof))
 for(const u of roof.fans.units)assert.ok(roof.solid.some(([x,z,w,d])=>x===u.frame.position.x&&z===u.frame.position.z&&w===1.05&&d===.55))
})
function makeCanvas(width,height){return {width,height,getContext:()=>new Proxy({getImageData:()=>({data:new Uint8ClampedArray(width*height*4)})},{get:(o,k)=>o[k]??(()=>{})})}}
test('runtime roof update spins only visible rotor meshes, tags fixed casings, and does not duplicate roof fans from lower hull',async()=>{
 const A=await buildDrift({T,sc:new T.Scene(),IM:{},api:{flags:()=>({}),notify(){},save(){}},id:20,makeCanvas})
 const rot=[],cases=[];A.group.traverse(o=>{if(o.userData.exhaustRotor)rot.push(o);if(o.userData.exhaustCasing)cases.push(o)})
 assert.equal(rot.length,6);assert.equal(cases.length,3)
 assert.ok(cases.every(c=>c.userData.shadowStatic));assert.ok(rot.every(c=>!c.userData.shadowStatic))
 const cam=new T.Vector3(),P=A.spawn,before=rot.map(o=>o.rotation.z)
 A.update(.17,cam,{},null,null,P,.016,false);assert.ok(rot.every((o,i)=>o.rotation.z!==before[i]))
 const now=rot.map(o=>o.rotation.z)
 A.update(.5,cam,{},null,null,P,.016,false,true,true);assert.deepEqual(rot.map(o=>o.rotation.z),now)
})
import {cowlRects,rotorOutline} from '../src/station/drift/cowl_art.js'
import {marineRects} from '../src/station/drift/ship_maritime_atlas.js'
test('approved cowl and impeller sprite samples occupy only new atlas allocations',()=>{
 const entries=Object.entries(cowlRects),prior=Object.values(marineRects)
 for(const [key,[x,y,w,h]] of entries){
  assert.ok(y>=1100&&x>=0&&x+w<=2048&&y+h<=2048,key)
  assert.ok(prior.every(([a,b,c,d])=>x+w<=a||a+c<=x||y+h<=b||b+d<=y),key)
  assert.ok(entries.every(([k,[a,b,c,d]])=>k===key||x+w<=a||a+c<=x||y+h<=b||b+d<=y),key)
 }
 assert.ok(rotorOutline.length>=64&&rotorOutline.every(p=>Math.hypot(...p)<=1.001))
 const atlas=new T.Texture(),root=new T.Group(),fans=createExhaustFans(T,root,atlas);fans.add(0,0,0,2.1,1.1,1.1)
 assert.equal(fans.material.map,atlas);
 const {casing,rotors}=fans.units[0]
 const inRect=(u,v,[x,y,w,h])=>u*2048>=x-.01&&u*2048<=x+w+.01&&(1-v)*2048>=y-.01&&(1-v)*2048<=y+h+.01
 for(const m of [casing,...rotors.map(r=>r.mesh)]){
  const {uv,position}=m.geometry.attributes;assert.equal(uv.count,position.count)
  for(let i=0;i<uv.count;i+=3)assert.ok(entries.some(([,r])=>[i,i+1,i+2].every(j=>inRect(uv.getX(j),uv.getY(j),r))),'one painted atlas region per triangle')
 }
 for(const r of rotors){assert.ok(r.mesh.position.z<.5);assert.ok(r.mesh.geometry.boundingSphere.radius>.23)}
})
