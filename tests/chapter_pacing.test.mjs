import {test} from 'node:test';
import assert from 'node:assert/strict';
import {streetCue, afterCorner, TREE_LINE} from '../src/station/story/pace.js';
import {createStory, createSaves} from '../src/station/story/core.js';
import {chapterTerminal, traceSignal, careMenu, recordPursuit, erinaReaction, returnCareReady} from '../src/station/story/chapter.js';
import {guide} from '../src/station/story/guide.js';
import {pursuitSpeed} from '../src/station/pursuit.js';

function reload(s) {
  const slots=new Map();
  const saves=createSaves({getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v),removeItem:k=>slots.delete(k)});
  assert.ok(saves.write('auto',s.S));
  return createStory(saves.read('auto'));
}

test('street sounds never stack or replay on backtracking or a late load',()=>{
  const f={};
  assert.equal(streetCue(f,-200,true),undefined);
  assert.match(streetCue(f,-170,true).text,/dark/);
  assert.equal(streetCue(f,-150,false),undefined);
  assert.equal(streetCue(f,-90,false).sound,'steps');
  assert.equal(streetCue(f,-30,false).sound,'door');
  assert.equal(f.streetDark,true);
  assert.equal(streetCue(f,-80,false),undefined);
  assert.equal(streetCue(f,-22,false),undefined);
  const late={};
  assert.equal(streetCue(late,-20,false).sound,'door');
  assert.equal(streetCue(late,-20,false),undefined);
  assert.equal(streetCue({sighted:true},12,false),undefined);
});

test('paused scenes keep the warning intact and old chase timestamps still load',()=>{
  const state={play:30,flags:{encounter:true,chaseAt:35}};
  assert.equal(afterCorner(state,.5,12),'cornerLook');
  state.play+=50;
  assert.equal(afterCorner(state,0,12),undefined);
  assert.equal(afterCorner(state,3,12),'behind');
  assert.equal(afterCorner(state,1.6,12),'chase');
  state.flags.chase=true;
  assert.equal(afterCorner(state,.1,-180),'treesInSight');
  state.flags.treesInSight=true;
  assert.equal(afterCorner(state,.1,TREE_LINE),undefined);
  assert.equal(afterCorner(state,.1,TREE_LINE-1),'treeLine');
  state.flags.treeLine=true;
  assert.equal(afterCorner(state,.1,TREE_LINE-1),undefined);
});

test('a compromised sprint still opens a gap on straight pavement',()=>{
  for(const cap of [4.8,6.4,7.33,9.4]){
    let gap=5;
    for(let frame=0;frame<600;frame++)gap+=(cap-pursuitSpeed(gap,frame/35,cap))/60;
    assert.ok(gap>6.5);
    assert.ok(pursuitSpeed(10,0,cap)>4.6);
  }
});

for(const reverse of [false,true])test('station to local signal with interrupted scenes, reverse order '+reverse,()=>{
  let s=createStory();
  let next;
  const api={prompt:(_a,_b,_c,action)=>next=action,say(){},sfx(){},toast(){}};
  const city={map:2,room:-1};
  const call=key=>{
    chapterTerminal(s,api,()=>{});next();s.tick(4);
    for(let i=0; i<15&&!s.S.flags[key]; i++){
      s=reload(s);
      assert.ok(chapterTerminal(s,api,()=>{}));next();
    }
    assert.ok(s.S.flags[key]);
    assert.equal(s.S.msgs.filter(m=>m.type===key).length,1);
  };
  s.flag('chapterOne');s.flag('arrived');
  const rooms=['cottage','control','equipment','briefing'];
  for(const r of reverse?rooms.reverse():rooms)s.search(r);
  s.transmit(s.draft({type:'station'}).id,true);s.tick(2);s.tick(4);
  s.reply('hq_missing','who',true);s.tick(2);s.tick(8);
  s.S.msgs.find(m=>m.id==='hq_missing_who').read=true;
  for(const k of ['barking','bimoOut','bimoScoutDemo','logbookReviewed','bimoOutside','shuMet']){
    s.flag(k);s=reload(s);
  }
  for(const k of reverse?['wtch','wtower']:['wtower','wtch'])s.flag(k);
  call('survey');
  for(const k of ['relayChecked','mapSeen','beyond','sighted'])s.flag(k);
  assert.equal(guide(s.S,{...city,figureMoving:{x:-12,z:1014}}).target.x,-12);
  s.flag('cityRecorded');s.flag('encounter');s.flag('cornerTime',5);
  assert.equal(afterCorner(s.S,1,20),'cornerLook');
  s=reload(s);
  assert.equal(afterCorner(s.S,2.5,20),'behind');
  s=reload(s);
  assert.equal(afterCorner(s.S,1.5,20),'chase');
  s.flag('chase');
  assert.ok(guide(s.S,city).target.treeLine);
  s.flag('treeLine');s=reload(s);
  assert.ok(guide(s.S,city).target.door);
  s.flag('escaped');recordPursuit(s);
  call('cityCall');
  s.S.taken.push('tool:crowbar');
  for(const pet of reverse?['Shu','Bimo']:['Bimo','Shu']){
    for(let i=0;i<3;i++){
      careMenu(s,api,pet,()=>{}).actions[0][1]();
      s=reload(s);
    }
    assert.ok(s.S.flags['checked'+pet]);
  }
  s.receive('erina');s.reply('erina','where',true);s.tick(2);s.tick(8);
  s.S.msgs.find(m=>m.id==='erina_where').read=true;
  assert.equal(erinaReaction(s),'Huh…');
  for(const id of ['op-control','op-equipment']){
    assert.ok(traceSignal(s,api,id,()=>{})); next();s=reload(s);
  }
  assert.equal(guide(s.S,{map:0,room:-1}).title,'Chapter 1 complete');
});
