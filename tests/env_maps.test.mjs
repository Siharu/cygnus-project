import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENV,
  updateEnv,
  registerSkyEvent,
  unregisterSkyEvent,
  clearSkyEvents,
  setCloudDensityFn,
  defaultCloudDensity,
  resolveInteriorId,
} from '../src/env/env.js';
import {
  MAP_ENV,
  MAP_IDS,
  VALID_CAMERAS,
  VALID_BIOMES,
  VALID_ROOF_KINDS,
  VALID_ROOF_ZONE_KINDS,
  getMapEnv,
  getInteriorEnv,
} from '../src/env/maps_env.js';
import { createDayNight, rotateDomeDir } from '../src/station/day_night.js';

const WX_PRESETS = {
  clear:  { name: 'clear',  cloud: 0.10, rain: 0.00, wet: 0.0, fogW: 0.00, mist: 1.00, sun: 1.00, wind: 1.00, windNow: 1.00, wdx: 0.8, wdz: -0.6, flash: 0, black: 0 },
  cloudy: { name: 'cloudy', cloud: 0.62, rain: 0.00, wet: 0.0, fogW: 0.40, mist: 1.15, sun: 0.45, wind: 1.30, windNow: 1.45, wdx: 0.6, wdz: 0.8,  flash: 0, black: 0 },
  rain:   { name: 'rain',   cloud: 0.92, rain: 0.78, wet: 0.9, fogW: 0.60, mist: 1.65, sun: 0.10, wind: 2.05, windNow: 2.40, wdx: -0.5, wdz: 0.866, flash: 0, black: 0 },
  storm:  { name: 'storm',  cloud: 1.00, rain: 1.00, wet: 1.0, fogW: 0.70, mist: 1.80, sun: 0.05, wind: 3.25, windNow: 3.80, wdx: -0.9, wdz: -0.436, flash: 0.6, black: 0 },
  black:  { name: 'black',  cloud: 1.00, rain: 0.85, wet: 1.0, fogW: 0.70, mist: 1.10, sun: 0.00, wind: 0.50, windNow: 0.50, wdx: 1.0, wdz: 0.0, flash: 0, black: 1 },
};

function angleDiffRad(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function zoneInsideBounds(zone, b) {
  if (zone.box) {
    const bx = Array.isArray(zone.box)
      ? { x0: zone.box[0], z0: zone.box[1], x1: zone.box[2], z1: zone.box[3] }
      : zone.box;
    return bx.x0 >= b.x0 && bx.x1 <= b.x1 && bx.z0 >= b.z0 && bx.z1 <= b.z1 && bx.x0 <= bx.x1 && bx.z0 <= bx.z1;
  }
  if (Array.isArray(zone.poly) && zone.poly.length >= 3) {
    return zone.poly.every(([x, z]) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1);
  }
  return false;
}

test('MAP_ENV has complete, valid descriptors for all assigned maps', () => {
  assert.deepEqual(MAP_IDS, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 26, 27]);
  for (const id of MAP_IDS) {
    const m = MAP_ENV[id];
    assert.ok(m, `MAP_ENV[${id}] exists`);
    assert.equal(m.id, id);
    assert.equal(typeof m.name, 'string');
    assert.ok(Number.isFinite(m.skyYaw), `map ${id} skyYaw is finite`);
    assert.ok(VALID_CAMERAS.includes(m.camera), `map ${id} camera valid`);
    assert.ok(VALID_BIOMES.includes(m.biome), `map ${id} biome valid`);
    assert.ok(m.bounds && m.bounds.x0 < m.bounds.x1 && m.bounds.z0 < m.bounds.z1, `map ${id} bounds valid`);

    assert.ok(m.debris && Array.isArray(m.debris.kinds) && m.debris.kinds.length > 0, `map ${id} debris kinds`);
    assert.ok(Array.isArray(m.debris.tint) && m.debris.tint.length > 0, `map ${id} debris tint`);
    for (const rgb of m.debris.tint) {
      assert.equal(rgb.length, 3);
      for (const c of rgb) assert.ok(c >= 0 && c <= 1);
    }
    assert.ok(Number.isFinite(m.debris.density) && m.debris.density >= 0);

    assert.ok(Array.isArray(m.windShelter), `map ${id} windShelter array`);
    for (const z of m.windShelter) {
      assert.ok(zoneInsideBounds(z, m.bounds), `map ${id} windShelter zone inside bounds`);
      assert.ok(Number.isFinite(z.factor) && z.factor >= 0 && z.factor <= 1);
    }

    assert.ok(Array.isArray(m.roofZones), `map ${id} roofZones array`);
    for (const z of m.roofZones) {
      assert.ok(zoneInsideBounds(z, m.bounds), `map ${id} roofZone inside bounds`);
      assert.ok(VALID_ROOF_ZONE_KINDS.includes(z.kind));
      assert.ok(Number.isFinite(z.factor) && z.factor >= 0 && z.factor <= 1);
    }

    assert.ok(Array.isArray(m.interiors), `map ${id} interiors array`);
    for (const room of m.interiors) {
      assert.equal(typeof room.id, 'string');
      assert.ok(VALID_ROOF_KINDS.includes(room.roofKind), `interior ${room.id} roofKind valid`);
      assert.ok(Array.isArray(room.windows));
      assert.ok(Array.isArray(room.leaks));
      assert.ok(room.door && Array.isArray(room.door.pos) && room.door.pos.length === 3);
    }

    assert.ok(m.water === null || (typeof m.water === 'object' && Number.isFinite(m.water.level) && typeof m.water.reflect === 'boolean'));
    assert.ok(Number.isFinite(m.rainFloor));
    assert.ok(Number.isFinite(m.groundWet) && m.groundWet >= 0 && m.groundWet <= 1);
    assert.ok(Number.isFinite(m.fogBase) && m.fogBase > 0);
    assert.equal(typeof m.ambienceBed, 'string');
  }

  // Maps 0-2, 7, and 10 iso with skyYaw 0, maps 3-6 persp with skyYaw PI
  for (const id of [0, 1, 2, 7, 10]) {
    assert.equal(MAP_ENV[id].camera, 'iso');
    assert.equal(MAP_ENV[id].skyYaw, 0);
  }
  for (const id of [3, 4, 5, 6]) {
    assert.equal(MAP_ENV[id].camera, 'persp');
    assert.ok(Math.abs(MAP_ENV[id].skyYaw - Math.PI) < 1e-9);
  }

  // All 10 station interiors exist on map 0
  const expectedRooms = ['relay0', 'relay1', 'relay2', 'cottage', 'booth', 'wtower', 'shed', 'depot', 'wtch', 'ruin'];
  for (const r of expectedRooms) {
    const desc = getInteriorEnv(0, r);
    assert.ok(desc, `map 0 has interior ${r}`);
  }
  assert.equal(getMapEnv(999), MAP_ENV[0]);
});

