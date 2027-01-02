import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import T from '../lib/three-r187/bootstrap.js';
import { MAP_ENV, MAP_IDS, VALID_CAMERAS, VALID_BIOMES, VALID_ROOF_KINDS, VALID_ROOF_ZONE_KINDS } from '../src/env/maps_env.js';
import { MAP_ENEMIES } from '../src/station/enemy_spawns.js';
import {
  VILLAGE_MAP,
  VILLAGE_ORIGIN,
  VILLAGE_BOUNDS,
  VILLAGE_SPAWN,
  VILLAGE_EXIT,
  VILLAGE_BUILDINGS,
  VILLAGE_DOOR_APPROACHES,
  VILLAGE_WELL,
  VILLAGE_GARDENS,
  VILLAGE_FENCES,
  VILLAGE_LANDMARKS,
  VILLAGE_WIND_SHELTER,
  VILLAGE_ROOF_ZONES,
} from '../src/station/village_layout.js';
import {
  VILLAGE_INTERIOR_IDS,
  VILLAGE_INTERIORS,
  VILLAGE_INTERIOR_ENV,
  isVillageInterior,
  villageDoorPosition,
  villageDoorObjects,
  villageRoomRestore,
} from '../src/station/village_interiors.js';
import { VILLAGE_EXTERIOR_NOTES, VILLAGE_INTERIOR_NOTES } from '../src/station/village_story.js';
import { moveVillagePlayer, auditVillageCollisions, VILLAGE_PLAYER_RADIUS } from '../src/station/village_collision.js';
import { hubAssetPath } from '../src/station/interiors_hub_layout.js';
import { entersFarSide, travelBlock, savedWorldPosition, checkpointPlayerPosition } from '../src/station/story/travel.js';
import { fresh, migrate } from '../src/station/story/core.js';
import { playerMotorSlices } from '../src/station/player_motor.js';
import { stationPositionClear, moveStationPlayer } from '../src/station/station_collision.js';
import { interiorItemColliders } from '../src/station/interior_collision.js';
import { collectAssetCandidates, analyzeAssetCandidates } from '../src/station/dev_asset_diagnostics.js';
import { buildVillageTerrain, villageSurfaceAt } from '../src/station/village_terrain.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function zoneInsideBounds(zone, b) {
  const bx = Array.isArray(zone.box)
    ? { x0: zone.box[0], z0: zone.box[1], x1: zone.box[2], z1: zone.box[3] }
    : zone.box;
  return bx && bx.x0 >= b.x0 && bx.x1 <= b.x1 && bx.z0 >= b.z0 && bx.z1 <= b.z1 && bx.x0 <= bx.x1 && bx.z0 <= bx.z1;
}

function collectLayoutWorldSolids() {
  const O = VILLAGE_ORIGIN;
  const solids = [];
  for (const b of VILLAGE_BUILDINGS) {
    solids.push({ x: O + b.x, z: O + b.z, rx: b.rx, rz: b.rz, name: b.id, owner: b.id, height: b.h, kind: 'architecture', reviewOverlap: true, reviewSize: true });
    if (b.porch?.posts) {
      b.porch.posts.forEach(([px, pz], idx) => {
        solids.push({ x: O + px, z: O + pz, rx: 0.14, rz: 0.14, name: `${b.id}_post_${idx}`, owner: `${b.id}_post_${idx}`, height: b.porch.h, reviewOverlap: true, reviewSize: false });
      });
    }
  }
  solids.push({ x: O + VILLAGE_WELL.x, z: O + VILLAGE_WELL.z, rx: VILLAGE_WELL.rx, rz: VILLAGE_WELL.rz, name: 'village_well', owner: 'village_well', height: VILLAGE_WELL.h, reviewOverlap: true, reviewSize: true });
  for (const g of VILLAGE_GARDENS) {
    for (const bed of g.beds) {
      solids.push({ x: O + bed.x, z: O + bed.z, rx: bed.rx, rz: bed.rz, name: bed.id, owner: bed.id, height: bed.h, reviewOverlap: true, reviewSize: true });
    }
  }
  for (const f of VILLAGE_FENCES) {
    const x0 = Math.min(f.x0, f.x1) - f.halfThick;
    const x1 = Math.max(f.x0, f.x1) + f.halfThick;
    const z0 = Math.min(f.z0, f.z1) - f.halfThick;
    const z1 = Math.max(f.z0, f.z1) + f.halfThick;
    solids.push({
      x: O + (x0 + x1) * 0.5,
      z: O + (z0 + z1) * 0.5,
      rx: (x1 - x0) * 0.5,
      rz: (z1 - z0) * 0.5,
      name: f.id,
      owner: f.id,
      height: f.h,
      reviewOverlap: false,
      reviewSize: false,
    });
  }
  for (const [key, item] of Object.entries(VILLAGE_LANDMARKS)) {
    if (item && Number.isFinite(item.rx) && Number.isFinite(item.rz)) {
      solids.push({ x: O + item.x, z: O + item.z, rx: item.rx, rz: item.rz, name: item.id || key, owner: item.id || key, height: item.h || 1.0, reviewOverlap: true, reviewSize: true });
    }
  }
  return solids;
}

