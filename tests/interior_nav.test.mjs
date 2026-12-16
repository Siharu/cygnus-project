import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROPS } from '../src/station/props.js';
import { LAYOUT } from '../src/station/interior_layout.js';
import { FURN } from '../src/station/furniture.js';

test('all relay food & drink pickups sit outside solid furniture colliders (always reachable)', () => {
  LAYOUT.ROOMS.forEach((room, i) => {
    const solids = [...room.items, ...(FURN[i] || [])]
      .filter(it => it.solid)
      .map(it => ({ k: it.k, x: it.x, z: it.z, rx: it.solid[0], rz: it.solid[1] }));
    for (const p of PROPS[i]) {
      for (const s of solids) {
        const dx = Math.max(0, Math.abs(p.x - s.x) - s.rx);
        const dz = Math.max(0, Math.abs(p.z - s.z) - s.rz);
        assert.ok(
          Math.hypot(dx, dz) >= 0.01,
          `Room ${i} (${room.name}): pickup "${p.n}" @ (${p.x},${p.z}) is trapped inside solid "${s.k}"`
        );
      }
    }
  });
});

test('relay chairs do not create solid pinch traps next to desks and tables', () => {
  LAYOUT.ROOMS.forEach((room, i) => {
    for (const it of room.items) {
      if (it.k === 'office_chair' || it.k === 'folding_chair') {
        assert.equal(it.solid, undefined, `Room ${i}: ${it.k} should not have a blocking solid box`);
      }
    }
  });
});
