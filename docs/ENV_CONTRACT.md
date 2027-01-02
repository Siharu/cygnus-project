# ENV Contract (Frozen)

Single read-only per-frame environment state for **A Different Sky** (`src/env/env.js`, `src/env/maps_env.js`).
Subsystems (sky, light, storm, audio, interiors, exposure, map chart, enemies) read `ENV` and `MAP_ENV` and do not read each other.

**Rule: derive, don't author.** Per-map data lives in `MAP_ENV`, never in `if (MAP == N)` branches inside subsystems.

---

## 1. Conventions & Coordinate Spaces

- **Vectors (`Vec3`)**: plain `{ x, y, z }` objects (mutated in place, zero per-frame allocations; duck-type compatible with `THREE.Vector3`).
- **Direction vectors (`ENV.sun.dir`, `ENV.moon.dir`, `ENV.key.dir`)**: **world-space unit vectors** (`|v| = 1 ± 1e-6`), `+Y` up, pointing **toward** the body. They already include `ENV.sky.yaw` (`rotateDomeDir(canonical, ENV.sky.yaw)`).
  - Shaders on a sky dome mesh already rotated by `ENV.sky.yaw` should convert back to canonical dome space via `rotateDomeDir(dir, -ENV.sky.yaw)` (or read `TOD.sunDir` / `TOD.moonDir` directly while transitioning).
  - Cast shadows point directly away from the active key light on the XZ plane: `(-ENV.key.dir.x, -ENV.key.dir.z)`.
- **Colours (`RGB`)**: 3-element float arrays `[r, g, b]` in `0..1` (mutated in place).
- **Moon cycle**: **16 in-game days** (`MOON_CYCLE_DAYS = 16` in `src/station/day_night.js`), `phase ∈ [0, 1)` where `0 = new`, `0.5 = full`.
- **No per-frame allocations**: `updateEnv(dt, t, ctx)` mutates `ENV` sub-objects and arrays in place. Readers must not retain references expecting snapshots across frames; copy values if needed.

### Canonical world-light frame (January 2 migration)
`src/env/world_lighting.js` owns celestial world rotation, independent
solar/lunar source energy, macro weather transmission, key handoff and the
shared irradiance shader. `ENV.worldLight` is a read-only live frame to
consumers (reused per update), and `ENV.sun`, `ENV.moon`, `ENV.key` are exact
object aliases. `direct` is source gain relative to clear noon solar
power; `intensity` is calibrated scene-energy input. `skyDay` is bounded
diffuse daylight, distinct from direct extinction. Do NOT re-rotate or
multiply source direct by WX.sun/cloud/rain. Direction is always actual body
direction, never a zenith blend; body handoff fades energy. Scene-local
occlusion and art calibration belong downstream. Standalone previews use
`readWorldLight(tod, wx, {skyYaw})`; live consumers pass `{worldLight:ENV.worldLight}`.
Sky events can change source state through the existing event hook. Output
post-processing, contact, reflection/portal details and material migration are
separate staged tasks. The frame is not an immutable history snapshot.

---

## 2. Frozen `ENV` Fields (`src/env/env.js`)

