import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { litAt, hearR, dir8, COMBAT_FEEL } from '../src/station/enemies.js';
import {
  readEnv,
  lightLevelAt,
  biggestLightNear,
  inSafeZones,
  clampOutsideSafeZones,
  sightRange,
  inSightCone,
  playerFacingActor,
  evaluateSenses,
  createMemory,
  stepAlert,
} from '../src/station/enemy_senses.js';
import {
  PLAYER_SPEEDS,
  ENEMY_SHEETS,
  ENEMY_PROFILES,
  ALL_CREATURE_KINDS,
  resolveClip,
} from '../src/station/enemy_roster.js';
import {
  MAP_0_SAFE_ZONES,
  LEGACY_CITY_ACTORS,
  MAP_ENEMIES,
  MAX_ACTIVE_PER_MAP,
  mapKinds,
  buildMapSpawns,
  isSpawnEligible,
  isMapEnemiesUnlocked,
} from '../src/station/enemy_spawns.js';
import { createStory } from '../src/station/story/core.js';
import { SUBJECTS, MESSAGES } from '../src/station/story/content.js';

const lamps = [{ x: 10, z: 0, I: 0.95, R: 15 }, { x: -10, z: 0, I: 0.2, R: 12 }];

// ---------- Light queries ----------
test('litAt: inside a working lamp pool only', () => {
  assert.equal(litAt(11, 1, lamps, 1), true);
  assert.equal(litAt(0, 0, lamps, 1), false);
  assert.equal(litAt(-10, 0, lamps, 1), false, 'dim lights do not count');
  assert.equal(litAt(11, 1, lamps, 0.1), false, 'lamps off in daylight');
});

test('biggestLightNear: picks strongest working light and returns null in unlit areas', () => {
  const mixed = [
    { x: 5, z: 0, I: 0.7, R: 12 },
    { x: 9, z: 0, I: 1.8, R: 20 },
  ];
  const best = biggestLightNear(6, 0, mixed, 1, 24);
  assert.ok(best);
  assert.equal(best.x, 9, 'anchors to the bigger light source');
  assert.equal(biggestLightNear(100, 100, mixed, 1, 24), null, 'returns null when no usable light exists');
  assert.equal(biggestLightNear(6, 0, mixed, 0.1, 24), null, 'lamps off -> no usable anchor');
  assert.ok(lightLevelAt(9, 0, mixed, 1, 0) > 0.5);
});

// ---------- E1 Senses (hearing, sight, weather, wind, thunder) ----------
test('hearR: sneak < walk < run, standing still silent, rain halves, wind/thunder mask', () => {
  const base = { run: 10, walk: 5, sneak: 2 };
  assert.equal(hearR(base, { moving: false, run: true }), 0);
  assert.equal(hearR(base, { moving: true, sneak: true }), 2);
  assert.equal(hearR(base, { moving: true }), 5);
  assert.equal(hearR(base, { moving: true, run: true }), 10);
  // Story doc section 17: rain halves hearing
  assert.ok(Math.abs(hearR(base, { moving: true, run: true, rain: 1 }) - 5) < 1e-9);
  assert.ok(Math.abs(hearR(base, { moving: true, walk: true, rain: 1 }) - 2.5) < 1e-9);
  // Strong wind & thunder further mask footsteps
  const windy = hearR(base, { moving: true, run: true, wind: 3.0 });
  assert.ok(windy < 10 && windy > 4, 'wind gusts mask footsteps');
  const thunder = hearR(base, { moving: true, run: true, thunder: 0.9 });
  assert.ok(thunder < 7, 'thunder masks footsteps');
});

