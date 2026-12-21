import {test} from 'node:test';
import assert from 'node:assert/strict';
import {huskMotion, pausePatrol, gaitFrame, walkDirection} from '../src/station/husk_motion.js';
import {ENEMY_SHEETS} from '../src/station/enemy_roster.js';
import {MAP_ENEMIES} from '../src/station/enemy_spawns.js';

test('city patrols rest at different times, using only existing idle poses', () => {
  const delays = new Set();
  for (const {id,kind} of MAP_ENEMIES[2].entries) {
    const motion = huskMotion(id,kind);
    if (!motion) continue;
    assert.deepEqual(motion,huskMotion(id,kind));
    delays.add(motion.wait);
    const actor = {motion,hx:2,hz:-1};
    for (let i=0;i<10;i++) {
      motion.wait = 0;
      let frames = 0;
      while (pausePatrol(actor,1/60)) {
        assert.ok(++frames <= 241);
        assert.ok(motion.pose >= 0 && motion.pose < ENEMY_SHEETS[kind].idle.cols);
        assert.ok(Math.abs(Math.hypot(actor.hx,actor.hz) - Math.sqrt(5)) < 1e-6);
      }
      assert.ok(frames > 30);
      assert.deepEqual([actor.hx,actor.hz],[2,-1]);
    }
  }
  assert.ok(delays.size >= 10);
});

test('a double take changes sight direction twice without moving the actor or advancing during pause', () => {
  const a = {hx:0,hz:1,x:24,z:-4,motion:huskMotion('city_jawie_0','jawie')};
  a.motion.wait = 0;
  const turns = [];
  while (pausePatrol(a,.01)) {
    if (turns.at(-1)!==!!a.hx) turns.push(!!a.hx);
    const before = structuredClone(a);
    pausePatrol(a,0);
    assert.deepEqual(a,before);
  }
  assert.deepEqual(turns,[false,true,false,true,false]);
  assert.deepEqual([a.x,a.z],[24,-4]);
});

test('scripted appearances and survivor disguises keep their own animation logic', () => {
  for (const k of ['noire','glowbub','aquatic','ghuul_specimen_b','infected_build']) {
    assert.equal(huskMotion('actor',k),null);
  }
});

test('gait tracks displacement at different frame rates, holds when blocked, and caps chase cadence', () => {
  const clip = ENEMY_SHEETS.skoth.walk;
  for (const fps of [20,60,144]) {
    const m = {foot:0};
    for (let i=0;i<fps;i++) gaitFrame(m,.8/fps,1/fps,clip,1.6);
    assert.ok(Math.abs(m.foot-.5)<1e-6);
    const foot = m.foot;
    gaitFrame(m,0,1,clip,1.6);
    assert.equal(m.foot,foot);
    gaitFrame(m,10,.05,clip,1.6);
    assert.ok(m.foot-foot<.1);
  }
});

test('short heading noise does not flicker around the north seam, deliberate turns still work',()=>{
  const m={};
  assert.equal(walkDirection(m,0,.016),0);
  for(let i=0;i<8;i++)assert.equal(walkDirection(m,i%2?0:7,.016),0);
  assert.equal(walkDirection(m,7,.03),0);
  assert.equal(walkDirection(m,7,.03),7);
  assert.equal(walkDirection(m,3,.016),3);
});

test('a full patrol cycle takes the same distance at different simulation rates',()=>{
  for(const fps of [20,30,60,144]){
    const m={foot:0};
    for(let i=0;i<fps;i++) gaitFrame(m,1.88/fps,1/fps,ENEMY_SHEETS.skoth.walk,1.42);
    assert.ok(Math.abs(m.foot-(1.88/1.42-1))<1e-6);
  }
});