function makeMockCanvas(w = 64, h = 64) {
  const ctx = {
    imageSmoothingEnabled: false,
    fillStyle: '#000',
    strokeStyle: '#000',
    globalAlpha: 1,
    drawImage() {},
    fillRect() {},
    clearRect() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    createRadialGradient() { return { addColorStop() {} }; },
    getImageData(_x,_y,iw=w,ih=h) { return { data: new Uint8ClampedArray(iw * ih * 4), width: iw, height: ih }; },
    putImageData() {},
    createImageData(iw, ih) { return { data: new Uint8ClampedArray(iw * ih * 4), width: iw, height: ih }; },
  };
  return {
    width: w,
    height: h,
    naturalWidth: w,
    naturalHeight: h,
    getContext() { return ctx; },
  };
}

function buildHeadlessTerrainSolids(baseLocalSolids) {
  const origDoc = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      if (tag === 'canvas') return makeMockCanvas(128, 128);
      return {};
    },
  };
  try {
    const imgStub = makeMockCanvas(64, 64);
    const IM = new Proxy({}, { get: () => imgStub });
    const group = new T.Group();
    const solids = baseLocalSolids.map(s => ({ ...s, x: s.x - VILLAGE_ORIGIN, z: s.z - VILLAGE_ORIGIN }));
    const contact = { texture: new T.DataTexture(new Uint8Array(4), 1, 1), stamp() {}, finish() {} };
    const canopy = { texture: new T.DataTexture(new Uint8Array(4), 1, 1), add() {}, update() {} };
    const shadowCasters = [];
    const environmentObjects = [];
    buildVillageTerrain({
      T,
      IM,
      ren: null,
      group,
      contact,
      canopy,
      solids,
      shadowCasters,
      environmentObjects,
    });
    return solids.map(s => ({ ...s, x: s.x + VILLAGE_ORIGIN, z: s.z + VILLAGE_ORIGIN }));
  } finally {
    globalThis.document = origDoc;
  }
}

test('MAP_ENV[10] schema, bounds, shelter/roof zones, and zero enemies', () => {
  assert.ok(MAP_IDS.includes(VILLAGE_MAP));
  const m = MAP_ENV[VILLAGE_MAP];
  assert.ok(m, 'MAP_ENV[10] exists');
  assert.equal(m.id, 10);
  assert.equal(m.camera, 'iso');
  assert.equal(m.skyYaw, 0);
  assert.ok(VALID_CAMERAS.includes(m.camera));
  assert.ok(VALID_BIOMES.includes(m.biome));
  assert.deepEqual(m.bounds, VILLAGE_BOUNDS);
  assert.ok(m.bounds.x0 < m.bounds.x1 && m.bounds.z0 < m.bounds.z1);

  assert.equal(m.windShelter.length, VILLAGE_WIND_SHELTER.length);
  for (const z of m.windShelter) {
    assert.ok(zoneInsideBounds(z, VILLAGE_BOUNDS), `windShelter zone out of bounds: ${JSON.stringify(z)}`);
    assert.ok(Number.isFinite(z.factor) && z.factor >= 0 && z.factor <= 1);
  }
  assert.equal(m.roofZones.length, VILLAGE_ROOF_ZONES.length);
  for (const z of m.roofZones) {
    assert.ok(zoneInsideBounds(z, VILLAGE_BOUNDS), `roofZone out of bounds: ${JSON.stringify(z)}`);
    assert.ok(VALID_ROOF_ZONE_KINDS.includes(z.kind));
    assert.ok(Number.isFinite(z.factor) && z.factor >= 0 && z.factor <= 1);
  }
  assert.equal(m.interiors.length, VILLAGE_INTERIOR_IDS.length);
  for (const room of m.interiors) {
    assert.ok(VALID_ROOF_KINDS.includes(room.roofKind));
    assert.ok(Array.isArray(room.windows) && room.windows.length >= 1);
  }

  assert.ok(MAP_ENEMIES[VILLAGE_MAP], 'MAP_ENEMIES[10] registered');
  assert.equal(MAP_ENEMIES[VILLAGE_MAP].entries.length, 0);
  assert.equal(MAP_ENEMIES[VILLAGE_MAP].requiresCityVisit, true);
});

