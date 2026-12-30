import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../lib/three-r187/build/three.module.js'
import {layout} from '../src/station/tide/layout.js'
import {buildShore} from '../src/station/tide/shore.js'
import {createHunt,hazardAt} from '../src/station/tide/hunt.js'
import {fresh,migrate} from '../src/station/story/core.js'
import {recordExploration,regionSurveyed} from '../src/station/story/chart_exploration.js'
import {travelBlock} from '../src/station/story/travel.js'
import {selectSky,advanceSky,skyState} from '../src/station/tide/sky.js'
import {createTideAudio} from '../src/station/tide/sound.js'
async function read(name){
 const b=await readFile(new URL('../assets/game/tide/'+name,import.meta.url))
 return name.endsWith('.bin')?b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength):JSON.parse(b)
}
const noop=()=>{}
for(const id of [10,11])test('Route, journal, combat, restore '+id,async()=>{
 const S=fresh(),f=S.flags,sc=new T.Scene()
 f.cityCall=true
 const api={flags:()=>f,save:k=>f[k]=true,allowed:()=>true,notify:noop,fx:noop,hurt:()=>true}
 const A=await buildShore({T,sc,api,IM:{},id,read,portrait:{width:512,height:96}})
 A.setVisible(true)
 if(id===11){
  const at={x:A.O,z:A.O-25}
  A.hunt.update(at,.1,false);assert.equal(A.hunt.active,false)
  f.tideEast=true;A.hunt.update(at,.1,false);assert.equal(A.hunt.active,false)
  f.tideWest=true;A.hunt.update(at,.1,false);assert.equal(A.hunt.active,false);assert.equal(A.hunt.list.length,0)
  delete f.tideEast;delete f.tideWest;A.reset()
 }
 for(const {x,z,dx,dz} of A.segments)for(let j=0;j<=48;j++){
  const p={x:A.O+x+dx*j/48,z:A.O+z+dz*j/48},q={...p}
  A.col(q);assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<1.3)
 }
 for(const obj of A.objects){
  const p={x:obj.x,z:obj.z};A.col(p);assert.ok(Math.hypot(p.x-obj.x,p.z-obj.z)<1)
  if(obj.fn)obj.fn()
 }
 const P={...A.spawn,map:id,room:-1,started:true}
 A.update(.1,new T.Vector3(),{},null,null,P,.016,false)
 assert.ok(recordExploration(S,P,A.bounds));S.player=P
 const save=migrate(JSON.parse(JSON.stringify(S)));assert.ok(save);assert.ok(regionSurveyed(save.exploration,id))
 assert.equal(migrate({...S,player:{...P,room:0}}),null)
 for(const h of A.hunt.list){
  const {s}=h,p={x:s.home.x,y:s.home.y+2.5},phases=new Set(),moves=new Set()
  for(let i=0;i<3600&&s.phase!=='gone';i++){
   h.step(1/60,p,true);phases.add(s.phase)
   if(i%6===0){
    h.draw();sc.updateMatrixWorld(true)
    let n=0;sc.traverseVisible(m=>{if(m.isMesh&&m.name){n++;assert.ok(m.matrixWorld.elements.every(Number.isFinite),m.name)}})
    if(s.phase==='strike'){moves.add(s.name);if(!s.boss||s.form)assert.ok(n>9)}
   }
   if(s.phase==='recover'&&s.age>.75)assert.ok(A.hunt.swing({P:{x:A.O+p.x,z:A.O+p.y,hz:-1}})?.hit)
  }
  assert.ok(phases.has('unmake'));assert.equal(s.phase,'gone');assert.ok(f[s.flag]);assert.equal(moves.size,s.boss?5:3)
 }
 A.reset();assert.ok(A.hunt.list.every(h=>h.s.phase==='gone'))
})
test('City report unlock and return routes',()=>{
 const S=fresh();assert.ok(travelBlock(S,6,10));S.flags.cityCall=true
 for(const [a,b] of [[6,10],[10,11],[11,10],[10,6]])assert.equal(travelBlock(S,a,b),undefined)
 assert.ok(travelBlock(S,0,11));assert.equal(travelBlock(S,0,11,true),undefined)
})
test('Warning bands, roll, grab, escape, defeat',()=>{
 const h={at:{x:0,y:0},ring:true,r:2.13}
 assert.equal(hazardAt(h,h.at),false);assert.ok(hazardAt(h,{x:2,y:0}))
 let hits=0
 const H=createHunt({kind:9,x:0,z:0,save:noop,notify:noop,fx:noop,hurt:()=>{hits++;return 'down'}})
 const p={x:0,y:1}
 function until(target,dodge=false){for(let i=0;i<650;i++){H.step(1/60,p,dodge);if(H.s.phase===target)return}assert.fail(target)}
 until('recover',true);assert.equal(hits,0)
 for(let i=0;i<40;i++)H.step(1/60,p)
 assert.ok(H.cut(p,{x:0,y:-1},3))
 until('held');H.cut(p);assert.equal(H.s.phase,'held');H.cut(p);assert.equal(H.s.phase,'recover')
 until('held');until('sleep');assert.equal(hits,1);assert.equal(H.s.hp,5)
})
test('Sky returns and reset',()=>{
 for(const map of [0,1,2,3,4,5,6,7,8,9])assert.equal(selectSky(map,{skyMode:2}),0)
 for(const map of [10,11])assert.equal(selectSky(map,{skyMode:2}),2)
 for(let k=1;k<=9;k++){for(let j=0;j<200;j++)advanceSky(.016,k);assert.equal(skyState.mode,k);assert.equal(skyState.weight,1)}
 advanceSky(.01,0);assert.equal(skyState.mode,0)
})
test('Creature effects honor mute and stop',async()=>{
 const starts=[],stops=[],ac={currentTime:0,decodeAudioData:async()=>({}),createBufferSource:()=>({connect:noop,playbackRate:{},start:(...a)=>starts.push(a),stop:t=>stops.push(t)}),createGain:()=>({connect:noop,gain:{setValueAtTime:noop,linearRampToValueAtTime:noop,cancelScheduledValues:noop,setTargetAtTime:noop}})}
 let enabled=true
 const sound=createTideAudio(()=>ac,()=>({}),()=>enabled,async()=>({ok:true,arrayBuffer:noop}))
 await sound.prepare('choir')
 sound.call(1);sound.call(3);enabled=false;sound.call(0)
 assert.deepEqual(starts.map(a=>a[1]),[2,6]);sound.clear()
 assert.equal(starts.length,2);assert.ok(stops.length>=2)
})