test('sightRange & inSightCone: standing still is still visible inside cone; fog/night/rain shorten range', () => {
  const dayClear = sightRange(12, { daylight: 1, fog: 0, rain: 0 });
  const nightClear = sightRange(12, { daylight: 0, fog: 0, rain: 0 }, { nightVision: 0.45 });
  const dayFogRain = sightRange(12, { daylight: 1, fog: 0.8, rain: 1 });
  const nightLit = sightRange(12, { daylight: 0, fog: 0, rain: 0 }, { playerLit: true });
  const nightFlash = sightRange(12, { daylight: 0, flash: 0.9 }, { nightVision: 0.45 });
  assert.ok(dayClear > nightClear, 'night shortens sight');
  assert.ok(dayClear > dayFogRain, 'fog + rain shorten sight');
  assert.ok(nightLit > nightClear, 'standing in lamp pool makes player visible at night');
  assert.ok(nightFlash > nightClear, 'lightning flash reveals silhouettes');

  // Standing still (moving: false) is STILL detected inside the sight cone!
  const env = readEnv({ daylight: 1, rain: 0, wind: 1 });
  const sense = evaluateSenses({
    actor: { x: 0, z: 0, hx: 1, hz: 0, alert: 'idle' },
    player: { x: 7, z: 0, moving: false, run: false, sneak: false },
    env,
    lights: [],
    profile: ENEMY_PROFILES.skoth,
  });
  assert.equal(sense.heard, false, 'standing still is silent');
  assert.equal(sense.seen, true, 'standing still is still visible inside sight cone');
  assert.equal(sense.sensed, true);

  // Behind the actor outside close360 is NOT seen
  const behind = inSightCone(0, 0, 1, 0, -6, 0, 12, 1.0, 2.0);
  assert.equal(behind.seen, false);
});

test('readEnv: reads ENV contract fields and falls back cleanly to WX/TOD', () => {
  const fromEnv = readEnv({
    env: {
      wx: { name: 'storm', rain: 0.9, wet: 1, fog: 0.6, mist: 0.4, storm: 1, lightning: 0.8, flash: 0.7 },
      wind: { dirx: 1, dirz: 0, speed: 3.2, gust: 0.8 },
      key: { body: 'moon', intensity: 0.2 },
    },
    daylight: 0.1,
  });
  assert.equal(fromEnv.rain, 0.9);
  assert.equal(fromEnv.windSpeed, 3.2);
  assert.equal(fromEnv.flash, 0.7);
  assert.equal(fromEnv.night, true);

  const fromLegacy = readEnv({
    WX: { rain: 0.8, fogM: 1.4, windNow: 2.5, flash: 0.5, black: 0 },
    TOD: { daylight: 0.9, lampFactor: 0.1 },
  });
  assert.equal(fromLegacy.rain, 0.8);
  assert.equal(fromLegacy.windSpeed, 2.5);
  assert.equal(fromLegacy.night, false);
});

// ---------- E1 Alert ladder, hysteresis, last-known search (~8s), soft leash ----------
test('alert ladder: idle -> notice (>=1.5s tell) -> chase -> search (~8s at LKP) -> return -> idle', () => {
  const prof = ENEMY_PROFILES.skoth;
  const mem = createMemory(0, 0);
  const base = { actorX: 0, actorZ: 0, homeX: 0, homeZ: 0, playerX: 6, playerZ: 0 };

  // Enter notice on first sense
  let tr = stepAlert(mem, { sensed: true }, prof, 0.1, base);
  assert.equal(tr.alert, 'notice');

  // Still in notice before 1.5s tell completes (fairness guarantee)
  tr = stepAlert(mem, { sensed: true }, prof, 1.2, base);
  assert.equal(tr.alert, 'notice', 'must hold notice tell >= 1.5s');

  // Completes tell -> enters chase
  tr = stepAlert(mem, { sensed: true }, prof, 0.5, base);
  assert.equal(tr.alert, 'chase');
  assert.equal(mem.lastX, 6);

  // Player moves to (12, 0) while sensed -> updates last known position
  tr = stepAlert(mem, { sensed: true }, prof, 0.2, { ...base, playerX: 12, playerZ: 0 });
  assert.equal(tr.alert, 'chase');
  assert.equal(mem.lastX, 12);

  // Lose sight: holds chase during loseSightSec (no edge flicker!)
  tr = stepAlert(mem, { sensed: false }, prof, 1.0, { ...base, actorX: 8, playerX: 30 });
  assert.equal(tr.alert, 'chase', 'does not drop instantly on lose sight');

  // After loseSightSec expires -> enters search at last known position (12, 0)
  tr = stepAlert(mem, { sensed: false }, prof, 1.2, { ...base, actorX: 8, playerX: 30 });
  assert.equal(tr.alert, 'search');
  assert.equal(mem.lastX, 12);
  assert.ok(mem.searchT >= 7.5 && mem.searchT <= 8.5, 'searches ~8s at last known spot');

  // Still searching halfway through (~4s)
  tr = stepAlert(mem, { sensed: false }, prof, 4.0, { ...base, actorX: 12, playerX: 30 });
  assert.equal(tr.alert, 'search');

  // After 8s search finishes -> returns home
  tr = stepAlert(mem, { sensed: false }, prof, 4.5, { ...base, actorX: 12, playerX: 30 });
  assert.equal(tr.alert, 'return');

  // Arriving home returns to idle
  tr = stepAlert(mem, { sensed: false }, prof, 0.2, { ...base, actorX: 0.2, actorZ: 0.1, playerX: 30 });
  assert.equal(tr.alert, 'idle');
});