test('Zero exterior/tree/interior overlaps and full BFS walkability across Map 10', () => {
  const baseSolids = collectLayoutWorldSolids();
  const fullSolids = buildHeadlessTerrainSolids(baseSolids);
  const trunks = fullSolids.filter(s => s.name === 'village_tree_trunk');
  assert.ok(trunks.length > 0, 'terrain generated solid tree trunks');

  const targets = [
    { name: 'wet_road_exit', x: VILLAGE_EXIT.x, z: VILLAGE_EXIT.z },
    ...Object.values(VILLAGE_DOOR_APPROACHES).map(d => ({ name: `door:${d.id}`, x: d.wx, z: d.wz })),
    ...VILLAGE_GARDENS.map(g => {
      const gate = g.gates[0];
      return { name: `garden:${g.id}`, x: VILLAGE_ORIGIN + (gate.x0 + gate.x1) * 0.5, z: VILLAGE_ORIGIN + (gate.z0 + gate.z1) * 0.5 };
    }),
    { name: 'kitchen_garden_interior', x: VILLAGE_ORIGIN - 9.8, z: VILLAGE_ORIGIN + 15.9 },
    { name: 'herb_garden_interior', x: VILLAGE_ORIGIN + 18.4, z: VILLAGE_ORIGIN + 9.2 },
    { name: 'back_orchard_interior', x: VILLAGE_ORIGIN + 0.0, z: VILLAGE_ORIGIN - 23.5 },
    { name: 'hall_west_lane', x: VILLAGE_ORIGIN - 11.0, z: VILLAGE_ORIGIN - 12.0 },
    { name: 'hall_east_lane', x: VILLAGE_ORIGIN + 11.0, z: VILLAGE_ORIGIN - 12.0 },
    { name: 'landmark:stoneEffigy', x: VILLAGE_ORIGIN + VILLAGE_LANDMARKS.stoneEffigy.inspectLocal.x, z: VILLAGE_ORIGIN + VILLAGE_LANDMARKS.stoneEffigy.inspectLocal.z },
    { name: 'landmark:rootHollow', x: VILLAGE_ORIGIN + VILLAGE_LANDMARKS.rootHollow.inspectLocal.x, z: VILLAGE_ORIGIN + VILLAGE_LANDMARKS.rootHollow.inspectLocal.z },
    { name: 'landmark:handcart', x: VILLAGE_ORIGIN + VILLAGE_LANDMARKS.handcart.inspectLocal.x, z: VILLAGE_ORIGIN + VILLAGE_LANDMARKS.handcart.inspectLocal.z },
    ...VILLAGE_EXTERIOR_NOTES(VILLAGE_ORIGIN).map(n => ({ name: `note:${n.n}`, x: n.x, z: n.z })),
  ];

  // Confirm all Round 2 eerie landmarks and 4 crooked unlit lanterns exist in layout solids.
  for (const key of ['stoneEffigy', 'rootHollow', 'handcart', 'lanternS', 'lanternGreen', 'lanternHall', 'lanternEast']) {
    const lm = VILLAGE_LANDMARKS[key];
    assert.ok(lm, `missing VILLAGE_LANDMARKS.${key}`);
    assert.ok(baseSolids.some(s => s.name === (lm.id || key)), `missing solid for ${key}`);
  }

  const report = auditVillageCollisions({
    exteriorSolids: fullSolids,
    interiorRooms: VILLAGE_INTERIORS,
    targets,
    radius: VILLAGE_PLAYER_RADIUS,
    gridStep: 0.5,
    bounds: VILLAGE_BOUNDS,
    spawn: VILLAGE_SPAWN,
  });

  assert.equal(report.exteriorOverlapPairs.length, 0, JSON.stringify(report.exteriorOverlapPairs));
  assert.equal(report.diagnosticOverlaps.pairs.length, 0, JSON.stringify(report.diagnosticOverlaps.pairs));
  assert.equal(report.blockedTargets.length, 0, JSON.stringify(report.blockedTargets));
  assert.equal(report.unreachableTargets.length, 0, JSON.stringify(report.unreachableTargets));
  for (const id of VILLAGE_INTERIOR_IDS) {
    const r = report.interiors[id];
    assert.ok(r, `interior report missing for ${id}`);
    assert.equal(r.overlapPairs.length, 0, `${id} overlaps: ${JSON.stringify(r.overlapPairs)}`);
    assert.equal(r.diagnosticOverlaps.pairs.length, 0, `${id} diag overlaps: ${JSON.stringify(r.diagnosticOverlaps.pairs)}`);
    assert.equal(r.blockedTargets.length, 0, `${id} blocked: ${JSON.stringify(r.blockedTargets)}`);
    assert.equal(r.unreachableTargets.length, 0, `${id} unreachable: ${JSON.stringify(r.unreachableTargets)}`);
  }
  assert.equal(report.ok, true);

  // Explicit tree-trunk spacing & overlap check (including against buildings, fences, well, beds, benches).
  for (let i = 0; i < trunks.length; i++) {
    const a = trunks[i];
    for (let j = i + 1; j < trunks.length; j++) {
      const b = trunks[j];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(d >= 3.0, `tree trunks too close (${d.toFixed(2)}m) at (${a.x},${a.z}) vs (${b.x},${b.z})`);
    }
    for (const s of baseSolids) {
      const ox = Math.min(a.x + a.rx, s.x + s.rx) - Math.max(a.x - a.rx, s.x - s.rx);
      const oz = Math.min(a.z + a.rz, s.z + s.rz) - Math.max(a.z - a.rz, s.z - s.rz);
      assert.ok(!(ox > 0 && oz > 0), `tree trunk (${a.x},${a.z}) overlaps ${s.name}`);
    }
  }

  // Also verify dev_asset_diagnostics.collectAssetCandidates + analyzeAssetCandidates on exterior + each interior.
  const extScene = new T.Scene();
  const extDiag = collectAssetCandidates(T, { scene: extScene, sol: fullSolids, mapKey: '10:-1:' });
  assert.equal(analyzeAssetCandidates(extDiag.candidates).pairs, 0, 'dev_asset_diagnostics exterior overlaps > 0');

  for (const id of VILLAGE_INTERIOR_IDS) {
    const room = VILLAGE_INTERIORS[id];
    const solid = room.items.flatMap(it => interiorItemColliders(it));
    const scene = new T.Scene();
    for (const it of room.items) {
      const colliders = interiorItemColliders(it);
      if (!colliders.length) continue;
      const sp = new T.Sprite(new T.SpriteMaterial());
      sp.name = it.k;
      sp.position.set(it.x, 0, it.z);
      sp.userData.colliders = colliders;
      scene.add(sp);
    }
    const diag = collectAssetCandidates(T, { scene, sol: solid, mapKey: `10:9:${id}` });
    assert.equal(analyzeAssetCandidates(diag.candidates).pairs, 0, `dev_asset_diagnostics ${id} overlaps > 0`);
  }
});

