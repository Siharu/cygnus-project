import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStory, migrate} from '../src/station/story/core.js';
import {chapterTerminal, careMenu, observeArmyBase, erinaReaction} from '../src/station/story/chapter.js';
import {maintenanceLead} from '../src/station/story/pace.js';
import {guide} from '../src/station/story/guide.js';

const reload = s => createStory(migrate(JSON.parse(JSON.stringify(s.S))));
const room = building => ({map:0,room:9,building});
function search(choice) {
  const s=createStory();
  s.flag('chapterOne');s.flag('arrived');
  for(const k of ['control','equipment','briefing','cottage']) s.search(k);
  s.transmit(s.draft({type:'station'}).id,true);
  s.tick(2);s.tick(4);
  s.reply('hq_missing',choice,true);s.tick(2);s.tick(8);
  s.S.msgs.find(m=>m.id==='hq_missing_'+choice).read=true;
  for(const k of ['barking','bimoOut','bimoScoutDemo','logbookReviewed','bimoOutside','shuMet'])s.flag(k);
  return s;
}

test('room objectives follow the clue through both tower orders and the return trip',()=>{
  const start=createStory();
  start.flag('chapterOne');start.flag('arrived');
  assert.equal(guide(start.S,room('cottage')).target.prop,'Kitchen table');
  for(const [i,key] of ['control','equipment','briefing'].entries()){
    const hint=guide(start.S,{map:0,room:i});
    assert.equal(hint.target.room,i);
    assert.deepEqual(hint.count,[i,4]);
    start.search(key);
  }
  assert.deepEqual(guide(start.S,{map:0,room:-1}).count,[3,4]);
  for(const order of [['wtch','wtower'],['wtower','wtch']]){
    const s=search('copy');
    for(const tower of order){
      assert.equal(guide(s.S,room(tower)).target.prop,tower==='wtch'?'Binoculars':'Vertical ladder');
      s.flag(tower);
    }
    for(const k of ['survey','relayChecked','mapSeen','beyond','encounter','escaped','cityCall'])s.flag(k);
    assert.equal(guide(s.S,room('shed')).title,'Personal · Catch your breath');
  }
});

for(const [choice,expected] of Object.entries({who:/Erina/,when:/twelve minutes/,what:/normal traffic/,copy:/tracks/})){
  test('the live survey remembers '+choice+' after a reload at each line',()=>{
    let s=search(choice);
    s.flag('wtower');s.flag('wtch');
    const api={prompt:(a,b,c,send)=>send()};
    chapterTerminal(s,api,()=>{});s.tick(4);
    for(let i=0;i<3;i++){
      s=reload(s);
      let scene;
      chapterTerminal(s,api,()=>{},{open(id,call){scene=call;return true}});
      assert.equal(scene.index,i);
      assert.match(scene.lines[0][1],expected);
      scene.advance(i);scene.advance(i);
    }
    assert.ok(s.S.flags.survey);
    assert.equal(s.S.msgs.filter(m=>m.type==='survey').length,1);
    assert.match(s.S.notes.find(n=>n.id==='survey').text,expected);
  });
}

test('the private line is heard after the link closes, even from an older last-line save',()=>{
  const s=search('who');
  for(const key of ['survey','escaped','treeLine','streetDark'])s.flag(key);
  let scene,thought;
  const api={prompt:(a,b,c,send)=>send(),toast:t=>thought=t};
  chapterTerminal(s,api,()=>{});s.tick(4);
  assert.match(s.S.msgs.find(m=>m.type==='cityCall').observation,/Streetlights were out/);
  s.flag('cityCallLine',8);
  chapterTerminal(s,api,()=>{},{open(id,call){scene=call;return true}});
  assert.match(scene.lines[1][1],/trees/);
  assert.equal(scene.index,scene.lines.length-1);
  assert.equal(thought,undefined);
  scene.advance(scene.index);
  assert.ok(s.S.flags.fieldReport);
  assert.ok(thought);
  assert.ok(!s.S.notes.find(n=>n.id==='cityCall').text.includes(thought));
});

test('care can pause between actions and cannot feed twice using a stale action',()=>{
  for(const pet of ['Bimo','Shu']){
    let s=search('what'),feeds=0;
    s.flag('shiftFinds',['photo','ration']);
    const api={feedPal(){feeds++},sfx(){},toast(){}};
    const start=careMenu(s,api,pet,()=>{});
    const food=start.actions[0][1]();
    s=reload(s);
    const resume=careMenu(s,api,pet,()=>{});
    assert.equal(resume.text,food.text);
    const comfort=resume.actions[0][1]();
    resume.actions[0][1]();
    assert.equal(feeds,1);
    assert.match(pet==='Shu'?food.text:comfort.text,pet==='Shu'?/Half a cup/:/photo/);
    comfort.actions[0][1]();
    assert.ok(s.S.flags['checked'+pet]);
  }
});

