# Current handoff — feature/env-bundle

Continue from the tip of `feature/env-bundle`, not the historical snapshot branches. `AGENTS.md` has fetch instructions and the **two-lane AI work split**. The initial integration merge ended at `18952c3` + wiring at `6f80060`. This is a review branch. Do not merge to `main`.

## Environment 2.0 — start here

- Shared leaf litter implemented with one instanced pool, gust shedding, wet sticking, dry footsteps, obstacle catches and Silvan river drift. Canopy thinning is transient and visible only on sway sprites. Storm screenshots for seven maps in /workspace/shade/leaf*.png. Unit suite run, env_check in progress in /workspace/shade/env-leaf.log. Next verify long storms and hardware cost.

- E04 cloud shadow receivers. The post pass reconstructs visible world positions from WebGL2 depth and projects along the current sun or moon direction. Clear depth and WebGL1 use the plane fallback. Transparent effects inherit the surface behind them. This change covers cloud shade only. Existing flat object shadows and stencil behavior are unchanged. Verified 238 unit tests, 336 environment checks and fixed-frame comparisons at Silvan WNC-01B. Check mobile GPU cost on hardware.

- E04 follow-up on feature/env-bundle. Shared low sun shading reduces gold fill and bloom under shelter. Ground grain follows sun direction in wet.js. Passing clouds cool bright paths via the existing ground projection in light.js. This estimates shade on a plane and uses local exposure and biome canopy for shelter. Verified 237 unit tests and 336 environment checks across seven maps. Visual review at Silvan WNC-01B in /workspace/shade with staged cloud offsets. Next check open terrain and hardware frame time.

- E04 first daylight pass at `6de75e2` (236 unit and 336 environment checks passed) reduces stacked gold bloom and center boost under high sun. Direct and ambient light respond differently to biome canopy. This is a broad adjustment, not per-tree occlusion. Reviewed clear 14:00, cloudy noon and clear 18:30 at WNC-01B. Local comparisons in `/workspace/noon`. Check other open sites on hardware before increasing exposure.