test('20/30/60 fps swept collision wedge checks (exterior & all 3 interiors)', () => {
  const fullSolids = buildHeadlessTerrainSolids(collectLayoutWorldSolids());
  const extClear = (x, z) => stationPositionClear(x, z, 0.4, fullSolids, [], VILLAGE_BOUNDS.x0, VILLAGE_BOUNDS.x1, VILLAGE_BOUNDS.z0, VILLAGE_BOUNDS.z1);
  // Press toward buildings, well, porch posts, and diagonal corners from clear exterior spots.
  const extProbes = [
    [VILLAGE_ORIGIN + 0, VILLAGE_ORIGIN - 9.5, 0, -1],       // hall south wall & porch posts
    [VILLAGE_ORIGIN + 0.5, VILLAGE_ORIGIN + 10.0, 0, -1],    // stone well
    [VILLAGE_ORIGIN - 14.2, VILLAGE_ORIGIN + 5.5, -1, 0],    // gardener cottage east door
    [VILLAGE_ORIGIN + 18.0, VILLAGE_ORIGIN + 1.8, 0, -1],    // east cottage south door
    [VILLAGE_ORIGIN - 10.2, VILLAGE_ORIGIN + 13.8, -Math.SQRT1_2, Math.SQRT1_2], // kitchen garden gate/fence corner
  ];
  for (const [sx, sz, ix, iz] of extProbes) {
    assert.ok(extClear(sx, sz), `exterior probe not clear: ${sx},${sz}`);
    for (const fps of [20, 30, 60]) for (const speed of [4.6, 9.4]) {
      const p = { x: sx, z: sz, vx: 0, vz: 0 };
      for (let f = 0; f < fps * 2; f++) {
        const dt = 1 / fps, old = { ...p };
        const m = playerMotorSlices({ vx: p.vx, vz: p.vz, tx: ix * speed, tz: iz * speed, dt, clock: (f + 1) * dt });
        p.vx = m.vx; p.vz = m.vz;
        for (const q of m.slices) moveVillagePlayer(p, q.dx, q.dz, 0.4, fullSolids);
        const dx = p.x - old.x, dz = p.z - old.z;
        if (Math.abs(dx - m.dx) > 0.0001) p.vx = dx / dt;
        if (Math.abs(dz - m.dz) > 0.0001) p.vz = dz / dt;
        assert.ok(extClear(p.x, p.z), `exterior penetration at ${sx},${sz} ${fps}fps speed=${speed} f=${f}`);
        assert.ok(Math.hypot(dx, dz) <= Math.hypot(m.dx, m.dz) + 1e-7, 'exterior collision ejected player');
      }
    }
  }

  // Push toward walls, corners, and furniture inside every village interior at 20/30/60 fps.
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [Math.SQRT1_2, -Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2]];
  for (const id of VILLAGE_INTERIOR_IDS) {
    const room = VILLAGE_INTERIORS[id];
    const solid = room.items.flatMap(it => interiorItemColliders(it));
    const bounds = [-room.irx, room.irx, -room.irz, room.irz];
    const clear = (x, z) => stationPositionClear(x, z, 0.4, solid, [], ...bounds);
    const [sx, sz] = room.spawn;
    assert.ok(clear(sx, sz), `${id} spawn not clear`);
    for (const [ix, iz] of dirs) for (const fps of [20, 30, 60]) for (const speed of [4.6, 9.4]) {
      const p = { x: sx, z: sz, vx: 0, vz: 0 };
      for (let f = 0; f < fps * 2; f++) {
        const dt = 1 / fps, old = { ...p };
        const m = playerMotorSlices({ vx: p.vx, vz: p.vz, tx: ix * speed, tz: iz * speed, dt, clock: (f + 1) * dt });
        p.vx = m.vx; p.vz = m.vz;
        for (const q of m.slices) moveStationPlayer(p, q.dx, q.dz, 0.4, solid, [], ...bounds);
        const dx = p.x - old.x, dz = p.z - old.z;
        if (Math.abs(dx - m.dx) > 0.0001) p.vx = dx / dt;
        if (Math.abs(dz - m.dz) > 0.0001) p.vz = dz / dt;
        assert.ok(clear(p.x, p.z), `${id} penetration at ${fps}fps dir=${ix},${iz} speed=${speed} f=${f}`);
        assert.ok(Math.hypot(dx, dz) <= Math.hypot(m.dx, m.dz) + 1e-7, `${id} collision ejected player`);
      }
    }
  }
});

