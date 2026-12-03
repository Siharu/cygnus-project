import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createObsedia } from '../src/station/story/obsedia.js';

test('black rain weakens an exposed player, then leaves a surge behind', () => {
  const o = createObsedia();
  assert.equal(o.update(1, 1, false), 'calm');
  assert.ok(o.slow < 1 && o.drain > 1);
  o.update(1, 1, true);
  assert.equal(o.slow, 1); // indoors is safe
  assert.equal(o.update(1, 0, false), 'surge');
  assert.ok(o.notice > 1 && o.haste > 1);
  assert.equal(o.update(120, 0, false), 'normal');
});
