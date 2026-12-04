import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guide, shutIn, PENS } from '../src/station/story/guide.js';

const S = (done, flags = { sentRegion: true }) => ({ done: Object.fromEntries(done.map(k => [k, 1])), flags, msgs: [] });
const upTo = n => Array.from({ length: n }, (_, i) => 'OP-' + String(i).padStart(2, '0'));

test('the animals are heard before they are named, and found inside buildings', () => {
  for (const [n, k, pen] of [[4, 'You hear barking', 'Bimo'], [6, 'Something is meowing', 'Shu']]) {
    const s = S(upTo(n)), g = guide(s, { map: 0, room: -1 });
    assert.equal(g.title, k);
    assert.doesNotMatch(g.title + g.text, /Shu|Bimo/);
    assert.deepEqual([g.target.x, g.target.z], PENS[pen].door);
    assert.deepEqual(guide(s, { map: 0, room: 9, building: PENS[pen].b }).target, { pal: pen });
    assert.ok(shutIn(s, pen));
  }
});
test('saves that already met them do not lock them up again', () => {
  assert.equal(shutIn(S(upTo(7)), 'Bimo'), false);
  assert.equal(shutIn(S(upTo(7)), 'Shu'), false);
});
