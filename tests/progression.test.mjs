import { observeSkyline, recordPursuit } from '../src/station/story/chapter.js';
import { createStory } from '../src/station/story/core.js';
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

test('dry survival practice is one-time, save-safe and independent of combat', () => {
  let state = fresh();
  const notices = [];
  const skills = createProgression(()=>state, message=>notices.push(message));
  skills.travel(1,false);
  Object.assign(state.flags,{meal:true,checkedBimo:true,checkedShu:true});
  skills.travel(1,false);
  assert.deepEqual(notices,['Survival · Familiar']);
  assert.equal(skills.recovery(1),1.025);
  assert.equal(state.practice.rain,0);
  state = parseSaveImport(exportSaveData(state)).state;
  state.flags.meal = true;
  skills.travel(20,false);
  assert.equal(profile(state)[1].routines,3);
  assert.equal(profile(state)[1].value,30);
  assert.equal(profile(state)[0].value,0);
  assert.equal(notices.length,1);
});

test('rank notification waits until the observation is read, not before',()=>{
 let state=fresh(),occupied=true;
 const shown=[];const ranks=createProgression(()=>state,t=>{if(occupied)return false;shown.push(t);return true;});
 ranks.travel(1,false);
 state.places.station.state='verified';ranks.travel(1,false);
 assert.deepEqual(shown,[]);
 occupied=false;ranks.travel(.1,false);
 assert.deepEqual(shown,['Exploration · Familiar']);
 ranks.travel(1,false);assert.equal(shown.length,1);
 occupied=true;ranks.travel(120,true);state=fresh();ranks.travel(1,false);
 occupied=false;ranks.travel(1,false);assert.equal(shown.length,1);
});

test('the skyline and pursuit generate only evidence the player has earned', () => {
  const s = createStory();
  s.place('overlook','visited');
  observeSkyline(s,true);
  assert.equal(s.S.places.city.state,'reported');
  assert.match(s.S.notes.find(n=>n.id==='sighting').text,/can’t verify the power/);
  assert.equal(profile(s.S)[2].value,1);
  s.place('city','visited',{source:'My own visit'});
  observeSkyline(s,false);
  assert.equal(s.S.places.city.source,'My own visit');
  assert.equal(profile(s.S)[2].value,2);
  recordPursuit(s);
  recordPursuit(s);
  assert.equal(profile(s.S)[3].value,1);
  assert.equal(profile(s.S)[0].value,0);
});
