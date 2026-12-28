import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {createBimoActor} from '../assets/companion/bimo.js';
import {createShu} from '../assets/companion/companion.js';
import {affectionPetFrame as petFrame, canOfferGreeting, greetingFrame, shuPickupReaction, SHU_BELLY_ANCHORS} from '../src/station/companion_affection.js';

const names=['Bimo','Shu'];
const actualFrame=(animal,{row,frame})=>new URL('../assets/companion/SHU_BIMO_sprite_pack_v2/'+animal.toLowerCase()+'/previous_atlas/frames/row_'+String(row).padStart(2,'0')+'/frame_'+String(frame+1).padStart(2,'0')+'.png',import.meta.url);
test('pet and pickup sequences select existing v2 source art, not generated replacement frames',()=>{
 for(const name of names){
  const picks=Array.from({length:48},(_,i)=>petFrame(name,i/24));
  for(const p of picks)assert.ok(existsSync(actualFrame(name,p)),JSON.stringify(p));
  assert.ok(new Set(picks.map(p=>p.row+':'+p.frame)).size>=5);
 }
 for(let i=0;i<=36;i++)for(const phase of ['lifting','held','lowering','done']){
  const p=shuPickupReaction({phase,amount:i/36,holdAge:i/24,settleAge:i/24});
  assert.ok(existsSync(actualFrame('Shu',p)),p.id);
  assert.ok(SHU_BELLY_ANCHORS[p.id]);
 }
 assert.equal(shuPickupReaction({phase:'lifting',amount:0}).id,'r8f1');
 assert.equal(shuPickupReaction({phase:'lifting',amount:1}).id,'r6f4');
 assert.equal(shuPickupReaction({phase:'done',settleAge:1}).id,'r8f1');
});
test('greeting is a bounded, explicitly safe visual action',()=>{
 for(const name of names){
  const ready={animal:name,near:true,calm:true,safeGround:true};
  assert.ok(canOfferGreeting(ready));
  for(const denied of [{near:false},{calm:false},{safeGround:false},{busy:true},{combat:true},{pursuit:true},{cooldown:.1}])
   assert.equal(canOfferGreeting({...ready,...denied}),false);
  assert.equal(greetingFrame(name,-1),0);
  assert.equal(greetingFrame(name,600),name==='Bimo'?59:47);
 }
 assert.equal(canOfferGreeting({animal:'constructor',near:true,calm:true,safeGround:true}),false);
 assert.equal(greetingFrame('constructor',1),null);
});
// Minimal canvas shim keeps real Three.js actor transforms, visibility and
// texture identities testable in Node without claiming visual WebGL acceptance.
class Canvas {
 width=1;height=1;
 getContext(){
  return {
   drawImage(){},
   createRadialGradient:()=>({addColorStop(){}}),
   fillRect(){},
   getImageData:()=>({data:Uint8Array.from({length:this.width*this.height*4},(_,i)=>i%4===3?255:0)})
  };
 }
}
function fixture(name) {
 globalThis.document={createElement:()=>new Canvas()};
 const frame=(r,i)=>{
  const cv=new Canvas();cv.width=60+i;cv.height=75+r;
  return {tex:new T.CanvasTexture(cv),w:cv.width,h:cv.height,bx:cv.width/2,by:cv.height,boxH:cv.height};
 };
 const frames={row:Array.from({length:10},(_,r)=>Array.from({length:8},(_,i)=>frame(r,i))),walk:Array.from({length:8},()=>Array.from({length:8},(_,i)=>frame(1,i))),run:Array.from({length:8},()=>Array.from({length:8},(_,i)=>frame(2,i)))};
 let n=0;const actor=(name==='Bimo'?createBimoActor:createShu)({T,sc:new T.Scene(),frames,rnd:()=>++n%10/10});
 const ctx={P:{x:2,z:4},drifter:{x:3,z:5},zone:'station',quat:new T.Quaternion(),col(){},clamp(){},mv:0,pinned:true,castOpacity:.3,brain:true,scene:'waitForPet'};
 let t=0;const tick=(extra={})=>actor.update(t+=1/30,1/30,{...ctx,...extra});
 tick();
 return {actor,frames,tick,ctx};
}
for(const name of names)test(name+' actor follows dynamic pet source frame and restores visibility after greeting without moving footprint',()=>{
 const {actor,frames,tick,ctx}=fixture(name);
 const loc=()=>[actor.state.x,actor.state.z];
 const start=loc(),person={x:ctx.P.x+1,z:ctx.P.z+1};
 for(const age of [0,.55,1.8]){
  const pick=petFrame(name,age);
  tick({petContact:true,petAge:age,drifter:person,turn:2});
  assert.equal(actor.mesh.material.map,frames.row[pick.row][pick.frame].tex);
  assert.deepEqual(loc(),start);
  const h=actor.petSocket(person,2,age);
  assert.ok(Number.isFinite(h.frameY)&&Number.isFinite(h.planeOffsetY));
 }
 tick({greeting:{active:true,composited:false}});
 assert.equal(actor.mesh.visible,true);
 tick({greeting:{active:true,composited:true}});
 assert.equal(actor.state.greeting,true);
 assert.equal(actor.mesh.visible,false);assert.equal(actor.castSh.visible,false);assert.equal(actor.sh.visible,true);
 assert.deepEqual(loc(),start);
 tick();assert.equal(actor.state.greeting,false);assert.equal(actor.mesh.visible,true);
 actor.hide();assert.equal(actor.mesh.visible,false);assert.equal(actor.state.greeting,false);
});
test('Shu dynamic carry crop is cached per original frame; pair handover preserves contact and hides duplicates',()=>{
 const {actor,frames,tick}=fixture('Shu'),base=actor.carryArt();
 const reaction=shuPickupReaction({phase:'lifting',amount:.5}),art=actor.carryArt(reaction);
 assert.notEqual(art,base);assert.equal(actor.carryArt(reaction),art);assert.equal(actor.carryArt(),base);
 assert.ok(Number.isFinite(art.bellyOffsetX)&&Number.isFinite(art.bellyOffsetY));
 const ground={x:actor.state.x,z:actor.state.z,y:0};
 const world={x:ground.x,y:1,z:ground.z};
 const pairContact={ground,world,reaction,mirror:true,weight:.5,airborne:true,composited:false};
 tick({pairContact});
 assert.equal(actor.mesh.material.map,art.tex);assert.equal(actor.mesh.visible,true);
 assert.deepEqual(actor.mesh.position.toArray(),[world.x,world.y,world.z]);
 tick({pairContact:{...pairContact,composited:true},greeting:{active:true,composited:true}});
 assert.equal(actor.mesh.visible,false);assert.equal(actor.sh.visible,false);assert.equal(actor.state.greeting,false);
 tick({pairContact:{...pairContact,airborne:false,weight:0}});
 assert.equal(actor.mesh.material.map,frames.row[reaction.row][reaction.frame].tex);assert.equal(actor.mesh.visible,true);
 tick();assert.equal(actor.state.mode==='paired',false);
 assert.deepEqual([actor.state.x,actor.state.z],[ground.x,ground.z]);
});