test('hysteresis 1.6R: chasing expands effective sense radius by 1.6x', () => {
  const env = readEnv({ daylight: 1, rain: 0, wind: 1 });
  const prof = ENEMY_PROFILES.skoth; // sight 11.5 -> chasing 18.4
  const idleSense = evaluateSenses({
    actor: { x: 0, z: 0, hx: 1, hz: 0, alert: 'idle' },
    player: { x: 14, z: 0, moving: false },
    env, lights: [], profile: prof,
  });
  const chaseSense = evaluateSenses({
    actor: { x: 0, z: 0, hx: 1, hz: 0, alert: 'chase' },
    player: { x: 14, z: 0, moving: false },
    env, lights: [], profile: prof,
  });
  assert.equal(idleSense.seen, false, 'outside idle sight radius R');
  assert.equal(chaseSense.seen, true, 'inside chasing hysteresis radius 1.6R');
});

test('soft leash: pursuit drags past old 18m leash without snapping home mid-chase', () => {
  const prof = ENEMY_PROFILES.skoth;
  const mem = createMemory(0, 0);
  mem.alert = 'chase';
  const tr = stepAlert(mem, { sensed: true }, prof, 0.2, {
    actorX: 28, actorZ: 0, homeX: 0, homeZ: 0, playerX: 32, playerZ: 0,
  });
  assert.equal(tr.alert, 'chase', 'continues chasing well past 18m while sensed');
});

// ---------- Speed tuning & E1b Per-creature profiles ----------
test('speeds tuned vs player walk (4.6) / run (9.4) and every threat has >=1.5s tell', () => {
  assert.equal(PLAYER_SPEEDS.walk, 4.6);
  assert.equal(PLAYER_SPEEDS.run, 9.4);
  assert.ok(ENEMY_PROFILES.skoth.chaseSpeed > 3.5 && ENEMY_PROFILES.skoth.chaseSpeed < PLAYER_SPEEDS.walk);
  assert.ok(ENEMY_PROFILES.jawie.chaseSpeed > PLAYER_SPEEDS.walk && ENEMY_PROFILES.jawie.chaseSpeed < PLAYER_SPEEDS.run);
  assert.ok(ENEMY_PROFILES.white.chaseSpeed > PLAYER_SPEEDS.walk && ENEMY_PROFILES.white.chaseSpeed < PLAYER_SPEEDS.run);
  assert.ok(ENEMY_PROFILES.bloater.chaseSpeed < ENEMY_PROFILES.skoth.chaseSpeed);

  for (const kind of ALL_CREATURE_KINDS) {
    const p = ENEMY_PROFILES[kind];
    assert.ok(p, `profile exists for ${kind}`);
    assert.ok(p.tellSec >= 1.5, `${kind} tellSec >= 1.5s (fairness rule)`);
  }
});