test('Mix pauses on map exit and does not restart the bed every frame',async()=>{
 const plays=[],stops=[]
 const ac={currentTime:3,decodeAudioData:async()=>({}),createBufferSource:()=>({connect:noop,playbackRate:{},start:(...a)=>plays.push(a),stop:t=>stops.push(t)}),createGain:()=>({connect:noop,gain:{setValueAtTime:noop,linearRampToValueAtTime:noop,cancelScheduledValues:noop,setTargetAtTime:noop}})}
 const sound=createTideAudio(()=>ac,()=>({}),()=>true,async()=>({ok:true,arrayBuffer:noop}))
 await Promise.all(['tide','field'].map(k=>sound.prepare(k)))
 sound.listen(10);sound.listen(10);sound.listen(10,true);assert.equal(plays.length,1)
 sound.listen(11);assert.equal(plays.length,2);assert.equal(stops.length,1)
 sound.listen(0);assert.equal(stops.length,2)
})

import {isoMove,isoFacing,isoRotation} from '../src/station/tide/native.js'
test('Isometric view, movement and B8 cells agree in every direction',()=>{
 const lens=new T.OrthographicCamera(-20,20,15,-15,.1,400)
 lens.position.set(22,22,22);lens.lookAt(0,0,0);lens.updateMatrixWorld()
 assert.ok(lens.quaternion.angleTo(isoRotation(T))<1e-6)
 const zero=isoMove(0,0);assert.deepEqual(zero,{x:0,z:0})
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,right=Math.round(Math.sin(a)),down=-Math.round(Math.cos(a))
  const {x,z}=isoMove(right,down)
  assert.ok(Math.abs(Math.hypot(x,z)-1)<1e-8)
  assert.equal(isoFacing(x,z),i)
  const p=new T.Vector3(x,0,z).project(lens)
  assert.equal(Math.sign(Math.round(p.x*100))||0,right||0)
  assert.equal(Math.sign(Math.round(-p.y*100))||0,down||0)
 }
})

