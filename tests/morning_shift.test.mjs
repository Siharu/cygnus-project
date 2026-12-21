import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStory, migrate } from '../src/station/story/core.js';
import { inspectMorning, morning, morningReport } from '../src/station/story/morning.js';

const reload = s => createStory(migrate(JSON.parse(JSON.stringify(s.S))));
const incoming = s => s.S.msgs.find(m => m.id === 'hq_missing');
const notes = s => s.S.notes.filter(n => n.id === 'morning-shift');

function arrival() {
  const s = createStory();
  s.flag('chapterOne');
  s.flag('arrived');
  return s;
}

function report(s) {
  for (const area of ['control','equipment','briefing','cottage']) s.search(area);
  s.transmit(s.draft({type:'station'}).id, true);
  s.tick(2);
  s.tick(4);
  assert.equal(incoming(s).replies.length, 4);
}

test('optional finds share one note and never complete a room search', () => {
  let s = arrival();
  const searched = {...s.S.flags.searched};
  inspectMorning(s, 'photo');
  Object.assign(notes(s)[0], {memo:'Whose writing?', pinned:true});
  s = reload(s);
  for (const key of Object.keys(morning)) inspectMorning(s, key);
  assert.equal(notes(s).length, 1);
  const [note] = notes(s);
  assert.equal(note.memo, 'Whose writing?');
  assert.equal(note.pinned, true);
  assert.equal(note.cat, 'Evidence');
  assert.equal(note.text, ['photo','ration','headset','log'].map(k => morning[k].line).join('\n\n'));
  assert.deepEqual(s.S.flags.searched, searched);
});

test('first contact remembers its clue even if Erina’s log is found later', () => {
  for (const key of [null, ...Object.keys(morning)]) {
    let s = arrival();
    if (key) inspectMorning(s, key);
    report(s);
    assert.equal(morningReport(s, incoming(s)), morning[key] ?? null);
    inspectMorning(s, 'log');
    s = reload(s);
    assert.equal(morningReport(s, incoming(s)), morning[key] ?? null);
    assert.equal(incoming(s).replies.length, 4);
  }
});

test('log takes priority over later observations, except on already read legacy calls', () => {
  const s = arrival();
  inspectMorning(s, 'log');
  inspectMorning(s, 'headset');
  report(s);
  assert.equal(morningReport(s, {...incoming(s), read:true}), null);
  assert.equal(morningReport(s, incoming(s)), morning.log);
  assert.equal(morningReport(s, {id:'hq_missing_erina'}), null);
});
