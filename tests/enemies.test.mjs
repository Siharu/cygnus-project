import { test } from 'node:test';
import assert from 'node:assert/strict';
import { litAt, hearR, dir8 } from '../src/station/enemies.js';

const lamps = [{ x: 10, z: 0, I: 0.95 }, { x: -10, z: 0, I: 0.2 }];

test('litAt: inside a working lamp pool only', () => {
  assert.equal(litAt(11, 1, lamps, 1), true);
  assert.equal(litAt(0, 0, lamps, 1), false);
  assert.equal(litAt(-10, 0, lamps, 1), false, 'dim lights do not count');
  assert.equal(litAt(11, 1, lamps, 0.1), false, 'lamps off in daylight');
});

test('hearR: sneak < walk < run, standing still is silent, rain softens', () => {
  const base = { run: 10, walk: 6, sneak: 2 };
  assert.equal(hearR(base, { moving: false, run: true }), 0);
  assert.equal(hearR(base, { moving: true, sneak: true }), 2);
  assert.equal(hearR(base, { moving: true }), 6);
  assert.equal(hearR(base, { moving: true, run: true }), 10);
  assert.ok(Math.abs(hearR(base, { moving: true, run: true, rain: 1 }) - 6) < 1e-9);
});

test('dir8 stays in range', () => {
  for (let a = 0; a < 6.3; a += 0.3) {
    const d = dir8(Math.cos(a), Math.sin(a));
    assert.ok(d >= 0 && d < 8);
  }
});
