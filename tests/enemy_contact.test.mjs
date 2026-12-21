import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearContact, advanceSwing } from '../src/station/enemy_contact.js';
import { evaluateSenses } from '../src/station/enemy_senses.js';
import { ENEMY_PROFILES } from '../src/station/enemy_roster.js';
import { pursuitAim, pursuitSpeed, streetField } from '../src/station/pursuit.js';

const profile = ENEMY_PROFILES.skoth;
const actor = () => ({x:0,z:0,hx:0,hz:1,cool:0,atkT:profile.attackDur});
const wall = {boxes:[{x:0,z:1,rx:2,rz:.01}]};

test('contact is reciprocal at thin walls, posts and diagonal corners', () => {
  const a = actor();
  for (const world of [wall, {circles:[{x:0,z:1,r:.15}]}]) {
    const b = {x:0,z:2};
    assert.equal(clearContact(a,b,world),false);
    assert.equal(clearContact(b,a,world),false);
    assert.equal(clearContact(a,{x:0,z:.8},world),true);
    assert.equal(clearContact(a,{x:5,z:2},world),true);
  }
});

test('solid cover hides a stationary Drifter but running still makes noise', () => {
  const input = {actor:actor(),player:{x:0,z:3},env:{daylight:1},lights:[],profile};
  assert.ok(evaluateSenses(input).seen);
  input.world = wall;
  assert.equal(evaluateSenses(input).sensed,false);
  Object.assign(input.player,{moving:true,run:true});
  const sense = evaluateSenses(input);
  assert.ok(sense.heard && !sense.seen);
});

test('a committed attack lands once, with no late hit after dodging or taking cover', () => {
  for (const fps of [10,30,60,144]) {
    for (const [x,z,cover,hits] of [[0,2,null,1],[1.6,.2,null,0],[0,-1,null,0],[0,3,null,0],[0,2,wall,0]]) {
      let count = 0;
      const a = actor(), ctx = {P:{x,z},...cover,onPlayerHit:()=>count++};
      while (a.atkT > .26) advanceSwing(a,profile,1/fps,ctx,.26);
      assert.ok(a.cool > 0);
      ctx.P = {x:0,z:1};
      while (a.atkT > 0) advanceSwing(a,profile,1/fps,ctx,.26);
      assert.equal(count,hits);
    }
  }
});

test('pack fans out with room, closes directly near contact and avoids blocked flanks', () => {
  const p = {x:0,z:0}, a = {x:0,z:15,lane:4};
  const streets = streetField(p);
  assert.equal(pursuitAim(streets,a,p,15).x,4);
  assert.equal(pursuitAim(streets,{...a,lane:-4},p,15).x,-4);
  assert.equal(pursuitAim(streets,{...a,z:2},p,2),p);
  const blocked = streetField(p,[{x:2,z:0,rx:.5,rz:1}]);
  assert.equal(pursuitAim(blocked,a,p,15),p);
  for (let phase = 0; phase < 7; phase += .1) {
    assert.ok(pursuitSpeed(0,phase)>4.6 && pursuitSpeed(80,phase)<9.4);
  }
});