test('all 18 creature sprite sets (74 PNGs) exist on disk and match manifest', () => {
  assert.equal(ALL_CREATURE_KINDS.length, 18);
  let totalSheets = 0;
  for (const kind of ALL_CREATURE_KINDS) {
    const clips = ENEMY_SHEETS[kind];
    assert.ok(clips && clips.idle, `${kind} has idle clip`);
    for (const [ak, spec] of Object.entries(clips)) {
      totalSheets++;
      const p = new URL('../assets/enemies/spritesheets/' + spec.file, import.meta.url);
      assert.ok(existsSync(p), `missing spritesheet for ${kind}.${ak}: ${spec.file}`);
    }
    assert.ok(clips[resolveClip(kind, 'walk')], `${kind} resolveClip(walk) resolves`);
    assert.ok(clips[resolveClip(kind, 'attack_primary')], `${kind} resolveClip(attack_primary) resolves`);
  }
  assert.equal(totalSheets, 74, 'all 74 enemy spritesheet PNGs wired');
});

test('E1b profiles: Glowbub light-bound, Skoth freeze-when-faced, Jawie 3 attacks, Disabled senses, Infected 6 tells, Oldbones unspawned, Ghuul/Aquatic passive', () => {
  // Glowbub
  assert.equal(ENEMY_PROFILES.glowbub.anchorMode, 'biggest_light');
  assert.equal(ENEMY_PROFILES.glowbub.stickWithoutLight, true);
  assert.equal(ENEMY_PROFILES.glowbub.softLeash, Infinity);

  // Skoth facing freeze helper
  assert.equal(ENEMY_PROFILES.skoth.freezeWhenFaced, true);
  assert.equal(playerFacingActor(0, 0, 1, 0, 5, 0), true);
  assert.equal(playerFacingActor(0, 0, -1, 0, 5, 0), false);

  // Jawie sound hunter with 3 attacks
  assert.equal(ENEMY_PROFILES.jawie.sight, 0);
  assert.equal(ENEMY_PROFILES.jawie.soundOnly, true);
  assert.equal(ENEMY_PROFILES.jawie.attacks.length, 3);

  // Disabled sense specialists
  assert.equal(ENEMY_PROFILES.disabled_blind.sight, 0);
  assert.ok(ENEMY_PROFILES.disabled_blind.hear.run > 8);
  assert.equal(ENEMY_PROFILES.disabled_deaf.hear.run, 0);
  assert.ok(ENEMY_PROFILES.disabled_deaf.sight > 10);
  assert.ok(ENEMY_PROFILES.disabled_crippled.searchSec >= 12);

  // Infected 6 variants with unique tell combinations
  const infectedKinds = ALL_CREATURE_KINDS.filter(k => k.startsWith('infected_'));
  assert.equal(infectedKinds.length, 6);
  const traitKeys = new Set(infectedKinds.map(k => ENEMY_PROFILES[k].tellTraits.join('+')));
  assert.equal(traitKeys.size, 6, 'all 6 Infected variants have distinct tell combinations');
  for (const k of infectedKinds) assert.equal(ENEMY_PROFILES[k].friendlyAtRange, true);

  // Oldbones ready in roster, NOT spawned on maps 0-6
  assert.equal(ENEMY_PROFILES.oldbones.spawnableOnMaps0to6, false);
  for (let m = 0; m <= 6; m++) {
    assert.ok(!mapKinds(m).includes('oldbones'), `oldbones must NOT spawn on map ${m}`);
  }

  // Ghuul presence-only (+Obsedia)
  assert.equal(ENEMY_PROFILES.ghuul_specimen_b.presenceOnly, true);
  assert.equal(ENEMY_PROFILES.ghuul_specimen_b.neverChase, true);
  assert.equal(ENEMY_PROFILES.ghuul_specimen_b.obsediaClip, 'obsedia_idle');

  // Aquatic seafront sighting-only
  assert.equal(ENEMY_PROFILES.aquatic.sightingOnly, true);
  assert.equal(ENEMY_PROFILES.aquatic.neverAttack, true);
  assert.equal(ENEMY_PROFILES.aquatic.seaViewOnly, true);
});

