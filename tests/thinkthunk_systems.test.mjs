import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStory,migrate,mysteryEvidence,priorReportKnowledge} from '../src/station/story/core.js';
import {chapterTerminal} from '../src/station/story/chapter.js';
import {thoughtReview} from '../src/station/story/thinkthunk_state.js';
import {describe} from '../src/station/story/radio.js';

function open(story) {
 let view, callbacks, prompt=0;
 assert.equal(chapterTerminal(story,{prompt(){prompt++},toast(){}},()=>{},null,(draft,c)=>{view=draft;callbacks=c;}),true);
 assert.equal(prompt,0);assert.ok(view);
 return {view,...callbacks};
}
function station(){
 const s=createStory();s.flag('chapterOne');
 for(const k of ['stationReport','bimoOut','shuMet','wtower','wtch'])s.flag(k);
 s.search('cottage');
 for(const id of ['cottage','wtower','wtch','bimo','shu'])s.record({id,title:id,text:id,threads:['m1']});
 return s;
}

test('perimeter ThinkThunk defers, requires explicit selection and resumes after save; confirms only once',()=>{
 let s=station(), a=open(s);
 assert.equal(a.view.phase,'reflect');
 assert.equal(a.onConfirm(),false);
 assert.equal(a.onChange({phase:'conclude',selected:'missing'}),false);
 assert.equal(a.onChange({phase:'conclude',selected:'ridge-check',activeThought:'wtower'}),true);
 assert.equal(s.S.msgs.length,0);
 assert.equal(s.S.hyps.length,0);
 assert.equal(s.S.flags.survey,undefined);
 const frozen=JSON.stringify(a.view.scene);
 s=createStory(migrate(JSON.parse(JSON.stringify(s.S))));
 a=open(s);
 assert.equal(a.view.selected,'ridge-check');
 assert.equal(a.view.phase,'conclude');
 assert.equal(JSON.stringify(a.view.scene),frozen);
 assert.equal(a.onConfirm(),true);
 assert.equal(a.onConfirm(),false);
 assert.equal(a.onChange({phase:'reflect'}),false);
 const m=s.S.msgs.find(m=>m.type==='survey');
 assert.equal(m.state,'Transmitting');
 assert.equal(m.assessment.id,'ridge-check');
 assert.ok(m.assessment.cites.includes('wtower'));
 assert.doesNotMatch(m.observation,/tentative|possible movement/);
 assert.ok(s.S.hyps.some(h=>h.messageId===m.id&&h.kind==='hypothesis'));
 assert.equal(mysteryEvidence(s.S,'m1').some(n=>n.id===s.S.hyps[0].id),false);
 assert.equal(describe(m,s.S).assessment,m.assessment.report);
 assert.equal(thoughtReview(s.S,m.id).reviewOnly,true);
 assert.equal(thoughtReview(s.S,m.id).selected,m.assessment.id);
 s.tick(4);
 let call;
 chapterTerminal(s,{toast(){}},()=>{},{open(id,c){call={id,...c};return true;}},()=>assert.fail('Already sent'));
 assert.match(call.lines[0][1],/can’t confirm/);
 assert.match(call.lines[1][1],/field survey/);
 assert.equal(s.S.flags.survey,undefined);
 for(let i=0;i<call.lines.length;i++)call.advance(i);
 assert.equal(s.S.flags.survey,true);
 assert.equal(s.S.msgs.filter(m=>m.type==='survey').length,1);
});

test('city assessment is not proof of the stranger, missing crew or map anomaly; older reports retain cursor',()=>{
 let s=station();s.flag('survey');
 for(const k of ['escaped','cityVisited','encounter','chase','treeLine','street','streetDark','mapSeen'])s.flag(k);
 s.record({id:'figure',title:'Unknown man',text:'Unidentified man',location:'city',threads:['m2']});
 s.record({id:'husk-tree-line',title:'Pursuit',text:'They stopped at trees',location:'city',threads:['m2']});
 const a=open(s);
 assert.equal(a.view.key,'cityCall');
 assert.equal(a.onChange({phase:'conclude',selected:'search-for-crew'}),true);
 assert.equal(a.onConfirm(),true);
 const m=s.S.msgs.find(m=>m.type==='cityCall');
 assert.ok(m.observation.includes('Streetlights were out'));
 assert.doesNotMatch(m.observation,/missing operators|military base/);
 assert.equal(m.assessment.mystery,'m2');
 assert.deepEqual(m.attach,['figure']);
 assert.equal(priorReportKnowledge(s.S).city,'none');
 s.tick(3);
 assert.equal(priorReportKnowledge(s.S).city,'visited');
 assert.equal(priorReportKnowledge(s.S).base,false);
 const saved=createStory(migrate(JSON.parse(JSON.stringify(s.S))));
 assert.equal(thoughtReview(saved.S,m.id).selected,'search-for-crew');
 const legacy=station();legacy.flag('survey');legacy.flag('escaped');legacy.flag('cityCallSent');legacy.flag('cityCallLine',1);
 const old=legacy.draft({type:'cityCall',title:'City',observation:'Modern city in ruins.',state:'Sent',callLines:[['HQ','Old first line'],['Drifter','Old second line']]});
 chapterTerminal(legacy,{toast(){}},()=>{},{open(id,c){assert.equal(id,old.id);assert.equal(c.index,1);assert.deepEqual(c.lines,old.callLines);return true;}},()=>assert.fail('Legacy must bypass assessment'));
 assert.equal(legacy.S.msgs.length,1);
 assert.equal(thoughtReview(legacy.S,old.id),null);
});

test('reopening after finding additional field evidence returns to reflection without losing valid selection',()=>{
 const s=station();s.flag('survey');
 for(const k of ['escaped','cityVisited','encounter','chase'])s.flag(k);
 s.record({id:'figure',title:'Unknown man',text:'Unidentified man',location:'city'});
 let a=open(s);
 a.onChange({phase:'conclude',selected:'search-for-crew'});
 assert.equal(a.view.scene.thoughts.some(t=>t.id==='army-base-sighting'),false);
 s.flag('baseSeen');
 s.record({id:'army-base-sighting',title:'Compound',text:'Unknown military base',location:'armybase'});
 const next=open(s);
 assert.equal(next.view.phase,'reflect');
 assert.equal(next.view.selected,'search-for-crew');
 assert.equal(next.view.scene.thoughts.some(t=>t.id==='army-base-sighting'),true);
 assert.equal(a.onConfirm(),false); // a closed, obsolete callback cannot send
 assert.equal(next.onConfirm(),false);
 next.onChange({phase:'conclude',selected:'search-for-crew'});
 assert.equal(next.onConfirm(),true);
 assert.match(s.S.msgs.find(m=>m.type==='cityCall').observation,/military base/);
 assert.equal(s.S.msgs.find(m=>m.type==='cityCall').assessment.id,'search-for-crew');
});
