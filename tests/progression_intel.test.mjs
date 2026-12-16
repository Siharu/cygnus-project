import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TRUST_CFG,
  trustLevel,
  shuTrustPerks,
  bimoTrustPerks,
  recordSurvivedTrip,
} from '../src/station/companion_trust.js';
import {
  CREATURE_INTEL,
  creatureKindFromRecordId,
  creatureFieldIntel,
} from '../src/station/creature_intel.js';
import { ALL_CREATURE_KINDS } from '../src/station/enemy_roster.js';

test('companion trust progression: 0/2/4/6 survived trips unlock Shu lead (2.0->3.2s) & Bimo scout radius (12->30m)', () => {
  assert.deepEqual(TRUST_CFG.thresholds, [0, 2, 4, 6]);
  assert.equal(trustLevel(0), 0);
  assert.equal(trustLevel(1), 0);
  assert.equal(trustLevel(2), 1);
  assert.equal(trustLevel(4), 2);
  assert.equal(trustLevel(6), 3);

  assert.equal(shuTrustPerks(0).leadSec, 2.0);
  assert.equal(shuTrustPerks(6).leadSec, 3.2);
  assert.equal(shuTrustPerks(6).restCalmMul, 0.75);

  assert.equal(bimoTrustPerks(0).scoutRadius, 12);
  assert.equal(bimoTrustPerks(2).autoScoutReported, true);
  assert.equal(bimoTrustPerks(6).scoutRadius, 30);
  assert.equal(bimoTrustPerks(6).mimicChirp, true);

  const flags = {};
  assert.equal(recordSurvivedTrip(flags).leveledUp, false); // trip 1 -> Trust 0
  const t2 = recordSurvivedTrip(flags);                     // trip 2 -> Trust 1
  assert.equal(t2.level, 1);
  assert.equal(t2.leveledUp, true);
});

test('creature field intel: covers all 18 creature kinds and gates display on verified/observed status', () => {
  for (const kind of ALL_CREATURE_KINDS) {
    assert.ok(CREATURE_INTEL[kind], `missing field intel for ${kind}`);
    assert.ok(CREATURE_INTEL[kind].sense && CREATURE_INTEL[kind].light && CREATURE_INTEL[kind].crowbar);
  }
  assert.equal(creatureKindFromRecordId('husk-skoth_patrol'), 'skoth');
  assert.equal(creatureKindFromRecordId('husk-aquatic'), 'aquatic');
  assert.equal(creatureKindFromRecordId('city'), null);

  // Unverified / reported notes do NOT spoil tactical field intel
  assert.equal(creatureFieldIntel({ id: 'husk-skoth', status: 'reported' }), null);
  assert.equal(creatureFieldIntel({ id: 'husk-skoth', status: 'unverified' }), null);

  // Verified / observed notes unlock weak-sense, light, and crowbar badges
  const intel = creatureFieldIntel({ id: 'husk-bloater', status: 'field-verified' });
  assert.ok(intel);
  assert.match(intel.crowbar, /cancel/i);
});
