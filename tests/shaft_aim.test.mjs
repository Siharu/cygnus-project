import test from 'node:test';
import assert from 'node:assert/strict';
import { ENV, updateEnv } from '../src/env/env.js';
import { MAP_IDS } from '../src/env/maps_env.js';
import { computeKeyLightState, createLightSystem, sampleCloudGap } from '../src/env/light.js';
import { createDayNight } from '../src/station/day_night.js';
import { shaftAim, shaftAimOrtho } from '../src/station/atmos_fx.js';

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

// Station isometric camera at (22,22,22), looking at the origin.
const a = 1 / Math.sqrt(2), b = 1 / Math.sqrt(6), c = 1 / Math.sqrt(3);
const iso = [a, 0, -a, 0, -b, 2 * b, -b, 0, c, c, c, 0, 22, 22, 22, 1];
const cloudy = { name: 'cloudy', cloud: .62, rain: 0, wind: 1, sun: .45, mist: 1.15, black: 0 };

test('ortho beams project along the light, fade end-on and reject a source below the horizon', () => {
  for (const [x, y, z] of [[.1, .3, -.8], [.95, .13, .3], [-.2, .5, .7]]) {
    const r = shaftAimOrtho({}, iso, x, y, z);
    assert.ok(r.ok);
    assert.ok(Math.abs(r.ang - Math.atan2(-(x - z) * a, (2 * y - x - z) * b)) < 1e-8);
  }
  assert.equal(shaftAimOrtho({}, iso, 1, 1, 1).ok, false);
  assert.equal(shaftAimOrtho({}, iso, 1, -.1, -.8).front, 0);
});

test('only bright openings bordered by cloud admit shafts, never clear sky or flat cover', () => {
  const env = { key: { dir: { x: 0, y: 1, z: 0 }, shadowStrength: .8 },
    cloud: { coverage: .62, density: u => Math.abs(u) > .2 ? .95 : 0 } };
  assert.equal(sampleCloudGap(env, 0, 0), 1);
  assert.ok(computeKeyLightState(env).shaftBase > 0);
  for (const coverage of [.1, .98]) {
    env.cloud.coverage = coverage;
    assert.equal(computeKeyLightState(env).shaftBase, 0);
    assert.equal(sampleCloudGap(env, 0, 0), 0);
  }
  env.cloud.coverage = .62;
  for (const d of [0, .5, 1]) {
    env.cloud.density = () => d;
    assert.equal(sampleCloudGap(env, 0, 0), 0);
  }
});

test('directional light, cast shadows and cloud projection follow the same active body on all maps', () => {
  const tod = createDayNight({ search: '' });
  const light = createLightSystem();
  const dl = { color: { setRGB() {} }, position: { set(x, y, z) { Object.assign(this, { x, y, z }); } } };
  const hemi = { color: { setHex() {} }, groundColor: { setHex() {} } };
  for (const map of MAP_IDS) for (const h of [0, 12]) {
    tod.setHour(h);
    tod.update(0, cloudy);
    const env = updateEnv(.1, 1, { tod, wx: cloudy, map });
    const { x, y, z } = env[env.key.body].dir;
    const state = light.updateLights(.1, 1, { map, env, wx: cloudy, tod, outd: true, dl, hemi });
    assert.ok(state.cloudShadowStrength > 0 && state.castStr > 0);
    assert.ok(state.shaftColor.every(Number.isFinite));
    assert.ok(Math.hypot(dl.position.x / 26 - x, dl.position.y / 26 - y, dl.position.z / 26 - z) < 1e-6);
    assert.ok(Math.abs(state.shadowAng - Math.atan2(-z, -x)) < 1e-6);
    assert.ok(Math.abs(state.shadowAng2 - Math.atan2(z, -x)) < 1e-6);
    assert.ok(Math.abs(state.cloudProjX * z - state.cloudProjZ * x) < 1e-6);
  }
});

test('handover fades every directional effect before the active body changes', () => {
  for (const x of [-1, 1]) {
    const state = computeKeyLightState({key: {dir: {x, y: .05, z: 0}, shadowStrength: 0}, cloud: {coverage: .55}});
    assert.equal(state.shaftBase + state.cloudShadowStrength + state.castStr, 0);
    assert.ok(Math.abs(state.dlDir.y-.05/Math.hypot(x,.05))<1e-9);
    assert.ok(Math.abs(state.dlDir.x-x/Math.hypot(x,.05))<1e-9);
    assert.equal(state.dlIntensity,0);
  }
});

test('ground cloud field follows wind without sliding when the wind turns', () => {
  const wx = { ...cloudy, wdx: 1, wdz: 0 };
  updateEnv(0, 1500, {wx});
  // Include cloud edges as well as uniformly bright / dark regions.
  const row = t => Array.from({length: 20}, (_, i) => ENV.cloud.density(i / 8, .3, t));
  const before = row(1500), projected = row(1501);
  updateEnv(1, 1501, {wx});
  assert.ok(row(1501).every((v, i) => Math.abs(v - projected[i]) < 1e-9));
  assert.ok(projected.some((v, i) => Math.abs(v - before[i]) > 1e-5));
  updateEnv(0, 1501, {wx: {...wx, wdx: 0, wdz: -1}});
  assert.ok(row(1501).every((v, i) => Math.abs(v - projected[i]) < 1e-9));
});

test('map 5 at midnight: the beam axis intersects the visible moon within one pixel', () => {
  // Camera matrix from Rain Road pose at spawn (roadX(23), 23) on a 16:9 display.
  const e = [.99987017, 0, -.01611332, 0, -.00019030, .99993026, -.01180857, 0,
    .01611220, .01181010, .99980044, 0, 4004.989176, 5.668608, 4034, 1];
  const tod = createDayNight({search: '?hour=0'});
  tod.update(0, cloudy);
  const env = updateEnv(.016, 0, {tod, wx: cloudy, map: 5});
  const m = env.moon.dir;
  const moon = screenOf(e, e[12] + m.x, e[13] + m.y, e[14] + m.z);
  const px = 270 / Math.tan(57 * Math.PI / 360);
  assert.ok(moon.z > 0 && Math.abs(moon.x * px) < 480 && Math.abs(moon.y * px) < 270);
  for (const foot of [[4002, 0, 4020], [4008, 0, 4010], [3998, 1, 4005]]) {
    const L = env.key.dir;
    const beam = aim(e, foot, [L.x, L.y, L.z]);
    const f = screenOf(e, ...foot);
    assert.ok(beam.ok && beam.front > 0);
    const error = (moon.x - f.x) * Math.cos(beam.ang) + (moon.y - f.y) * Math.sin(beam.ang);
    assert.ok(Math.abs(error * px) < 1);
  }
});

test('a moon in a perspective sky clears stale shaft sprites even with a ground gap', () => {
  const light = createLightSystem();
  light.state.shaftBase = .8;
  const s = { visible: true, material: { opacity: .12 } };
  light.updateShafts(.016, 0, {
    env: { key: { body: 'moon' } }, view: 1, outd: true, map: 6,
    cam: { matrixWorld: { elements: cam() } }, SHAFT: [{ s }], NATM: 1
  });
  assert.equal(s.visible, false);
  assert.equal(s.material.opacity, 0);
});