test('Chapter 1 gate holds for both receiver orders, stale flags, rolls and arena saves',async()=>{
 const flags={tideWitness:true,cityCall:true},messages=[]
 const api={flags:()=>flags,save:k=>flags[k]=true,allowed:()=>true,notify:v=>messages.push(v),fx:noop,hurt:noop}
 const A=await buildShore({T,sc:new T.Scene(),api,IM:{},id:11,read:async name=>assert.fail('Blocked rig '+name)})
 const O=A.O
 assert.equal(A.locked,true)
 assert.equal(A.objects.some(o=>o.n.includes('final entry')),false)
 const gate=A.objects.find(o=>o.n.includes('locked checkpoint'))
 gate.fn();assert.match(messages.pop(),/chained/)
 for(const order of [['west','east'],['east','west']]){
  flags.tideWest=flags.tideEast=false
  for(const side of order)A.objects.find(o=>o.n.includes(side+' receiver')).fn()
  assert.match(messages.pop(),/sealed/)
  assert.equal(A.skyMode,2)
  assert.equal(A.hunt.list.length,0)
  assert.equal(A.hunt.swing({P:A.spawn}),null)
 }
 for(let x=-17;x<=17;x++)for(let z=-47;z<=-13;z++){
  if(Math.hypot(x,z+30)>17)continue
  const p={x:O+x,z:O+z}
  A.resume(p);assert.deepEqual(p,A.spawnEnd)
 }
 for(let x=-15;x<=15;x+=.25){
  const p={x:O+x,z:O-9}
  for(let i=0;i<40;i++){
   p.z-=.75;A.col(p)
   assert.ok(Math.hypot(p.x-O,p.z-O+30)>=17.45)
  }
 }
 const atReceiver={x:O+31,z:O-26}
 const before={...atReceiver};A.resume(atReceiver);assert.deepEqual(atReceiver,before)
})
test('Water uses the local shoreline, actual precipitation and wind independently of camera',async()=>{
 const api={flags:()=>({}),save:noop,allowed:()=>false,notify:noop,fx:noop,hurt:noop}
 const A=await buildShore({T,sc:new T.Scene(),api,IM:{},id:10,read})
 const sea=A.water,depth=sea.geometry.getAttribute('blend')
 assert.equal(depth.count,A.ground.geometry.attributes.position.count)
 const u=sea.material.uniforms
 assert.equal(u.focus,undefined)
 const tick=(wx,t)=>A.update(t,new T.Vector3(),wx,null,null,A.spawn,.016,false)
 tick({cloud:1,rain:0,wind:0},1)
 assert.equal(u.uWaterMotion.value.y,0)
 tick({rain:.84,wind:3,wdx:0,wdz:-1},1.12)
 assert.equal(u.uWaterMotion.value.y,.84)
 assert.ok(u.uWaterMotion.value.z>.9)
 assert.ok(u.uWaterDrift.value.y<0)
 for(let i=0;i<depth.count;i+=27){
  const pos=sea.geometry.attributes.position
  if(Math.abs(pos.getX(i))>68||Math.abs(pos.getZ(i))>77)continue
  const wet=A.waterAt(A.O+pos.getX(i),A.O+pos.getZ(i))
  if(Math.abs(depth.getX(i))>.02)assert.equal(wet!==null,depth.getX(i)>0)
 }
})

