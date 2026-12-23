import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStory,migrate,reportEvidence,priorReportKnowledge,mysteryEvidence} from '../src/station/story/core.js';
import {chapterTerminal,observeSkyline,observeArmyBase,advanceReturnGrace,RETURN_GRACE_SECONDS,returnCareReady,careMenu,traceStep,erinaReaction} from '../src/station/story/chapter.js';
import {buildHandoverLines} from '../src/station/story/handover.js';
import {deepwoodThought,nextDeepwoodThought} from '../src/station/deepwood_layout.js';

const reload=s=>createStory(migrate(JSON.parse(JSON.stringify(s.S))));
const setup=()=>{const s=createStory();s.flag('chapterOne');return s;};
const tick=(s,n=25)=>{for(let i=0;i<n;i++)s.tick(1);};
const send=(s,attach,location='city',connected=true)=>{const d=s.draft({type:'discovery',title:'Field report',location,attach,obsKey:0});s.transmit(d.id,connected);return d;};
const arrivals=s=>s.S.msgs.filter(m=>m.dir==='in').map(m=>m.id.split('#')[0]);
function debrief(s) {
 s.flag('survey');s.flag('escaped');s.flag('treeLine');
 let call;
 const api={prompt:(_a,_b,_c,confirm)=>confirm(),toast(){}};
 chapterTerminal(s,api,()=>{});tick(s,3);
 chapterTerminal(s,api,()=>{},{open(_id,x){call=x;return true;}});
 return call;
}

test('skyline evidence is provisional even if a visit happens before queued transmission',()=>{
 let s=setup();observeSkyline(s,false);const d=send(s,['sighting'],'city',false);
 assert.equal(d.evidence.city,'skyline');assert.equal(priorReportKnowledge(s.S).city,'none');
 s.flag('cityVisited');s.record({id:'city',location:'city',status:'field-verified',text:'Seen on foot.'});
 s=reload(s);s.flushQueue(true);tick(s);
 assert.deepEqual(arrivals(s),['wn_skyline']);
 assert.equal(priorReportKnowledge(s.S).city,'skyline');
 assert.doesNotMatch(s.S.msgs.find(m=>m.id.startsWith('wn_skyline')).body,/stood in/i);
 const scene=debrief(s);
 assert.match(scene.lines[0][1],/made it down/);assert.doesNotMatch(scene.lines[0][1],/A city\?/);
});

test('unverified scout and bare reports cannot become field verified, base-only stale location is not a city',()=>{
 for(const [kind,expected] of [['scout','wn_city_unverified'],['bare','wn_city_bare'],['base','wn_base']]){
  const s=setup();let attach=[];
  if(kind==='scout'){s.record({id:'bimo-exp-city',location:'city',status:'unverified',text:'Bimo marked ground.'});attach=['bimo-exp-city'];}
  if(kind==='base'){observeArmyBase(s);attach=['army-base-sighting'];}
  const d=send(s,attach);tick(s);
  assert.ok(arrivals(s).includes(expected),kind);assert.ok(!arrivals(s).includes('wn_city_with'));
  assert.equal(reportEvidence(s.S,d).city,kind==='base'?'none':'unverified',kind);
  if(kind==='base'){assert.equal(priorReportKnowledge(s.S).base,true);assert.equal(priorReportKnowledge(s.S).city,'none');assert.doesNotMatch(s.S.msgs.find(m=>m.id.startsWith('wn_base')).body,/city/i);}
 }
});

test('prior verified report and mandatory debrief persist, later repeat does not surprise HQ again',()=>{
 let s=setup();s.record({id:'city',location:'city',status:'field-verified',text:'I walked there.'});
 send(s,['city']);tick(s);assert.equal(priorReportKnowledge(s.S).city,'visited');
 let scene=debrief(s);assert.match(scene.lines[0][1],/confirms your earlier city report/);
 const lines=JSON.stringify(scene.lines);scene.advance(0);s=reload(s);
 observeArmyBase(s); // later discovery cannot alter a sent debrief
 chapterTerminal(s,{prompt(){},toast(){}},()=>{},{open(_id,x){scene=x;return true;}});
 assert.equal(scene.index,1);assert.equal(JSON.stringify(scene.lines),lines);assert.doesNotMatch(scene.lines[0][1],/military base/);
 for(let i=scene.index;i<scene.lines.length;i++)scene.advance(i);
 assert.ok(s.S.flags.cityCall);assert.equal(s.S.notes.filter(n=>n.id==='cityCall').length,1);
 send(s,['city']);tick(s);
 assert.ok(arrivals(s).includes('wn_city_known'));
 assert.equal(arrivals(s).filter(x=>x==='wn_city_obs0').length,1);
});

