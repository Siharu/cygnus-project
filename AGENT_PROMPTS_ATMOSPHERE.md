# Agent prompts — atmosphere system (paste one per agent)

> **Status note — 2026-12-17, source `0a17c45`:** Archived initial worker prompts. Do not paste these as current assignments. Follow AGENTS.md and PROGRESS_STATUS.md on feature/env-bundle; the original worker branches and snapshots are integrated. Codex is quota-paused; Gemini Antigravity is active on HUD and related work.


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

## Shared preamble (put at the top of every prompt)
```
You are working on "A Different Sky" (repo Siharu/cygnus-project), Three.js r128, plain ES modules, no build step, no new dependencies. Siharu is a solo dev: terse, wants action, honest limits, screenshots for visual work. Read AGENTS.md, ATMOSPHERE_PLAN.md (sections 3, 4, 5), docs/LIGHTING_HANDOVER.md first.
Branch from integration/wave2-merge into your own branch (name below). Never push to main. Do not delete GLB assets. Companions stay SpriteV2 by default.
Rules: own your files; in other people's files make only one-line hooks. main.js is shared: put logic in src/env/*.js. Never touch fixStencilMask() or shadow-material stencil settings. No new lighting system: connect the existing one to ENV. Add no debug hooks to shipped code. Keep SAVE_VERSION alone unless you are agent 6.
Contract: read ENV and MAP_ENV exactly as written in ATMOSPHERE_PLAN.md section 3 (agent 0 freezes it in docs/ENV_CONTRACT.md). If it is not merged yet, code against a local stub with the same field names and rebase later. Need a new field? Add it as optional with a default and say so in your report.
Before saying done: rebase on integration/wave2-merge; run `for f in tests/*.test.mjs; do node --test $f; done` and `node tools/smoke.mjs` (17/18 is the known baseline: favicon 404); load the game and check the console for errors and missing asset requests; take screenshots for anything visual. Report: design or root cause, files changed, tests, screenshots, limits.
```

## Agent 0 — FOUNDATION (`feature/env-foundation`)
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

## Agent 1 — SKY (`feature/env-sky`)
```
Goal: sun and moon sit in the sky BEHIND real, smeared, gassy clouds, with phases, per Siharu's reference images (moon behind cloud: thin cloud shows the disc, medium gives a cloud-shaped smear, thick gives only a glow; sunset with orange cloud undersides, teal above).
Do:
1. FIRST build tools/sky_proto.html (standalone, r128): sky dome, moon with phase, cloud density field, moon behind cloud, sunset gradient. Show Siharu screenshots next to the references. Wait for his OK before touching the game.
2. src/env/cloud_field.js: density(u,v,t) layered, wind-advected, domain-warped, banded + dithered so it fits HD-2D. A JS copy and a GLSL copy with a test proving they agree. Coverage comes from ENV.cloud.coverage (WX.cloud). Expose it as ENV.cloud.density for the light and storm agents.
3. Sky shader (city_sea.js): sample the density along the view ray through the disc; transmittance drives disc visibility, glow spread, silver-blue rim; orange undersides at low sun; horizon glow; stars fade by cloud; ENV.sky.yaw per map. Keep the existing phase terminator and earthshine.
Do not edit shafts or shadows (agent 2). Acceptance: moon pixel within 1 px of the moonDir projection, screenshots at hours 20/22/0/3 and sunset x clear/cloudy/overcast/mist on maps 0, 3, 4, 5, and a perf note (ms).
```

## Agent 2 — LIGHT (`feature/env-light`)
```
Goal: one key light (ENV.key) drives the directional light, sprite shadow angle, cloud shadows and shafts on ALL maps, including iso maps 0-2 which use a separate path today.
Do:
1. Route lighting through ENV.key; remove per-map special cases where the result is identical.
2. Shafts: only where bright sky borders dense cloud along the key direction (sample ENV.cloud.density; until agent 1 lands use the existing WX.cloud gate). Keep shaftAim() in atmos_fx.js; add the iso/ortho variant (light direction in screen space).
3. Verify cloud shadows on maps 3-6 (NEXT_PLAN may be stale: main.js already has pu.uPer) and make them move with ENV.wind and the same cloud field. Moon shadows on maps 3-6; sun/moon handover with no pop.
4. Extend tests/shaft_aim.test.mjs. Measure map 5 (move the camera until the moon is in frame).
Acceptance: sun disc, shadow direction and shaft direction agree on every map (tools/env_check.mjs from agent 0); no shafts in clear sky; before/after screenshots maps 0, 3, 4, 5 at golden hour, night.
```

## Agent 3 — WIND & STORM FX (`feature/env-storm-fx`)
```
Goal: a storm FEELS like a storm: visible wind through trees, leaves and debris flying everywhere.
Do:
1. One wind (ENV.wind) for foliage, grass, rain slant, particles. Gust fronts that travel across the map as a wave so you see them cross the trees before they hit the player.
2. Storm debris by biome (MAP_ENV.debris): leaves, grass blades, petals, paper, twigs; tumbling, camera-facing sprites with streaking, density and speed scale with storm; swirl near trees; spray off puddles; none indoors; reduced in lee zones (MAP_ENV.windShelter). Extend the existing windborne pool in weather.js, do not add a second system.
3. Stronger tree/grass bend in wind.js driven by gust; tiny camera shake only on the strongest gusts.
4. Rainbow (low sun opposite thinning rain), valley mist for the mist state, lightning that lights the cloud from inside (reads ENV.cloud.density once agent 1 lands).
Do not touch audio (agent 4). Acceptance: storm screenshots/short clips on maps 0, 1, 4, 6; debris pool <= 1200 instances; frame-time note; quality tier 0 drops to 30% particles.
```

## Agent 4 — AUDIO (`feature/env-audio`)
```
Goal: you hear the weather everywhere, correctly muffled by where you are.
Do:
1. Replace the single indoor setting in weather.js (rain gain x.22, hiss lowpass 700 Hz) with a per-room model from MAP_ENV.interiors[].roofKind: tin = loud drumming, wood = soft, concrete = dull, glass = bright. Add distance to windows/door and ENV.interior.openness: an open door crossfades toward outdoor sound over ~0.8 s, no clicks.
2. Thunder low-passed by walls and delayed by lightning distance; wind moaning through gaps; creaks; drips and leaks (interiors[].leaks) after rain; wind rattling loose panels in storms.
3. Outdoor beds by biome and surface: rain on leaves vs road vs water vs metal roof, wind in trees vs open field vs city; muffled and reduced under MAP_ENV.roofZones (use ENV.exposure.roofed).
4. Master mix ducking so radio/music/story audio stays clear. Create audio nodes once; no per-frame allocation.
Do not change visuals. Acceptance: extend tests/sfx.test.mjs; add tools/audio_levels.mjs printing gain and filter values for outdoors, under canopy, doorway, inside the tin-roof depot, inside a concrete room; no clicks on enter/exit.
```

## Agent 5 — INTERIOR MOOD (`feature/env-interior-mood`)
```
Goal: rooms react to what is happening outside, so interiors feel connected to the weather and time.
Do:
1. Window light per window (MAP_ENV.interiors[].windows): colour and intensity from ENV.key, cloud and time. Warm low sun beams across the floor, cold blue night, flat grey in rain, moving cloud shadows, lightning flash through windows, rain streaks on glass. If a room has no window art, add a simple light card or decal and flag it as an art note.
2. Room mood: lamps flicker in storms, dust motes in sun beams, dim damp feel in rain; colour grade follows weather but stays readable.
3. Doorway: nearing an open door blends in outdoor light and weather (shares ENV.interior.openness with agent 4).
Do not add lights beyond the existing light budget. Acceptance: all 10 interiors screenshot at noon / sunset / night x clear / rain / storm; windows filled in for every room in maps_env.js; frame-time note.
```

## Agent 6 — EXPOSURE (`feature/env-exposure`)
```
Goal: the drifter feels the weather. Stay out in rain and cold and you get a warning to find shelter, or you catch a cold.
Do:
1. vitals.js: add warmth and wetness (0..1) as pure, tested functions next to food/water. Rain + roofless + wind chill + night raise wetness and lower warmth; shelter (indoors, MAP_ENV.roofZones, lee) dries and warms slowly. Read ENV.exposure; implement src/env/exposure.js to compute it at the player each frame (outdoors, roofed, wetFall, windChill, sky).
2. Escalation: one warning per dip, like the food/water warnings, in-world wording ("It's getting cold. Find shelter or you'll catch a cold.") via logbook/HUD line; then shivering (slight bob, cold-breath cue), then a cold status (sneezes, mild sprint/stamina penalty). Cure by resting indoors. Never instant death. Atmospheric nudge, not punishment. All constants at the top of vitals.js.
3. Small HUD status icons using the existing HUD style (docs/HUD_NOTES.md); do not redesign the HUD.
4. Bump SAVE_VERSION with a migration so old saves load (you are the only agent allowed to).
Acceptance: tests in tests/vitals.test.mjs (drain, recover, thresholds, one warning per dip, save/load migration); with ?weather=storm standing outside gives the warning within a few minutes; indoors recovers; screenshots of the warning and icons.
```

## Agent 8 — MAP CHART (`feature/env-map-chart`)
```
Goal: rework the field chart Siharu opens with M (story/map3d.js, chart_model.js, chart CSS in story.css). It is cluttered and needs a real render + post-processing pass that follows the live day/night cycle.
Do:
1. FIRST screenshot the chart as it is, at 3 zoom levels (set flag OP-07 done and give the player the map item), and list what is cluttered. Show Siharu.
2. Declutter: progressive disclosure by zoom and importance, label collision pass (zero overlaps at default zoom), one compact legend, collapsible info panel, clear hierarchy (you, pins, verified places first). Do not change the knowledge-fog or unlock logic (story tests must pass unchanged).
3. Render + post: relief shaded by the real key light (ENV.key: sun by day, moon by night); cloud shadows drifting across it from the same cloud field; weather overlay from ENV.wx; grade by time of day (day warm paper/ink, dusk amber, night cold blue with moonlight and cheap bloom on lamps/beacons); grain and vignette scale with light. Extend the existing grade at map3d.js ~l.274, do not rewrite it.
4. Moon phase: icon on the chart and next to the HUD clock (one-line hook), and a "next full moon" logbook line (you own it; agent 6 owns the cold text). Phase cycle is 16 days.
Quality tier 0 drops bloom and grain. Acceptance: before/after screenshots hours 6/12/18/21/0/3 x clear/rain/storm x 3 zooms, redraw cost note, tests pass.
```

## Agent 7 — CLEANUP (`feature/repo-cleanup`)
```
Goal: do CLEANUP_PLAN.md phases C0-C2 now, C1 loader edits last.
Do:
1. tools/unused_assets.py: Playwright network log across all 7 maps and modes (default, ?glb, ?sprites, ?v1) with story flags OP-02, OP-05, OP-06 set; write tools/asset_manifest.txt; list files never requested and never named in source.
2. Dedupe the byte-identical copies (about 26 MB): choose canonical paths and change loader paths only after agents 1-6 merged (otherwise conflicts); until then only prepare the list.
3. Move confirmed-unused files to _to_delete/ (one reversible commit). Never delete anything, never delete GLBs, never touch src/ except loader paths, never rewrite git history.
Acceptance: tests and smoke unchanged, no new 404s, a short report with sizes before/after and the open questions from CLEANUP_PLAN.md section 4.
```

## Agent 9 — ENEMIES (`feature/env-enemies`)
```
Goal: more enemies, enemies that don't give up, and every creature sprite set used. Read ENEMY_PLAN.md fully (findings + work E1-E4) and A_DIFFERENT_SKY_STORY_v0.3.md section 17 (enemy table, senses, fairness, memory).
Do: E1 shared senses and memory (alert ladder, hysteresis, last-known-position search ~8 s, rain/wind masking, speeds tuned against the player's walk 4.6 / run 9.4), unit-tested. E2 roster -> maps. E3 MAP_ENEMIES descriptor replacing the hard-coded city list (keep the 7 existing actors identical, regression test), lazy-load sheets per map, cap ~12 active. Map 0: threats OUTSIDE the compound only (compound stays a safe base), dusk/night/rain heavier. Ghuul = scripted sighting/presence only, never a chase. Siharu's decisions: the map 0 compound is a SAFE ZONE with no enemies (safeZones polygon, tested); chase behaviour is per-creature (ENEMY_PLAN E1b), Glowbub is light-bound and stays stuck to you if the chase pulls it where no big light source exists; Oldbones waits for a future map (keep sheet, do not spawn on maps 0-6); Aquatic is a sighting only near the ocean (submerges, never attacks), reported to WNCORE who reply another drifter said the same. E4 weather/audio hooks via ENV.
Rules from the plan apply. Do not delete or move any file in assets/enemies/. Acceptance in ENEMY_PLAN.md section 4.
```
