# Earlier field checkpoints

[Current build and checks](../../PROGRESS_STATUS.md)

The following notes describe previous revisions. Use the current route and verification notes above for release decisions.

## WNCORE survey sheet and pocket weather display

Local review only. The third-floor unlock and story coordinates are unchanged. Custom chart stamps live in story/survey_art.js. The dock and weather receiver use story/icons.js and story/hud_weather_mini.js. Graphics presets in story/settings_ui.js share the existing title and pause settings path. 317 tests passed. Chromium used simulated discovery states on desktop and mobile viewports and checked zoom, layer switching and the Low preset. The full third-floor route and physical touch controls still need a playthrough.

## Field review

Local branch pending review. Foliage retains more colour in the outdoor grade. Sky banks drift 20% slower, with softer edges, less lunar contrast and star extinction during precipitation. The overlook uses the actual grove for framing and blends water into the dome. Keep depth writes off for the transparent far water or the post pass creates a hard night horizon. City modular fronts use signed lot edges and street proximity. Check outer districts in play. Start a separate headless route for the overlook because travel from city starts on the rope.

316 unit tests passed. Headless Chromium covered the overlook in clear and rainy conditions, the city, pier and briefing office. Seat probes displaced the player by 0.82 units at each chair. Companion steering tests cover an obstacle and sprint for both animals. Live long-route companion behaviour needs playtesting.

The Progress tab now opens an illustrated Field Record. Each coloured section represents one rank gained. The rules from d83db10 are unchanged. Existing saves supply places and Husk notes. New hits and rainy travel feed melee stamina and sprint recovery. Check balancing in play.

## Wind direction (local review)

Weather now samples a prevailing bearing at startup and veers across it over several minutes. Rain and splashes lose their tilt in light wind. Verified map 6 at 15 in rain at three sampled weather times and 312 unit tests. Hold push.

## Storm spray and Drifter wind (local review)

Puddle spray is shorter, dimmer and closer to the ground. The Drifter's hair tips and scarf use the existing directional gusts and shelter values. The effect uses whole-pixel offsets on the current idle, walk and run art and follows the wind motion setting. For the visual check, compare the Embankment Road in a storm with a sheltered area. The scarf is easiest to see facing the camera.

## Ground and footsteps (local review)

Map 6 has worn gravel, wet tracks and clustered verges. Maps 1, 4, 5 and 6 supply surfaceAt in world coordinates to the existing step sounds. Other maps retain pickSurface. Outdoor marks use src/env/footfalls.js and the existing gait beat. Skip bridges, interiors and climbing. Wildlife deferred.

312 tests passed. Chromium map 6 at 18.25 cloudy and 15 rain with movement passed. Check print visibility away from the exit prompt and listen across surface boundaries on hardware. Hold push.

## Layered skies and outdoor emission

Review locally before pushing. Run `node tools/env_benchmark.mjs --studio tools/sky_layers.json --shots /tmp/layers` against localhost port 3000. Compare the road in clear weather, sunset, afterglow and storm, then the station and city at night. Low tier skips ice and middle sheets. The sky uses wind-driven procedural shells, not physical cloud simulation. The lower cloud shadow sampler remains unchanged.

Outdoor and title bloom comes from authored additive lights. src/env/emission.js bakes a soft core and scatter profile for station and city emitters. Keep the brightness-based kernels confined to rooms. New outdoor lights need an explicit glow sprite. Review ground highlights with tools/bloom_review.json.

Wildlife already has per-habitat behavior in src/station/critters.js, flock alarm, climate and disturbance responses, and river fish. The enemy ecosystem is separate. Next candidate is cross-species responses to shared threats. No wildlife changes in this pass.

## Loading and cloud motion

CLOUD_TEMPO in src/env/cloud_field.js scales title and gameplay drift to 80%. Perspective cameras suppress moon shaft sprites because the ground gap sampler cannot resolve visible sky edges. Keep moon scattering in the sky shader. The startup still is a capture of the relay title scene with a closer camera. The CSS shutter exits when the menu is ready and skips motion under prefers-reduced-motion. Checked desktop boot, portrait reduced motion, cloudy map 6 at 00:30 and 307 unit tests.

## Daytime sky

The shared dome in src/station/city_sea.js now uses the same curved projection across the day-night transition. Wind moves the banks. Directional shading, fine edges and optical thickness separate cool cloud interiors from lit contours. Gameplay defocus is reduced on distant sky in src/env/light.js. The ground shadow field still uses the underlying shared cloud sampler. Small visual folds do not cast individual shadows. This supersedes the night-only projection note below.

