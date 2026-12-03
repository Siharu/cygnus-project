import { test } from 'node:test';
import assert from 'node:assert/strict';
import { netSignal, lookFor, mouthFor } from '../src/station/story/radio.js';

test('network strength follows place and heavy rain', () => {
  assert.equal(netSignal({ map: 0, room: 0, rain: 1 }).bars, 5);
  assert.equal(netSignal({ map: 0, room: -1 }).bars, 4);
  assert.deepEqual(netSignal({ map: 1, rain: 1 }), { bars: 0, label: 'NO LINK' });
});
test('different calls show different operators; mouth shuts between words', () => {
  assert.equal(new Set(['hq_three', 'hq_ask', 'hq_region', 'hq_ack', 'net_bulletin'].map(lookFor)).size, 5);
  assert.equal(mouthFor(' '), 0);
  assert.equal(mouthFor('a'), 2);
});
