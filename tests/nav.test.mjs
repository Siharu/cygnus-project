// node --test tests/nav.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const nav = await import(url(readFileSync(new URL('../assets/companion/nav.js', import.meta.url), 'utf8')));

function boxCol(boxes) {
  return (o, r) => {
    for (const s of boxes) {
      const dx = o.x - s.x, dz = o.z - s.z, hx = s.rx + r, hz = s.rz + r;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const px = hx - Math.abs(dx), pz = hz - Math.abs(dz);
        if (px < pz) o.x += dx < 0 ? -px : px;
        else o.z += dz < 0 ? -pz : pz;
      }
    }
  };
}
const clamp = lim => o => {
  o.x = Math.max(-lim, Math.min(lim, o.x));
  o.z = Math.max(-lim, Math.min(lim, o.z));
};

test('open ground returns direct [to]', () => {
  const opts = { col: boxCol([]), clamp: clamp(20), radius: 0.35 };
  const p = nav.findPath({ x: 0, z: 0 }, { x: 6, z: 4 }, opts);
  assert.deepEqual(p, [{ x: 6, z: 4 }]);
});

test('a wall between returns a clear path around the collider', () => {
  // Wall blocking x=0 from z=-3 to z=3
  const wall = [{ x: 0, z: 0, rx: 0.5, rz: 3.0 }];
  const opts = { col: boxCol(wall), clamp: clamp(20), radius: 0.35, cell: 0.5, range: 20, maxNodes: 4000 };
  const from = { x: -3, z: 0 }, to = { x: 3, z: 0 };
  assert.equal(nav.lineClear(from, to, opts), false);
  const path = nav.findPath(from, to, opts);
  assert.ok(path && path.length >= 2, 'expected multi-segment path around wall');
  assert.deepEqual(path.at(-1), to);
  let prev = from;
  for (const pt of path) {
    assert.equal(nav.lineClear(prev, pt, opts), true, `segment blocked: ${JSON.stringify(prev)} -> ${JSON.stringify(pt)}`);
    prev = pt;
  }
});

test('sealed target returns null and maxNodes bounds search', () => {
  // Four walls enclosing (5, 0)
  const room = [
    { x: 5, z: -2, rx: 2.5, rz: 0.4 },
    { x: 5, z: 2, rx: 2.5, rz: 0.4 },
    { x: 3, z: 0, rx: 0.4, rz: 2.5 },
    { x: 7, z: 0, rx: 0.4, rz: 2.5 },
  ];
  const opts = { col: boxCol(room), clamp: clamp(20), radius: 0.35, cell: 0.5, range: 15, maxNodes: 600 };
  assert.equal(nav.findPath({ x: 0, z: 0 }, { x: 5, z: 0 }, opts), null);

  // Huge wall with tiny maxNodes budget terminates cleanly with null
  const huge = [{ x: 0, z: 0, rx: 0.5, rz: 14 }];
  assert.equal(nav.findPath({ x: -3, z: 0 }, { x: 3, z: 0 }, { col: boxCol(huge), clamp: clamp(30), radius: 0.35, maxNodes: 25 }), null);
});

test('two overlapping companions are pushed apart by separate()', () => {
  const a = { x: 2.0, z: 2.0 }, b = { x: 2.2, z: 2.0 };
  const n = nav.separate(a, [b], 0.9, 0.05);
  assert.ok(n.x < 0, 'expected nudge away from b on -x');
  assert.equal(Math.abs(n.z) < 1e-6, true);
  // Far apart -> zero nudge
  const n2 = nav.separate(a, [{ x: 10, z: 10 }], 0.9, 0.05);
  assert.deepEqual(n2, { x: 0, z: 0 });
});

test('teleport check never allows on-screen teleports, only off-screen', () => {
  const view = { cx: 0, cz: 0, hw: 15, hh: 10 };
  assert.equal(nav.isOffScreen({ x: 1, z: 1 }, view), false);
  assert.equal(nav.isOffScreen({ x: 35, z: -35 }, view), true);
});