test('queued/unsent report does not change city call, later transmitted report cannot rewrite it',()=>{
 let s=setup();observeSkyline(s,false);send(s,['sighting'],'city',false);
 let scene=debrief(s);assert.match(scene.lines[0][1],/A city\?/);
 const line=scene.lines[0][1];scene.advance(0);
 s.flushQueue(true);tick(s);s=reload(s);
 chapterTerminal(s,{prompt(){},toast(){}},()=>{},{open(_id,x){scene=x;return true;}});
 assert.equal(scene.index,1);assert.equal(scene.lines[0][1],line);assert.equal(s.S.msgs.filter(m=>m.type==='cityCall').length,1);
});

test('read-aware relevant messages and completed transcript links survive old-save migration',()=>{
 let s=setup();s.receive('hq_missing');s.receive('erina');s.receive('erina_where');
 assert.equal(mysteryEvidence(s.S,'m1').length,0);
 s.S.msgs.find(m=>m.id==='hq_missing').read=true;
 assert.deepEqual(mysteryEvidence(s.S,'m1').map(n=>n.id),['msg-hq_missing']);
 s.S.notes.forEach(n=>n.threads=[]);s=reload(s);
 assert.deepEqual(mysteryEvidence(s.S,'m1').map(n=>n.id),['msg-hq_missing']);
 s.S.msgs.find(m=>m.id==='erina_where').read=true;
 assert.ok(mysteryEvidence(s.S,'m1').some(n=>n.id==='msg-erina_where'));
 assert.ok(!mysteryEvidence(s.S,'m1').some(n=>n.id==='msg-erina'));
 const scene=debrief(s);scene.lines.forEach((_,i)=>scene.advance(i));
 assert.ok(mysteryEvidence(s.S,'m2').some(n=>n.id==='cityCall'));
});

test('return grace is saved, pauses off station/modal, triggers once without weapon or care',()=>{
 let s=setup();s.flag('cityCall');
 assert.equal(advanceReturnGrace(s,999,false),false);assert.equal(s.S.flags.returnCareTime,undefined);
 assert.equal(advanceReturnGrace(s,10,true),false);s=reload(s);
 assert.equal(s.S.flags.returnCareTime,10);
 assert.equal(advanceReturnGrace(s,300,false),false);assert.equal(s.S.flags.returnCareTime,10);
 assert.equal(advanceReturnGrace(s,RETURN_GRACE_SECONDS-10,true),true);
 assert.ok(!s.S.taken.includes('tool:crowbar'));assert.ok(!s.S.flags.checkedBimo&&!s.S.flags.checkedShu);
 assert.equal(advanceReturnGrace(s,100,true),false);assert.equal(s.S.msgs.filter(m=>m.id==='erina').length,1);
 s.receive('erina_where');s.S.msgs.find(m=>m.id==='erina_where').read=true;
 assert.equal(traceStep(s.S),null);assert.equal(erinaReaction(s),'Huh…');assert.equal(traceStep(s.S),'op-control');
 s=reload(s);assert.equal(erinaReaction(s),null);assert.equal(traceStep(s.S),'op-control');
 s.flag('receiverChecked');assert.equal(traceStep(s.S),'op-equipment');s.flag('signalTraced');assert.equal(traceStep(s.S),'complete');
});

test('first voluntary pet inspection can end grace at next safe moment; further care remains available',()=>{
 const s=setup();s.flag('cityCall');let fed=0;
 const api={sfx(){},toast(){},feedPal(){fed++;}};
 const next=careMenu(s,api,'Bimo',()=>{}).actions[0][1]();
 assert.ok(returnCareReady(s.S));assert.equal(advanceReturnGrace(s,2,false),false);
 assert.equal(advanceReturnGrace(s,0,true),true);assert.ok(!s.S.flags.checkedBimo);
 const comfort=next.actions[0][1]();assert.equal(fed,1);
 comfort.actions[0][1]();assert.ok(s.S.flags.checkedBimo);
 assert.ok(!s.S.flags.checkedShu);
});

