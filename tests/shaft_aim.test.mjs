import test from 'node:test';
import assert from 'node:assert/strict';
import { shaftAim } from '../src/station/atmos_fx.js';

// camera at (0,2,0) looking down -Z (identity rotation): right = +X, up = +Y, back = +Z
const cam = (x = 0, y = 2, z = 0, yaw = 0) => {
  const c = Math.cos(yaw), s = Math.sin(yaw);   // yaw about +Y
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1];
};
const aim = (e, foot, light) => shaftAim({}, e, ...foot, ...light);
// where the light's direction lands on screen, computed independently with a plain pinhole projection
const screenOf = (e, wx, wy, wz) => {
  const dx = wx - e[12], dy = wy - e[13], dz = wz - e[14];
  const z = -(dx * e[8] + dy * e[9] + dz * e[10]);
  return { x: (dx * e[0] + dy * e[1] + dz * e[2]) / z, y: (dx * e[4] + dy * e[5] + dz * e[6]) / z, z };
};

test('light dead ahead: shaft is vertical', () => {
  const r = aim(cam(), [0, 0, -10], [0, .5, -1]);
  assert.ok(r.ok); assert.ok(Math.abs(r.ang) < 1e-9);
});

test('shaft axis points at the light on screen for feet anywhere in the frame', () => {
  const e = cam(1, 2.2, 3, .3), L = [-.3, .35, -1];
  for (const foot of [[-8, 0, -12], [0, 0, -9], [6, .5, -15], [-3, 0, -5]]) {
    const r = aim(e, foot, L); assert.ok(r.ok);
    const f = screenOf(e, ...foot), m = screenOf(e, e[12] + L[0] * 1e4, e[13] + L[1] * 1e4, e[14] + L[2] * 1e4);
    const to = Math.atan2(-(m.x - f.x), m.y - f.y);          // screen angle foot -> moon
    assert.ok(Math.abs(to - r.ang) < 1e-6, `foot ${foot}: ${to} vs ${r.ang}`);
  }
});

test('shafts lean toward the light from either side, mirror-symmetric; turning away removes them', () => {
  const L = [0, .4, -1], right = aim(cam(), [4, 0, -10], L), left = aim(cam(), [-4, 0, -10], L);
  assert.ok(right.ok && left.ok);
  assert.ok(Math.abs(right.ang) > .05);
  assert.ok(Math.sign(right.ang) === -Math.sign(left.ang));
  assert.ok(Math.abs(right.ang + left.ang) < 1e-9);
  // yawing the camera moves the light across the frame, so a fixed foot's lean changes with it
  assert.ok(Math.abs(aim(cam(0, 2, 0, .5), [4, 0, -10], L).ang - right.ang) > .05);
  const away = aim(cam(0, 2, 0, Math.PI), [4, 0, -10], L);
  assert.equal(away.ok, false);                              // light behind the view plane: no shaft
  assert.equal(away.front, 0);
});

test('a foot behind the camera is rejected, never drawn mirrored', () => {
  assert.equal(aim(cam(), [0, 0, 6], [0, .5, -1]).ok, false);
});

test('side-on light fades out smoothly instead of popping', () => {
  const f = a => aim(cam(), [0, 0, -10], [Math.sin(a), .3, -Math.cos(a)]).front;
  assert.equal(f(0), 1); assert.ok(f(1.0) < 1 && f(1.0) > 0); assert.equal(f(1.5), 0);
});
