# A DIFFERENT SKY — MASTER BUNDLE (everything in one file)

> **Status note — 2026-12-17, source `0a17c45`:** Historical 2026-12-16 consolidated specification; do not restart integration/wave2-merge or its original nine-agent assignments. Foundation, shared sky/light, chart, exposure, storm, enemy and cleanup work have since been integrated in feature/env-bundle. Current two-lane assignments and actual status: AGENTS.md and PROGRESS_STATUS.md. Map 0 and 1 are entirely enemy-free; non-city threats require a city visit. Preserve older acceptance criteria only where consistent with newer decisions.

Written 2026-12-16 for Siharu / Haru Nexis Studio. Repo `Siharu/cygnus-project`, branch `integration/wave2-merge` (never `main` without his approval). Three.js r128, plain ES modules, no build step, no new dependencies.

This file holds EVERYTHING decided and planned: how to run it, all decisions, cleanup, the atmosphere/lighting/weather/audio/interior/survival system, the map chart rework, enemies, and the paste-ready prompts for each parallel agent. The individual files still exist (`CLEANUP_PLAN.md`, `ATMOSPHERE_PLAN.md`, `ENEMY_PLAN.md`, `AGENT_PROMPTS_ATMOSPHERE.md`); this bundle is their concatenation plus the front sections below.

## A. Contents
1. Run order and agent map
2. Decision log (everything Siharu decided)
3. Done already (2026-12-16 fixes)
4. Story and world facts agents must respect
5. Global rules for every agent
6. Part 1 — CLEANUP_PLAN (do first, in parallel)
7. Part 2 — ATMOSPHERE_PLAN (env system, sky, light, storm, audio, interiors, exposure, map chart, new-map checklist)
8. Part 3 — ENEMY_PLAN
9. Part 4 — Agent prompts (copy-paste)
10. Final verification and merge procedure

## 1. Run order and agent map
| Agent | Branch | Job | Plan section |
|---|---|---|---|
| 0 Foundation | `feature/env-foundation` | ENV contract, MAP_ENV, event layer, 16-day moon cycle. **Lands first**, zero behaviour change | Part 2 |
| 1 Sky | `feature/env-sky` | prototype page, cloud density, moon/sun behind cloud, phases, sunset | Part 2 |
| 2 Light | `feature/env-light` | one key light, shafts from cloud gaps, cloud + moon shadows all maps | Part 2 |
| 3 Wind & storm | `feature/env-storm-fx` | one wind, gust waves, flying leaves/debris, bending trees, rainbow, mist | Part 2 |
| 4 Audio | `feature/env-audio` | per-room muffled rain by roof type, thunder, creaks, outdoor beds | Part 2 |
| 5 Interior mood | `feature/env-interior-mood` | window light cards, flicker, doorway blend | Part 2 |
| 6 Exposure | `feature/env-exposure` | wetness/warmth, shelter warning, mild cold; only one to bump SAVE_VERSION | Part 2 |
| 7 Cleanup | `feature/repo-cleanup` | manifest, dedupe, quarantine | Part 1 |
| 8 Map chart | `feature/env-map-chart` | declutter + render/post for the M chart, follows day/night, moon phase | Part 2 |
| 9 Enemies | `feature/env-enemies` | memory/AI, per-creature profiles, use all sprites, safe base | Part 3 |

Merge order: 0, then 2 and 1, then 3, 4, 5, 6, 8, 9, then 7. After each merge: all `tests/*.test.mjs`, `node tools/smoke.mjs`, `tools/env_check.mjs`. Agents may start together; 1-9 code against the contract in Part 2 section 3 while 0 lands.

## 2. Decision log (Siharu)
**Atmosphere**
- One real sun and moon drive light, sky, shadows, shafts. New maps are wired in with a descriptor, not custom lighting code.
- Moon phase cycle: **16 in-game days**.
- **No sky is locked on any map.** Special sky events (eclipse, red moon, aurora, black-rain sky, story changes) come later via a reserved event layer.
- Moon sits behind smeared gassy clouds; thin = disc, medium = smear, thick = glow. Sunsets: orange cloud undersides, rays only where cloud meets a gap. No shafts in clear sky. No odd rings around the moon.
- Storms must feel stormy: visible wind through trees, leaves and debris flying everywhere.
- Rain is heard muffled indoors; interiors react to outside (window light, mood, weather).
- Cold: warning ("find shelter or you'll catch a cold") + **mild debuff**, cured by resting indoors. Never instant death.
- Moon phase on HUD clock, on the chart, and a "next full moon" logbook line.
- Agents may add simple window-light cards to interiors (flagged as art notes).
- The "calendar" Siharu meant is the **M chart/map screen**: cluttered, needs render and post-processing work, must follow the day/night cycle.

**Repo**
- Extra/duplicate files: keep one canonical copy; unused-but-wanted art is kept; quarantine before delete; never delete GLBs or Blender sources.
- Shu and Bimo load SpriteV2 by default; GLBs stay in the repo (opt-in `?glb`).

**Enemies**
- Map 0 is too empty and enemies give up too fast; all unused enemy sprites should be used.
- **The station base is a safe zone: no enemies inside** (it is high in the mountains).
- Chase behaviour is per creature. Glowbub sticks to big light sources; if the chase pulls it where no big light exists it stays stuck to the player.
- Oldbones goes on a different (later) map.
- Aquatic: only seen submerging near the ocean, reported to WNCORE, who say another drifter reported the same. **The only sea scene today is the city seafront (map 2 low view).**

## 3. Done already (committed on `integration/wave2-merge`)
- Moonlight shafts now aim through the live camera at the real light direction (`shaftAim()` in `atmos_fx.js`); alignment error measured 25-53 deg before, about 0.1-1.6 deg after. Night shafts need cloud or mist. Halation rings removed (post-shader taps warmth-weighted, moon halo sprites removed in `field.js`/`cliff.js`).
- `USE_3D` (GLB companions) is opt-in via `?glb`; SpriteV2 loads by default (346 frames, 0 GLB requests). Tests: 135/135. Smoke 17/18 (the miss is a favicon 404 that existed before).
- Known limits: map 5 moon off-screen at tested hour so unmeasured; software renderer only; `AGENTS.md` still says GLB.

## 4. Story and world facts agents must respect
- Game: **A Different Sky**, part of the Cygnus Signal Series (novel, games, ARG). Player is an anonymous Logbook Drifter. A listening game: the Drifter catalogs, not conquers. Tone: quiet, post-collapse, atmosphere over gameplay systems.
- The world is one island; WNCORE Station 01 hub sits high in the mountains; WNCORE should be slowly doubted.
- Enemy design source: `A_DIFFERENT_SKY_STORY_v0.3.md` section 17 (tells at least 1.5 s before harm, avoidable without a fight, search last known spot 8 s then go home, hearing run 10 m / walk 5 m / sneak 2 m, rain halves it). Ghuuls are scripted sightings or presence only. Never invent the "forbidden truth" or the first-Ghuul truth.
- Companions Shu and Bimo are story-gated (OP-05, OP-02, OP-06).
- Look: HD-2D pixel art, stylised not photoreal.