test('a long detour does not teleport Bimo inside while Drifter is still far away',()=>{
  const lead={t:7},door=[-33.5,-3.6],player={map:0,room:-1,x:-7,z:-6};
  assert.equal(maintenanceLead(lead,12,player,5,20,door),false);
  assert.equal(maintenanceLead(lead,.1,player,11,12,door),false);
  assert.equal(lead.waiting,true);
  maintenanceLead(lead,.1,player,8,12,door);
  assert.equal(lead.waiting,true);
  maintenanceLead(lead,.1,player,5,12,door);
  assert.equal(lead.waiting,false);
  assert.equal(maintenanceLead(lead,.1,{...player,x:-27},6,.5,door),true);
  assert.equal(maintenanceLead(lead,.1,{...player,x:-33},17,17,door),true);
});

test('Chapter 1 reports use arrival-relative time and finite supplies',async()=>{
  const {MESSAGES}=await import('../src/station/story/content.js');
  assert.match(MESSAGES.hq_missing.body,/before your scheduled arrival/);
  assert.match(MESSAGES.hq_missing_when.body,/before your scheduled arrival/);
  assert.match(MESSAGES.hq_missing_what.body,/maintenance for food and the water tower for drinking water/);
  const s=search('when');
  s.flag('wtower');s.flag('wtch');
  const api={prompt:(a,b,c,send)=>send()};
  chapterTerminal(s,api,()=>{});s.tick(4);
  let scene;
  chapterTerminal(s,api,()=>{},{open(id,call){scene=call;return true}});
  assert.match(scene.lines[0][1],/before your scheduled arrival/);
  assert.match(s.S.msgs.find(m=>m.type==='survey').observation,/warm when I checked/);
});

test('pet care is independent of the Drifter’s meal and empty bag',()=>{
  for(const pet of ['Bimo','Shu']){
    const s=search('what');
    s.S.bag=[];s.flag('meal');let fed=0;
    const api={feedPal(){fed++},sfx(){},toast(){}};
    const meal=careMenu(s,api,pet,()=>{}).actions[0][1]();
    assert.match(meal.actions[0][0],/reserved ration/);
    const next=meal.actions[0][1]();
    meal.actions[0][1]();
    assert.equal(fed,1);
    next.actions[0][1]();
    assert.ok(s.S.flags['checked'+pet]);
    assert.equal(s.S.bag.length,0);
  }
});


test('the optional army base and city are absent from current HQ records',()=>{
  for(const visited of [false,true]){
    let s=search('who');
    for(const flag of ['survey','escaped','mapSeen'])s.flag(flag);
    if(visited){
      assert.match(observeArmyBase(s),/no mark/);
      assert.equal(observeArmyBase(s),null);
      assert.equal(s.S.notes.filter(n=>n.id==='army-base-sighting').length,1);
    }
    const api={prompt:(_a,_b,_c,send)=>send()};
    chapterTerminal(s,api,()=>{});s.tick(4);
    const sent=s.S.msgs.find(m=>m.type==='cityCall');
    assert.equal(sent.attach.includes('army-base-sighting'),visited);
    assert.equal(sent.observation.includes('abandoned military base'),visited);
    s=reload(s);
    // A later discovery must not be retroactively added to an already-sent report.
    if(!visited)observeArmyBase(s);
    let scene;
    chapterTerminal(s,api,()=>{},{open(_id,call){scene=call;return true}});
    assert.match(scene.lines[0][1],/latest survey/);
    assert.equal(scene.lines[0][1].includes('never reported another base'),visited);
    assert.doesNotMatch(scene.lines[0][1],/Military sites and forest/);
  }
});

test('base visit before reading the map does not claim knowledge Drifter lacks',()=>{
  const s=search('who');
  assert.match(observeArmyBase(s),/compare this with the station map/);
  assert.equal(s.S.flags.mapSeen,undefined);
  assert.equal(s.S.flags.cityCall,undefined);
});


test('Erina’s reply earns one private reaction, only after reading',()=>{
  let s=search('who');
  s.receive('erina_where');
  const reply=s.S.msgs.find(m=>m.id==='erina_where');
  assert.equal(erinaReaction(s),null);
  reply.read=true;
  const before=s.S.msgs.length;
  assert.equal(erinaReaction(s),'Huh…');
  assert.equal(s.S.msgs.length,before);
  assert.ok(s.S.flags.erinaReacted);
  s=reload(s);
  assert.equal(erinaReaction(s),null);
  const old=search('who');
  old.receive('erina_where');old.S.msgs.find(m=>m.id==='erina_where').read=true;
  old.flag('receiverChecked');
  assert.equal(erinaReaction(old),null);
});