Run `node tools/env_benchmark.mjs --studio tools/day_clouds.json --shots /tmp/sky-review --seed 314` against localhost port 3000. For the title compare cloudy at 13:00 and 18:15 plus clear at 18:15. 306 unit tests passed. GPU performance on low-end devices still needs review.

## Outdoor night lighting

The shared outdoor pass in src/env/light.js reduces the blue center fill, uses ENV.moon.intensity for unlit surfaces and retains bright fixtures. Station streetlight pools are narrower. City pavement uses up to six nearby fixture positions and colors with depth and ground moisture, a visual approximation on higher tiers. No extra render target. The station keeps its existing puddle shader.

Run `node tools/env_benchmark.mjs --studio tools/night_light.json --shots /tmp/night-review --seed 314` against localhost port 3000. Check the gate, wet city street, cloudy Silvan and clear embankment at 00:30. 306 unit tests passed. Next review on device for dark-display readability and performance. Keep indoor grading separate.

Title mountains in src/station/title.js now use three generated terrain meshes with slope lighting and low haze. Checked at sunset and 00:30 in Chromium. All 304 unit tests passed. Gameplay vistas are separate and unchanged.

Cinematic black bars are an optional display setting (cinematicBars, default off). The CSS mask sits between the game canvas and HUD. Keep the title unobscured.
## Night clouds after 02eb01a

The shared dome in `src/station/city_sea.js` blends in a second projection at night. Broad cloud banks, smaller folds and moon-facing slopes replace the bright horizontal smear. Heavy cover closes the sky and diffuses light through thinner folds. The daytime cloud field, simulation, save data and map layouts are unchanged. Night detail follows ENV wind and coverage but the extra silhouette detail is visual only. It does not change ground shadow sampling.

With the local server running, use `node tools/env_benchmark.mjs --studio tools/night_clouds.json --shots /tmp/night-clouds --seed 314`. Compare cloudy, clear, storm and mist on Embankment Road at 00:30. Wind and lightning can vary between runs. Verify low-end performance on hardware before adding more noise samples. 303 unit tests passed.

## Night sky, tuning and city ecosystem

- Integrated branch tip `9b27f6e` including the other worker's inter-species behavior, lamp and firefly fixes. `27aa828` keeps the night dome sharp, excludes it from lamp halation, adds wind-driven wisps and varies star density, hue and twinkle. The phase shader now shades lunar terrain. The coil connects to the cliff post and hanging line. The tuning illustration and radio dial disappear with #ovs and support reduced motion.
- `78f1399` extends stepEcosystem. A new chase or impact can send the closest eligible idle listener to search. Hearing respects rain, wind and thunder. Sight uses the cone result's seen flag. A test caught a watcher reacting behind its back. Jawies steer to stable flank sides, easing off near melee. Existing Bloater calls and pack warnings remain separate. Search alone cannot skip a warning. No new spawns, lore or saves.
- 303 tests passed. Earlier pre-merge enemy_probe completed 5/5 gameplay checks but exited with one resource certificate error. Separate merged smoke used Chromium SwiftShader with remote font loading stubbed. The Overlook at 00:30 clear, rope grab and travel to the city completed without browser errors. Check the tracking and combat balance manually on hardware, especially narrow streets, crowding around doorways and response cooldowns. Re-run the full enemy probe on the merged tip before treating encounter tuning as approved.

## Environment 2.0 checkpoint after 9fbe4aa

- Pushed to feature/env-bundle from 67e9b08. E05 perspective footstep response, E06 butterflies and bird alarm, E08 ambient rain, canopy drips and wildlife sound, E09 Shu and Bimo cover choices, E10 session climate and dawn haze, E11 World Studio CLI and E12 checks. No music, save migration or relay furniture changes. Keep existing story and lane boundaries.
- Passed 292 unit tests across 40 files, 336/336 env_check cases across seven maps, audio_levels, ambient_check (13 looping sources before and after ten simulated transitions, mute and resume passed), seven-scene default benchmark and initial eight-scene studio run. Silvan ground wetness measured 0.72 in storm, 0.70 after four simulated seconds and 0.05 after 420 more. Fixed a one-frame haze lag caught by the 30/60 Hz test. Software Chromium only.
- Next run `node tools/env_benchmark.mjs --studio tools/world_studio.json --shots /tmp/world-review --seed 314` against localhost port 3000. The final expanded twelve-scene preset adds Meadow recovery, return travel and extra source/debris metrics after the initial captures. Inspect results.json and comparison.jpg. Recheck relay floor transitions and run `node tools/interior_matrix.mjs --shots /tmp/room-review` separately. Test recruited companions around city awnings, listen on hardware, and profile physical desktop/mobile GPUs. Leave music for the supplied tracks. See ENVIRONMENT_2.0.md for details.