## 5. Global rules for every agent
1. Own your files; one-line hooks only in others'. `main.js` is shared: logic goes in `src/env/*.js` or your own module.
2. Never touch `fixStencilMask()` or stencil settings on shadow materials.
3. No new lighting system: connect the existing one (`TOD`, `WX`) to `ENV`.
4. No debug hooks (`__W.SSH`, `castDbg`) in shipped code. Only agent 6 bumps `SAVE_VERSION`.
5. Branch from `integration/wave2-merge`; never push to `main`; rebase before reporting.
6. Report: design/root cause, files changed, tests, screenshots, limits. Run `for f in tests/*.test.mjs; do node --test $f; done` and `node tools/smoke.mjs`.
7. Siharu: terse, wants action, honest limits, screenshots for visual work.



---

# PART 1 — CLEANUP_PLAN.md

## CLEANUP PLAN — do this FIRST (written 2026-12-16)

Branch: `integration/wave2-merge`. Nothing here is deleted without Siharu's yes. Nothing here touches `main`. GLB companions (`assets/companion/final/shu.glb`, `Bimo.glb`) and their code are KEPT (opt-in `?glb`).

Goal: find folders and files that sit around doing nothing or duplicate other files, so the repo is smaller and the atmosphere work starts on a clean base.

### 0. Method (read before trusting any number below)
The survey in section 1 matches asset file names against source text. It misses frames built from patterns (`walk_${i}`), so it overcounts "unused". Before any removal:
1. Run the game with a network log (Playwright, same as `tools/smoke.mjs`) over every map, `?glb`, `?sprites`, `?v1`, with story flags set (OP-02, OP-05, OP-06) so gated content loads. Save every requested asset URL to `tools/asset_manifest.txt`.
2. Any file not in that manifest AND not named in source = confirmed unused.
3. Move confirmed-unused files into `_to_delete/` in one commit (reversible), review, then delete in a second commit.

Add `tools/unused_assets.py` that does steps 1-2 so this can be re-run.

### 1. Survey results (heuristic, 2026-12-16)
Repo: 2246 tracked files, `assets/` 212 MB, `.git` 163 MB.

#### 1a. Byte-identical duplicates: 240 pairs, about 26 MB redundant
Same file stored in two or more places. Examples:
- `assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/*` == `assets/HUB/01_HUB_Archives_interiors/Watchtower/Props/*` == `assets/game/interior_hub/wtch_*`
- `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/*` == `assets/game/props/*`
- `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Original_Foliage_Library/*` == frame 01 of `Wind_Animated_Foliage/*`
- Foliage animation frames repeated inside one animation (frame 01 == 03).
Rule: `assets/game/**` is the runtime copy. The `HUB`, `DRIFTER_*` folders are source libraries. Keep one source, one runtime copy, nothing else.

#### 1b. Candidate unused or low-value folders (name-unreferenced, needs step 0)
| Folder | Size | Note |
|---|---|---|
| `assets/DRIFTER_Terrain_Asset_Library_Animated_Grass_v2/Original_Terrain_Library` | 17.6 MB unref | originals; runtime uses `assets/game` |
| `assets/DRIFTER_POI_Asset_Library_v2` | 8.5 MB unref (4 files) | check whether anything loads it |
| `assets/game/interior_hub` | 8.4 MB unref of 9.2 | mostly dup of `assets/HUB`; interior not enterable yet |
| `assets/HUB/01_HUB_Archives_interiors` | 6.3 MB unref | source art for the same interiors |
| `assets/enemies/previews` + `preview` | 6 MB unref | preview renders only: the one enemy folder allowed in `_to_delete/` (after Siharu OK) |
| `assets/enemies/spritesheets/*`, `textures`, `models_glb`, `blender_source` | 8 + 31 + 11 MB | **KEEP, do not touch.** 18 of 22 sprite sets are not used yet; Siharu wants them used. `ENEMY_PLAN.md` (agent 9) wires them in. GLBs and Blender sources stay as the source for re-rendering |
| `assets/game/interior` | 5.4 MB unref | same question as `interior_hub` |
| `assets/companion/SHU_BIMO_sprite_pack` (v1) | 10.1 MB | only loaded with `?v1`; keep if v1 fallback stays supported, else archive |
| `assets/game/furniture` | 1.4 MB unref | |
| `assets/drifter_player_complete_animations_8d` (run, walk, roll, punch, swing, dodge, idle) | 2.3 MB | DRIFTER game assets, not used by this game; confirm then archive |
| `assets/DRIFTER_Building/Rock/Interactables` libraries | 9 MB | source libraries, runtime copies exist in `assets/game` |
| `tools/blender_creatures` | 368 KB, 0 refs | |
| `cloud-shadows-and-shafts.patch` (root) | 12 KB, 0 refs | `git apply --check` fails and `main.js` already has the perspective cloud-shadow path (`pu.uPer`), so it is superseded. Delete after a diff check. NEXT_PLAN says maps 3-6 have no cloud shadows: verify in game, that line may be stale |
| `install_dusk.py` (root) | 20 KB, 1 ref | check it is still used |
| `docs/screenshots`, `docs/lighting`, `docs/hud` | 7 MB | keep a small set; move the rest to a release |

#### 1c. Doc and plan clutter
`PLAN.md`, `NEXT_PLAN.md`, `IMPROVEMENTS.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/LIGHTING_AUDIT.md`, `docs/LIGHTING_HANDOVER.md`, `A_DIFFERENT_SKY_STORY_v0.3.md`, `BLENDER_PROPS.md`.
- Merge `NEXT_PLAN.md` into this plan set (sections 1-3 become `ATMOSPHERE_PLAN.md`), leave a one-line pointer.
- `AGENTS.md` still says "Shu and Bimo GLB": update to SpriteV2 default.
- Keep story and Blender docs; move them to `docs/`.

### 1d. What to do with duplicates and extras (rules)
1. **Duplicate = same bytes in two paths.** Keep one canonical copy: runtime art in `assets/game/**`, source libraries in their own folder. Repoint code, delete the other copy (via `_to_delete/` first).
2. **Unused but wanted** (enemy sprites, companion GLBs, story assets for later maps) is not clutter: keep and plan to use. Mark it in a small `assets/README.md` table: `used / planned (which map or agent) / source only`.
3. **Unused and unwanted** (preview renders, superseded packs, stale patches): quarantine in `_to_delete/`, review, then delete in a separate commit.
4. **Never** delete GLBs, Blender sources, or anything the manifest shows as requested; never rewrite git history without a separate explicit yes.

