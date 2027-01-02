# ATMOSPHERE PLAN v2 — one environment system for every map (2026-12-16)

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

> **Status note — 2026-12-17, source `0a17c45`:** Historical implementation plan. Shared ENV, sky, lighting, weather, chart and exposure now exist on feature/env-bundle. Current living-world work and actual evidence: ENVIRONMENT_2.0.md and PROGRESS_STATUS.md. Codex is paused on quota; do not start a competing renderer or restart the old branch.


Replaces the first draft. Written to be run by **parallel agents**. Prompts to paste: `docs/archive/AGENT_PROMPTS_ATMOSPHERE.md`. Do `CLEANUP_PLAN.md` in parallel (agent 7, assets/tools/docs only).
Branch base: `integration/wave2-merge`. Agents branch from it, never push to `main`, Siharu approves every `main` merge. Three.js r128, plain ES modules, no build step, no new dependencies.

## 1. Vision (Siharu)
- A real sun and a real moon with phases over a month. Light, sky, shadows, shafts all come from them, so a new map needs no lighting work. **Adding a map = filling in one descriptor.**
- The weather is felt, not just seen: visible wind through trees, leaves and debris flying in a storm, rain you hear through walls (muffled), thunder, creaking, drips.
- Interiors react to the outside: window light by time of day and weather, rain on the roof, mood.
- The drifter is exposed to it: stay out in rain and cold and you get a warning to find shelter or you catch a cold.
- Look target: references Siharu sent (moon behind smeared gassy cloud, orange-underside sunset clouds, rays through gaps, rainbows, mist, wet roads, lightning lit inside cloud). Stylised for HD-2D, not photoreal.

## 2. What already exists (extend, do not rebuild)
Verified by reading the code on 2026-12-16.
| Thing | Where | State |
|---|---|---|
| Sun/moon direction, phase (8-day cycle), `TOD` | `day_night.js` | good; one source of truth |
| Phased moon disc in sky shader | `city_sea.js` | good; hidden by one global cloud scalar |
| Weather states, `WX` (`cloud`, `rain`, `wet`, `wind`, `windNow`, `wdx/wdz`, `flash`, `air.*`), `?weather=` | `weather.js` | good; cloud is ONE number |
| Rain ribbons in 3 depth tiers, splashes, lamp-lit drops, windborne leaves/spores pool | `weather.js` | exists; leaves are a small ambient pool, not a storm |
| Muffled rain indoors: gain x `.22`, hiss lowpass 700 Hz vs 2600 outdoors; `air.shelter` blend | `weather.js` (`A.hiss`, `A.body`, `A.low`) | exists, one setting for every room |
| Indoor drip after rain on hard floors | `main.js` (`dripSfx`) | exists |
| Cloud shadows (ortho maps 0-2, ground-ray path `pu.uPer` for perspective) | `main.js` post shader `pu.ck` | exists; verify on 3-6 |
| Sprite shadows, stencil fix | `sprite_shadows.js`, `fixStencilMask()` | keep untouched |
| Shafts aimed through the live camera at the real light direction; night shafts need cloud | `atmos_fx.js` `shaftAim()`, `main.js` | new 2026-12-16 |
| Food/water vitals, warnings, exhaustion | `vitals.js` | no warmth/wetness yet |
| Interiors: relay rooms, 7 building interiors | `interior.js`, `interiors_hub.js` | indoor flag `IN>=0`, no window/outside link |
| Wind sway for foliage and grass | `wind.js`, `weather.js` | shader sway only |
| Demo reference (other Claude) | `Cygnus_city.html` | one KEY light, cloud shadow map along KEY, sky AO, moon behind layered cloud. Take ideas, not the scene |

## 3. Architecture: `src/env/` (new folder)
One hub, many readers. Subsystems read `ENV` and never read each other.

```
day_night.js (TOD) ─┐
weather.js  (WX)   ─┼─> env.js  updateEnv(dt,t,ctx) ──> ENV (read-only per frame)
maps_env.js (MAP_ENV)┘                                     │
                                  ┌──────────┬─────────────┼───────────┬──────────────┐
                               sky/clouds   light/shadows  wind/storm  ambience(audio) interior mood
                                                                       exposure (survival)
```

