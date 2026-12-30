import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {createBimoActor} from '../assets/companion/bimo.js';
import {createShu} from '../assets/companion/companion.js';
import {affectionPetFrame as petFrame, canOfferGreeting, greetingFrame, shuPickupReaction, SHU_BELLY_ANCHORS, createShuReleasePresence, companionPenVoice, updateCompanionVoice} from '../src/station/companion_affection.js';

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

test('Shu release presence belongs only to the successful current depot visit and never to saves or companion selection',()=>{
 const release=createShuReleasePresence(),visit={scene:'0:9:depot',met:true,recruited:false};
 const point={x:304.3,z:296.35,irrelevant:'actor state'};
 const meet={...visit,animal:'Shu',wasMet:false,at:point};
 assert.equal(release.at(visit),null); // loading a met save must not resurrect a pen
 for(const invalid of [{animal:'Bimo'},{scene:'0:9:shed'},{scene:'2:9:depot'},{wasMet:true},{met:false},{recruited:true},{at:null},{at:{x:Infinity,z:0}}]){
  assert.equal(release.remember({...meet,...invalid}),false);
  assert.equal(release.at(visit),null);
 }
 assert.equal(release.remember(meet),true);
 assert.deepEqual(release.at(visit),{x:304.3,z:296.35});
 assert.ok(Object.isFrozen(release.at(visit)));
 point.x=123;assert.equal(release.at(visit).x,304.3); // real ground snapshot, not mutable actor state
 for(const invalid of [{scene:'0:-1:'},{scene:'0:9:cottage'},{recruited:true},{met:false}]){
  assert.equal(release.at({...visit,...invalid}),null);
  assert.equal(release.at(visit),null); // returning/releasing recruitment cannot restore old latch
  assert.equal(release.remember({...meet,at:{x:304.3,z:296.35}}),true);
 }
 release.clear();assert.equal(release.at(visit),null);
});
test('actual Shu actor stays visible and grounded after lowering with existing sit/pet/feed controls',()=>{
 const {actor,tick,ctx}=fixture('Shu'),release=createShuReleasePresence();
 const pos=()=>[actor.state.x,actor.state.z],ground={x:actor.state.x,z:actor.state.z,y:0};
 const visit={scene:'0:9:depot',met:true,recruited:false};
 const reaction=shuPickupReaction({phase:'lowering',amount:0});
 tick({pairContact:{ground,world:{...ground,y:1},weight:1,airborne:true,composited:true,reaction}});
 assert.equal(actor.mesh.visible,false);assert.equal(actor.sh.visible,false);
 tick({pairContact:{ground,world:ground,weight:0,airborne:false,composited:false,reaction}});
 assert.equal(actor.mesh.visible,true);assert.equal(actor.sh.visible,true);
 assert.equal(release.remember({...visit,animal:'Shu',wasMet:false,at:actor.state}),true);
 const anchor=release.at(visit),retained={P:{...anchor,vx:0,vz:0},scene:'waitForPet',pinned:true,drifter:{x:ground.x+2,z:ground.z},zone:ctx.zone};
 // Same scene zone as the original carry: no re-place or silhouette pop.
 for(let i=0;i<120;i++){
  tick(retained);
  assert.equal(actor.mesh.visible,true);assert.equal(actor.sh.visible,true);
  assert.equal(actor.state.mode,'act');assert.deepEqual(pos(),[ground.x,ground.z]);
 }
 // Existing pet contact frames still work and the ground stays authoritative.
 assert.equal(actor.pet(retained.drifter),true);
 tick({...retained,petContact:true,petAge:.7});
 assert.equal(actor.state.act,'purr');assert.equal(actor.mesh.visible,true);
 assert.deepEqual(pos(),[ground.x,ground.z]);
 actor.feed();tick(retained);assert.equal(actor.state.act,'scent');assert.equal(actor.mesh.visible,true);assert.deepEqual(pos(),[ground.x,ground.z]);
 // When recruited, the transient is gone immediately. Real actor remains
 // available to the existing follower context; no story or inventory mutations.
 assert.equal(release.at({...visit,recruited:true}),null);
 tick({...retained,pinned:false,scene:null,P:retained.drifter});
 assert.equal(actor.mesh.visible,true);
});
test('post-release settled cat cannot replay the hiding voice; optional genuine pet response remains valid',()=>{
 const play=[],accept=(k)=>(play.push(k),true),s={};
 const pen=companionPenVoice({animal:'Shu',building:'depot',pinned:true,released:false});
 updateCompanionVoice(s,'Shu',{pen,range:2},accept);
 const released=companionPenVoice({animal:'Shu',building:'depot',pinned:true,released:true});
 assert.equal(released,null);
 for(let i=0;i<180;i++)updateCompanionVoice(s,'Shu',{pen:released,range:2},accept);
 assert.deepEqual(play,['Shu_hiding']);
 updateCompanionVoice(s,'Shu',{pen:released,action:'pet',token:{},range:2},accept);
 assert.deepEqual(play,['Shu_hiding','Shu_soft_reply']);
 assert.equal(companionPenVoice({animal:'Bimo',building:'shed',pinned:true,released:false}),'Bimo_shed_whimper');
 assert.equal(companionPenVoice({animal:'Shu',building:'depot',pinned:false,released:false}),null);
});
test('release wiring follows final ground callback in production, keeps ordinary companion UI, and clears on departure/reset',()=>{
 const s=readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 assert.match(s,/const wasMet=!!G\.story\.S\.flags\.shuMet,ground=p\.get\(\)\?\.state;\s*G\.palMenu\(p\.n\)\.actions\[0\]\[1\]\(\);\s*shuRelease\.remember/);
 assert.match(s,/pairedFinish\?\.\(\);/); // existing final ground callback, after C.update
 assert.ok(s.indexOf('C.update(t,dt,ctx)')<s.indexOf('pairedFinish?.()'));
 assert.match(s,/onHeld:\(\)=>fieldLines\(p,scene\.inspect,'Put her down',finish,false,true\)/);
 assert.match(s,/p\.with\|\|!!released\|\|/);
 assert.match(s,/if\(released\)ctx\.scene='waitForPet'/);
 assert.match(s,/if\(BQ==='depot'&&id!=='depot'\)shuRelease\.clear\(\)/);
 assert.match(s,/async restore\(save\)\{shuRelease\.clear\(\)/);
 assert.match(s,/companionPenVoice\(\{animal:p\.n,building:BQ,pinned:ctx\.pinned,released:!!released\}\)/);
 assert.match(s,/const m=G\.palMenu\(p\.n\)/); // no alternate menu or story authority for retained animal
});