### 2. Phases
| # | Task | Output | Risk |
|---|---|---|---|
| C0 | Write `tools/unused_assets.py` with runtime network log across all maps and modes | `tools/asset_manifest.txt`, list of confirmed unused | none, read-only |
| C1 | Dedupe byte-identical copies: pick canonical path, point code at it, remove copies | -26 MB, tests and smoke pass | medium: path edits, so grep every loader |
| C2 | Move confirmed-unused to `_to_delete/`, run smoke on all maps, 24 h review | one reversible commit | low |
| C3 | Siharu decides on: v1 companion pack, enemy sources, DRIFTER libraries, interiors | decision list | none |
| C4 | Delete, then root tidy (patch, scripts, docs moves) | clean root | low |
| C5 | Optional: shrink git history (assets only) with a fresh clone, never on a shared branch without approval | -100 MB `.git` | HIGH, needs explicit yes |

### 3. Gates
- Unit tests pass (currently 135/135) and `node tools/smoke.mjs` boots every map with no new 404s (baseline: 17/18, the 1 miss is the `favicon.ico` 404 that already existed).
- Companion check: default load requests 0 GLB and the v2 frames; `?glb` loads only the 2 GLBs.
- No GLB file is deleted. No file is deleted without a recorded manifest entry proving it was never requested.

### 4. Questions for Siharu (answer before C3)
1. Is the v1 companion pack still needed as `?v1` fallback?
2. Are the DRIFTER player animations and DRIFTER libraries meant to stay in this repo, or live in the DRIFTER repo?
3. Do the interiors (`interior`, `interior_hub`, `HUB`) stay for the planned enterable city, or go to a separate assets repo?


---

# PART 2 — ATMOSPHERE_PLAN.md

## ATMOSPHERE PLAN v2 — one environment system for every map (2026-12-16)

Replaces the first draft. Written to be run by **parallel agents**. Prompts to paste: `AGENT_PROMPTS_ATMOSPHERE.md`. Do `CLEANUP_PLAN.md` in parallel (agent 7, assets/tools/docs only).
Branch base: `integration/wave2-merge`. Agents branch from it, never push to `main`, Siharu approves every `main` merge. Three.js r128, plain ES modules, no build step, no new dependencies.

### 1. Vision (Siharu)
- A real sun and a real moon with phases over a month. Light, sky, shadows, shafts all come from them, so a new map needs no lighting work. **Adding a map = filling in one descriptor.**
- The weather is felt, not just seen: visible wind through trees, leaves and debris flying in a storm, rain you hear through walls (muffled), thunder, creaking, drips.
- Interiors react to the outside: window light by time of day and weather, rain on the roof, mood.
- The drifter is exposed to it: stay out in rain and cold and you get a warning to find shelter or you catch a cold.
- Look target: references Siharu sent (moon behind smeared gassy cloud, orange-underside sunset clouds, rays through gaps, rainbows, mist, wet roads, lightning lit inside cloud). Stylised for HD-2D, not photoreal.

### 2. What already exists (extend, do not rebuild)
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

### 3. Architecture: `src/env/` (new folder)
One hub, many readers. Subsystems read `ENV` and never read each other.

```
day_night.js (TOD) ─┐
weather.js  (WX)   ─┼─> env.js  updateEnv(dt,t,ctx) ──> ENV (read-only per frame)
maps_env.js (MAP_ENV)┘                                     │
                                  ┌──────────┬─────────────┼───────────┬──────────────┐
                               sky/clouds   light/shadows  wind/storm  ambience(audio) interior mood
                                                                       exposure (survival)
```

#### 3.1 `ENV` contract (frozen by agent 0 in `docs/ENV_CONTRACT.md`, names below are final)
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

#### 3.2 `MAP_ENV` descriptor (`src/env/maps_env.js`): the only thing a new map must fill in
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

#### 3.3 New-map checklist (goes in `docs/NEW_MAP.md`)
1. Add one `MAP_ENV` entry. 2. Place `roofZones` and interior `windows`. 3. Run `node tools/env_check.mjs <map>`: it renders 6 times of day x 4 weathers and fails on disagreeing sun/moon/shadow. 4. Done. No lighting, weather, audio or sky code is edited.

### 4. Work packages (run in parallel)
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

#### Agent 1 — SKY
- Prototype page first (`tools/sky_proto.html`): moon behind layered cloud, phases, sunset. Siharu approves look before game integration.
- `cloud_field.js`: `density(u,v,t)` layered noise, wind-advected, domain-warped smear, banded + dithered for HD-2D. JS copy and GLSL copy kept in sync by a test.
- Sky shader: moon/sun sampled through density (thin = disc visible, medium = smear, thick = glow), cloud lit silver-blue near moon, orange undersides at low sun, teal zenith, horizon glow, stars fade, moon phase terminator + earthshine (already there, keep), `skyYaw` per map.
- Acceptance: moon pixel within 1 px of `moonDir` projection; screenshots at hours 20, 22, 0, 3, sunset x clear/cloudy/overcast/mist x maps 0, 3, 4, 5; sky never shows a second, different moon/sun from the light.

