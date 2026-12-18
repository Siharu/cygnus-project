import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, exportSaveData, parseSaveImport } from '../src/station/story/core.js';
import { profile, createProgression } from '../src/station/progression.js';

test('practice follows save slots and counts only exposed travel', () => {
  let state = fresh();
  const notices = [];
  const skills = createProgression(() => state, text => notices.push(text));
  skills.travel(60,false);
  assert.equal(profile(state)[1].value,0);
  skills.travel(30,true);
  for (let i=0;i<5;i++) skills.hit();
  assert.equal(notices.length,2);
  const saved = exportSaveData(state);
  state = fresh();
  assert.equal(skills.recovery(0),1.01);
  state = parseSaveImport(saved).state;
  assert.equal(skills.recovery(0),1.025);
  assert.equal(skills.recovery(1),1.025);
});

test('earlier discoveries count once and mastery caps the chart', () => {
  const state = fresh();
  state.notes = [{id:'husk-skoth'},{id:'husk-skoth'},{id:'animal-bird'}];
  state.places.station.state = 'verified';
  state.practice = { hits:500 };
  assert.deepEqual(profile(state).map(row => row.score),[1,.15,.25,.25]);
});

test('starting experience gives modest recovery without inventing field records', () => {
  const state = fresh();
  const before = JSON.stringify(state);
  const rows = profile(state);
  assert.equal(JSON.stringify(state),before);
  assert.deepEqual(rows.map(row=>row.value),[0,0,0,0]);
  assert.ok(rows.every(row=>row.score>0 && row.score<.25 && row.rank===0));
  assert.deepEqual(rows.slice(0,2).map(row=>row.recovery),[1,1.5]);
  const skills = createProgression(()=>state,()=>{});
  assert.equal(skills.recovery(1),1.015);
});