## Live checkpoint — 2026-12-17

- After `6df8800` — Replaced the three repeated briefing room chair sprites with a leather armchair, oak ladder-back and steel sled chair. Original positions, pickups, map table and other floors remain unchanged. See tests/relay_models.test.mjs and relay2 noon and midnight views.

- After `a095f58` — Seated the control-room bottle on the desk and adjusted four briefing-room supplies. New milk carton sprite, matching sandwich art and grouped pickup shadows. Kept gameplay coordinates and furniture. Checked collection, saved pickup visibility and room re-entry.

- After `0244ea0` — Restored original painted desks, chairs and monitor glow positions on relay0 per user correction. Keep the working clock and relay1 modular upgrades. 281 tests and six room captures passed.

- After `7396a89` — Preserved all 21 control-room furniture tiles and the previous shading. Added working wall clock and relay1-only wear. 281 tests passed. Checked both floors at noon, dusk and midnight. Local comparisons /workspace/shade/eq-final.png and dial-preview.png.

- Relay art replacement after `21a0f51` — Eight modular assets now use original face textures and solid parts. This supersedes the projected sprite pilot below. Rebuild with node tools/relay_art.mjs. All 280 tests and eight targeted room captures passed. Local previews in /workspace/shade/relay-gallery.png and relay-art-comparison.png. Review new silhouettes and palette before expanding the kit.

- After `1f4212d` — Corner console, three-monitor desk, open and closed equipment racks and battery rack now use the relay mesh system. All 279 unit tests passed. Eight targeted captures covered both rooms at noon and midnight in clear and storm conditions. Compare /workspace/shade/console-comparison.png and console-night.png. Keep the affine fit for desk_monitors.

- Relay pilot after `2584223` — Radio desk, both office chairs and transmitter cabinet use fixed-view projected meshes. Original art and collision layout preserved. 274 unit tests and eight targeted room captures passed. See /workspace/shade/relay-final-compare.png and relay-night.png. Review before extending to corner console and racks.

- Lane A after `fb0fdb5` — Low mist, debris and spray respect roof height and authored shelter. Modular wind shadows soften visible streaks and spray. 270 unit tests, 336 environment checks and 8 air-cover probes per WebGL version passed. Local captures /workspace/shade/sheltered{storm,black}.png and /workspace/shade/check-cover.mjs. Next profile mobile frame cost and review close camera views near doorways.

- Lane A after `faf837a` — Wind-aware roof cover for rain, black rain and impact splashes. Roof payload reduced from 12 to 3 MiB. 270 unit tests, 336 environment checks and 6 synthetic roof cases on each WebGL version passed. City captures and shader probe in /workspace/shade/eaves*.png and /workspace/shade/check-rain.mjs. Next profile actual mobile frame cost. Gameplay exposure unchanged.

- Lane A after `c09a7c8` — Pitched modular buildings cast on objects and streamed streets. Roof triangles mask visible rain, splashes and pavement wetness. Gameplay shelter unchanged. 270 unit tests and 336 environment checks passed. City clear/storm comparison in /workspace/shade/roofs.png. Next review wind-driven rain at narrow overhangs and mobile performance.

- E06 after `9c2862e` — Station and Silvan night insects now stay in world patches and react to nearby movement and local weather. The wildlife pass passed 336 environment checks. The modular shell shadow adapter was added afterward and checked separately in the city. 268 unit tests. City files unchanged. Next review new building shadows at low sun and roof coverage for wet materials.

- E07 after `b5f427a` — Persistent session puddle basins and Silvan rain rings plus shoreline drying. 262 unit tests and 336 environment checks passed. Staged river captures in /workspace/shade/shore.png. Antigravity owns the modular city. See ENVIRONMENT_2.0.md for integration and verify under new roofs once available.

- Storm recovery on top of `b90edbe` — canopy drips and staggered wildlife return share moisture history. 260 unit tests, 336 environment checks and seven benchmark captures passed. Meadow wetness was .96 four simulated seconds after clearing. See /workspace/shade/afterstorm. Next review natural wildlife returns and mobile cost.

- Lane A after `4f796c4` added depth-aware low fog and canopy attenuation of light shafts, with gentler daytime highlights. Reviewed Silvan and Overlook comparisons in /workspace/shade/air.jpg. 257 unit tests and 336 environment checks passed. Verify slope transitions and hardware cost next.

