import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drainVitals, exhaustion, FOOD_SECONDS } from '../src/station/vitals.js';

test('drain: food empties in FOOD_SECONDS at drain 1, never below 0', () => {
  const v = { food: 1, water: 1 };
  drainVitals(v, FOOD_SECONDS / 2);
  assert.ok(Math.abs(v.food - 0.5) < 1e-9);
  drainVitals(v, FOOD_SECONDS * 3);
  assert.equal(v.food, 0); assert.equal(v.water, 0);
});

test('drain: warns once per dip below 0.2, again after recovering', () => {
  const v = { food: 0.21, water: 0.9 };
  assert.deepEqual(drainVitals(v, 10), ['food']);
  assert.deepEqual(drainVitals(v, 10), []);
  v.food = 0.8; drainVitals(v, 0.01);
  v.food = 0.15; assert.deepEqual(drainVitals(v, 0.01), ['food']);
});

test('exhaustion: 0 above 12%, half per empty stat, 1 when both empty', () => {
  assert.equal(exhaustion({ food: 0.5, water: 0.5 }), 0);
  assert.equal(exhaustion({ food: 0.12, water: 0.5 }), 0);
  assert.equal(exhaustion({ food: 0, water: 0.5 }), 0.5);
  assert.equal(exhaustion({ food: 0, water: 0 }), 1);
  const mid = exhaustion({ food: 0.07, water: 0.5 });
  assert.ok(mid > 0.2 && mid < 0.3);
});