test('travel.js round-trip, villageRoomRestore clamping, and Chapter 1 gate safety', () => {
  assert.equal(entersFarSide(10, 5), true);
  assert.equal(entersFarSide(5, 10), false);

  const s = fresh();
  assert.equal(travelBlock(s, 5, 10, false, false), undefined);
  assert.equal(travelBlock(s, 10, 5, false, false), undefined);
  // Prove RETURN_TOWARD_STATION[10] === 5: under escaped/no-cityCall state, 10 -> 5 is allowed while 10 -> 1 is blocked.
  const escaped = fresh();
  Object.assign(escaped.flags, { chapterOne: true, escaped: true, cityCall: false });
  assert.equal(travelBlock(escaped, 10, 5, false, false), undefined);
  assert.ok(travelBlock(escaped, 10, 1, false, false));
  // Existing Chapter 1 gates remain intact (3 -> 2 requires rope installed).
  assert.ok(travelBlock(s, 3, 2, false, false), 'Chapter 1 gate from Overlook to City remains active');

  // Checkpoint + savedWorldPosition for Map 10 interiors.
  for (const id of VILLAGE_INTERIOR_IDS) {
    assert.equal(isVillageInterior(id), true);
    const cp = checkpointPlayerPosition({ map: 10, room: 9, building: id, x: 100, z: 100 });
    assert.equal(cp.building, id);
    const door = villageDoorPosition(id);
    assert.deepEqual(savedWorldPosition(cp, 10, { stationExit: { x: 0, z: 0 }, cabinEntrance: { x: 0, z: 0 } }), door);
  }
  assert.deepEqual(
    savedWorldPosition({ map: 10, room: 9, building: 'invalid_room', x: 0, z: 0 }, 10, { stationExit: { x: 0, z: 0 }, cabinEntrance: { x: 0, z: 0 } }),
    { x: VILLAGE_SPAWN.x, z: VILLAGE_SPAWN.z },
  );

  // villageRoomRestore valid vs solid vs out-of-bounds vs wrong map.
  const IX = 900, IZ = 900;
  const hall = VILLAGE_INTERIORS.village_hall;
  const valid = villageRoomRestore({ map: 10, room: 9, building: 'village_hall', x: IX + 0.0, z: IZ + 3.0 }, IX, IZ);
  assert.deepEqual(valid, { id: 'village_hall', x: IX + 0.0, z: IZ + 3.0 });
  const inSolid = villageRoomRestore({ map: 10, room: 9, building: 'village_hall', x: IX - 2.95, z: IZ - 1.15 }, IX, IZ);
  assert.deepEqual(inSolid, { id: 'village_hall', x: IX + hall.spawn[0], z: IZ + hall.spawn[1] });
  const oob = villageRoomRestore({ map: 10, room: 9, building: 'village_hall', x: IX + 999, z: IZ - 999 }, IX, IZ);
  assert.deepEqual(oob, { id: 'village_hall', x: IX + hall.spawn[0], z: IZ + hall.spawn[1] });
  assert.equal(villageRoomRestore({ map: 7, room: 9, building: 'village_hall', x: IX, z: IZ }, IX, IZ), null);

  // Gardener cottage Round 2 mess_table blocks restore (cottage_p_stove & cottage_p_table removed).
  const gard = VILLAGE_INTERIORS.village_gardener;
  const onMessTable = villageRoomRestore({ map: 10, room: 9, building: 'village_gardener', x: IX + 2.85, z: IZ + 1.55 }, IX, IZ);
  assert.deepEqual(onMessTable, { id: 'village_gardener', x: IX + gard.spawn[0], z: IZ + gard.spawn[1] });
  assert.ok(!gard.items.some(i => i.k === 'cottage_p_stove' || i.k === 'cottage_p_table'));

  assert.equal(villageDoorObjects(VILLAGE_ORIGIN).length, 6);
  assert.equal(villageSurfaceAt(VILLAGE_ORIGIN, VILLAGE_ORIGIN + 6), 'paving');
  assert.equal(villageSurfaceAt(VILLAGE_ORIGIN, VILLAGE_ORIGIN + 30), 'earth');
  assert.equal(villageSurfaceAt(VILLAGE_ORIGIN - 35, VILLAGE_ORIGIN - 35), 'grass');

  // migrate() must accept Map 10 exterior and Map 10 interior saves, while still rejecting map 9 indoor and map 11.
  const extSave = { ...fresh(), player: { map: 10, room: -1, x: VILLAGE_SPAWN.x, z: VILLAGE_SPAWN.z } };
  assert.ok(migrate(extSave), 'migrate() rejected Map 10 exterior save');
  const intSave = { ...fresh(), player: { map: 10, room: 9, building: 'village_hall', x: 300, z: 303 } };
  assert.ok(migrate(intSave), 'migrate() rejected Map 10 interior save');
  assert.equal(migrate({ ...fresh(), player: { map: 9, room: 0, x: 0, z: 0 } }), null);
  assert.equal(migrate({ ...fresh(), player: { map: 11, room: -1, x: 0, z: 0 } }), null);
});

