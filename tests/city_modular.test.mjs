import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ARCH_TYPES, FACE_NAMES, SPRITE_TO_MODULAR, resolveModularType } from '../src/station/city_modular.js';
import { BUILDINGS } from '../src/station/city_layout.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('all 7 architecture types have all 5 orthographic face PNGs on disk', () => {
  for (const typeId of Object.keys(ARCH_TYPES)) {
    for (const face of FACE_NAMES) {
      const fp = path.join(ROOT, 'assets/game/architecture', typeId, `${face}.png`);
      assert.ok(fs.existsSync(fp), `missing ${fp}`);
      assert.ok(fs.statSync(fp).size > 5000, `suspiciously small ${fp}`);
    }
  }
});

test('every hand-placed city building in city_layout.js maps to a modular 3D type except relay mast p23', () => {
  for (const [k] of BUILDINGS) {
    if (k === 'p23') {
      assert.equal(resolveModularType(k), null, 'p23 relay mast should stay on mast sprite');
    } else {
      const t = resolveModularType(k);
      assert.ok(t && ARCH_TYPES[t], `unmapped city building key: ${k}`);
    }
  }
  assert.ok(Object.keys(SPRITE_TO_MODULAR).length >= 30);
});