test('ENV direction vectors are unit length and sun/moon/key/shadow agree with TOD across all maps and hours', () => {
  const tod = createDayNight({ search: '' });
  const hours = [0, 3, 6, 9, 12, 15, 18, 19.1, 21, 23.5];

  for (const mapId of MAP_IDS) {
    const skyYaw = MAP_ENV[mapId].skyYaw;
    for (const h of hours) {
      for (const wx of Object.values(WX_PRESETS)) {
        tod.setHour(h);
        tod.update(0, wx);
        updateEnv(0.016, h * 10, { tod, wx, map: mapId, player: { x: 0, z: 0 }, room: -1, building: null });

        // Unit vectors
        const sLen = Math.hypot(ENV.sun.dir.x, ENV.sun.dir.y, ENV.sun.dir.z);
        const mLen = Math.hypot(ENV.moon.dir.x, ENV.moon.dir.y, ENV.moon.dir.z);
        const kLen = Math.hypot(ENV.key.dir.x, ENV.key.dir.y, ENV.key.dir.z);
        const wLen = Math.hypot(ENV.wind.dirx, ENV.wind.dirz);
        assert.ok(Math.abs(sLen - 1) < 1e-6, `map ${mapId} h=${h} sun.dir unit (${sLen})`);
        assert.ok(Math.abs(mLen - 1) < 1e-6, `map ${mapId} h=${h} moon.dir unit (${mLen})`);
        assert.ok(Math.abs(kLen - 1) < 1e-6, `map ${mapId} h=${h} key.dir unit (${kLen})`);
        assert.ok(Math.abs(wLen - 1) < 1e-6, `map ${mapId} h=${h} wind unit (${wLen})`);

        // Sun & moon match rotated TOD directions
        const expSun = rotateDomeDir(tod.sunDir, skyYaw);
        const expMoon = rotateDomeDir(tod.moonDir, skyYaw);
        assert.ok(Math.hypot(ENV.sun.dir.x - expSun[0], ENV.sun.dir.y - expSun[1], ENV.sun.dir.z - expSun[2]) < 1e-5);
        assert.ok(Math.hypot(ENV.moon.dir.x - expMoon[0], ENV.moon.dir.y - expMoon[1], ENV.moon.dir.z - expMoon[2]) < 1e-5);

        // Key body matches TOD.activeBody and horizontal azimuth matches shadow cast opposite
        assert.equal(ENV.key.body, tod.activeBody);
        assert.equal(ENV.sky.yaw, skyYaw);
        const activeDir = ENV.key.body === 'sun' ? ENV.sun.dir : ENV.moon.dir;
        const kAz = Math.atan2(ENV.key.dir.z, ENV.key.dir.x);
        const aAz = Math.atan2(activeDir.z, activeDir.x);
        assert.ok(angleDiffRad(kAz, aAz) < 1e-4, `map ${mapId} h=${h} key azimuth agrees with active body`);

        // Shadow cast vector (-key.x, -key.z) agrees with TOD.shadowAng rotated by skyYaw
        const expLight = rotateDomeDir(tod.lightDir, skyYaw);
        const shadowFromKey = Math.atan2(-ENV.key.dir.z, -ENV.key.dir.x);
        const shadowFromTod = Math.atan2(-expLight[2], -expLight[0]);
        assert.ok(angleDiffRad(shadowFromKey, shadowFromTod) < 1e-4, `map ${mapId} h=${h} shadow angle agrees`);

        // Scalar ranges and RGB bounds
        assert.equal(ENV.time.hour, tod.hour);
        assert.equal(ENV.time.day, tod.day);
        assert.equal(ENV.time.phaseName, tod.phase);
        assert.equal(ENV.moon.phase, tod.moonPhase);
        assert.equal(ENV.moon.illum, tod.moonIllum);
        assert.ok(ENV.key.shadowStrength >= 0 && ENV.key.shadowStrength <= 1);
        for (const rgb of [ENV.sun.color, ENV.moon.color, ENV.key.color, ENV.sky.zenith, ENV.sky.horizon, ENV.sky.glow, ENV.cloud.underlit]) {
          assert.equal(rgb.length, 3);
          for (const v of rgb) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
        }
      }
    }
  }
});