test('Zero unsliced 4-frame grass_* sprite strips referenced in village_terrain.js', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/station/village_terrain.js'), 'utf8');
  const matches = src.match(/\bgrass_[a-z0-9_]+/gi) || [];
  assert.deepEqual(matches, [], `unexpected unsliced grass_* strip references in village_terrain.js: ${matches.join(', ')}`);
});

test('Lore guardrail: village notes stay strictly observational with zero held mystery terms', () => {
  const forbidden = /\b(operator|operators|unknown man|incident zero|wncore|husk|husks|skoth|ghuul|infected|bloater|jawie|oldbones)\b/i;
  const notes = [
    ...VILLAGE_EXTERIOR_NOTES(VILLAGE_ORIGIN),
    ...Object.values(VILLAGE_INTERIOR_NOTES).flat(),
    ...villageDoorObjects(VILLAGE_ORIGIN),
  ];
  assert.ok(notes.length >= 23);
  for (const item of notes) {
    assert.ok(!forbidden.test(item.n || ''), `forbidden term in name: ${item.n}`);
    assert.ok(!forbidden.test(item.note || ''), `forbidden term in note: ${item.note}`);
    if (item.t === 'n') {
      assert.equal(item.give, undefined, `unexpected pickup on note: ${item.n}`);
      assert.equal(item.flag, undefined, `unexpected flag on note: ${item.n}`);
    }
  }
});