test('new/legacy handover line plans are frozen independently of later observations',()=>{
 const fresh={},opening=buildHandoverLines(fresh,null,false);assert.equal(opening.length,7);
 const old={callLine:5},legacy=buildHandoverLines(old,null,true);assert.equal(legacy.length,10);
 const later={report:'Later detail',reply:'Later answer'};
 assert.equal(buildHandoverLines(fresh,later,false),opening);
 assert.equal(buildHandoverLines(old,later,true),legacy);
 const withDetail=buildHandoverLines({},later,false);assert.equal(withDetail.length,8);
});

test('Deepwood original record stays timestamped; each new legitimate clause creates an addendum',()=>{
 let s=setup();
 const original=nextDeepwoodThought(s.S);assert.equal(original.id,'deepwood-vista');
 s.flag('deepwoodThoughtParts',original.parts);s.record({id:original.id,text:original.text,location:'Deepwood'});tick(s,120);
 observeSkyline(s,false);const sky=nextDeepwoodThought(s.S);
 assert.equal(sky.text,'An entire city.');s.flag('deepwoodThoughtParts',sky.parts);s.record({id:sky.id,text:sky.text});
 s=reload(s);assert.equal(nextDeepwoodThought(s.S),null);
 assert.equal(s.S.notes.find(n=>n.id===original.id).received,0);
 assert.equal(s.S.notes.find(n=>n.id===sky.id).received,120);
 assert.doesNotMatch(s.S.notes.find(n=>n.id===original.id).text,/city|Husks|operators/);
 assert.doesNotMatch(deepwoodThought({cityVisited:true}),/operators|Husks|WNCORE/);
});

test('mandatory first base disclosure and city visit are remembered by repeat generic reports',()=>{
 let s=setup();observeArmyBase(s);observeSkyline(s,false);
 const scene=debrief(s);scene.lines.forEach((_,i)=>scene.advance(i));
 assert.deepEqual(priorReportKnowledge(s.S),{city:'visited',base:true});
 s=reload(s);send(s,['army-base-sighting'],'city');send(s,['sighting'],'city');tick(s);
 assert.ok(arrivals(s).includes('wn_base_known'));assert.ok(arrivals(s).includes('wn_skyline_known'));
 assert.ok(!arrivals(s).includes('wn_base')&&!arrivals(s).includes('wn_skyline'));
});

test('an old pending city-call cursor preserves original eight-turn layout and prior transcript wording',()=>{
 let s=setup();s.flag('survey');s.flag('escaped');s.flag('treeLine');s.flag('cityCallSent');
 const old=s.draft({type:'cityCall',title:'City beyond the ridge',location:'city',observation:'Modern city in ruins. Power still on.',attach:['figure']});
 delete old.evidence;old.state='Sent';old.sentAt=s.S.play;
 s.flag('cityCallLine',5);s=reload(s);
 let call;chapterTerminal(s,{prompt(){},toast(){}},()=>{},{open(_id,x){call=x;return true;}});
 assert.equal(call.lines.length,8);assert.equal(call.index,5);assert.equal(call.lines[0][1],'A city? That can’t be right. Our latest survey shows the relay station and forest. There’s no city marked.');
});

test('certainty labels and later player knowledge never promote non-eyewitness attachments',()=>{
 const s=setup();
 s.record({id:'bimo-exp-city',location:'city',source:'Companion scouting (Bimo)',status:'corroborated',text:'Remote scout.'});
 s.record({id:'other-report',location:'city',source:'WNCORE',status:'observed',text:'Desk record.'});
 s.record({id:'old-unknown',location:'city',status:'observed',text:'No verifiable provenance.'});
 s.flag('cityVisited');
 const d=send(s,['bimo-exp-city','other-report','old-unknown']);
 assert.equal(d.evidence.city,'unverified');
 tick(s);assert.ok(arrivals(s).includes('wn_city_unverified'));
 assert.ok(!arrivals(s).includes('wn_city_with'));
});