- Read [the implementation log](ENVIRONMENT_2.0.md#implementation-log). E01 added the profile resolver, site sampler and registry-driven map IDs in `16e574e`. All 224 unit tests passed including five new tests. No gameplay or save changes.
- E02 uses `node tools/env_benchmark.mjs --shots /tmp/env2-base` with a local game server on port 3000. Run browser jobs serially. The tool records seven shots for six scenes. Use the corrected runner, since the first draft reset wetness when clearing the Meadow storm.
- E02 replay passed for seven captures at seed 314, 640×360. Rain stopped with 0.9987 global wetness in the Meadow. Observed software draw calls ranged from 48 in clearing to 713 in the city. Local evidence in /workspace/env2-final. Hardware cost is unmeasured.
- E03 · `b7e2f1d` tracks local surface film and saturation during a session. Read the Environment 2.0 implementation log before extending it. The new shared mask is built on travel from the registry. Keep `sampleSite` as the raw weather query and `moisture.sample` for local water. The 234 unit tests include 30/60 FPS equivalence, full and partial shelter, revisit, pause, drainage and texture reuse.
- E03 verification passed 336 environment checks and the seven-capture route. A separate staged Meadow walk at 08:00 showed film 0.955 and saturation 0.842 after clearing, then 0.011 and 0.288 after advancing moisture another 450 s. Movement confirmed. See /workspace/rain/recovery.jpg and /workspace/rain/route/results.json. Software Chromium only.
- E04 next. Check moving shadows, wet grass highlights and fog near object silhouettes on hardware. Remaining work includes depth-aware occlusion, per-material water response, actual runoff and long-term persistence. Keep existing indoor grading.
- Interior decision `2b2285b` supersedes the earlier lens notes below. Keep the subtler room lighting, with Drifter tint matching the room sprites.

## Lane A — Game-wide atmosphere (332814f, e57b7f5, cd25617, 574a4a3)

- The reference-driven focus pass reuses the existing 25 colour and halo samples. Soft edges, warm highlights, blue night fill and a sharp play area apply to all game cameras. This approximates focus by screen height. It does not measure geometry depth. The final highlight curve preserves ratios to avoid clipping the sunset.
- Final shader passed 219 unit tests and 336 environment checks. After highlight compression, reviewed the station at midnight, misty Silvan and Meadow, Overlook sunset and night, and dusk relay0, cottage and ruin. See `/workspace/lens/scenes.jpg` and `/workspace/lens/interiors.jpg` in this workspace.
- The complete indoor matrix produced 90/90 scenes before the focus revision. Subsequent screenshots are in `/workspace/lens`. Review on hardware, including at mobile aspect ratios. Lane B's independent progression changes were merged from 6db4b45.

- Siharu clarified the visual direction applies to the entire game and future maps. The shared post pass handles orthographic and perspective outdoor cameras, rooms and the rope. `outdoorDarkness` uses weather and daylight, replacing hardcoded map tests. Cloud drift anchors moving haze to a projected ground plane. Screen-space shafts follow the key. Rooms suppress exterior effects while retaining local window, door and lamp lighting.
- `tools/env_check.mjs` discovers the map registry and includes mist, drizzle and black rain. The near layer approximates distance and can cross foreground silhouettes. The Overlook's actual basin height and vegetation still live in `cliff.js`. Check frame cost and temporal stability on hardware before increasing shader samples.
- Matched comparisons against b0ed3fb are in `/workspace/all` outside Git. City travel arrives on the Overlook rope. Use a direct trip from the station to review the valley.

## Lane A — Forest and valley lighting (b0ebabe)

- Verified 217/217 unit tests and 210/210 environment checks on seven maps. Five visual comparisons reviewed in software Chromium. No indoor changes. The prior indoor matrix results are below.

- Baseline is `424f1b1`. The first stronger fog pass hid most of the city. The revised bank sits lower, with varying density across the basin and the skyline above it. The Overlook also has denser wind-animated undergrowth, baked contact shadows, brighter crowns and window lights under dark skies.
- Perspective exteriors have cooler shaded midtones and warmer broken-cloud highlights. The 16-tap screen-space pass projects the current key and samples bright openings. It supplements the four-step valley fog. It cannot account for off-screen occluders. The lowest tier skips both the extra light samples and the noisy bank detail.
- Compare the Overlook at 15:00 overcast and storm, 17:00 cloudy and 00:00 clear, plus Meadow at 17:00 mist. Local comparison files in `/workspace/wild` are outside Git. Review on hardware for temporal shimmer, frame cost and readability of the path. Visual approval is pending.

## Lane A — Overlook and outdoor mood (2bff7b8)

- Siharu preferred the softer, more realistic atmosphere before the first sky integration. Dry overcast now has lighter cloud undersides and a softer horizon. Dense mist obscures the sun and spreads and attenuates shafts. Broken cloud keeps visible rays. The perspective outdoor grade cools shadows, restrains bright greens and preserves warm lights.
- Map 3 has irregular soil, gravel and moss, raised shoulders outside the trail and slope lighting. Feet and rope still use the level strip. Four samples along the view ray approximate height-dependent fog over the valley, river, sea and trees. The lowest cloud quality skips noisy fog detail and volumetric rays.
- 217/217 unit tests and 210/210 environment checks across seven maps passed. In Chromium, the player walked toward the rope during a storm (Z 2008 to 2005.53). A separate simulated grab and slide verified the cliff camera. Reviewed overcast, late afternoon shafts, storm and mist. The 90 indoor captures below predate this outdoor pass.
- Compare against the previous visual pass at `8d7f36d` using the scenes below. Captures live outside Git in `/workspace/mood`. The game still needs a real GPU frame-time check and Siharu's visual review.

## Lane A progress after 452cf51

- `8913e28` shares the approved shader between the prototype and game. The denser overcast layer, moon scatter, event tints, world-space density and shadow samples use the same cloud field. Storm flashes now sample the same curved shell. Field lamp range follows Lane B's lamp specs outdoors, with 45% more intensity on high and zero on off.
- `59eb329` spreads the rays and caps their combined brightness after a first mist render showed white clipping. Clear and fully covered skies reject shafts. The main loop now reads the live story vitals for the melee hook because the former out-of-scope VIT stopped rendering.
- 217 unit tests passed. The expanded environment check passed 210/210 on seven maps, including overcast. The checker now loads actual weather values before sampling, checks the dome directions and cloud sampler, and fails on shader errors.
- `128ff8a` binds the game sky after the title closes. The 217 unit and 210 environment checks passed on this revision. A separate check verified moon tint, coverage, yaw and restoration after removing a temporary sky event.
- The interior matrix completed 90 scenes across ten rooms, three times and three weather conditions. All ten sheets were reviewed. Storm renders on maps 0, 1, 3, 4, 5 and 6, a midnight road scene, and the prototype's medium-cloud moon and overcast presets rendered without browser errors.
- For a visual comparison use Overlook at 15:00 overcast and 17:00 cloudy, then Meadow at 17:00 mist. Use a fresh browser profile with the same viewport and spawn. At 452cf51 the baseline needs the live vitals reference from 8913e28 for the frame to reach the shaft pass. Captures are in the task workspace under `/workspace/lane`, outside Git.
- Next for Lane A is Siharu's on-device visual and frame-time review. Headless software rendering cannot establish the GPU budget. Leave Lane B work with its owner.

## Lane B feedback and work list from the prior handoff
2. **Lane B — Antigravity (Gemini / Claude): Enemies, Attack Feel & SFX, Audio, Exposure, Chart, Cleanup**
   - **Enemy gating fix:** Remove all enemies from map 0 (relay station / first area) AND map 1 (Silvan). No enemies may appear outside the city until the player has visited/checked out the city (map 2).
   - **Attack animation hit-feel & SFX:** Swinging currently doesn't feel like hitting anything. Add weighty swing + layered impact SFX (crowbar vs bare hand, pitch variance), brief hit-stop / micro-shake, contact spark/dust cue, and stronger recoil/flash synced to the swing impact frame.
   - Update `tests/enemies.test.mjs`, run `enemy_probe.mjs`, `audio_levels.mjs`, and `smoke.mjs`.

Commands to re-run as needed (one Chromium job at a time):

    node --test tests/*.test.mjs
    node tools/audio_levels.mjs
    node tools/env_check.mjs
    node tools/smoke.mjs
    node tools/enemy_probe.mjs --shots /workspace/review/enemies
    node tools/interior_matrix.mjs --shots /workspace/review/rooms

Open decisions: long-term asset retention (3 cleanup questions in historical notes below). Do not delete assets. Combined build still needs real-hardware frame-time and headphone audio review by Siharu.

---

# Historical notes — checkpoint 2026-12-16

Branch `wip/master-bundle-2026-12-16`, branched from `integration/wave2-merge` @ `7dd3327`. **Not for `main`.** Plan source: `MASTER_BUNDLE.md`.

This branch merges the four finished, verified pieces of work. Six more pieces were still in progress when the agents ran out of quota. Their uncommitted files are saved as separate snapshot branches (below), **unmerged and unverified**.

Unit tests on this branch: **149 pass, 0 fail**. Smoke (`tools/smoke.mjs`) was 18/18 clean on each piece before merging. It has not been re-run on the combined branch.

## Done and merged here
| Piece | Source branch | Commit | What it is |
|---|---|---|---|
| Foundation (agent 0) | `feature/env-foundation` | `7d47cdd` | `src/env/env.js` (`ENV` contract + `registerSkyEvent`), `src/env/maps_env.js` (`MAP_ENV` maps 0-6), 16-day moon cycle, `docs/ENV_CONTRACT.md`, `docs/NEW_MAP.md`, `tools/env_check.mjs` (168/168 checks), `tests/env_maps.test.mjs`. No behaviour change. |
| Sky prototype (agent 1, steps 1-2) | `feature/env-sky` | `c177357` | `tools/sky_proto.html`, `src/env/cloud_field.js` (JS + GLSL kept in sync), `tests/cloud_field.test.mjs`. Not wired into the game. |
| Map chart (agent 8) | `feature/env-map-chart` | `db838d0` | Decluttered chart UI, 0 label overlaps, relief lit by key light, cloud shadows, day/dusk/night/storm grade, 16-day moon phase on chart, HUD clock and Field Log. `src/env/chart_env.js`, `tests/chart.test.mjs`. |
| Cleanup C0 / C1-prep / C2 (agent 7) | `feature/repo-cleanup` | `d402805` | `tools/unused_assets.py`, `tools/asset_manifest.txt`, `docs/DEDUPE_LIST.md`, `assets/README.md`, `AGENTS.md` update. 868 unused files (115.96 MB) moved to `_to_delete/` with `git mv`. Nothing deleted, no GLB/.blend/enemy sprite touched. |

Merge note: the only conflict was two imports in `src/station/main.js` (`updateEnv` and `moonHudIcon`). Both are kept. The chart reads `window.__ENV` with a `TOD`/`WX` fallback; passing the imported `ENV` directly is a one-line follow-up.

## In progress (snapshots only, uncommitted work when quota ran out)
Each snapshot is one commit on top of the listed base, containing the worker's files as they were. None were tested or verified, and none are merged here.

| Piece | Snapshot branch | Base | Files so far |
|---|---|---|---|
| Enemies (agent 9) | `wip/snapshot-env-enemies` | `7dd3327` | `enemy_roster.js`, `enemy_senses.js`, `enemy_spawns.js`, `enemies.js`, `tools/enemy_probe.mjs`, tests, story hooks. Worker reported 148/148 unit tests. Still needed: enemy probe, smoke, screenshots. |
| Light (agent 2) | `wip/snapshot-env-light` | `7d47cdd` | `src/env/light.js`, edits to `atmos_fx.js`, `lighting.js`, `moon_shadow.js`, `main.js`. Early. |
| Storm FX (agent 3) | `wip/snapshot-env-storm-fx` | `7d47cdd` | `src/env/storm.js`, edits to `weather.js`, `wind.js`, `field.js`, `grassland.js`, `embankment.js`, `tests/storm_fx.test.mjs`. |
| Audio (agent 4) | `wip/snapshot-env-audio` | `7d47cdd` | `src/env/ambience.js`, edits to `sfx.js`, `weather.js`, `tools/audio_levels.mjs`. |
| Interior mood (agent 5) | `wip/snapshot-env-interior-mood` | `7d47cdd` | `src/env/interior_mood.js`, edits to `interior.js`, `interiors_hub.js`, `tests/interior_mood.test.mjs`. |
| Exposure (agent 6) | `wip/snapshot-env-exposure` | `7d47cdd` | `src/env/exposure.js`, edits to `vitals.js`, HUD/logbook, tests. Check whether `SAVE_VERSION` was bumped. |

Agents 3 and 4 both edit `weather.js` (visual vs audio sections). Expect a merge conflict there.

## Still to do
1. **Siharu:** approve or adjust the sky look in `tools/sky_proto.html`. Then wire the sky into `city_sea.js` / `main.js` (agent 1, step 3).
2. **Siharu:** answer the cleanup questions:
   - Keep the v1 companion pack (`?v1` fallback)?
   - Keep the DRIFTER player animations and libraries in this repo?
   - Keep `interior`, `interior_hub` and `HUB` here?
3. Finish and verify agents 2, 3, 4, 5, 6, 9 from their snapshots.
4. Merge in this order: 0, 2, 1, 3, 4, 5, 6, 8, 9, 7.
5. After each merge: all `tests/*.test.mjs`, `tools/smoke.mjs`, `tools/env_check.mjs`.
6. Cleanup after the agents merge: loader path dedupe (C1), delete the quarantine (C4), root tidy.
7. Screenshot matrix, then Siharu checks frame time on his own device (the sandbox is software-rendered).
8. Siharu reviews the full branch before anything goes near `main`. Update `CHANGELOG.md` and `AGENTS.md` (new `src/env/`, safe-base rule).

## Known limits
- Everything was checked in software-rendered headless Chromium only.
- `ENV.cloud.density` uses a fallback until the sky's `cloud_field.js` is wired in with `setCloudDensityFn`.
- `roofZones` and `windShelter` in `MAP_ENV` are still empty; agents 3, 4, 6 fill them.
- Tiny chart polish: "PAGES USED 1 OF 500" sits close to the rule under FIELD LOG.