// ---------- E3 Map descriptors, Legacy city regression, Lazy loading, HARD SAFE ZONE RULE ----------
test('legacy city actors regression: all 8 existing city actors match exact ids, kinds, coords, lamps, patrols, packs', () => {
  const cityEntries = MAP_ENEMIES[2].entries;
  for (const leg of LEGACY_CITY_ACTORS) {
    const found = cityEntries.find(e => e.id === leg.id);
    assert.ok(found, `legacy actor missing: ${leg.id}`);
    assert.equal(found.kind, leg.kind);
    assert.equal(found.x, leg.x);
    assert.equal(found.z, leg.z);
    assert.equal(found.w, leg.w);
    assert.equal(found.h, leg.h);
    assert.deepEqual(found.lamp || null, leg.lamp || null);
    assert.deepEqual(found.patrol || null, leg.patrol || null);
    assert.equal(found.pack || null, leg.pack || null);
  }
});

test('HARD RULE: map 0 station compound is a SAFE ZONE (nothing spawns, patrols, chases, or searches inside)', () => {
  // Key station base locations must all be inside safeZones
  const basePoints = [
    ['station', -14, -14],
    ['shed', 0, -16],
    ['depot', -33, -8],
    ['wtower', 9, -30],
    ['wtch', -27, 6],
    ['booth', -11.5, 9.9],
    ['cottage', 15, -3],
    ['courtyard', -12, -2],
    ['player_spawn', -6.5, 13.5],
  ];
  for (const [label, x, z] of basePoints) {
    assert.equal(inSafeZones(x, z, MAP_0_SAFE_ZONES), true, `${label} (${x},${z}) must be inside map 0 safe zone`);
  }

  // HARD RULE (Siharu, 2026-12-16): Zero enemies in map 0 (relay station / first area) and zero in map 1 (Silvan)
  assert.equal(buildMapSpawns(0, { x: 0, z: 0 }).length, 0, 'map 0 must have zero enemy spawns');
  assert.equal(buildMapSpawns(1, { x: 1000, z: 0 }).length, 0, 'map 1 (Silvan) must have zero enemy spawns');
  assert.equal(isMapEnemiesUnlocked(0, false), false, 'map 0 never unlocks enemies');
  assert.equal(isMapEnemiesUnlocked(0, true), false, 'map 0 stays enemy-free even after visiting city');
  assert.equal(isMapEnemiesUnlocked(1, false), false, 'map 1 (Silvan) never unlocks enemies');
  assert.equal(isMapEnemiesUnlocked(1, true), false, 'map 1 (Silvan) stays enemy-free even after visiting city');
  for (const m of [3, 4, 5, 6]) {
    assert.equal(MAP_ENEMIES[m].requiresCityVisit, true, `map ${m} must require city visit`);
    assert.equal(isMapEnemiesUnlocked(m, false), false, `map ${m} cannot spawn enemies before city visit`);
  }
  assert.equal(isMapEnemiesUnlocked(2, false), true, 'city (map 2) enemies are active once inside the city');

  // Chasing player who runs inside the compound stops at the edge and NEVER searches inside
  const mem = createMemory(24.5, -4);
  mem.alert = 'chase';
  mem.lastX = 22.5;
  mem.lastZ = -4;
  const tr = stepAlert(mem, { sensed: true }, ENEMY_PROFILES.skoth, 0.2, {
    actorX: 22.5, actorZ: -4,
    homeX: 24.5, homeZ: -4,
    playerX: 10, playerZ: -4, // inside safe zone
    safeZones: MAP_0_SAFE_ZONES,
  });
  assert.notEqual(tr.alert, 'chase', 'chase stops when player enters safe zone');
  assert.equal(inSafeZones(tr.targetX, tr.targetZ, MAP_0_SAFE_ZONES), false, 'search target never inside safe zone');
  if (mem.sweeps) {
    for (const [sx, sz] of mem.sweeps) {
      assert.equal(inSafeZones(sx, sz, MAP_0_SAFE_ZONES), false, 'search sweep point never inside safe zone');
    }
  }

  // Clamping a point inside the safe zone pushes it cleanly outside
  const cl = clampOutsideSafeZones(18, 0, MAP_0_SAFE_ZONES, 0.7);
  assert.equal(cl.clamped, true);
  assert.equal(inSafeZones(cl.x, cl.z, MAP_0_SAFE_ZONES), false);
});

