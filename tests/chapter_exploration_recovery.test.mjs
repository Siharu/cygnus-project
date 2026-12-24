import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStory,migrate,hqHandoverState} from '../src/station/story/core.js';
import {cityMissionReady,chapterTerminal} from '../src/station/story/chapter.js';
import {guide,selectAssignment,unlocks} from '../src/station/story/guide.js';
import {createEncounter,canStartFigure,canVanish,hidden,figureVisible,ROUTE} from '../src/station/story/encounter.js';
import {cliffRopeState} from '../src/station/story/cliff_rope.js';
import {travelBlock} from '../src/station/story/travel.js';
import {BUILDINGS} from '../src/station/city_layout.js';
import {expand} from '../src/station/city_expand.js';
import {cityBuildingFootprint} from '../src/station/city_modular.js';
import {completeHqInquiries} from './hq_inquiries_fixture.mjs';

const city={map:2,room:-1,x:0,z:1005,figureSearchPoint:{x:0,z:1005}};
const station={map:0,room:-1,x:0,z:0};
const reload=(s)=>createStory(migrate(JSON.parse(JSON.stringify(s.S))));
function chapter(expanded=true){
 const s=createStory();s.flag('chapterOne');if(expanded)s.flag('chapterExpanded');return s;
}
function handover(s,areas=['control','equipment','briefing','cottage']){
 s.flag('arrived');for(const a of areas)s.search(a);
 const packet=s.draft({type:'station'});s.transmit(packet.id,true);s.tick(2);s.tick(4);
 completeHqInquiries(s);
}
const stationFlags=['barking','bimoOut','bimoScoutDemo','bimoOutside','logbookReviewed',
 'shuMet','wtower','wtch','perimeterTracksObserved','survey','relayChecked','mapSeen'];
const permutations=a=>a.length? a.flatMap((x,i)=>permutations(a.filter((_,j)=>i!==j)).map(p=>[x,...p])):[[]];

test('all 24 initial clue orders, with reload after every find, keep exactly the genuine completion',()=>{
 for(const order of permutations(['control','equipment','briefing','cottage'])){
  let s=chapter();s.flag('arrived');
  for(let i=0;i<order.length;i++){
   s.search(order[i]);s=reload(s);
   assert.equal('OP-01' in s.S.done,i===3);
   assert.equal(Object.keys(s.S.flags.searched).length,i+1);
  }
  assert.equal(guide(s.S,station).title,'Report to WNCORE');
 }
});

test('early city save returns to the actual missing station step and can later resume the encounter',()=>{
 let s=chapter();s.S.player=city;s.flag('cityVisited');s.S.flags.assignmentFocus='island-survey';
 s=reload(s);
 assert.equal(cityMissionReady(s.S),false);assert.equal(canStartFigure(s.S,true),false);
 assert.equal(guide(s.S,city).target.map,0);
 assert.match(guide(s.S,city).text,/Return to the station/);
 assert.equal(selectAssignment(s.S,'island-survey',city),false);
 assert.equal(cliffRopeState(s.S,city).installed,true);
 assert.equal(travelBlock(s.S,2,3),undefined);assert.equal(travelBlock(s.S,3,0),undefined);
 // Returning does not manufacture evidence or station responses.
 assert.equal(s.S.flags.stationReport,undefined);assert.equal(s.S.msgs.length,0);
 s.S.player=station;handover(s);
 for(const k of stationFlags.filter(k=>k!=='perimeterTracksObserved'))s.flag(k);
 assert.equal(cityMissionReady(s.S),false);assert.equal(canStartFigure(s.S,true),false);
 assert.equal(guide(s.S,station).title,'Inspect the boot tracks');
 s.flag('perimeterTracksObserved');s=reload(s);
 assert.equal(cityMissionReady(s.S),true);
 // An obsolete cached numbered objective cannot prevent genuine city progress.
 delete s.S.done['OP-07'];delete s.S.done['OP-08'];delete s.S.done['OP-09'];
 assert.equal(travelBlock(s.S,0,3),undefined);
 assert.equal(canStartFigure(s.S,false),false);
 assert.equal(canStartFigure(s.S,true),true);
 assert.equal(guide(s.S,city).title,'Search the city');
 assert.deepEqual(guide(s.S,city).target,{map:2,room:-1,x:0,z:1005});
});

test('outdoor city road guidance is optional, interior exit actionable, watched figure recovers last sighting',()=>{
 const s=chapter();handover(s);for(const k of stationFlags)s.flag(k);
 s.flag('cityVisited');
 assert.equal(guide(s.S,{...city,z:797}).title,'Verify access to the city');
 assert.equal(guide(s.S,{...city,room:9}).title,'Return to the street');
 s.flag('sighted');s.flag('figureApproach','watch');s.flag('figureLastSeen',{x:-7,z:1014});
 const g=guide(s.S,{...city,figureMoving:{x:-21,z:1016},figureVisible:false});
 assert.equal(g.title,'Keep the figure in sight');
 assert.deepEqual(g.target,{map:2,room:-1,x:-7,z:1014});
 assert.deepEqual(guide(s.S,{...city,figureMoving:{x:-21,z:1016},figureVisible:true}).target,{map:2,room:-1,x:-21,z:1016});
 s.flag('encounter');assert.equal(canStartFigure(s.S,true),false);
 assert.equal(guide(s.S,{map:7,room:-1}).title,'Return to the city');
 s.flag('escaped');assert.equal(guide(s.S,city).target.map,0);
});