### 3.1 `ENV` contract (frozen by agent 0 in `docs/ENV_CONTRACT.md`, names below are final)
```
ENV.time        { hour, day, phaseName }
ENV.sun         { dir:Vec3 (world, toward sun), up:bool, elev, color, intensity }
ENV.moon        { dir:Vec3, up:bool, phase 0..1, illum, color, intensity }
ENV.key         { dir:Vec3, body:'sun'|'moon', color, intensity, shadowStrength }   // THE light
ENV.sky         { zenith, horizon, glow, yaw }                                      // yaw from MAP_ENV
ENV.cloud       { coverage, density(u,v,t), speed, dirx, dirz, underlit:RGB }       // spatial, not a scalar
ENV.wx          { name, rain, wet, fog, mist, storm:0..1, lightning:0..1, flash }
ENV.wind        { dirx, dirz, speed, gust:0..1, gustPhase }                         // one wind, everyone reads it
ENV.exposure    { outdoors:0..1, roofed:0..1, wetFall:0..1, windChill:0..1, sky:0..1 } // at the player, this frame
ENV.interior    { id, openness:0..1 /*doors/windows*/, roofKind, windowView }        // null outdoors
ENV.quality     { tier:0..2 }                                                       // mobile toggle
```
Rule: **derive, don't author.** A subsystem may add a uniform or a particle count; it may not add a per-map "if (MAP==4)" lighting tweak. Per-map data goes in `MAP_ENV`.

### 3.2 `MAP_ENV` descriptor (`src/env/maps_env.js`): the only thing a new map must fill in
```
{ id, skyYaw,                 // world rotation of the sky dome (so each place has its own compass)
  camera:'iso'|'persp',
  biome:'meadow'|'forest'|'city'|'coast'|'road'|'station'|'cliff',   // picks leaf/debris set, wind sound, ground wetness look
  debris:{ kinds:[leaf,grass,petal,paper,...], tint:[...], density },
  windShelter:[ {box|poly, factor} ],       // lee zones: buildings, cliffs, dense trees
  roofZones:[ {box|poly, kind:'solid'|'canopy'|'overhang', factor} ],   // where rain does not fall on the drifter
  interiors:[ { id, roofKind:'tin'|'wood'|'concrete'|'glass', windows:[{pos,size,facing}], leaks, door:{pos} } ],
  water:{ level, reflect },
  rainFloor, groundWet, fogBase, ambienceBed }
```
Test `tests/env_maps.test.mjs` loops every map: descriptor complete, sun / sky disc / shadow direction agree, roof zones inside the map.

### 3.3 New-map checklist (goes in `docs/NEW_MAP.md`)
1. Add one `MAP_ENV` entry. 2. Place `roofZones` and interior `windows`. 3. Run `node tools/env_check.mjs <map>`: it renders 6 times of day x 4 weathers and fails on disagreeing sun/moon/shadow. 4. Done. No lighting, weather, audio or sky code is edited.