| Sub-object | Field | Type | Units / Range | Source & Meaning |
|---|---|---|---|---|
| `ENV.time` | `hour` | `number` | `[0, 24)` hours | Current in-game clock hour (`TOD.hour`) |
| | `day` | `number` | integer `>= 0` | Elapsed in-game day counter (`TOD.day`) |
| | `phaseName` | `string` | `'NIGHT' \| 'DAWN' \| 'DAY' \| 'DUSK'` | Coarse day/night phase (`TOD.phase`) |
| `ENV.sun` | `dir` | `Vec3` | unit vector (world) | Direction toward sun, rotated by `ENV.sky.yaw` |
| | `up` | `boolean` | `dir.y > 0` | Whether the sun is above the horizon |
| | `elev` | `number` | `[-π/2, π/2]` rad | Solar elevation angle (`asin(dir.y)`) |
| | `color` | `RGB` | `[0..1, 0..1, 0..1]` | Direct sunlight colour |
| | `intensity` | `number` | `>= 0` (typ. `0..1`) | Direct solar intensity (zero at/below horizon) |
| `ENV.moon` | `dir` | `Vec3` | unit vector (world) | Direction toward moon, rotated by `ENV.sky.yaw` |
| | `up` | `boolean` | `dir.y > 0` | Whether the moon is above the horizon |
| | `phase` | `number` | `[0, 1)` | Synodic phase over 16-day cycle (`0` new, `0.5` full) |
| | `illum` | `number` | `[0, 1]` | Illuminated fraction `0.5 * (1 - cos(2π * phase))` |
| | `color` | `RGB` | `[0..1, 0..1, 0..1]` | Moonlight colour (warmer near horizon, cool silver high) |
| | `intensity` | `number` | `>= 0` (typ. `0..0.6`) | Direct moonlight intensity (`0` below horizon / new moon) |
| `ENV.key` | `dir` | `Vec3` | unit vector (world) | **THE** actual active directional key light vector (may lie below the horizon, zero direct power then) |
| | `body` | `string` | `'sun' \| 'moon'` | Active shadow-casting body (`TOD.activeBody`) |
| | `color` | `RGB` | `[0..1, 0..1, 0..1]` | Active key light colour |
| | `intensity` | `number` | `>= 0` (typ. `0..1`) | Active key light intensity (excludes lightning flash) |
| | `shadowStrength` | `number` | `[0, 1]` | Geometric caster handover weight, zero for absent source; renderer scales cast presentation by source power |
| `ENV.sky` | `zenith` | `RGB` | `[0..1, 0..1, 0..1]` | Overhead sky zenith colour |
| | `horizon` | `RGB` | `[0..1, 0..1, 0..1]` | Horizon sky band colour |
| | `glow` | `RGB` | `[0..1, 0..1, 0..1]` | Directional sun/twilight horizon glow colour |
| | `yaw` | `number` | radians | Sky dome world Y-rotation from `MAP_ENV[map].skyYaw` |
| `ENV.cloud` | `coverage` | `number` | `[0, 1]` | Macro cloud coverage (`WX.cloud`) |
| | `density(u, v, t)` | `function` | `(u, v, t) => [0, 1]` | Spatial cloud density field; replaceable by Agent 1 via `setCloudDensityFn(fn)` |
| | `speed` | `number` | UV units / s | Cloud advection speed derived from `ENV.wind.speed` |
| | `dirx` | `number` | `[-1, 1]` | Normalized cloud drift X (aligned with `ENV.wind.dirx`) |
| | `dirz` | `number` | `[-1, 1]` | Normalized cloud drift Z (aligned with `ENV.wind.dirz`) |
| | `underlit` | `RGB` | `[0..1, 0..1, 0..1]` | Cloud underside tint (orange at sunset, cool dark at night) |
| `ENV.wx` | `name` | `string` | preset name | `'clear' \| 'cloudy' \| 'overcast' \| 'mist' \| 'drizzle' \| 'rain' \| 'storm' \| 'black'` |
| | `rain` | `number` | `[0, 1]` | Precipitation rate (`WX.rain`) |
| | `wet` | `number` | `[0, 1]` | Accumulated surface wetness (`WX.wet`) |
| | `fog` | `number` | `[0, 1]` | Weather fog pull weight (`WX.fogW`) |
| | `mist` | `number` | `[0, 1]` | Low mist intensity (normalized from `WX.mist`) |
| | `storm` | `number` | `[0, 1]` | Combined storm severity (rain + wind) |
| | `lightning` | `number` | `[0, 1]` | Storm lightning activity / likelihood |
| | `flash` | `number` | `[0, 1]` | Instantaneous lightning flash brightness (`WX.flash`) |
| `ENV.wind` | `dirx` | `number` | `[-1, 1]` | Unit wind direction X (`hypot(dirx, dirz) === 1`) |
| | `dirz` | `number` | `[-1, 1]` | Unit wind direction Z |
| | `speed` | `number` | `>= 0` (rel. units) | Live wind speed (`1.0` breeze, `3.25+` storm; `WX.windNow`) |
| | `gust` | `number` | `[0, 1]` | Normalized gust surge envelope |
| | `gustPhase` | `number` | radians | Monotonic phase for traveling gust fronts |
| `ENV.exposure` | `outdoors` | `number` | `[0, 1]` | `1` outside, `0` indoors (blended near doorways by Agent 5/6) |
| | `roofed` | `number` | `[0, 1]` | Overhead shelter factor at player (`1` indoors or solid roof, `0..1` canopy) |
| | `wetFall` | `number` | `[0, 1]` | Rain reaching the player (`outdoors * (1 - roofed) * rain`) |
| | `windChill` | `number` | `[0, 1]` | Perceived cold exposure from wind, night, and rain |
| | `lee` | `number` | `[0, 1]` | Shelter from wind at the player, independent of overhead cover |
| | `sky` | `number` | `[0, 1]` | Visible sky fraction at player (`outdoors * (1 - roofed)`) |
| `ENV.interior` | *(object or null)* | `object \| null` | `null` outdoors | Active room state indoors; `null` when `room < 0` |
| | `id` | `string` | e.g. `'relay0'`, `'depot'` | Interior identifier matching `MAP_ENV[map].interiors[].id` |
| | `openness` | `number` | `[0, 1]` | Acoustic/visual openness to outside (door/window proximity) |
| | `roofKind` | `string` | `'tin' \| 'wood' \| 'concrete' \| 'glass'` | Roof material for rain acoustics |
| | `windowView` | `number` | `[0, 1]` | Strength of exterior window light view into the room |
| `ENV.quality` | `tier` | `number` | `0 \| 1 \| 2` | `0` low/mobile (1 octave, 30% particles, no window rain), `1` default, `2` full |
| `ENV.events` | *(array)* | `Array<SkyEvent>` | active list | Active special sky events this frame (empty by default) |

