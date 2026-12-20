import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { A } from '../src/station/assets.js';
import { META } from '../src/station/meta.js';

test('station and title use the Blender tower at its own asset URL', () => {
  const asset = new URL(A.bld_watchtower);
  assert.ok(asset.pathname.endsWith('/ranger_tower_blender.png'));
  const png = readFileSync(asset);
  const {w,h} = META.bld_watchtower;
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)], [w,h]);
  assert.equal(png[25],6,'the open frame needs an RGBA sprite');
});