- Lane A after `929e2d5` added [object shadows](../../legacy/docs/ENVIRONMENT_2.0.md#object-shadows). Drifter and scenery cast into separate light views. WebGL2 depth-writing props and characters receive nearby sun and moon shadows. Silvan screenshots used a fixed frame with shade toggled. 257 unit tests and 336 environment checks passed across seven maps. A detached test box verified the proxy API at the marker. No production 5D wrapper was present. Next verify a wrapped model, static card alignment in strong wind and hardware frame time. Preserve existing stencil and interior paths.

Documentation sync: 2026-12-17, source baseline `0a17c45` on `feature/env-bundle`. Codex resumed Lane A from `33fd693`. Gemini Antigravity is actively working on HUD/Logbook and related Lane B systems. GPT-6.2 completed the documentation sync and standalone journal artwork renderer. Fetch the latest branch before resuming; do not overwrite another worker's changes or merge to main.

- Lane A: E01 profile/site sampling and E02 reproducible benchmarks implemented. E03 session-local film/saturation and shelter mask implemented (no save persistence). E04 high/low sun readability and moving cloud shade: `6de75e2`, `1c08cf0`, `5d0e838`; depth-writing receivers in WebGL2 for both cameras, ground-plane fallback for clear depth/WebGL1. Transparent effects inherit the underlying surface. E05 partial: `2b60d61` shared instanced leaf litter, gust shedding, wet sticking, dry foot disturbance, obstacle catches and river drift. E06 partial: four Silvan micro-landmarks and procedural micro-life audio (`32805f5`). E07–E12 remain subject to ticket-by-ticket reconciliation. Preserve the interior look at `2b2285b` and stencil invariant.
- Lane B: Maps 0 and 1 are permanently enemy-free, including after visiting the city. Non-city threats require the city visit flag; maps 3–6 currently have empty spawn lists. City roster, memory/senses, Oldbones deferred, Ghuul presence and Aquatic seafront sighting remain as implemented. Gating assertions exist in tests/enemies.test.mjs. Combat contact timing, hit-stop, camera shake, recoil and hit feedback are implemented; playtest and audio review remain.
- Active HUD: translucent weather/status card with responsive clamp sizing and collapsible menu; continue Gemini's ongoing review rather than treating appearance as final.
- Logbook: `4ea5bd0` added live 216×135 JPEG field photos, Polaroid/graphite filters, a 24-image cap and record/location lookup; `9cb4a66` added an optional eye-level render path; `0a17c45` limits automatic Polaroids to arrivals on perspective maps 3–6 and prioritizes curated PNGs in `story/art.js`. The curated FILES mapping landed in `33fd693`; procedural artwork remains fallback. Graphite trigger, save/load round-trip, capture timing and browser performance still need verification. Save format remains 4.
- Journal artwork: Five asset-first first-person journal PNGs (station, silvan, city, relay, sighting) replace the rejected low-poly renders at 432×270 in `assets/game/journal/`. Reproduce with `node tools/render_journal_scenes.mjs`. Uses the actual foliage, rocks, station mast/buildings, city POI and interior rack art; city/rack painted faces are rectified onto perspective geometry, with shared atmosphere and the production `applyPolaroidFilter`. Actions run `49969852781` passed and all five images were visually inspected. These are reconstructed perspectives, not exact gameplay screenshots. Lane B wired FILES at `33fd693` and owns UI checks.
- E05 after `33fd693` — Older settled litter yields to new gusts, local film controls sticking, and leaves use the mapped river bank. Soft grass, fern, flower and broadleaf sprites bend along a short movement trail in orthographic views. Perspective card foliage still uses its own wind response.
- Verification — 251 unit tests and 336 environment checks across seven maps passed. The 180-second dense canopy regression reduced intervals without airborne leaves from 12.45 seconds total to zero after warmup, capped at 144 leaves. A separate accelerated 90-second Silvan simulation used real vegetation and river data with proxy trunk colliders. Check hardware cost, indoor matrix, HUD and audio separately.
- Cleanup: C0/C1-prep/C2 done; retention decisions remain open. Do not delete assets. Prior checkpoint/snapshot sections below are historical.

**Next:** Gemini continues HUD/Logbook. Codex continues E05 with hardware review and wind coherence across camera types. Both fetch the branch first and preserve the other lane's work.


Continue from the tip of `feature/env-bundle`, not the historical snapshot branches. `AGENTS.md` has fetch instructions and the **two-lane AI work split**. The initial integration merge ended at `18952c3` + wiring at `6f80060`. This is a review branch. Do not merge to `main`.

## Environment 2.0 — start here

- Shared leaf litter implemented with one instanced pool, gust shedding, wet sticking, dry footsteps, obstacle catches and Silvan river drift. Canopy thinning is transient and visible only on sway sprites. Storm screenshots for seven maps in /workspace/shade/leaf*.png. The original environment run passed 336/336. Hardware cost is still unmeasured.

- E04 cloud shadow receivers. The post pass reconstructs visible world positions from WebGL2 depth and projects along the current sun or moon direction. Clear depth and WebGL1 use the plane fallback. Transparent effects inherit the surface behind them. This change covers cloud shade only. Existing flat object shadows and stencil behavior are unchanged. Verified 238 unit tests, 336 environment checks and fixed-frame comparisons at Silvan WNC-01B. Check mobile GPU cost on hardware.

- E04 follow-up on feature/env-bundle. Shared low sun shading reduces gold fill and bloom under shelter. Ground grain follows sun direction in wet.js. Passing clouds cool bright paths via the existing ground projection in light.js. This estimates shade on a plane and uses local exposure and biome canopy for shelter. Verified 237 unit tests and 336 environment checks across seven maps. Visual review at Silvan WNC-01B in /workspace/shade with staged cloud offsets. Next check open terrain and hardware frame time.

- E04 first daylight pass at `6de75e2` (236 unit and 336 environment checks passed) reduces stacked gold bloom and center boost under high sun. Direct and ambient light respond differently to biome canopy. This is a broad adjustment, not per-tree occlusion. Reviewed clear 14:00, cloudy noon and clear 18:30 at WNC-01B. Local comparisons in `/workspace/noon`. Check other open sites on hardware before increasing exposure.

- Read [the implementation log](../../legacy/docs/ENVIRONMENT_2.0.md#implementation-log). E01 added the profile resolver, site sampler and registry-driven map IDs in `16e574e`. All 224 unit tests passed including five new tests. No gameplay or save changes.
- E02 uses `node tools/env_benchmark.mjs --shots /tmp/env2-base` with a local game server on port 3000. Run browser jobs serially. The tool records seven shots for six scenes. Use the corrected runner, since the first draft reset wetness when clearing the Meadow storm.
- E02 replay passed for seven captures at seed 314, 640×360. Rain stopped with 0.9987 global wetness in the Meadow. Observed software draw calls ranged from 48 in clearing to 713 in the city. Local evidence in /workspace/env2-final. Hardware cost is unmeasured.
- E03 · `b7e2f1d` tracks local surface film and saturation during a session. Read the Environment 2.0 implementation log before extending it. The new shared mask is built on travel from the registry. Keep `sampleSite` as the raw weather query and `moisture.sample` for local water. The 234 unit tests include 30/60 FPS equivalence, full and partial shelter, revisit, pause, drainage and texture reuse.
- E03 verification passed 336 environment checks and the seven-capture route. A separate staged Meadow walk at 08:00 showed film 0.955 and saturation 0.842 after clearing, then 0.011 and 0.288 after advancing moisture another 450 s. Movement confirmed. See /workspace/rain/recovery.jpg and /workspace/rain/route/results.json. Software Chromium only.
- E04 follow-up: depth-aware cloud receivers now exist; other geometry-aware effects, material-specific water response, runoff and long-term persistence remain open. Check moving shadows, wet grass highlights and fog on hardware. Preserve indoor grading.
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

## Lane B — prior feedback reconciled

Maps 0 and 1 are permanently enemy-free, including after visiting the city. Non-city threats require the city visit flag; maps 3–6 currently have empty spawn lists. City roster, memory/senses, Oldbones deferred, Ghuul presence and Aquatic seafront sighting remain as implemented. Gating assertions exist in tests/enemies.test.mjs. Combat contact timing, hit-stop, camera shake, recoil and hit feedback are implemented; playtest and audio review remain.

Gemini's active HUD and Logbook work remains in progress. Run browser and audio checks before calling the combined build verified.

Commands to re-run as needed (one Chromium job at a time):

    for f in tests/*.test.mjs; do node --test "$f" || exit 1; done
    node tools/audio_levels.mjs
    node tools/env_check.mjs
    node tools/smoke.mjs
    node tools/enemy_probe.mjs --shots /workspace/review/enemies
    node tools/interior_matrix.mjs --shots /workspace/review/rooms

Open decisions: long-term asset retention (3 cleanup questions in historical notes below). Do not delete assets. Combined build still needs real-hardware frame-time and headphone audio review by Siharu.

---

# Historical notes — checkpoint 2026-12-16

Branch `wip/master-bundle-2026-12-16`, branched from `integration/wave2-merge` @ `7dd3327`. **Not for `main`.** Plan source: `docs/archive/MASTER_BUNDLE.md`.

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