#### Agent 2 — LIGHT
- One key light per frame (`ENV.key`) drives directional light, sprite shadow angle, cloud shadows and shafts on ALL maps, including 0-2 which use a separate path today.
- Shafts only where bright sky borders dense cloud along the key direction (sample `cloud.density`); keep `shaftAim()`; add the ortho (iso) variant.
- Cloud shadows on 3-6 verified, moving with the same wind as the cloud. Moon shadows on 3-6. Sun/moon handover with no pop.
- Acceptance: extend `tests/shaft_aim.test.mjs`; test that sun disc, shadow direction and shaft direction agree per map (agent 0's `env_maps` test); no shafts in clear sky; map 5 measured.

#### Agent 3 — WIND & STORM FX
- One wind (`ENV.wind`) for grass, foliage sway, rain slant, particles, sound. Gust fronts: a gust travels across the map as a wave, so you see it move through trees before it hits the player.
- Storm look: leaves, grass blades, petals, paper, twigs by biome (`MAP_ENV.debris`); density and speed scale with `storm`; streaks and tumbling sprites (not only soft motes); swirl near trees; spray off puddles; trees bend harder (`wind.js` sway uniform); camera shake only on strong gusts, tiny.
- Rainbow (low sun opposite, rain thinning), valley mist (mist state), lightning lights the cloud from inside (reads `cloud.density`).
- Acceptance: storm screenshots on maps 0, 1, 4, 6 showing flying debris and bending trees; frame-time budget below; particles respect `windShelter` lee zones and are absent indoors.

#### Agent 4 — AUDIO
- Replace the single indoor setting (x.22, 700 Hz) with a per-room model: `roofKind` (tin = loud drumming, wood = soft, concrete = dull, glass = bright), distance to windows/door, `openness` (door ajar crossfades toward outdoor sound smoothly over ~0.8 s), thunder low-passed by walls, wind moaning through gaps, creaks, drips, leaks (`interiors[].leaks`).
- Outdoor beds by biome and surface: rain on leaves vs road vs water vs metal roof, wind in trees vs open field vs city canyon, distant thunder delay from lightning distance, muffled when under `roofZones`.
- Master mix with ducking so radio/music/story audio stay clear.
- Acceptance: `tests/sfx.test.mjs` extended; a tool prints gain/filter values for outdoor, under canopy, doorway, deep inside tin-roof depot, concrete room; no audio clicks on enter/exit (ramps).

#### Agent 5 — INTERIOR MOOD
- Window light: per window, colour and intensity from `ENV.key` + cloud + time (warm low sun beams across the floor, cold blue night, flat grey in rain), animated cloud shadows through windows, lightning flash through windows, rain streaks on the glass.
- Room mood: lamps flicker in storms, dust motes in sun beams, damp/dark when raining, colour grade follows weather but stays readable.
- Doorway: stepping toward an open door blends outdoor weather light in.
- Acceptance: each of the 10 interiors screenshot at noon / sunset / night x clear / rain / storm; `interiors[].windows` filled for all rooms; no new lights added beyond the existing light budget.

#### Agent 6 — EXPOSURE (survival layer)
- New vitals `warmth` and `wetness` (0..1). Rain + roofless + wind chill raise wetness, wetness + cold air lowers warmth. Shelter (indoors, `roofZones`, standing in a lee) dries and warms slowly. Fire/lamp warmth optional later.
- Escalation: soft in-world warning ("It's getting cold. Find shelter or you'll catch a cold." as a logbook/HUD line, once per dip, like the food/water warnings), then shivering (slight sprite bob + cold breath cue), then **cold** status: sneezes, small stamina/sprint penalty. Cure by resting indoors; never instant death. Tone: atmospheric nudge, not punishment. Tunable constants at the top of `vitals.js`.
- Exposure rate scales with `storm`, `wx.rain`, `wind.speed`, night, and `MAP_ENV` roof/lee zones; indoors recovers.
- Acceptance: pure functions in `vitals.js` tested in `tests/vitals.test.mjs` (drain, recover, thresholds, one warning per dip, save/load); `SAVE_VERSION` bumped with migration for old saves; a `?weather=storm` run shows the warning within a few minutes of standing outside.

#### Agent 8 — MAP (the field chart opened with M)
The chart (`story/map3d.js`, drawn on its own 2D canvas, data from `chart_model.js`) is cluttered and needs a proper render and post-processing pass that follows the live day/night cycle. It already has a time-of-day grade, vignette, grain, drifting fog layers and weather drops (`map3d.js` ~l.274-330); extend it, do not rewrite the story/knowledge logic.
- **Declutter first**: screenshot the chart at 3 zoom levels before touching it (needs flag `OP-07` done and the map item). Progressive disclosure: place names and markers appear by zoom and importance, no overlapping labels (collision pass), one compact legend, the info panel collapses, fewer simultaneous glyphs, clear visual hierarchy (current position, destination pins, verified places first).
- **Render + post-processing**: relief shaded from the real key light (`ENV.key`, sun by day, moon by night) so hills and contours light and shadow with the game; cloud shadows drift across the chart from the same cloud field; sky/weather overlay from `ENV.wx`; day = warm paper-and-ink grade, dusk = amber, night = cold blue with moonlight and soft glow on lamps/beacons (bloom-like, cheap), grain and vignette scale with light; fog of knowledge keeps its meaning.
- **Follows the cycle live**, including moon phase shown on the chart (phase icon + "next full moon" line) and a small phase icon next to the HUD clock. Phase cycle is 16 days (see decisions).
- Own the moon-phase logbook line ("next full moon"); agent 6 owns the cold/shelter text.
- Acceptance: before/after screenshots at hours 6/12/18/21/0/3 x clear/rain/storm x 3 zooms, label-overlap count = 0 at default zoom, redraw cost note, quality tier 0 drops bloom and grain, game map-unlock logic unchanged (tests in `story.test.mjs`, `report.test.mjs` pass).

#### Agent 7 — CLEANUP
Per `CLEANUP_PLAN.md`: asset request manifest, dedupe, `_to_delete/` quarantine. Stays out of `src/`. Loader path edits only after agents 1-6 have merged to avoid conflicts.

### 5. Conflict rules (this is how simultaneous work stays safe)
1. Own your files; in anyone else's file make only a **one-line hook** that calls into your module.
2. `main.js` is shared: keep hooks to a single line or a function call, put logic in your `src/env/*.js`.
3. Only agent 6 bumps `SAVE_VERSION`. Only agent 0 edits `env.js` and `maps_env.js` schema; others request fields through a PR comment or add optional fields with defaults.
4. Never touch `fixStencilMask()` or the stencil settings of shadow materials.
5. GLB companions stay opt-in (`?glb`); do not delete GLBs.
6. No new lighting system: you are connecting the existing one to `ENV`.
7. Each agent rebases on `integration/wave2-merge` before reporting done, and reports: root cause or design, files changed, tests run, screenshots, limits.
8. Do not add debug hooks (`__W.SSH`, `castDbg`) to shipped code.

Merge order: 0, then 2 and 1 (light before sky so shafts see the cloud field), then 3, 4, 5, 6, then 7. After each merge: `for f in tests/*.test.mjs; do node --test $f; done`, `node tools/smoke.mjs`, and agent 0's `tools/env_check.mjs`.

### 6. Budgets
- Frame cost added by the whole system at 1080p on the test machine: sky + cloud density <= 1.0 ms, storm particles <= 1.0 ms, interior mood <= 0.3 ms. Software rendering here (swiftshader) cannot prove it: Siharu must check frame time on his device.
- Quality tiers (`ENV.quality.tier`): 0 = one noise octave, 30% particles, no window rain; 1 = default; 2 = full. A setting in the existing settings menu.
- Particle caps: debris pool <= 1200 instances total; audio nodes created once and re-used, no per-frame allocations.

### 7. Phases and gates
| Phase | Agents | Gate |
|---|---|---|
| P0 | 0 (+ 7 starts) | contract merged, existing behaviour unchanged, 135+ tests pass, smoke ok |
| P1 | 1, 2, 3, 4, 5, 6 in parallel | each agent's acceptance list, own screenshots |
| P2 | integration | merged in order, `env_check` passes on all 7 maps, smoke 17/18+ (known favicon 404), Siharu reviews |
| P3 | tuning | Siharu playtest notes: strength of storm, cold severity, audio levels |

### 8. Known limits and risks
- The renderer in this sandbox is software, so real GPU feel is unchecked.
- Maps 0-2 (iso) and 3-6 (perspective) project differently, so shaft and cloud-shadow code has two paths until agent 2 unifies the light vector.
- Cold and wetness change game feel: keep it forgiving, put every constant in one place, test with Siharu.
- Interiors have no real windows in the art; agent 5 may need to add window decals or light cards per room (art task if missing).
- Moon phase over a month: the cycle is 8 game days today. Real-month length is a design choice (open question below).

### 9. Decisions (Siharu, 2026-12-16)
- Moon cycle: **16 in-game days** (was 8). Agent 0 changes `computeMoonPhase` and the `day_night.test.mjs` expectations; every other reader uses the function.
- Cold: **warning plus mild debuff**, cured by resting indoors (agent 6).
- Moon phase: **on the HUD clock cluster, on the chart, and a "next full moon" logbook line now** (agent 8).
- Interior windows: **yes, agents may add simple window-light cards**, flagged as art notes for Siharu to replace (agent 5).
- "Calendar" = the **M chart/map screen**, not a date picker: rework is agent 8. It must follow the live day/night cycle.

### 10. Resolved: sky locks
- **No sky or sun/moon direction is locked on any map** (Siharu, 2026-12-16). Special sky events (eclipse, red moon, aurora, meteors, black-rain sky, story-driven sky changes) come later.
- So agent 0 reserves an **event layer** now: `ENV.events` (list of active events) and `registerSkyEvent({id, start, end, apply(env)})` that may override sun/moon colour, cloud tint, star density, or add a sky object. Nothing ships in it yet; sky, light and storm agents must read `ENV.events` rather than hard-code special cases, so adding an event later touches one file.

### 11. Other agents
- Agent 9, enemies and creature roster: `ENEMY_PLAN.md`. Disjoint from agents 0-8 except it reads `ENV.wx`, wind and light for senses.

### 12. Still open (previous item, now resolved above)
1. Does any map keep its current sun/moon direction for story reasons? Not answered. Default until he says: **no locks**, every map gets its own `skyYaw`, and agents leave the current look as the starting yaw so nothing jumps.


---

# PART 3 — ENEMY_PLAN.md

## ENEMY PLAN — use all the creature art, more threats, enemies that don't give up (2026-12-16)

Agent 9. Branch `feature/env-enemies` from `integration/wave2-merge`. Siharu's feedback: map 0 has too few enemies, they give up too fast, and extra enemy sprites should be used, not left sitting in the repo.
Design source of truth: `A_DIFFERENT_SKY_STORY_v0.3.md` section 17 (enemy table, senses, fairness, memory) and `assets/enemies/manifests/creatures_manifest.json`. Do not invent lore (the Ghuul "first one" truth stays undefined).

### 1. Findings (code read 2026-12-16)
**Where enemies exist.** `main.js` passes `here: outd && MAP==2 && !view && !!CITY` to `ENEMIES.update`, and `enemies.js` hard-codes 7 actors around the city origin. Maps 0, 1, 3-6 have **zero** enemies.

**Sprites in use vs available.** `SHEETS` in `enemies.js` loads 4 creatures: skoth, glowbub, noire, bloater. `assets/enemies/spritesheets/` holds 22 sets (8.2 MB). Never loaded:
- husks: `jawie` (3 attacks), `white`, `oldbones`, `aquatic`, `disabled_blind`, `disabled_deaf`, `disabled_crippled`
- infected (human-looking): `the_think`, `the_talk`, `the_trick`, `the_build`, `the_see`, `glitch`
- ghuul: `specimen_b` and the Obsedia variant (hair turns brown in black rain)
Textures and GLBs for all of them are also in `assets/enemies/`. **Keep them all and wire them in**; none are cleanup candidates (see `CLEANUP_PLAN.md` update).

**Why they give up too fast (root causes).**
1. The chase has no memory. Skoth chases only while `d < detectR && leash < 18` is true each frame (`detectR` 9.2 walking, 13.5 sprinting, 5.2 sneaking). The frame you step outside, it falls back to patrol/idle. The design doc says "searches the last known spot for 8 s, then goes home"; that is not implemented.
2. Chase speed 2.75 is slower than the player's walk speed (4.6, run up to 9.4), so even inside the radius it cannot close or hold the gap.
3. Hearing: `hearR` returns 0 whenever the player stands still, and rain cuts it by 40% (doc says rain halves it). So stop moving and it loses you instantly.
4. A 18 m leash around the home point cancels aggro even mid-chase.
5. Noire `hunt` gives up when `d > 18` or after 1.2 s lit. That one is by design (light is the counterplay), so keep it.

### 2. Targets
- **Chase difficulty is per creature, not one global setting** (Siharu): each kind has its own behaviour profile (section E1b).
- Every threat keeps the doc's fairness rules: tell >= 1.5 s before it can hurt, avoidable without a fight, never a cheap kill.
- A chase should feel dangerous but escapable: break line of sight, sneak, a lamp, a door, a decoy, climb, a companion distraction.
- Each map has a believable population with a reason to be there. New maps get theirs from a descriptor, not code.

### 3. Work
#### E1. Shared senses and memory (`src/station/enemy_senses.js`, tested)
- Alert ladder: `idle -> notice (tell, >=1.5 s) -> chase -> search -> return`.
- Hysteresis: enter chase at radius R, leave only at 1.6 R, and only after losing sight for a timer (no flicker at the edge).
- **Last known position**: when sight/hearing is lost, go to the last place the player was, look around, search ~8 s with a widening arc, then walk home (doc rule).
- Senses: sight cone (shorter in fog/night/rain, uses `ENV.wx`), hearing (walk 5 m, run 10 m, sneak 2 m; rain halves; wind and thunder mask footsteps; **standing still is quiet but not invisible inside the sight cone**). Lamps and the player's lamp make you visible.
- Speeds tuned per creature around the player's 4.6 walk / 9.4 run: Skoth pursuit ~4.2 (catches a walker, loses a runner), Jawies fast in short bursts, Whites hold light edges, Bloater slow and loud.
- Soft leash: pursuit can drag past the home point, then the search + return happens.
- Unit tests: lose-sight timer, last-known-position search, hysteresis, rain/wind modifiers, speed ordering.

#### E1b. Per-creature chase profiles (`ENEMY_PROFILES` in `enemy_roster.js`)
Each kind declares: senses, pursuit speed, give-up rule, what it is attached to, what stops it. Decided so far:
- **Glowbub: light-bound.** Always drawn to and fixated on the biggest nearby light source (lamps, beacons). If it notices you it chases, but if the chase pulls it into a place with **no usable light source** it stays stuck to you: it loses its anchor, cannot return to the lamp and keeps following you through the dark. Counterplay: lead it back to a big light (it re-anchors and lets go), keep your own lamp fed, never run into the dark with it behind you. Needs a "light source" query (`LT` lamps by intensity and radius, and `ENV` night) and a re-anchor check.
- **Noire: shadow-bound.** Gives up when lit (existing rule) or in daylight. Keep.
- **Skoth: stalker.** Freezes when faced, follows by sound/sight, searches the last known spot ~8 s then goes home.
- **Jawie: sound hunter.** Ignores sight, follows noise, small groups, decoy lures them.
- **White: edge-of-light.** Waits at the light's edge, advances when the light fails.
- **Disabled blind: hears only. Deaf: sees only. Crippled: slow, tireless.**
- **Bloater: loud, slow, calls others** (existing).
- New creatures add a profile; the shared senses/memory code (E1) is what they are built from.

#### E2. Roster -> maps (matches the story doc; `src/station/enemy_roster.js`)
| Creature(s) | Role | Where (story map) | Notes |
|---|---|---|---|
| Skoth | stalker, stops when faced | Silvan (M2) and station perimeter at night | keep existing AI, add memory |
| Infected (think/talk/trick/build/see/glitch) | look friendly; tells = eyeshine, whisper, scar; turn only if crowded | Town below (M3), survivors at camps; a few as non-hostile NPC-like sightings elsewhere | 6 variants = 6 tell combinations; `glitch` for Obsedia/static events |
| Glowbub | lamp-fixated, drifts to dark if the lamp dips | Signal House (M4) and city (exists) | |
| White | stands at light edges, advances in darkness | M4 + night map 0 outskirts | `run` sheet exists |
| Jawie | hunts by sound in small groups | City (M5) | 3 attack anims; decoy counterplay |
| Noire | follows indoors, never in daylight | City + night approaches | exists |
| Bloater | scream calls others | City (exists) | |
| Oldbones | rare heavy, slow, huge reach | **a different (future) map, decided by Siharu**. Keep the sprite set and profile ready, do not spawn it on maps 0-6 now | needs a tell and an escape; not a health-bar fight |
| Disabled blind / deaf / crippled | each trivially defeats one sense: blind hunts by sound only, deaf by sight only, crippled slow runner | teaches stealth rules; map 0 outskirts, Silvan | great for tutorialising hearing vs sight |
| Aquatic | **sighting only**: near the ocean the player sees it slide under the water. It never attacks. The player reports it to WNCORE, who reply that another drifter reported the same | **the city seafront (map 2 low sea view): the only sea scene in the game today**; story M7 The Shore later | scripted event: ripple, a glimpse, it submerges; logbook sighting + a WNCORE radio reply line (coordinate with story agent/`story/content.js`) |
| Ghuul specimen B (+Obsedia) | **scripted sighting or presence only, no chase, no health bar** | camps (M6), north (M8), black rain | idle only; static + companion freeze; never a roaming enemy |

#### E3. Population by descriptor (`src/station/enemy_spawns.js`)
`MAP_ENEMIES[mapId] = [ { kind, count, zones:[...], patrol, timeOfDay:'night'|'any', weather:[...], minDist, packs, tell } ]`, same idea as `MAP_ENV`. A new map gets enemies by adding entries.
- Replace the hard-coded city list with the descriptor; keep the 7 existing actors exactly (regression test: same ids and positions).
- Lazy-load sheets per map and per kind (today all 4 load on city entry). Max active actors ~12 per map, others sleep out of range.
- Gating by `ENV`: night spawns more, rain and black rain spawn more and mask footsteps, daytime keeps only day-safe creatures (Noire never in daylight), no spawns inside rooms except the doc's "follows indoors".
- **Map 0 (station)**: **the base is a safe zone with no enemies** (Siharu: it sits high in the mountains). Hard rule: no spawn, patrol, chase or search path may enter the compound boundary; encode as a `safeZones` polygon in `MAP_ENEMIES[0]` and test it (nothing spawns inside, chases stop at the edge). Outside the boundary, populate the surroundings with mountain-appropriate threats and keep the count modest: the checkpoint road, tree line and the approaches to the ruined building and depot. Suggested: 2 Skoth patrols, 1-2 disabled wanderers (crippled/blind, teaching the hearing rule), a White at the far lamps' light edge at night, rare Infected survivor sighting near the road at night; daytime stays calm, dusk/night/rain heavier. Companions react 2 s early (existing brain hooks). Ask Siharu if the outskirts feel too crowded after a playtest.
- Silvan/other maps: populate per the roster table, number kept low, atmosphere over action.

#### E4. Atmosphere hooks (uses the ENV system)
- Weather/wind/rain feed senses and footstep masking; thunder flash reveals silhouettes for a frame; lamp-dip events for Glowbubs; Obsedia black rain changes Ghuul hair variant and Skoth behaviour.
- Audio: each creature gets a tell sound (rustle for Skoth, clicks for Jawie, static for Ghuul); coordinate with agent 4's audio bus.

### 4. Gates
- `tests/enemies.test.mjs` extended (memory, hysteresis, speeds, roster, spawn descriptor); unit suite and `tools/smoke.mjs` pass; enemy sheet load log shows only the kinds a map needs.
- Playtest script: `?enemies=...` debug-free URL param is not allowed in shipped code; instead add a `tools/enemy_probe.mjs` like the companion probe that spawns, chases and records state transitions.
- Screenshots: each new creature on its map in game lighting, a chase sequence frame, and the search pose.
- Report: which creatures are now used (target: all 22 sets except Ghuul as scripted sighting), and counts per map.

### 5. Decisions (Siharu, 2026-12-16)
1. Map 0: **the base stays safe, no enemies in it** (mountain base). Threats only outside the compound (assumption: outskirts allowed, few; confirm after playtest).
2. Chase difficulty depends on the creature. Glowbub sticks to big light sources; lure it into a place with no light and it stays stuck to you.
3. Oldbones is for a different map later.
4. Aquatic: seen only submerging near the ocean; reported to WNCORE, who answer that another drifter said the same.

### 6. Still open
- Which future map gets Oldbones, and which sea view hosts the Aquatic sighting (story doc says M7 The Shore; the current seafront/overlook may stand in).
- Exact outskirts count on map 0 after first playtest.


---

# PART 4 — AGENT_PROMPTS_ATMOSPHERE.md

## Agent prompts — atmosphere system (paste one per agent)

Master plan: `ATMOSPHERE_PLAN.md` (read sections 3, 4, 5 first). Agent 0 lands first; 1-9 run in parallel. Each agent works on its own branch from `integration/wave2-merge`:

| # | Branch |
|---|---|
| 0 | `feature/env-foundation` |
| 1 | `feature/env-sky` |
| 2 | `feature/env-light` |
| 3 | `feature/env-storm-fx` |
| 4 | `feature/env-audio` |
| 5 | `feature/env-interior-mood` |
| 6 | `feature/env-exposure` |
| 7 | `feature/repo-cleanup` |
| 8 | `feature/env-map-chart` |
| 9 | `feature/env-enemies` |

### Shared preamble (put at the top of every prompt)
```
You are working on "A Different Sky" (repo Siharu/cygnus-project), Three.js r128, plain ES modules, no build step, no new dependencies. Siharu is a solo dev: terse, wants action, honest limits, screenshots for visual work. Read AGENTS.md, ATMOSPHERE_PLAN.md (sections 3, 4, 5), docs/LIGHTING_HANDOVER.md first.
Branch from integration/wave2-merge into your own branch (name below). Never push to main. Do not delete GLB assets. Companions stay SpriteV2 by default.
Rules: own your files; in other people's files make only one-line hooks. main.js is shared: put logic in src/env/*.js. Never touch fixStencilMask() or shadow-material stencil settings. No new lighting system: connect the existing one to ENV. Add no debug hooks to shipped code. Keep SAVE_VERSION alone unless you are agent 6.
Contract: read ENV and MAP_ENV exactly as written in ATMOSPHERE_PLAN.md section 3 (agent 0 freezes it in docs/ENV_CONTRACT.md). If it is not merged yet, code against a local stub with the same field names and rebase later. Need a new field? Add it as optional with a default and say so in your report.
Before saying done: rebase on integration/wave2-merge; run `for f in tests/*.test.mjs; do node --test $f; done` and `node tools/smoke.mjs` (17/18 is the known baseline: favicon 404); load the game and check the console for errors and missing asset requests; take screenshots for anything visual. Report: design or root cause, files changed, tests, screenshots, limits.
```

### Agent 0 — FOUNDATION (`feature/env-foundation`)
```
Goal: create the shared environment contract with ZERO behaviour change, so the other agents can wire into it.
Decision from Siharu: the moon phase cycle is now 16 in-game days; change computeMoonPhase (day_night.js) and update tests/day_night.test.mjs, keeping the current phase on the current day so nothing jumps.
Do:
1. src/env/env.js: ENV object and updateEnv(dt, t, ctx) that fills it each frame from the existing TOD (day_night.js), WX (weather.js), the player position and the map. Fields exactly as ATMOSPHERE_PLAN.md 3.1. Exposure/interior fields start as simple values (outdoors=1 outside, 0 inside) for agents 5 and 6 to refine.
2. src/env/maps_env.js: MAP_ENV for maps 0-6 as in 3.2. Fill skyYaw, camera, biome, debris, interiors (roofKind per building: tin/wood/concrete/glass, best guess from the art), roofZones and windShelter can start empty with a TODO list.
3. One-line hook in main.js calling updateEnv.
4. docs/ENV_CONTRACT.md (the frozen field list with units), docs/NEW_MAP.md (the 4-step checklist), tools/env_check.mjs (headless: for a map, hours 6/12/18/21/0/3 x weathers clear/cloudy/rain/storm, prints sun/moon/shadow direction and fails if they disagree).
5. tests/env_maps.test.mjs: every map has a complete descriptor; ENV direction vectors are unit length; sun/moon/key agree with TOD.
Done when: behaviour is identical (compare screenshots maps 0, 3, 4 before/after), tests and smoke pass. Land this fast and tell Siharu so the others can rebase.
```

### Agent 1 — SKY (`feature/env-sky`)
```
Goal: sun and moon sit in the sky BEHIND real, smeared, gassy clouds, with phases, per Siharu's reference images (moon behind cloud: thin cloud shows the disc, medium gives a cloud-shaped smear, thick gives only a glow; sunset with orange cloud undersides, teal above).
Do:
1. FIRST build tools/sky_proto.html (standalone, r128): sky dome, moon with phase, cloud density field, moon behind cloud, sunset gradient. Show Siharu screenshots next to the references. Wait for his OK before touching the game.
2. src/env/cloud_field.js: density(u,v,t) layered, wind-advected, domain-warped, banded + dithered so it fits HD-2D. A JS copy and a GLSL copy with a test proving they agree. Coverage comes from ENV.cloud.coverage (WX.cloud). Expose it as ENV.cloud.density for the light and storm agents.
3. Sky shader (city_sea.js): sample the density along the view ray through the disc; transmittance drives disc visibility, glow spread, silver-blue rim; orange undersides at low sun; horizon glow; stars fade by cloud; ENV.sky.yaw per map. Keep the existing phase terminator and earthshine.
Do not edit shafts or shadows (agent 2). Acceptance: moon pixel within 1 px of the moonDir projection, screenshots at hours 20/22/0/3 and sunset x clear/cloudy/overcast/mist on maps 0, 3, 4, 5, and a perf note (ms).
```

### Agent 2 — LIGHT (`feature/env-light`)
```
Goal: one key light (ENV.key) drives the directional light, sprite shadow angle, cloud shadows and shafts on ALL maps, including iso maps 0-2 which use a separate path today.
Do:
1. Route lighting through ENV.key; remove per-map special cases where the result is identical.
2. Shafts: only where bright sky borders dense cloud along the key direction (sample ENV.cloud.density; until agent 1 lands use the existing WX.cloud gate). Keep shaftAim() in atmos_fx.js; add the iso/ortho variant (light direction in screen space).
3. Verify cloud shadows on maps 3-6 (NEXT_PLAN may be stale: main.js already has pu.uPer) and make them move with ENV.wind and the same cloud field. Moon shadows on maps 3-6; sun/moon handover with no pop.
4. Extend tests/shaft_aim.test.mjs. Measure map 5 (move the camera until the moon is in frame).
Acceptance: sun disc, shadow direction and shaft direction agree on every map (tools/env_check.mjs from agent 0); no shafts in clear sky; before/after screenshots maps 0, 3, 4, 5 at golden hour, night.
```

### Agent 3 — WIND & STORM FX (`feature/env-storm-fx`)
```
Goal: a storm FEELS like a storm: visible wind through trees, leaves and debris flying everywhere.
Do:
1. One wind (ENV.wind) for foliage, grass, rain slant, particles. Gust fronts that travel across the map as a wave so you see them cross the trees before they hit the player.
2. Storm debris by biome (MAP_ENV.debris): leaves, grass blades, petals, paper, twigs; tumbling, camera-facing sprites with streaking, density and speed scale with storm; swirl near trees; spray off puddles; none indoors; reduced in lee zones (MAP_ENV.windShelter). Extend the existing windborne pool in weather.js, do not add a second system.
3. Stronger tree/grass bend in wind.js driven by gust; tiny camera shake only on the strongest gusts.
4. Rainbow (low sun opposite thinning rain), valley mist for the mist state, lightning that lights the cloud from inside (reads ENV.cloud.density once agent 1 lands).
Do not touch audio (agent 4). Acceptance: storm screenshots/short clips on maps 0, 1, 4, 6; debris pool <= 1200 instances; frame-time note; quality tier 0 drops to 30% particles.
```

### Agent 4 — AUDIO (`feature/env-audio`)
```
Goal: you hear the weather everywhere, correctly muffled by where you are.
Do:
1. Replace the single indoor setting in weather.js (rain gain x.22, hiss lowpass 700 Hz) with a per-room model from MAP_ENV.interiors[].roofKind: tin = loud drumming, wood = soft, concrete = dull, glass = bright. Add distance to windows/door and ENV.interior.openness: an open door crossfades toward outdoor sound over ~0.8 s, no clicks.
2. Thunder low-passed by walls and delayed by lightning distance; wind moaning through gaps; creaks; drips and leaks (interiors[].leaks) after rain; wind rattling loose panels in storms.
3. Outdoor beds by biome and surface: rain on leaves vs road vs water vs metal roof, wind in trees vs open field vs city; muffled and reduced under MAP_ENV.roofZones (use ENV.exposure.roofed).
4. Master mix ducking so radio/music/story audio stays clear. Create audio nodes once; no per-frame allocation.
Do not change visuals. Acceptance: extend tests/sfx.test.mjs; add tools/audio_levels.mjs printing gain and filter values for outdoors, under canopy, doorway, inside the tin-roof depot, inside a concrete room; no clicks on enter/exit.
```

### Agent 5 — INTERIOR MOOD (`feature/env-interior-mood`)
```
Goal: rooms react to what is happening outside, so interiors feel connected to the weather and time.
Do:
1. Window light per window (MAP_ENV.interiors[].windows): colour and intensity from ENV.key, cloud and time. Warm low sun beams across the floor, cold blue night, flat grey in rain, moving cloud shadows, lightning flash through windows, rain streaks on glass. If a room has no window art, add a simple light card or decal and flag it as an art note.
2. Room mood: lamps flicker in storms, dust motes in sun beams, dim damp feel in rain; colour grade follows weather but stays readable.
3. Doorway: nearing an open door blends in outdoor light and weather (shares ENV.interior.openness with agent 4).
Do not add lights beyond the existing light budget. Acceptance: all 10 interiors screenshot at noon / sunset / night x clear / rain / storm; windows filled in for every room in maps_env.js; frame-time note.
```

### Agent 6 — EXPOSURE (`feature/env-exposure`)
```
Goal: the drifter feels the weather. Stay out in rain and cold and you get a warning to find shelter, or you catch a cold.
Do:
1. vitals.js: add warmth and wetness (0..1) as pure, tested functions next to food/water. Rain + roofless + wind chill + night raise wetness and lower warmth; shelter (indoors, MAP_ENV.roofZones, lee) dries and warms slowly. Read ENV.exposure; implement src/env/exposure.js to compute it at the player each frame (outdoors, roofed, wetFall, windChill, sky).
2. Escalation: one warning per dip, like the food/water warnings, in-world wording ("It's getting cold. Find shelter or you'll catch a cold.") via logbook/HUD line; then shivering (slight bob, cold-breath cue), then a cold status (sneezes, mild sprint/stamina penalty). Cure by resting indoors. Never instant death. Atmospheric nudge, not punishment. All constants at the top of vitals.js.
3. Small HUD status icons using the existing HUD style (docs/HUD_NOTES.md); do not redesign the HUD.
4. Bump SAVE_VERSION with a migration so old saves load (you are the only agent allowed to).
Acceptance: tests in tests/vitals.test.mjs (drain, recover, thresholds, one warning per dip, save/load migration); with ?weather=storm standing outside gives the warning within a few minutes; indoors recovers; screenshots of the warning and icons.
```

### Agent 8 — MAP CHART (`feature/env-map-chart`)
```
Goal: rework the field chart Siharu opens with M (story/map3d.js, chart_model.js, chart CSS in story.css). It is cluttered and needs a real render + post-processing pass that follows the live day/night cycle.
Do:
1. FIRST screenshot the chart as it is, at 3 zoom levels (set flag OP-07 done and give the player the map item), and list what is cluttered. Show Siharu.
2. Declutter: progressive disclosure by zoom and importance, label collision pass (zero overlaps at default zoom), one compact legend, collapsible info panel, clear hierarchy (you, pins, verified places first). Do not change the knowledge-fog or unlock logic (story tests must pass unchanged).
3. Render + post: relief shaded by the real key light (ENV.key: sun by day, moon by night); cloud shadows drifting across it from the same cloud field; weather overlay from ENV.wx; grade by time of day (day warm paper/ink, dusk amber, night cold blue with moonlight and cheap bloom on lamps/beacons); grain and vignette scale with light. Extend the existing grade at map3d.js ~l.274, do not rewrite it.
4. Moon phase: icon on the chart and next to the HUD clock (one-line hook), and a "next full moon" logbook line (you own it; agent 6 owns the cold text). Phase cycle is 16 days.
Quality tier 0 drops bloom and grain. Acceptance: before/after screenshots hours 6/12/18/21/0/3 x clear/rain/storm x 3 zooms, redraw cost note, tests pass.
```

### Agent 7 — CLEANUP (`feature/repo-cleanup`)
```
Goal: do CLEANUP_PLAN.md phases C0-C2 now, C1 loader edits last.
Do:
1. tools/unused_assets.py: Playwright network log across all 7 maps and modes (default, ?glb, ?sprites, ?v1) with story flags OP-02, OP-05, OP-06 set; write tools/asset_manifest.txt; list files never requested and never named in source.
2. Dedupe the byte-identical copies (about 26 MB): choose canonical paths and change loader paths only after agents 1-6 merged (otherwise conflicts); until then only prepare the list.
3. Move confirmed-unused files to _to_delete/ (one reversible commit). Never delete anything, never delete GLBs, never touch src/ except loader paths, never rewrite git history.
Acceptance: tests and smoke unchanged, no new 404s, a short report with sizes before/after and the open questions from CLEANUP_PLAN.md section 4.
```

### Agent 9 — ENEMIES (`feature/env-enemies`)
```
Goal: more enemies, enemies that don't give up, and every creature sprite set used. Read ENEMY_PLAN.md fully (findings + work E1-E4) and A_DIFFERENT_SKY_STORY_v0.3.md section 17 (enemy table, senses, fairness, memory).
Do: E1 shared senses and memory (alert ladder, hysteresis, last-known-position search ~8 s, rain/wind masking, speeds tuned against the player's walk 4.6 / run 9.4), unit-tested. E2 roster -> maps. E3 MAP_ENEMIES descriptor replacing the hard-coded city list (keep the 7 existing actors identical, regression test), lazy-load sheets per map, cap ~12 active. Map 0: threats OUTSIDE the compound only (compound stays a safe base), dusk/night/rain heavier. Ghuul = scripted sighting/presence only, never a chase. Siharu's decisions: the map 0 compound is a SAFE ZONE with no enemies (safeZones polygon, tested); chase behaviour is per-creature (ENEMY_PLAN E1b), Glowbub is light-bound and stays stuck to you if the chase pulls it where no big light source exists; Oldbones waits for a future map (keep sheet, do not spawn on maps 0-6); Aquatic is a sighting only near the ocean (submerges, never attacks), reported to WNCORE who reply another drifter said the same. E4 weather/audio hooks via ENV.
Rules from the plan apply. Do not delete or move any file in assets/enemies/. Acceptance in ENEMY_PLAN.md section 4.
```


---

# 10. Final verification and merge procedure
1. After each agent: rebase on `integration/wave2-merge`, unit tests, smoke, `tools/env_check.mjs`, console clean, no new 404s.
2. Merge into a throwaway integration branch in the order in section 1, resolving conflicts by hand (likely spots: `main.js`, `weather.js`, `vitals.js`, SAVE_VERSION).
3. Screenshot matrix: maps 0, 3, 4, 5 and the city seafront at 18:21, 22:00, 03:00, sunset x clear/cloudy/rain/storm; all 10 interiors x noon/sunset/night x clear/rain/storm; chart x 3 zooms x 6 hours.
4. Frame-time check on Siharu's own device (the sandbox is software-rendered).
5. Siharu reviews the whole branch before any `main` merge. Update `CHANGELOG.md`, `AGENTS.md` (SpriteV2 default, new `src/env/` system, safe base rule) and `docs/` when done.