test('ENV cloud density, exposure, interiors, and reserved sky event layer work as contracted', () => {
  const tod = createDayNight({ search: '' });
  tod.setDay(2);
  tod.setHour(12);
  tod.update(0, WX_PRESETS.clear);

  // Cloud density responds to coverage and stays in [0, 1]
  updateEnv(0.016, 10, { tod, wx: WX_PRESETS.clear, map: 0, room: -1 });
  let clearSum = 0;
  for (let i = 0; i < 16; i++) {
    const d = ENV.cloud.density(i * 0.7, i * 0.4, 10);
    assert.ok(Number.isFinite(d) && d >= 0 && d <= 1);
    clearSum += d;
  }
  updateEnv(0.016, 10, { tod, wx: WX_PRESETS.storm, map: 0, room: -1 });
  let stormSum = 0;
  for (let i = 0; i < 16; i++) {
    const d = ENV.cloud.density(i * 0.7, i * 0.4, 10);
    assert.ok(Number.isFinite(d) && d >= 0 && d <= 1);
    stormSum += d;
  }
  assert.ok(stormSum > clearSum, 'storm cloud density exceeds clear sky density');

  // Pluggable cloud density hook (for Agent 1)
  setCloudDensityFn(() => 0.42);
  assert.equal(ENV.cloud.density(0, 0, 0), 0.42);
  setCloudDensityFn(defaultCloudDensity);

  // Outdoors vs indoors exposure & interior metadata
  updateEnv(0.016, 10, { tod, wx: WX_PRESETS.rain, map: 0, room: -1 });
  assert.equal(ENV.interior, null);
  assert.equal(ENV.exposure.outdoors, 1);
  assert.equal(ENV.exposure.roofed, 0);
  assert.ok(ENV.exposure.wetFall > 0.7);
  assert.equal(ENV.exposure.sky, 1);

  assert.equal(resolveInteriorId(-1, null), null);
  assert.equal(resolveInteriorId(0, null), 'relay0');
  assert.equal(resolveInteriorId(9, 'depot'), 'depot');

  updateEnv(0.016, 10, { tod, wx: WX_PRESETS.rain, map: 0, room: 9, building: 'depot' });
  assert.ok(ENV.interior !== null);
  assert.equal(ENV.interior.id, 'depot');
  assert.equal(ENV.interior.roofKind, 'tin');
  assert.equal(ENV.exposure.outdoors, 0);
  assert.equal(ENV.exposure.roofed, 1);
  assert.equal(ENV.exposure.wetFall, 0);
  assert.equal(ENV.exposure.sky, 0);

  // Reserved sky event layer: active inside [start, end], inactive outside
  clearSkyEvents();
  registerSkyEvent({
    id: 'test_red_moon',
    start: { day: 2, hour: 10 },
    end: { day: 2, hour: 14 },
    apply(env) {
      env.moon.color[0] = 0.95;
      env.moon.color[1] = 0.2;
      env.moon.color[2] = 0.2;
    },
  });
  updateEnv(0.016, 10, { tod, wx: WX_PRESETS.clear, map: 0, room: -1 });
  assert.equal(ENV.events.length, 1);
  assert.equal(ENV.events[0].id, 'test_red_moon');
  assert.ok(Math.abs(ENV.moon.color[0] - 0.95) < 1e-6);

  tod.setHour(18);
  tod.update(0, WX_PRESETS.clear);
  updateEnv(0.016, 10, { tod, wx: WX_PRESETS.clear, map: 0, room: -1 });
  assert.equal(ENV.events.length, 0);

  assert.equal(unregisterSkyEvent('test_red_moon'), true);
  assert.equal(unregisterSkyEvent('test_red_moon'), false);
  clearSkyEvents();
});