test('per-map lazy loading, active cap, time-of-day gating, and roster coverage in city (map 2)', () => {
  assert.equal(MAX_ACTIVE_PER_MAP, 12);
  const k0 = mapKinds(0), k1 = mapKinds(1), k2 = mapKinds(2);
  assert.equal(k0.length, 0, 'map 0 loads zero enemy sheets');
  assert.equal(k1.length, 0, 'map 1 (Silvan) loads zero enemy sheets');
  assert.ok(k2.includes('aquatic') && k2.includes('jawie') && k2.includes('glowbub'));

  // All 17 active creature kinds (every creature except Oldbones) are placed in map 2 (city)
  const used = new Set([...k0, ...k1, ...k2]);
  for (const kind of ALL_CREATURE_KINDS) {
    if (kind === 'oldbones') assert.equal(used.has(kind), false);
    else assert.equal(used.has(kind), true, `${kind} should be used in map 2 (city)`);
  }

  // Time-of-day and seafront view gating
  const dayEnv = readEnv({ daylight: 1, rain: 0 });
  const nightEnv = readEnv({ daylight: 0, rain: 0 });
  const m2Day = buildMapSpawns(2).filter(a => isSpawnEligible(a, dayEnv, 0));
  const m2Night = buildMapSpawns(2).filter(a => isSpawnEligible(a, nightEnv, 0));
  assert.ok(m2Night.length > m2Day.length, 'city heavier at night than daytime');

  const aq = buildMapSpawns(2).find(a => a.kind === 'aquatic');
  assert.ok(aq);
  assert.equal(isSpawnEligible(aq, dayEnv, 0), false, 'Aquatic hidden in city isometric view');
  assert.equal(isSpawnEligible(aq, dayEnv, 1), true, 'Aquatic active in city seafront view');

  // Tunable combat feel constants are valid and crowbar hits harder than bare hand
  assert.ok(COMBAT_FEEL.impactDelay > 0 && COMBAT_FEEL.impactDelay < 0.2);
  assert.ok(COMBAT_FEEL.hitStopCrowbar > COMBAT_FEEL.hitStopBare);
  assert.ok(COMBAT_FEEL.shakeCrowbar > COMBAT_FEEL.shakeBare);
  assert.ok(COMBAT_FEEL.recoilCrowbar > COMBAT_FEEL.recoilBare);
});

// ---------- Aquatic sighting logbook + WNCORE radio reply ----------
test('Aquatic sighting: records logbook entry and triggers WNCORE reply that another drifter reported the same', () => {
  assert.ok(SUBJECTS['husk-aquatic']);
  assert.equal(SUBJECTS['husk-aquatic'].wnKey, 'wn_aquatic');
  assert.ok(MESSAGES.wn_aquatic);
  assert.match(MESSAGES.wn_aquatic.body, /another drifter reported the same/i);

  const st = createStory();
  const note = st.noteSubject('husk-aquatic', { location: 'city' });
  assert.ok(note && note.id === 'husk-aquatic');
  const dec = st.decide('husk-aquatic', 'sent', { connected: true, day: true });
  assert.ok(dec && dec.draft && dec.draft.wnKey === 'wn_aquatic');
  for (let i = 0; i < 40; i++) st.tick(0.5);
  const reply = st.S.msgs.find(m => /^wn_aquatic/.test(m.id));
  assert.ok(reply, 'WNCORE replies to Aquatic shore sighting');
  assert.match(reply.body, /another drifter reported the same/i);

  // Lore guardrails check on all newly added creature SUBJECTS & wn_aquatic
  const text = JSON.stringify(SUBJECTS) + JSON.stringify(MESSAGES.wn_aquatic);
  assert.doesNotMatch(text, /immune|veil|true world|alternate sky|perceive|\b(19|20)\d\d\b|yesterday|tomorrow|tonight/i);
});

test('dir8 stays in range', () => {
  for (let a = 0; a < 6.3; a += 0.3) {
    const d = dir8(Math.cos(a), Math.sin(a));
    assert.ok(d >= 0 && d < 8);
  }
});