## 4. Work packages (run in parallel)
Agent 0 lands the contract FIRST (target: a few hours, small diff: `env.js` that wraps today's `TOD`/`WX` with zero behaviour change + `maps_env.js` + docs + test). The other agents can start immediately by reading section 3.1 and coding against a local stub, then rebase on agent 0.

| # | Agent | Owns (may edit freely) | Reads | Hooks allowed elsewhere |
|---|---|---|---|---|
| 0 | **FOUNDATION** | `src/env/env.js`, `maps_env.js`, `docs/ENV_CONTRACT.md`, `docs/NEW_MAP.md`, `tools/env_check.mjs`, `tests/env_*.test.mjs` | `TOD`, `WX`, `meta.js` | main.js: call `updateEnv`, one line |
| 1 | **SKY** | `src/env/cloud_field.js`, `src/env/sky.js`, sky shader in `city_sea.js`, `tools/sky_proto.html` | `ENV.sun/moon/cloud/sky` | main.js: sky uniforms |
| 2 | **LIGHT** | `atmos_fx.js`, `lighting.js`, `moon_shadow.js`, `src/env/light.js` | `ENV.key/cloud/exposure` | main.js: post-shader light uniforms, shaft block |
| 3 | **WIND & STORM FX** | `wind.js`, particle + wind code in `weather.js`, `src/env/storm.js` | `ENV.wind/wx/exposure`, `MAP_ENV.debris` | main.js: foliage sway uniform |
| 4 | **AUDIO** | `sfx.js`, audio part of `weather.js`, `src/env/ambience.js` | `ENV.wx/wind/interior/exposure` | main.js: replace the ad-hoc `aud.*` weather gains |
| 5 | **INTERIOR MOOD** | `interior.js`, light parts of `interiors_hub.js`, `src/env/interior_mood.js` | `ENV.*`, `MAP_ENV.interiors` | main.js: interior light uniforms |
| 6 | **EXPOSURE** | `vitals.js`, `src/env/exposure.js`, story/logbook text, HUD status icons (small) | `ENV.exposure` | main.js: drain call, SAVE_VERSION (only this agent bumps it) |
| 8 | **MAP (the M chart)** | `story/map3d.js`, `story/chart_model.js`, chart rules in `story.css`, `src/env/chart_env.js`, small HUD moon-phase icon | `ENV.*`, `MAP_ENV` | main.js/ui.js: one-line hooks |
| 9 | **ENEMIES** | `enemies.js`, new `enemy_*.js`, `tests/enemies.test.mjs`, `assets/enemies/` | `ENV.wx/wind/key` | main.js: enemy update call |
| 7 | **CLEANUP** | assets/, tools/, docs/ moves, `CLEANUP_PLAN.md` | all | loader path edits only after agents 1-6 merge |

### Agent 1 — SKY
- Prototype page first (`tools/sky_proto.html`): moon behind layered cloud, phases, sunset. Siharu approves look before game integration.
- `cloud_field.js`: `density(u,v,t)` layered noise, wind-advected, domain-warped smear, banded + dithered for HD-2D. JS copy and GLSL copy kept in sync by a test.
- Sky shader: moon/sun sampled through density (thin = disc visible, medium = smear, thick = glow), cloud lit silver-blue near moon, orange undersides at low sun, teal zenith, horizon glow, stars fade, moon phase terminator + earthshine (already there, keep), `skyYaw` per map.
- Acceptance: moon pixel within 1 px of `moonDir` projection; screenshots at hours 20, 22, 0, 3, sunset x clear/cloudy/overcast/mist x maps 0, 3, 4, 5; sky never shows a second, different moon/sun from the light.

### Agent 2 — LIGHT
- One key light per frame (`ENV.key`) drives directional light, sprite shadow angle, cloud shadows and shafts on ALL maps, including 0-2 which use a separate path today.
- Shafts only where bright sky borders dense cloud along the key direction (sample `cloud.density`); keep `shaftAim()`; add the ortho (iso) variant.
- Cloud shadows on 3-6 verified, moving with the same wind as the cloud. Moon shadows on 3-6. Sun/moon handover with no pop.
- Acceptance: extend `tests/shaft_aim.test.mjs`; test that sun disc, shadow direction and shaft direction agree per map (agent 0's `env_maps` test); no shafts in clear sky; map 5 measured.

### Agent 3 — WIND & STORM FX
- One wind (`ENV.wind`) for grass, foliage sway, rain slant, particles, sound. Gust fronts: a gust travels across the map as a wave, so you see it move through trees before it hits the player.
- Storm look: leaves, grass blades, petals, paper, twigs by biome (`MAP_ENV.debris`); density and speed scale with `storm`; streaks and tumbling sprites (not only soft motes); swirl near trees; spray off puddles; trees bend harder (`wind.js` sway uniform); camera shake only on strong gusts, tiny.
- Rainbow (low sun opposite, rain thinning), valley mist (mist state), lightning lights the cloud from inside (reads `cloud.density`).
- Acceptance: storm screenshots on maps 0, 1, 4, 6 showing flying debris and bending trees; frame-time budget below; particles respect `windShelter` lee zones and are absent indoors.

### Agent 4 — AUDIO
- Replace the single indoor setting (x.22, 700 Hz) with a per-room model: `roofKind` (tin = loud drumming, wood = soft, concrete = dull, glass = bright), distance to windows/door, `openness` (door ajar crossfades toward outdoor sound smoothly over ~0.8 s), thunder low-passed by walls, wind moaning through gaps, creaks, drips, leaks (`interiors[].leaks`).
- Outdoor beds by biome and surface: rain on leaves vs road vs water vs metal roof, wind in trees vs open field vs city canyon, distant thunder delay from lightning distance, muffled when under `roofZones`.
- Master mix with ducking so radio/music/story audio stay clear.
- Acceptance: `tests/sfx.test.mjs` extended; a tool prints gain/filter values for outdoor, under canopy, doorway, deep inside tin-roof depot, concrete room; no audio clicks on enter/exit (ramps).

### Agent 5 — INTERIOR MOOD
- Window light: per window, colour and intensity from `ENV.key` + cloud + time (warm low sun beams across the floor, cold blue night, flat grey in rain), animated cloud shadows through windows, lightning flash through windows, rain streaks on the glass.
- Room mood: lamps flicker in storms, dust motes in sun beams, damp/dark when raining, colour grade follows weather but stays readable.
- Doorway: stepping toward an open door blends outdoor weather light in.
- Acceptance: each of the 10 interiors screenshot at noon / sunset / night x clear / rain / storm; `interiors[].windows` filled for all rooms; no new lights added beyond the existing light budget.

### Agent 6 — EXPOSURE (survival layer)
- New vitals `warmth` and `wetness` (0..1). Rain + roofless + wind chill raise wetness, wetness + cold air lowers warmth. Shelter (indoors, `roofZones`, standing in a lee) dries and warms slowly. Fire/lamp warmth optional later.
- Escalation: soft in-world warning ("It's getting cold. Find shelter or you'll catch a cold." as a logbook/HUD line, once per dip, like the food/water warnings), then shivering (slight sprite bob + cold breath cue), then **cold** status: sneezes, small stamina/sprint penalty. Cure by resting indoors; never instant death. Tone: atmospheric nudge, not punishment. Tunable constants at the top of `vitals.js`.
- Exposure rate scales with `storm`, `wx.rain`, `wind.speed`, night, and `MAP_ENV` roof/lee zones; indoors recovers.
- Acceptance: pure functions in `vitals.js` tested in `tests/vitals.test.mjs` (drain, recover, thresholds, one warning per dip, save/load); `SAVE_VERSION` bumped with migration for old saves; a `?weather=storm` run shows the warning within a few minutes of standing outside.

### Agent 8 — MAP (the field chart opened with M)
The chart (`story/map3d.js`, drawn on its own 2D canvas, data from `chart_model.js`) is cluttered and needs a proper render and post-processing pass that follows the live day/night cycle. It already has a time-of-day grade, vignette, grain, drifting fog layers and weather drops (`map3d.js` ~l.274-330); extend it, do not rewrite the story/knowledge logic.
- **Declutter first**: screenshot the chart at 3 zoom levels before touching it (needs flag `OP-07` done and the map item). Progressive disclosure: place names and markers appear by zoom and importance, no overlapping labels (collision pass), one compact legend, the info panel collapses, fewer simultaneous glyphs, clear visual hierarchy (current position, destination pins, verified places first).
- **Render + post-processing**: relief shaded from the real key light (`ENV.key`, sun by day, moon by night) so hills and contours light and shadow with the game; cloud shadows drift across the chart from the same cloud field; sky/weather overlay from `ENV.wx`; day = warm paper-and-ink grade, dusk = amber, night = cold blue with moonlight and soft glow on lamps/beacons (bloom-like, cheap), grain and vignette scale with light; fog of knowledge keeps its meaning.
- **Follows the cycle live**, including moon phase shown on the chart (phase icon + "next full moon" line) and a small phase icon next to the HUD clock. Phase cycle is 16 days (see decisions).
- Own the moon-phase logbook line ("next full moon"); agent 6 owns the cold/shelter text.
- Acceptance: before/after screenshots at hours 6/12/18/21/0/3 x clear/rain/storm x 3 zooms, label-overlap count = 0 at default zoom, redraw cost note, quality tier 0 drops bloom and grain, game map-unlock logic unchanged (tests in `story.test.mjs`, `report.test.mjs` pass).

### Agent 7 — CLEANUP
Per `CLEANUP_PLAN.md`: asset request manifest, dedupe, `_to_delete/` quarantine. Stays out of `src/`. Loader path edits only after agents 1-6 have merged to avoid conflicts.

## 5. Conflict rules (this is how simultaneous work stays safe)
1. Own your files; in anyone else's file make only a **one-line hook** that calls into your module.
2. `main.js` is shared: keep hooks to a single line or a function call, put logic in your `src/env/*.js`.
3. Only agent 6 bumps `SAVE_VERSION`. Only agent 0 edits `env.js` and `maps_env.js` schema; others request fields through a PR comment or add optional fields with defaults.
4. Never touch `fixStencilMask()` or the stencil settings of shadow materials.
5. GLB companions stay opt-in (`?glb`); do not delete GLBs.
6. No new lighting system: you are connecting the existing one to `ENV`.
7. Each agent rebases on `integration/wave2-merge` before reporting done, and reports: root cause or design, files changed, tests run, screenshots, limits.
8. Do not add debug hooks (`__W.SSH`, `castDbg`) to shipped code.

Merge order: 0, then 2 and 1 (light before sky so shafts see the cloud field), then 3, 4, 5, 6, then 7. After each merge: `for f in tests/*.test.mjs; do node --test $f; done`, `node tools/smoke.mjs`, and agent 0's `tools/env_check.mjs`.

## 6. Budgets
- Frame cost added by the whole system at 1080p on the test machine: sky + cloud density <= 1.0 ms, storm particles <= 1.0 ms, interior mood <= 0.3 ms. Software rendering here (swiftshader) cannot prove it: Siharu must check frame time on his device.
- Quality tiers (`ENV.quality.tier`): 0 = one noise octave, 30% particles, no window rain; 1 = default; 2 = full. A setting in the existing settings menu.
- Particle caps: debris pool <= 1200 instances total; audio nodes created once and re-used, no per-frame allocations.

## 7. Phases and gates
| Phase | Agents | Gate |
|---|---|---|
| P0 | 0 (+ 7 starts) | contract merged, existing behaviour unchanged, 135+ tests pass, smoke ok |
| P1 | 1, 2, 3, 4, 5, 6 in parallel | each agent's acceptance list, own screenshots |
| P2 | integration | merged in order, `env_check` passes on all 7 maps, smoke 17/18+ (known favicon 404), Siharu reviews |
| P3 | tuning | Siharu playtest notes: strength of storm, cold severity, audio levels |

## 8. Known limits and risks
- The renderer in this sandbox is software, so real GPU feel is unchecked.
- Maps 0-2 (iso) and 3-6 (perspective) project differently, so shaft and cloud-shadow code has two paths until agent 2 unifies the light vector.
- Cold and wetness change game feel: keep it forgiving, put every constant in one place, test with Siharu.
- Interiors have no real windows in the art; agent 5 may need to add window decals or light cards per room (art task if missing).
- Moon phase over a month: the cycle is 8 game days today. Real-month length is a design choice (open question below).

## 9. Decisions (Siharu, 2026-12-16)
- Moon cycle: **16 in-game days** (was 8). Agent 0 changes `computeMoonPhase` and the `day_night.test.mjs` expectations; every other reader uses the function.
- Cold: **warning plus mild debuff**, cured by resting indoors (agent 6).
- Moon phase: **on the HUD clock cluster, on the chart, and a "next full moon" logbook line now** (agent 8).
- Interior windows: **yes, agents may add simple window-light cards**, flagged as art notes for Siharu to replace (agent 5).
- "Calendar" = the **M chart/map screen**, not a date picker: rework is agent 8. It must follow the live day/night cycle.

## 10. Resolved: sky locks
- **No sky or sun/moon direction is locked on any map** (Siharu, 2026-12-16). Special sky events (eclipse, red moon, aurora, meteors, black-rain sky, story-driven sky changes) come later.
- So agent 0 reserves an **event layer** now: `ENV.events` (list of active events) and `registerSkyEvent({id, start, end, apply(env)})` that may override sun/moon colour, cloud tint, star density, or add a sky object. Nothing ships in it yet; sky, light and storm agents must read `ENV.events` rather than hard-code special cases, so adding an event later touches one file.

## 11. Other agents
- Agent 9, enemies and creature roster: `ENEMY_PLAN.md`. Disjoint from agents 0-8 except it reads `ENV.wx`, wind and light for senses.

## 12. Still open (previous item, now resolved above)
1. Does any map keep its current sun/moon direction for story reasons? Not answered. Default until he says: **no locks**, every map gets its own `skyYaw`, and agents leave the current look as the starting yaw so nothing jumps.