test('All village interior sprite assets resolve to existing non-empty files on disk', () => {
  const checked = new Set();
  for (const id of VILLAGE_INTERIOR_IDS) {
    const room = VILLAGE_INTERIORS[id];
    assert.ok(room, `missing room ${id}`);
    for (const it of room.items) {
      const rel = hubAssetPath(it.k, it.prop);
      if (checked.has(rel)) continue;
      checked.add(rel);
      const full = path.join(ROOT, rel);
      assert.ok(fs.existsSync(full), `missing asset for ${id}/${it.k}: ${rel}`);
      assert.ok(fs.statSync(full).size > 0, `empty asset for ${id}/${it.k}: ${rel}`);
    }
  }
  assert.ok(checked.size >= 15);
  // Confirm removed Round 1 mismatched props stay absent.
  assert.ok(!VILLAGE_INTERIORS.village_hall.items.some(i => i.k === 'filing_cabinet'));
  assert.ok(!VILLAGE_INTERIORS.village_east_house.items.some(i => i.k === 'chair_wood_nw' || i.k === 'pot_lidded' || i.k === 'crockery_set'));
});

test('Protected shared contracts remain unchanged except reviewed shared renderer upgrades', () => {
  const protectedFiles = [
    // Shared sunlight is now intentionally upgraded after village integration.
    // The independently tested old/new shaft contract is asserted immediately below.
    // ENV celestial calculation is now explicitly migrated to world_lighting.js.
    'src/env/storm.js',
    // lighting.js now has an explicit shader-ground safety guard, independently tested in region_integration.test.mjs.
    'src/station/weather.js',
    'src/station/story/chapter.js',
    'src/station/story/assignments.js',
    'src/station/story/content.js',
  ];
  // The integration was reviewed against this exact immutable area revision;
  // a shallow/single-branch checkout may not have a local experiment/area ref.
  const protectedBase = 'cb83de649cfd2fbfa4194f90be6055d6b67711aa';
  const diff = execFileSync('git', ['diff', protectedBase, '--', ...protectedFiles], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(diff.trim(), '', `unexpected diff in protected files:\n${diff}`);
  // The requested canonical celestial refactor may change ENV's source
  // assembly, but must not alter exposure or sky/weather palette calculations.
  const baseEnv=execFileSync('git',['show',protectedBase+':src/env/env.js'],{cwd:ROOT,encoding:'utf8'});
  const nowEnv=fs.readFileSync(path.join(ROOT,'src/env/env.js'),'utf8');
  const skyPart=s=>s.slice(s.indexOf('  // ---- Sky palette'),s.indexOf('  // ---- Sky Event Layer (ATMOSPHERE_PLAN.md §10) ----',s.indexOf('  // ---- Sky palette')));
  assert.equal(skyPart(nowEnv),skyPart(baseEnv),'sky palette, cloud motion and exposure remain unchanged by source refactor');
  assert.match(nowEnv,/updateWorldLightFrame\(worldLight,tod,wx,skyYaw\)/);
  // Allow ONLY the reviewed migration away from old authored solar beams.
  // Keep the original atmospheric/weather math exactly unchanged.
  const baseLight=execFileSync('git',['show',protectedBase+':src/env/light.js'],{cwd:ROOT,encoding:'utf8'});
  const currentLight=fs.readFileSync(path.join(ROOT,'src/env/light.js'),'utf8');
  const withoutGeometry=currentLight
    // Source-lit perspective surfaces intentionally own their illumination;
    // undo exactly this optional receiver contract for the legacy baseline.
    .replace("shaftQuality = 1, surfaceOwned=false","shaftQuality = 1")
    .replace("(sceneOwnsLighting(map)||surfaceOwned)","sceneOwnsLighting(map)")
    .replace("if (pu.uBeam && !surfaceOwned)","if (pu.uBeam)")
    .replace(", surfaceOwned=false","")
    .replace('(view > 0 && env.key?.body === "moon") || (surfaceOwned && env.key?.body==="sun")','view > 0 && env.key?.body === "moon"')
    .replace('shaftQuality=1, geometrySun=0','shaftQuality=1')
    .replace('state.shaftBase * (env.key?.body==="sun" ? 1-clamp01(geometrySun) : 1)','state.shaftBase')
    .replace('Retain legacy forest clearing lights only for non-solar key light.','Forest-only lights remain anchored to their clearings.')
    .replace("(i < NATM || (env.key?.body !== 'sun' && getMapEnv(map).biome === 'forest'))","(i < NATM || getMapEnv(map).biome === 'forest')");
  // Undo precisely the reviewed source direction and power changes for
  // comparison with the immutable pre-migration renderer. Everything else
  // (including existing weather/scattering math) must stay unchanged.
  const originalDir=baseLight.slice(baseLight.indexOf('  // Smooth handover weight:'),baseLight.indexOf('  // Unified shadow cast angles'));
  const canonicalDir=withoutGeometry.slice(withoutGeometry.indexOf('  // A physical source must keep'),withoutGeometry.indexOf('  // Unified shadow cast angles'));
  const sourceRestored=withoutGeometry.replace(canonicalDir,originalDir)
    .replace('o.dlIntensity = dlScale * keyI * (1-.31*shade) * (1+.20*dayContrast);','o.dlIntensity = dlScale * keyI * (1-.31*shade) * (1+.20*dayContrast) + flash * 1.6;')
    .replace('o.castStr = outd ? clamp01(shStr * (env?.worldLight?.ready?Math.sqrt(Math.max(0,env.key.direct)): (0.20 + wxSun * 0.85 + flash * 0.65))) : 0;','o.castStr = outd ? clamp01(shStr * (0.20 + wxSun * 0.85 + flash * 0.65)) : 0;');
  assert.equal(sourceRestored,baseLight,'only the reviewed geometry/source migration may change shared lighting');
});