import {createDayNight} from '../src/station/day_night.js'
import {shoreUniforms,syncShoreLight,projectScenery} from '../src/station/tide/lighting.js'
test('World light, moon phase, storm, lamp controls and shadow settings',()=>{
 const tod=createDayNight({T,search:''}),L=layout(10),cam=new T.Vector3(L.O+22,22,L.O+22)
 const u=shoreUniforms(T);u.shade={value:new T.Color()}
 function lightAt(h,w={},shadows=true){
  tod.setHour(h);tod.update(0,w);syncShoreLight(u,tod,w,cam,L,shadows)
  const body=tod.activeBody==='moon'?u.uMoonWorld.value:u.uSunWorld.value
  assert.ok(u.uLightPath.value.dot(new T.Vector2(body.x,body.z))<0)
  assert.equal(u.uLamps.value,tod.lampFactor)
  return u.uLightPath.value.clone()
 }
 const morning=lightAt(7),noon=lightAt(12.5)
 assert.ok(morning.length()>noon.length());assert.equal(u.uLamps.value,0)
 const clear=u.uCastStrength.value
 lightAt(12.5,{cloud:1,wind:3,rain:.9})
 assert.ok(u.uCastStrength.value<clear*.55);assert.ok(u.uLamps.value>.4)
 const dusk=lightAt(18.6);assert.ok(u.uLamps.value>.4)
 assert.ok(morning.x*dusk.x<0)
 tod.setMoonPhase(.5);lightAt(.5)
 assert.equal(u.uLamps.value,1);assert.ok(u.uMoonPower.value>.97)
 assert.ok(u.uCastStrength.value>0)
 const dir=u.uMoonWorld.value.clone()
 lightAt(2.5);assert.ok(dir.distanceTo(u.uMoonWorld.value)>.05)
 tod.setMoonPhase(0);lightAt(.5)
 assert.equal(u.uMoonPower.value,0);assert.equal(u.uCastStrength.value,0)
 lightAt(12.5,{},false);assert.equal(u.uCastStrength.value,0)
})
test('Tree and building reflections stay anchored while shadows change direction',()=>{
 const u=shoreUniforms(T),layers=[]
 function makeCanvas(){
  const calls=[]
  layers.push(calls)
  return {getContext:()=>({setTransform:(...x)=>calls.push(x),clearRect:()=>{},drawImage:img=>calls.push(img.id)})}
 }
 const fixture={x:4,z:-3,h:6,w:4,ax:.5,y:0,c:.08}
 const run=projectScenery(T,{bld_shed:{id:'shed'},fol_tree:{id:'tree'}},
  {bld_shed:[fixture],fol_tree:[{...fixture,x:8}]},u,makeCanvas)
 assert.ok(layers[0].includes('tree')&&layers[0].includes('shed'))
 const mirror=u.uMirror.value.version
 u.uCastStrength.value=.5;u.uLightPath.value.set(.4,.7);run()
 const version=u.uCast.value.version
 assert.ok(layers[1].includes('tree')&&layers[1].includes('shed'))
 run();assert.equal(u.uCast.value.version,version)
 const transform=layers[1][1]
 u.uLightPath.value.set(-1,2);run()
 assert.ok(u.uCast.value.version>version)
 assert.notDeepEqual(transform,layers[1][6])
 assert.equal(u.uMirror.value.version,mirror)
})
test('Lamp halos and both shore shaders share one clock across map changes',async()=>{
 const tod=createDayNight({T,search:''}),sc=new T.Scene()
 const api={flags:()=>({tideWest:true,tideEast:true}),save:noop,allowed:()=>true,notify:noop,fx:noop,hurt:noop}
 for(const id of [10,11]){
  const A=await buildShore({T,sc,api,IM:{street_lamp:{width:69,height:135}},id,read})
  const u=A.water.material.uniforms,halo=A.group.getObjectByName('bulbs')
  assert.equal(A.ground.material.uniforms.uLamps,u.uLamps)
  for(const h of [12.5,18.6,.5,12.5]){
   tod.setHour(h)
   A.update(2,new T.Vector3(),{},tod,null,A.spawn,.02,false)
   assert.equal(halo.material.uniforms.power.value>0,h!==12.5)
   assert.equal(u.uDay.value,tod.daylight)
   if(id===11)assert.equal(A.hunt.list.length,0)
  }
 }
})