test('lost transmission and response timers are restored exactly once, without acknowledging unanswered questions',()=>{
 let s=chapter();s.flag('arrived');for(const k of ['control','equipment','briefing','cottage'])s.search(k);
 const packet=s.draft({type:'station'});s.transmit(packet.id,true);
 s.S.timers=[];s=reload(s);s=reload(s);
 assert.equal(s.S.timers.filter(t=>t.kind==='sent'&&t.arg===packet.id).length,1);
 s.tick(2);assert.equal(s.S.flags.stationReport,true);
 s.S.timers=[];s=reload(s);s.tick(4);
 assert.equal(s.S.msgs.filter(m=>m.id==='hq_missing').length,1);
 const reply=s.reply('hq_missing','who',true);s.tick(2);
 s.S.timers=[];s=reload(s);s=reload(s);s.tick(8);
 assert.equal(s.S.msgs.filter(m=>m.id==='hq_missing_who').length,1);
 assert.equal(s.S.msgs.find(m=>m.id===reply.id).state,'Sent');
 assert.equal(hqHandoverState(s.S).complete,false);
 assert.equal(hqHandoverState(s.S).answeredCount,0);
 assert.equal(s.reply('hq_missing','copy',true),null);
 assert.equal(s.S.msgs.some(m=>m.id==='hq_missing_when'),false);
});

test('city debrief takes priority over stale station survey; queued packet resumes the same ID',()=>{
 let s=chapter(false);s.flag('wtower');s.flag('wtch');s.flag('escaped');s.flag('encounter');
 const d=s.draft({type:'cityCall'});s.transmit(d.id,false);s=reload(s);
 let confirm;const api={prompt(_t,_p,_l,cb){confirm=cb;},toast(){}};
 assert.ok(chapterTerminal(s,api,()=>{}));assert.equal(typeof confirm,'function');
 confirm();s.tick(2);assert.equal(s.S.flags.cityCallSent,true);
 assert.equal(s.S.msgs.filter(m=>m.type==='cityCall').length,1);
 assert.equal(s.S.msgs.some(m=>m.type==='survey'),false);
 s.flag('cityCall');assert.equal(guide(s.S,city).title,'Return to the station');
 s.flag('signalTraced');assert.equal(guide(s.S,city).title,'Chapter 1 complete');
});


const physicalCityBoxes=()=>[...BUILDINGS,...expand().buildings].map(([k,x,z,flip])=>{
  const {a,b}=cityBuildingFootprint(k,flip);
  if(typeof x==='string')x=+x.slice(1)+(x[0]==='e'?-a/2:a/2);
  if(typeof z==='string')z=+z.slice(1)+(z[0]==='s'?-b/2:b/2);
  return {x,z,rx:a*.47,rz:b*.47};
 });

test('figure stands visibly on the avenue and actually vanishes behind the current modular shop row',()=>{
 const boxes=physicalCityBoxes();
 const [startX,startZ]=ROUTE[0], [endX,endZ]=ROUTE.at(-1);
 assert.equal(figureVisible({x:0,z:5},{x:startX,z:startZ},boxes,23),true);
 // Historical terminal (-21,15.6) was an open alley, not hidden.
 assert.equal(hidden(-21,15.6,boxes),false);
 assert.equal(hidden(endX,endZ,boxes),true);
 for(let i=1;i<ROUTE.length;i++){
  const [x0,z0]=ROUTE[i-1],[x1,z1]=ROUTE[i];
  for(let n=0;n<=20;n++){
   const x=x0+(x1-x0)*n/20,z=z0+(z1-z0)*n/20;
   assert.ok(boxes.every(b=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.rx),Math.max(0,Math.abs(z-b.z)-b.rz))>.75),'swept actor radius clears every building');
  }
 }
 assert.equal(canVanish({x:endX,z:endZ,leg:ROUTE.length-1},{x:-7,z:13.7},boxes,true),true);
 assert.equal(canVanish({x:endX,z:endZ,leg:ROUTE.length-1},{x:0,z:-40},boxes,true),false);
 assert.equal(canVanish({x:startX,z:startZ,leg:3},{x:0,z:10},boxes,true),false);
});


