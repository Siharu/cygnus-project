import test from 'node:test';
import assert from 'node:assert/strict';
import { canCommitHuskSwing, screamListener } from '../src/station/enemies.js';
import { createMemory, stepAlert } from '../src/station/enemy_senses.js';
import { ENEMY_PROFILES } from '../src/station/enemy_roster.js';

test('the game swing gate requires own visible confirmation after an audible-only chase', () => {
  const a = {kind:'skoth',mem:createMemory(0,0)};
  const p = {actorX:0,actorZ:0,homeX:0,homeZ:0,playerX:2,playerZ:.1};
  const heard = {sensed:true,heard:true,seen:false,confidence:1,covered:true};
  for (let n=0;n<35;n++) stepAlert(a.mem,heard,ENEMY_PROFILES.skoth,.1,p);
  assert.equal(a.mem.alert,'chase');
  assert.equal(canCommitHuskSwing(a),false);
  assert.equal(canCommitHuskSwing(a,true),true);
  const seen = {sensed:true,seen:true,heard:true,confidence:1};
  stepAlert(a.mem,seen,ENEMY_PROFILES.skoth,.1,p);
  assert.equal(a.mem.alert,'notice');
  assert.equal(canCommitHuskSwing(a),false);
  for (let n=0;n<25;n++) stepAlert(a.mem,seen,ENEMY_PROFILES.skoth,.1,p);
  assert.equal(a.mem.alert,'chase');
  assert.equal(canCommitHuskSwing(a),true);
});

test('the blind Husk has an audible attack gate but does not skip its warning', () => {
  const a = {kind:'disabled_blind',mem:{heardNow:true,seenNow:false,warned:false}};
  assert.equal(canCommitHuskSwing(a),false);
  a.mem.warned = true;
  assert.equal(canCommitHuskSwing(a),true);
  a.mem.heardNow = false;
  assert.equal(canCommitHuskSwing(a),false);
});

test('a scream yields one locally eligible listener and deafness or walls still matter', () => {
  const source = {kind:'bloater',x:0,z:0};
  const actor = (kind,x,z) => ({kind,x,z,mem:{alert:'idle'}});
  const deaf = actor('disabled_deaf',.1,0);
  const covered = actor('skoth',7,0);
  const nearby = actor('jawie',0,8);
  const far = actor('skoth',0,11);
  const busy = actor('jawie',0,1);
  busy.mem.alert = 'chase';
  const wall = {boxes:[{x:3,z:0,rx:.5,rz:1}]};
  assert.equal(screamListener([source,deaf,busy,nearby,far],source,15,wall,{}),nearby);
  assert.equal(screamListener([source,covered],source,10,wall,{}),null);
  assert.equal(screamListener([source,covered],source,10,{},{}),covered);
});