test('Menace Pacing Valve: 10s unspotted linger within 12m forces retreat; Skoth ±38° cone', () => {
  const mem = createMemory(0, 0);
  mem.alert = 'search';
  mem.searchT = 20;
  let tr;
  for (let i = 0; i < 10; i++) {
    tr = stepAlert(mem, { sensed: false, seen: false }, ENEMY_PROFILES.skoth, 1.05, {
      actorX: 5, actorZ: 0, homeX: 0, homeZ: 0, playerX: 10, playerZ: 0,
    });
  }
  assert.equal(tr.alert, 'return', 'anti-camping pacing valve forces retreat after 10s without LOS within 12m');
  // ±38° Skoth look-cone (cos 38° = 0.788): 30° is facing, 50° is not
  assert.equal(playerFacingActor(0, 0, 1, 0, Math.cos(0.52), Math.sin(0.52)), true, '30 deg inside ±38 deg cone');
  assert.equal(playerFacingActor(0, 0, 1, 0, Math.cos(0.87), Math.sin(0.87)), false, '50 deg outside ±38 deg cone');
});

// The optional conversational Trick has an actual, reachable downtown
// entrance, with a public escape route. Never alter the original alley id.
test('optional shop contact occupies clear authored/generated pavement near a genuine doorway', async()=>{
  const {CITY_INTERIOR_DOORS}=await import('../src/station/city_interiors.js');
  const {BUILDINGS,PROPS}=await import('../src/station/city_layout.js');
  const {expand}=await import('../src/station/city_expand.js');
  const {cityBuildingFootprint}=await import('../src/station/city_modular.js');
  const {clearContact}=await import('../src/station/enemy_contact.js');
  const actor=buildMapSpawns(2,{x:0,z:1000}).find(a=>a.id==='city_infected_trick_shop_contact');
  assert.ok(actor&&actor.kind==='infected_trick');
  assert.ok(MAP_ENEMIES[2].entries.some(e=>e.id==='city_infected_trick_alley'));
  const door=CITY_INTERIOR_DOORS.city_shop;
  assert.ok(Math.hypot(actor.x-door.x,actor.z-door.z)<3);
  const E=expand(),boxes=[...BUILDINGS,...E.buildings].map(([k,X,Z,f])=>{
    const {a,b}=cityBuildingFootprint(k,!!f);
    const x=typeof X==='string'?+X.slice(1)+(X[0]==='e'?-a/2:a/2):X;
    const z=typeof Z==='string'?+Z.slice(1)+(Z[0]==='s'?-b/2:b/2):Z;
    return {x,z:z+1000,rx:a/2+.35,rz:b/2+.35};
  });
  assert.ok(clearContact(actor,door,{boxes}));
  const approach={x:actor.x,z:actor.z+7.4};
  assert.ok(clearContact(actor,approach,{boxes}));
  assert.equal([...PROPS,...E.props].filter(([k,x,z])=>Math.hypot(x-actor.x,z+1000-actor.z)<3.5).length,0);
  assert.equal(E.lamps.filter(([x,z])=>Math.hypot(x-actor.x,z+1000-actor.z)<3).length,0);
  assert.equal(E.green.filter(([k,x,z])=>Math.hypot(x-actor.x,z+1000-actor.z)<3).length,0);
});

test('legacy humanlike profiles never advertise diagnosis, subtype or invented physical tell in public copy',()=>{
  const roles=ALL_CREATURE_KINDS.filter(k=>k.startsWith('infected_'));
  const fields=['name','sightMsg','turnMsg','hitMsg','retreatMsg'];
  for(const role of roles){
    const p=ENEMY_PROFILES[role];
    assert.equal(p.name,'Unknown person');
    assert.ok(p.authorRole);
    assert.equal(p.category,'infected','legacy storage category unchanged');
    for(const f of fields)
      assert.doesNotMatch(p[f]??'',/\b(?:Strayed|infected|They Think|They Talk|They Trick|They Build|They See|They Glitch|bite scar|eyeshine|neck too long|pale scar|pretence)\b/i);
  }
  const talk=ENEMY_PROFILES.infected_talk;
  assert.equal(talk.neverAttack,true);
  assert.deepEqual(talk.attacks,[]);
  assert.equal(talk.hitMsg,undefined);
});