test('actual encounter controller recovers after early visit and only completes when the player is near the occluded corner',()=>{
 // Browser artwork isn't needed for gameplay-controller simulation.
 const previous=globalThis.document;
 const canvas=()=>({width:32,height:32,getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},drawImage(){}
 })});
 globalThis.document={createElement:canvas};
 class Actor{
  constructor(){this.scale={set(){}};this.center={set(){}};this.position={set(){}};this.rotation={};}
 }
 const T={SpriteMaterial:class{},Sprite:Actor,Mesh:Actor,PlaneGeometry:class{},MeshBasicMaterial:class{},CanvasTexture:class{}};
 const frames=Object.fromEntries(['idle','walking','running'].map(k=>[k,Array.from({length:8},()=>[{image:canvas()}])]));
 const s=chapter();s.flag('cityVisited');
 const boxes=physicalCityBoxes().map(b=>({...b,z:b.z+1000}));
 const P={x:0,z:1005},ctx={here:true,origin:{x:0,z:1000},boxes,P};
 try{
  const e=createEncounter({T,sc:{add(){}},story:s,frames,say(){}});
  e.update(.1,ctx);assert.equal(e.active,false);
  handover(s);for(const k of stationFlags)s.flag(k);delete s.S.done['OP-09'];
  e.update(.1,ctx);assert.equal(e.active,true);assert.equal(e.choiceReady,true);
  assert.equal(e.choose('watch'),true);
  // Leaving before the corner cannot invent the visual loss/pursuit.
  P.z=900;
  for(let i=0;i<200;i++)e.update(.1,ctx);
  assert.equal(s.S.flags.encounter,undefined);
  assert.equal(hidden(e.f.x,e.f.z,boxes),true);
  P.x=-7;P.z=1014;
  e.update(.1,ctx);
  assert.equal(s.S.flags.encounter,true);assert.equal(e.active,false);
  assert.equal(s.S.notes.filter(n=>n.id==='figure').length,1);
  assert.equal(s.S.flags.chase,undefined); // subsequent witnessed beat, not an automatic completion.
  e.update(.1,ctx);assert.equal(s.S.notes.filter(n=>n.id==='figure').length,1);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});

test('actual Chapter 1 map and companion discoveries remain usable with a stale numbered objective cache',()=>{
 const s=chapter();handover(s);for(const k of stationFlags)s.flag(k);
 for(const k of ['OP-02','OP-04','OP-05','OP-06','OP-07','OP-08','OP-09'])delete s.S.done[k];
 assert.equal(unlocks(s.S).compass,true);assert.equal(unlocks(s.S).log,true);
 assert.equal(unlocks(s.S).map,true);assert.equal(unlocks(s.S).sneak,true);
 assert.equal(s.choose('Bimo',true).ok,true);assert.equal(unlocks(s.S).scout,true);
 const early=chapter();
 assert.equal(unlocks(early.S).map,false);assert.equal(early.choose('Bimo',true).ok,false);
});


test('reload after a watched figure reaches the old corner sends the player to the known square, not stale zero-distance marker',()=>{
 const previous=globalThis.document;
 const canvas=()=>({width:32,height:32,getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}),fillRect(){},drawImage(){}
 })});
 globalThis.document={createElement:canvas};
 class Actor{
  constructor(){this.scale={set(){}};this.center={set(){}};this.position={set(){}};this.rotation={};}
 }
 const T={SpriteMaterial:class{},Sprite:Actor,Mesh:Actor,PlaneGeometry:class{},MeshBasicMaterial:class{},CanvasTexture:class{}};
 const frames=Object.fromEntries(['idle','walking','running'].map(k=>[k,Array.from({length:8},()=>[{image:canvas()}])]));
 let s=chapter();handover(s);for(const k of stationFlags)s.flag(k);
 s.flag('cityVisited');s.flag('sighted');s.flag('figureApproach','watch');
 // This ROUTE leg is visible before the terminal occlusion, but from this
 // actual last-seen spot the reset actor at ROUTE[0] is behind a building.
 const corner={x:-14,z:1013.7};
 s.flag('figureLastSeen',corner);s.S.player={map:2,room:-1,...corner};
 s=reload(s);
 const boxes=physicalCityBoxes().map(b=>({...b,z:b.z+1000}));
 const P={...corner},ctx={here:true,origin:{x:0,z:1000},boxes,P};
 try{
  const e=createEncounter({T,sc:{add(){}},story:s,frames,say(){}});
  for(let i=0;i<50;i++)e.update(.1,ctx);
  assert.equal(e.active,true);
  assert.equal(e.f.state,'wait');
  assert.equal(e.choiceReady,false);
  assert.equal(figureVisible(P,e.f,boxes,23),false);
  const g=guide(s.S,{...city,...corner,figureWaiting:e.active&&e.f.state==='wait',figureVisible:false});
  assert.deepEqual(g.target,{map:2,room:-1,x:0,z:1005});
  assert.notDeepEqual(g.target,{map:2,room:-1,...corner});
  // Reaching the known approach genuinely reacquires the actor and resumes
  // the already chosen behavior. It never invents a new sighting/choice.
  P.x=0;P.z=1005;e.update(.1,ctx);
  assert.equal(e.f.state,'asked');assert.equal(e.choiceReady,false);
  assert.equal(s.S.flags.figureApproach,'watch');
  assert.equal(s.S.flags.encounter,undefined);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
