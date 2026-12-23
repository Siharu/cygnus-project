import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStory,migrate,priorReportKnowledge } from '../src/station/story/core.js';
import { startHandoverClock,updateHandoverClock,cottageObservation,stationHandoverPacket,recordRouteCaution } from '../src/station/story/field_observations.js';
import { chapterTerminal,traceSignal } from '../src/station/story/chapter.js';
import { thoughtPacket } from '../src/station/story/thinkthunk_state.js';
import { renderThinkThunk } from '../src/station/story/thinkthunk_ui.js';
import { buildThoughtScene } from '../src/station/story/thinkthunk_content.js';
import { inspectMorning } from '../src/station/story/morning.js';
import { useShedRope,useCliffAnchor } from '../src/station/story/cliff_rope.js';
import { figureVisible,ROUTE } from '../src/station/story/encounter.js';
import { travelBlock } from '../src/station/story/travel.js';
import { streetCue } from '../src/station/story/pace.js';

const freshExpanded=()=>{const s=createStory();s.flag('chapterOne');s.flag('chapterExpanded');return s;};
const reload=s=>createStory(migrate(JSON.parse(JSON.stringify(s.S))));
const openDraft=s=>{let out;chapterTerminal(s,{toast(){}},()=>{},null,(draft,callbacks)=>out={draft,...callbacks});return out;};
test('handover mugs cool across midnight, reload and manual rewind; no invented legacy heat',()=>{
  let s=freshExpanded();startHandoverClock(s,{day:0,hour:23.9});
  assert.match(cottageObservation(s.S.flags),/warm when I touch/);
  s=reload(s);assert.equal(updateHandoverClock(s,{day:1,hour:.1}),false);
  assert.equal(updateHandoverClock(s,{day:1,hour:.24}),true);
  assert.doesNotMatch(cottageObservation(s.S.flags),/warm/);
  assert.equal(updateHandoverClock(s,{day:0,hour:23.95}),false);
  assert.doesNotMatch(cottageObservation(createStory().S.flags),/warm/);
});
test('first handover preview only discloses selected observed keepsake; later finds cannot rewrite incoming record',()=>{
  const s=freshExpanded();for(const k of ['cottage','op-control','op-equipment','op-briefing'])s.record({id:k,text:k});
  inspectMorning(s,'photo');inspectMorning(s,'ration');
  const p=stationHandoverPacket(s.S,'photo');
  assert.equal(p.optional,'photo');assert.match(p.observation,/photo of a dog/);assert.doesNotMatch(p.observation,/cat food/);assert.ok(!p.attach.includes('morning-shift'));
  assert.doesNotMatch(stationHandoverPacket(s.S).observation,/photo of a dog|cat food/);
  const d=s.draft({type:'station',observation:p.observation,attach:p.attach,shiftFind:p.optional});s.transmit(d.id,true);
  inspectMorning(s,'log');for(let n=0;n<8;n++)s.tick(1);
  assert.equal(s.S.msgs.find(m=>m.id==='hq_missing').shiftFind,'photo');
});
test('expanded perimeter requires physical tracks and preview; prechecked diagnostics acknowledged without re-climb',()=>{
  let s=freshExpanded();s.flag('wtower');s.flag('wtch');s.flag('relayPrechecked');s.record({id:'relay',text:'Traffic passing.'});
  assert.equal(openDraft(s),undefined);assert.ok(travelBlock(s.S,0,6));
  s.flag('perimeterTracksObserved');s.record({id:'perimeter-tracks',text:'Observed tracks.'});let a=openDraft(s);
  a.onChange({phase:'conclude',selected:'ridge-check'});assert.equal(a.onConfirm(),false);
  a.onChange({phase:'preview',selected:'ridge-check'});assert.match(thoughtPacket(a.draft).observation,/Four sessions still open/);assert.ok(thoughtPacket(a.draft).attach.includes('relay'));
  s=reload(s);a=openDraft(s);assert.equal(a.draft.phase,'preview');assert.equal(a.onConfirm(),true);
  s.tick(4);let call;chapterTerminal(s,{toast(){}},()=>{},{open(_id,c){call=c;return true;}});
  assert.match(call.lines[1][1],/diagnostic reading/);for(let i=0;i<call.lines.length;i++)call.advance(i);
  assert.ok(s.S.flags.relayChecked&&s.S.flags.survey);assert.equal(travelBlock(s.S,0,6),undefined);
});
test('city packet omits withheld sighting and compound, still retains minimum localized hazard; chosen toggles survive reload',()=>{
  let s=freshExpanded();for(const k of ['survey','escaped','cityVisited','encounter','chase','treeLine','baseSeen','street','streetDark'])s.flag(k);
  s.flag('figureApproach','watch');s.record({id:'figure',title:'An unidentified man',text:'Watched from a distance',location:'city'});s.record({id:'army-base-sighting',title:'Compound',text:'Abandoned compound',location:'Abandoned military base'});
  let a=openDraft(s);a.onChange({phase:'conclude',selected:'avoid-area'});a.onChange({phase:'preview',selected:'avoid-area'});
  const privatePacket=thoughtPacket(a.draft);assert.doesNotMatch(privatePacket.observation,/compound|streetlights were out/);assert.match(privatePacket.observation,/cannot recommend/);assert.deepEqual(privatePacket.attach,[]);assert.equal(privatePacket.context.base,false);
  const html=renderThinkThunk(a.draft.scene,{phase:'preview',selected:a.draft.selected,packetDraft:a.draft,packet:privatePacket});assert.ok(html.includes(privatePacket.report));assert.match(html,/Keep private/);
  a.onChange({phase:'preview',selected:'avoid-area',included:['army-base-sighting']});s=reload(s);a=openDraft(s);
  assert.ok(a.draft.included.includes('army-base-sighting'));assert.match(thoughtPacket(a.draft).observation,/Abandoned compound/);assert.equal(a.onConfirm(),true);
  assert.deepEqual(priorReportKnowledge(s.S),{city:'none',base:false});s.tick(4);assert.deepEqual(priorReportKnowledge(s.S),{city:'visited',base:true});
  recordRouteCaution(s);recordRouteCaution(s);assert.equal(s.S.notes.filter(n=>n.id==='survey-city-route-caution').length,1);
});
test('new watch recollection and street darkness never assume a hail, visible skyline or power',()=>{
  const s=freshExpanded();for(const k of ['cityVisited','encounter','street','beyond','treeLine'])s.flag(k);s.flag('figureApproach','watch');
  const scene=buildThoughtScene('cityCall',s.S);assert.match(scene.thoughts.find(t=>t.id==='figure').text,/didn’t speak/);assert.ok(!scene.thoughts.some(t=>t.id==='street'||t.id==='sighting'));
  const f=s.S.flags;delete f.encounter;delete f.street;streetCue(f,-160,true);assert.equal(f.streetDark,undefined);
});
test('prepared player must explicitly pick up early rope and can secure it on first cliff interaction',()=>{
  const s=freshExpanded(),shed={map:0,building:'shed'},cliff={map:3,room:-1};
  assert.equal(useShedRope(s,shed),'seen');assert.equal(useShedRope(s,shed),'seen');
  assert.equal(useShedRope(s,shed,true),'collected');assert.equal(useCliffAnchor(s,cliff),'tied');
});
test('figure visibility rejects solid wall, far and hidden actor',()=>{
  const [x,z]=ROUTE[0],p={x:0,z:10},fig={x,z};
  assert.equal(figureVisible(p,fig,[]),true);assert.equal(figureVisible({x:0,z:-90},fig,[]),false);
  assert.equal(figureVisible(p,fig,[{x:-2.5,z:17.5,rx:3,rz:2}]),false);
});
test('final two knock callback is earned only when actual cottage door was knocked',()=>{
  const s=freshExpanded();s.flag('cityCall');s.flag('erinaReacted');s.receive('erina_where');s.S.msgs.find(m=>m.id==='erina_where').read=true;
  const api={sfx(){},say(){}};let line;const capture=(_title,text)=>line=text;
  traceSignal(s,api,'op-control',()=>{},capture);assert.doesNotMatch(line,/how I knocked/);
  s.flag('knocked');traceSignal(s,api,'op-control',()=>{},capture);assert.match(line,/how I knocked/);
});