---

## 3. Reserved Sky Event Layer (`legacy/docs/ATMOSPHERE_PLAN.md §10`)

No sky is locked on any map. Special sky events (eclipse, red moon, aurora, meteors, black-rain sky, story overrides) plug in via:

```js
import { registerSkyEvent, unregisterSkyEvent } from '../env/env.js';

registerSkyEvent({
  id: 'red_moon',
  start: { day: 4, hour: 20 }, // or continuous day float, or null for immediate
  end: { day: 5, hour: 5 },    // or null for open-ended
  apply(env, ctx) {
    env.moon.color[0] = 0.92;
    env.moon.color[1] = 0.28;
    env.moon.color[2] = 0.22;
  },
});
```

- `updateEnv()` evaluates registered events **after** all base fields are computed, pushes each active event into `ENV.events`, and calls `ev.apply(ENV, ctx)`.
- Sky, light, and storm subsystems should read `ENV` (and inspect `ENV.events` when needed) rather than hard-coding per-map sky overrides.

---

## 4. `MAP_ENV` Descriptor Schema (`src/env/maps_env.js`)

```js
{
  id: number,                     // 0..6
  name: string,
  skyYaw: number,                 // radians (0 for maps 0-2, Math.PI for maps 3-6)
  camera: 'iso' | 'persp',
  biome: 'meadow' | 'forest' | 'city' | 'coast' | 'road' | 'station' | 'cliff',
  bounds: { x0, x1, z0, z1 },     // world-space playable bounds
  debris: {
    kinds: string[],              // e.g. ['leaf', 'grass', 'twig', 'paper', 'petal', 'spore', 'dust']
    tint: RGB[],                  // palette tints in [0..1]
    density: number,              // 0..1+ multiplier
  },
  windShelter: [                  // lee zones reducing wind/debris
    { box?: { x0, x1, z0, z1 }, poly?: [x, z][], factor: number }
  ],
  roofZones: [                    // outdoor cover reducing rain/exposure
    { box?: { x0, x1, z0, z1 }, poly?: [x, z][], kind: 'solid' | 'canopy' | 'overhang', factor: number }
  ],
  interiors: [
    {
      id: string,
      name: string,
      roofKind: 'tin' | 'wood' | 'concrete' | 'glass',
      baseOpenness: number,       // 0..1
      windows: [{ pos: [x, y, z], size: [w, h], facing: [nx, ny, nz] }],
      leaks: [{ pos: [x, z], rate: number }],
      door: { pos: [x, y, z] },
    }
  ],
  water: { level: number, reflect: boolean } | null,
  rainFloor: number,              // world Y where rain volume bottoms out
  groundWet: number,              // 0..1 baseline surface wetness response
  fogBase: number,                // baseline Exp2 fog density
  ambienceBed: string,            // outdoor audio bed key
}
```

---

## 5. Update Hook

`main.js` calls `updateEnv` once per frame right after `TOD.update(...)`:

```js
updateEnv(dt, t, { tod: TOD, wx: WX, map: MAP, player: P, room: IN, building: BQ, quality: setCfg });
```

Optional helpers exported from `src/env/env.js`:
- `setCloudDensityFn(fn)` — allows Agent 1 (`src/env/cloud_field.js`) to install the synced JS+GLSL cloud field without mutating `env.js`.
- `resolveInteriorId(room, building)` — maps `(IN, BQ)` to the interior descriptor `id`.
- `unregisterSkyEvent(id)`, `clearSkyEvents()`.
