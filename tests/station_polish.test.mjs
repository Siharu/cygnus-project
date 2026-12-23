import test from 'node:test';
import assert from 'node:assert/strict';
import {meetingLines,animalCallProximity} from '../src/station/story/animal_lines.js';
import {armJoints} from '../src/station/drifter_poses.js';
import {reflectedHeight} from '../src/station/relay_mirror.js';
import {expeditionLeg} from '../src/station/companion_field.js';
import {createStory,migrate} from '../src/station/story/core.js';

test('the collar is only readable after picking up the cat',()=>{
  const f={chapterOne:true,bimoOut:true,bimoScoutDemo:true};
  const wait=meetingLines('Shu',f);
  assert.equal(wait.action,'Let Bimo outside');
  assert.doesNotMatch(JSON.stringify(wait),/shu/i);
  f.bimoOutside=true;
  const pick=meetingLines('Shu',f);
  assert.doesNotMatch(pick.lines.join(' '),/shu/i);
  assert.equal(pick.action,'Pick up cat');
  assert.equal(pick.inspect[1],'Shu----');
  f.shuMet=true;
  assert.equal(meetingLines('Shu',f),undefined);
});

test('Bimo remains unnamed until a close collar inspection and the photo memory is earned',()=>{
  const f={chapterOne:true};
  const greeting=meetingLines('Bimo',f);
  assert.equal(greeting.action,'Read his collar');assert.ok(greeting.collarOnly);
  assert.doesNotMatch(greeting.lines.join(' '),/Bimo|friendly|tag/i);
  assert.equal(greeting.inspect[0],'BIMO');assert.equal(greeting.inspectAction,'Let Bimo out');
  assert.doesNotMatch(greeting.inspect.join(' '),/photo/i);
  assert.match(meetingLines('Bimo',{...f,shiftFinds:['photo']}).inspect.join(' '),/photo/i);
});

test('animal call only audible locally, source pan follows actual station coordinates',()=>{
  const pen={b:'shed',door:[2,-12]};
  assert.equal(animalCallProximity({map:2,room:-1,x:2,z:-12},pen).gain,0);
  assert.equal(animalCallProximity({map:0,room:0,x:2,z:-12},pen).gain,0);
  assert.equal(animalCallProximity({map:0,room:-1,x:100,z:100},pen).gain,0);
  const distant=animalCallProximity({map:0,room:-1,x:-20,z:-12},pen);
  assert.ok(distant.gain>0&&distant.pan>0&&!distant.near);
  const nearby=animalCallProximity({map:0,room:-1,x:5,z:-12},pen);
  assert.ok(nearby.gain>distant.gain&&nearby.pan<0&&nearby.near);
});

test('even distant targets keep both arm segments at their painted length',()=>{
  for(const side of [-1,1])for(const y of [-15,0,36]){
    const {ex,ey,tx,ty}=armJoints(0,0,side*35,y,side);
    assert.ok(Math.abs(Math.hypot(ex,ey)-10)<1e-6);
    assert.ok(Math.abs(Math.hypot(tx-ex,ty-ey)-10)<1e-6);
    if(y===0)assert.ok(ey>0);
  }
});

test('station reflection starts at the foot of each wall and leaves the mast straight',()=>{
  for(const u of [0,.25,.5,.75,1]){
    const foot=.025+Math.abs(u-.5)*.24;
    assert.ok(Math.abs(.05-foot+reflectedHeight(u,foot,.05)-(foot-.05))<1e-6);
    assert.equal(reflectedHeight(u,.9,.05),0);
  }
});

test('an early recall retraces the gate, survives saving and awards no loot',()=>{
  const story=createStory(),home={x:0,z:0};
  story.S.done['OP-06']=1;
  const e=story.sendBimoExpedition('meadow',45).exp;
  const gate=expeditionLeg(e,home,home).target;
  const road=expeditionLeg(e,gate,home).target;
  const fork=expeditionLeg(e,road,home).target;
  assert.ok(fork.x<road.x);
  e.rem=14;e.cancelled=true;
  assert.deepEqual(expeditionLeg(e,fork,home).target,road);
  story.load(migrate(JSON.parse(JSON.stringify(story.S))));
  const back=story.S.bimoExp;
  assert.deepEqual(expeditionLeg(back,road,home).target,gate);
  assert.deepEqual(expeditionLeg(back,gate,home).target,home);
  assert.equal(story.completeBimoExpedition(),null);
  assert.equal(story.S.bimoExp,null);
});
