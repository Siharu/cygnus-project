# Environment 2.0 — A Different Sky

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

**Living World Initiative · Design and implementation handoff for Claude, Codex and Gemini**

Planning baseline `2b2285b` on `feature/env-bundle`. Read the branch tip before acting. This document proposes work. It does not mark proposed features as shipped or grant permission to edit another lane.

**Ver. 0.0.1 field notes** · Station and city puddles combine the shared sky lighting model and procedural cloud cover with reflected scenery. The painted station needs its own wall contact profile in `src/station/relay_mirror.js`. Recheck it when replacing the sprite. Wind drives independent garment masks on Drifter’s regular movement frames. Wetness reduces their travel.

**The goal** is a world worth watching for five minutes with the music off. A new location should inherit weather, lighting, ecological rhythms, ground response and sound from a profile. Artists spend their time placing things that make that place memorable.

[Start prompt](#start-prompt) · [First playable milestone](#first-playable-milestone) · [Architecture](#architecture) · [Parallel work board](#parallel-work-board) · [Art direction](#art-direction) · [Validation](#validation) · [Handoff](#handoff)

## Implementation log

### Living world pass after `67e9b08`

- E05 uses one movement trail for orthographic plants, perspective foliage cards and Meadow grass. Check movement with sway disabled and on map changes. The existing grass clearance around the Drifter remains.
- E06 adds daytime butterflies to up to eight flock anchors per wildlife habitat. Low quality hides them, medium allows one per anchor and high allows two. Sun, wind, storm disturbance and separate disappearance and return thresholds control flight. Bird flocks and crow calls respond to the same weather alarm.
- E08 uses existing ambient buses. Roof geometry softens rain and rustle, crickets settle during disturbance, and drops persist as the canopy drains. Leave music disconnected until tracks arrive. The room mix, broadcast ducking and sound settings remain in place.
- E09 lets recruited Shu and Bimo consider nearby shelter during bad weather. The driver checks cover every 2.5 simulation seconds while the Drifter is stationary. It rejects blocked destinations before normal navigation and skips scouting, rooms and travel. Test the actions in a recruited party as well as in the brain fixtures.
- E10 adds per-profile pressure trend, relative humidity, visibility and dawn haze to `moisture.state(id).climate`. Pressure estimates cloud loading. It never schedules events. The black weather override suppresses activity and holds the pressure model. Film, soil and canopy water still use the live rain input. Nothing is serialized.

### World Studio and verification (E11 and E12)

Run one browser job at a time with a local game server on port 3000, Playwright Chromium and ImageMagick montage with DejaVu Sans. The tools use a separate browser context and write outside the game.

```sh
node tools/env_benchmark.mjs --studio tools/world_studio.json --shots /tmp/weather --seed 314
node tools/env_benchmark.mjs --studio /tmp/weather/route.json --shots /tmp/review --seed 314 --compare /tmp/weather/results.json
node tools/ambient_check.mjs
node tools/audio_levels.mjs
```

Copy the JSON array to author a route. Use unique lowercase scene IDs, a registered numeric map, hour in [0,24), and a weather name. Optional fields include room ID, tier (0–2), calm, mute, x and z for the follow camera, seconds of staged climate history and retainWet for global weather transitions. Use the same route order and seed for comparisons. Travel carries history. Staging advances moisture and climate only. Game animation and individual sound timings still depend on frame delivery.

Inspect `comparison.jpg`, individual PNGs, `route.json` and `results.json`. The latter includes the wind vector, wetness, shelter, habitat counts, nearby wildlife, debris instances, started audio sources, active ambience beds, draw calls and frame timings. Started sources include silent pooled nodes. Active beds count continuous mix targets above the gain threshold and exclude one-shots. The isolated sound check switches the real Web Audio graph between the cottage and outdoors ten times and checks mute, inactive state and resumption. Hardware listening and GPU checks remain separate.

The 30/60 Hz test caught haze sampling the previous frame of surface film. Keep `stepClimate` after both water updates. See `PROGRESS_STATUS.md` for measured results.


### E06 insect patches and modular compatibility

Station and forest profiles use stable world cells with independent firefly flashes. Local wind, shelter, soil moisture and storm history modulate brightness. The Drifter scatters nearby groups. No extra particle mesh is needed. Meadow retains its own effect.

The static shadow cache picks up visible modularType meshes with position attributes at map entry, including boxes and pitched roofs. Painted face cutouts are approximated as solid. Depthless city streets receive directional shadows through orthographic ground reconstruction.
### E07 standing water and river banks

The shared moisture clock advances a session-only reservoir for low spots. Use `moisture.sample(map, ENV, x, z, out, indoor).standingWater` for sheltered readings. The wet shader combines retained water and surface film only in puddle basins. Silvan uses that reservoir for the wet shoreline and live rain for impact rings. Collision and river boundaries are unchanged.

After c09a7c8, buildCity uses PUD.patch(material, [OX,OZ], true) once per streamed pavement material. The third argument preserves prelit color. This replaces onBeforeCompile and the program key. Keep walls, roofs and interiors separate.

City roof contract — After placing static buildings, bakeRoofs rasterizes indexed or unindexed roof group 2 in world space. The highest roof wins at each texel. Heights use quarter units. City visibility toggles the shared texture for rain streaks, splash points and ground wetness. Rebuild the atlas if buildings move. Gameplay exposure and sound remain separate. The 1536 × 2048 texture uses one byte per texel (3 MiB payload, RedFormat on WebGL 2 and LuminanceFormat on WebGL 1). In weather.js, rainBlocked samples vertically and at 1, 3, 6 and 10 units up the incoming trajectory. Drops follow individual gusts while splash points use the mean wind. The bounded sample count can miss thin geometry between steps. Ground wetness keeps vertical coverage so gusts do not instantly dry the road. Profile frame cost on mobile before increasing sample count.
### Modular relay furniture

After 0244ea0 the first floor uses the original painted desks and chairs with their original monitor glow positions. Keep that sprite path and preload their textures. The equipment floor uses spare atlas cells for chipped versions of shared metals. Keep the two material cache keys distinct. The ground-floor clock uses a wall-aligned canvas updated when the in-game minute changes. Verify both floors at noon and dusk.

The four equipment models and four unused control-room models use original pixel art in assets/game/interior/relay_atlas.png. Rebuild it with node tools/relay_art.mjs from the repo root with ImageMagick installed. The committed PNG is sufficient for runtime. Tile numbers run left to right in eight columns of 64 px squares. The mesh builder uses city face order (+X, -X, top, bottom, front, back) and room units. It batches boxes into one indexed mesh per item. UVs stay attached to their faces from any viewpoint. Only unconverted sprites use the old image fitting path. Keep the room tint, lamp response and contact shadows. Run tests/relay_models.test.mjs and compare relay0 and relay1 under both clear and storm lighting.

### Air beneath shelter

The three fog samples use airCover at their own world positions when depth is available. Leave some mist in sheltered spaces. Without depth the lens uses the ground mask. The storm debris shader checks the particle center after swirl displacement and samples upwind at 0.85, 1.70 and 2.55 units. It reduces visible streaks and spray in the lee while preserving world drift. The 128² authored mask has no roof heights, so its effect fades from 1.6 to 3.2 units above ground. Buildings with geometry use the modular height texture instead. No new textures or changes to exposure, audio or wetness timers.

### Storm recovery after `4841c79`

The session moisture clock stores intercepted rain and disturbance per biome. Drips draw from nearby foliage in one instanced batch, limited to 24 or 18% of the current particle allowance, whichever is smaller. They follow wind and gravity, stop at terrain height and require rain and sway effects. Existing wet-ground and low-fog responses continue as the canopy drains.

Heavy rain delays wildlife returns. Squirrels become eligible first, followed by birds and moths. Distance, light and individual timers still apply. Firefly brightness fades back with recovery. Frog activity keeps its own rain response. No wildlife spawns, save fields or audio loops added. Next observe natural transitions at night and check the cost on hardware.

### Near-ground fog after `4f796c4`

The outdoor post shader in `src/env/light.js` takes three height samples along a short segment toward the camera. It uses the static light depth from `object_shadows.js` for shaded air and the existing roof mask for shelter. Keep the depthless ground fallback and clear-sky shaft gate. Review the Silvan marker at 09:00 clear, 13:00 mist and 16:00 cloudy, then the Overlook at 17:00 mist. Test camera motion on slopes and frame time on hardware before increasing sample count.

### Object shadows

Lane A added local sun and moon shadows after `929e2d5`. The post pass uses scene depth from both camera types. Wrapped artwork should write depth on opaque pixels and use alpha testing for cutouts. A transparent overlay sees the depth behind it. Ground-level coverage fades below 0.38 world units above the player's ground elevation so the original stencil pass retains contact shadows.

```js
import { registerShadowCaster } from '../env/object_shadows.js';

// Once during setup. lowPolyProxy is detached, in wrappedRoot's local space.
const release = registerShadowCaster(wrappedRoot, { proxy: lowPolyProxy });
// Call release() when unloading the object.
```

- Omit `proxy` for a rigid mesh or group of rigid meshes with one material per mesh. For skinned, instanced or multi-material models supply a rigid proxy. Owner and parent visibility apply. Registering the original sprite as owner replaces its automatic silhouette. Avoid leaving a second legacy sprite at the same position.
- Moving casters use a 512² light view centered on the player with a 14-unit span. The Drifter participates by default. Use `{ dynamic: false }` only for fixed scenery. Register again after a static transform or visibility change and release stale registrations.
- Static depth uses a cached 1024² view spanning 46 units. Up to 96 nearby art cards are prioritized by height and distance. The Meadow and Rain Road share authored batches. Cache invalidation tracks travel, player distance, camera rotation, light direction and registration. Cached silhouettes approximate the resting canopy. Wind deformation and leaf loss can differ from its edges.
- Quality tier zero, WebGL1, disabled shadows, interiors and climbing skip the pass. Local lamps keep their existing lighting. This feature does not add lamp shadow maps. Test with `node --test tests/object_shadows.test.mjs` and `node tools/env_check.mjs`. Review on target hardware with a real wrapped model once available.

**Checkpoint 2026-12-17 · source `0a17c45`** — Documentation sync: 2026-12-17, source baseline `0a17c45` on `feature/env-bundle`. Codex resumed Lane A from `33fd693`. Gemini Antigravity is actively working on HUD/Logbook and related Lane B systems. GPT-6.2 is synchronizing Markdown only. Fetch the latest branch before resuming; do not overwrite another worker's changes or merge to main.

E01 profile/site sampling and E02 reproducible benchmarks implemented. E03 session-local film/saturation and shelter mask implemented (no save persistence). E04 high/low sun readability and moving cloud shade: `6de75e2`, `1c08cf0`, `5d0e838`; depth-writing receivers in WebGL2 for both cameras, ground-plane fallback for clear depth/WebGL1. Transparent effects inherit the underlying surface. E05 partial: `2b60d61` shared instanced leaf litter, gust shedding, wet sticking, dry foot disturbance, obstacle catches and river drift. E06 partial: four Silvan micro-landmarks and procedural micro-life audio (`32805f5`). E07–E12 remain subject to ticket-by-ticket reconciliation. Preserve the interior look at `2b2285b` and stencil invariant.

- E05 after `33fd693` — Older settled litter yields to new gusts, local film controls sticking, and leaves use the mapped river bank. Soft grass, fern, flower and broadleaf sprites bend along a short movement trail in orthographic views. Perspective card foliage still uses its own wind response.
- Verification — 251 unit tests and 336 environment checks across seven maps passed. The 180-second dense canopy regression reduced intervals without airborne leaves from 12.45 seconds total to zero after warmup, capped at 144 leaves. A separate accelerated 90-second Silvan simulation used real vegetation and river data with proxy trunk colliders. Check hardware cost, indoor matrix, HUD and audio separately.

The E04/E05 changes above are implemented in part, not a declaration that their full acceptance criteria have passed.

**E01 · 16e574e** — [site.js](../../src/env/site.js) implements the profile resolver and point sampler. [Tests](../../tests/site.test.mjs) cover all maps, unknown IDs, zero overrides, malformed profiles, indoor sampling and overlapping zones. The shared hub remains unchanged. E03 now also consumes these profiles during play. Player exposure remains separate.

**E02 · benchmark** — [env_benchmark.mjs](../../tools/env_benchmark.mjs) captures a fixed route in a fresh browser, with two Meadow frames. Run from the repository root with a local game server on port 3000 and Playwright available. Use different output directories.

```sh
node tools/env_benchmark.mjs --shots /tmp/env2-base --seed 314
node tools/env_benchmark.mjs --shots /tmp/env2-next --seed 314 --compare /tmp/env2-base/results.json
```

Compare checks scene identity, spawn, hour, weather, camera, tier, rain and mist. Compare images visually. Weather is staged for these shots. Clearing explicitly preserves storm wetness because loading a preset otherwise resets it. This only tests immediate recovery. Animation timing and performance counters can vary even with a fixed seed. Record the Git SHA with each run. The runner uses software rendering.

**E03 · b7e2f1d** — [Moisture](../../src/env/moisture.js) tracks a fast surface film and slower saturation for each registered map. [Ground air](../../src/env/ground_air.js) exposes a shared 128×128 shelter mask and four water parameters to materials. Current consumers are the station, forest, cliff, Meadow and Wet Road ground materials plus the shared outdoor mist and the Meadow grass. Other terrain shaders still use their existing wetness. The game steps moisture once after ENV, including time spent away from a map. Pause and map overlay freeze the integration. History lives in memory and starts from global wetness on fresh load. No save migration.

Use `moisture.sample(mapId, ENV, x, z, out, indoor)` for local film and saturation. Use `sampleSite` for raw weather. Both layers are normalized fractions. Local cover attenuates incoming water and slows surface drying. No flow between adjacent sites or persistent footprint grid yet. The mask interpolates across texels, so CPU box edges are sharper. Two exposure endpoints per map make state bounded by the registry, independent of player travel. Profile drainage and humidity are tunable. The benchmark advances only water history by 180 simulated seconds per preset and four for clearing. These are staged shots.

### Runtime audit and integration contract

- Clock and WX feed `updateEnv` in [env.js](../../src/env/env.js). Exposure samples the player before sky event callbacks. Cloud offsets advance at the end. Read the completed frame for other positions. Preserve the existing weather driver in `weather.js`, including global wetness and its 45 s uptake and 150 s drying time constants.
- Call `resolveProfile(MAP_ENV[id])` once on load. The map entry stays immutable by convention. Profiles inherit numeric defaults. `climate` is reserved. Existing `forest` and proposed `temperate_forest` resolve alike. Use registered biome keys for production. Ground and acoustics are hints, not material collision data.
- Call `sampleSite(profile, ENV, worldX, worldZ, reusableOut, indoor)` after ENV updates. Use a separate output for each retained sample. Pass indoor explicitly per emitter. Indoor samples suppress rain and wind. Wetness still reports global WX and must not be used as indoor floor wetness.
- Existing roof and wind boxes from `exposure.js` are reused. Circular shelter overlays take the maximum, with linear feathering inward from their radius. They affect the site sample only. The storm renderer has its own wind fallback and packed shader zones. Check parity before authoring new production overlays. Never blindly multiply roof and player exposure twice.
- E03 checks are in `tests/moisture.test.mjs`. Avoid feeding the player’s shelter into all ground pixels. Keep WX authoritative for precipitation.

## Start prompt

Copy this into a new session. Replace the assignment if you already have an owner for E01.

```text
You are implementing Environment 2.0 for Siharu's A Different Sky.
Assignment = consult the latest implementation log and PROGRESS_STATUS.md for remaining hardware and gameplay validation. Preserve completed work.
Read AGENTS.md, PROGRESS_STATUS.md and ENVIRONMENT_2.0.md on the latest
feature/env-bundle. Check git status, recent commits, current owners and
dependencies. Preserve local edits. Report your ticket, base SHA and write set.
Trace the existing runtime from weather and time through ENV to the actual
consumer. Identify what already works and what you can reuse. Verify assumptions
against code and an in-game baseline. Resolve discrepancies in favor of the
latest user instructions and current code. Keep the approved interior look.

Deliver the smallest complete change that demonstrates the ticket. Add focused
tests for behavior, transitions and cleanup. For a visual ticket show comparable
before and after renders plus a motion check. For audio provide a listening
check and evidence of source cleanup. Verify a second map without copying logic.
Use the validation section below. Document failures honestly. If a dependency
is missing, build a deterministic fixture against the agreed interface and
record exactly what remains unwired. Never claim a fixture proves integration.
Commit scoped work, follow the assigned branch and push instructions, and
leave a handoff with the next exact action before your context runs low.
Do not rewrite unrelated systems, invent lore or merge into main.
```

### Get current safely

```sh
git status --short --branch
git fetch origin refs/heads/feature/env-bundle:refs/remotes/origin/feature/env-bundle
# In a clean integration checkout only
git switch feature/env-bundle
git merge --ff-only origin/feature/env-bundle
git log -5 --oneline
```

For simultaneous workers, use separate branches and worktrees from the **same agreed SHA**. Example from the integration checkout, substituting a unique ticket and owner.

```sh
git worktree add -b env2/e03-worker ../cygnus-e03 HEAD
```

Only the integrator changes shared wiring, the central board and the integration branch during parallel work. Workers send a commit SHA and handoff. If the branch diverges, inspect it before integrating. No force pushes, resets or automatic stashing. Never push to `main`.

## First playable milestone

**A storm passes over Silvan and the Meadow.** Use existing weather controls to demonstrate the sequence without waiting for a full climate simulation.

1. Start under broken cloud. Observe the same wind direction in cloud drift, grass and loose leaves. Record the dry state.
2. Transition to storm. Exposed ground darkens more quickly than sheltered soil. Wind rises and insect activity falls. Verify the effect from a second camera.
3. Enter the cottage. Keep the restored warm room, audible roof rain and matching Drifter tint. No exterior fog, grass or wildlife should leak inside.
4. Return outdoors as rain ends. Leaf drips continue briefly, low mist collects where appropriate, wet patches linger, then insects return gradually. Change maps and come back. Moisture must not reset on arrival.
5. Repeat with a synthetic map ID and only a biome profile. No new renderer branch. Repeat at low quality and with reduced motion.

**Finish line** — Capture dry, storm, immediate recovery and later recovery with the same seed and framing. Log moisture, shelter, active particles and ambient voices. Show that recovery progresses during travel and freezes when simulation time is paused. Include one failure case caught by tests. Music and new art are unnecessary for this milestone.

## Architecture

### What to preserve

| Current source | Responsibility to inspect before extending |
|---|---|
| [ENV](../../src/env/env.js) and [map registry](../../src/env/maps_env.js) | Time, weather, key, sky yaw, events, cloud offsets, wind, rooms, quality and map metadata |
| [Weather](../../src/station/weather.js) and [wind](../../src/station/wind.js) | Presets, transitions, rainfall, gusts and existing visual/audio ownership |
| [Cloud field](../../src/env/cloud_field.js), [sky](../../src/station/city_sea.js), [light](../../src/env/light.js) | Shared density, celestial direction, cloud shadows, shafts, focus, fog and grade |
| [Storm](../../src/env/storm.js), [wet surfaces](../../src/station/wet.js), [Overlook](../../src/station/cliff.js) | Debris, existing surface effects, local geometry and valley fog |
| [Rooms](../../src/env/interior_mood.js), [ambience](../../src/env/ambience.js), [exposure](../../src/env/exposure.js) | Room tint, windows, shelter, sound and gameplay consequences |
| [Main loop](../../src/station/main.js) | Trace update order and camera transitions. Keep changes to minimal one-line hooks |

Three.js r128, plain ES modules. Preserve the existing renderer, art, save compatibility and quality controls. Never touch `fixStencilMask()` or shadow-material stencil settings. No production debug hooks, new dependencies or deletion of GLBs, Blender sources or enemy art. Only the exposure owner can bump `SAVE_VERSION`. Respect the Lane A/B split in [AGENTS.md](../../AGENTS.md), including weather audio, story, combat and companion ownership.

### Proposed shared contract

These names are design suggestions. E01 should reconcile them with the real exports and publish one tested contract before dependent workers integrate.

```text
Existing clock + weather + events
              ↓
       updateEnv once
              ↓
 Profile defaults → biome → map settings → local zone at sample point
              ↓
 Moisture, disturbance and activity updated on simulation time
              ↓
 Shared read-only samples → visuals, audio, companions, gameplay
```

- Keep one authoritative clock, weather transition and cloud field. Derive local conditions after existing event modifiers. Never write local shelter back to global rain. Preserve scripted overrides and apply map yaw once.
- Resolve static profile data on map load. Sample local exposure by position. A sheltered player and a tree outside the doorway must receive different rainfall in the same frame.
- Suggested API: `resolveProfile(mapEntry)`, `stepWorld(dt, env, state)`, `sampleSite(x, z, out)`, `releaseMap(id)`. Reuse caller-owned output objects. No per-frame registry scans or repeated texture construction.
- Proposed sample fields include `shelter`, `wetness`, `saturation`, `disturbance`, `visibility`, `wildlifeActivity` in [0,1], a material ID and wind vector. Document units, defaults, source, writer and reset behavior. Reuse existing ENV values wherever semantics match.
- Keep rendering per frame. Start slow environmental updates at 5 Hz and wildlife decisions at 2 Hz with interpolation. Treat these as experiments. Bound catch-up work after travel or tab suspension.
- Stable seeds derive from world seed, map, cell and subsystem. Audio randomness must not change animal placement. Quality changes only affect presentation. Release buffers, callbacks and sound nodes on map exit.
- World events remain authored. Ambient reactions may listen to them. Never infer story progression from a random weather roll.

### New map recipe

This **illustrative extension** goes inside an otherwise valid registry entry. Existing IDs, camera fields, bounds, interiors and asset requirements still apply. Do not paste it into production before E01 defines validation.

```json
{
  "biome": "temperate_forest",
  "environment": {
    "climate": "humid",
    "canopy": 0.85,
    "humidity": 0.82,
    "windExposure": 0.35,
    "drainage": 0.4,
    "ground": "soil",
    "acoustics": "woodland",
    "zones": [
      {"kind": "shelter", "center": [10, 12], "radius": 5, "strength": 0.8, "feather": 1}
    ]
  }
}
```

1. Register the map and select a biome. Alias existing biome names before introducing new keys. Keep old maps valid with no new fields.
2. Inherit defaults. Only override meaningful differences. Preserve explicit zeroes. Reject invalid ranges in tests and fall back safely for missing optional assets.
3. Resolve zone coordinates in the same space as the terrain. Verify map origin offsets. Blend zone edges, define overlap precedence and test doorways. Prefer existing shelter and surface metadata.
4. Supply local geometry only where necessary, such as a river boundary, canopy mask or basin floor. Keep renderer and simulation code free of map-number checks.
5. Travel in, enter and exit any room, leave and revisit. Confirm registration in the checker, correct yaw, matching footsteps, no duplicated voices and no residual lights.

**Biome library target** — Temperate forest, dense woodland, meadow, coastal, wetland, mountain, abandoned city, industrial, residential, underground and interior. Anomalous conditions are authored overlays. Begin with two contrasting existing environments. Add new profiles only when a location needs them.

## Parallel work board

Consult the implementation log for progress. Unstarted tickets are unclaimed. Existing features in the source table are starting points. Ticket IDs describe work, not permission to edit restricted files.

| ID | Owner role and proposed write set | Needs | Deliverable and acceptance check |
|---|---|---|---|
| E01 | Integrator · registry, ENV, shared wiring and contract tests | — | Audit current sources, record baseline costs, define defaults and sample contract. Existing maps and unknown-ID fixture resolve without edits to consumers. |
| E02 | Tools · standalone benchmark runner and fixtures | — | Capture six benchmark scenes and structured metrics. Discover maps from registry. Repeat a seed and compare spawn, clock, weather and camera. |
| E03 | Surface worker · proposed moisture module and own tests | E01 | Rain uptake, drainage, evaporation and bounded revisit state. Same simulated duration at 30 and 60 FPS gives equivalent wetness. |
| E04 | Visual worker · light, sky and atmospheric FX | E01, E02 | Improve directional scattering, contact shadows and distant fog. Verify both camera types, clear sky, night, dense mist and room transitions. |
| E05 | Vegetation worker · wind and proposed disturbance module | E01 | Grass bends and recovers, gusts reach trees and loose foliage coherently. No repeated mesh rebuilds or path changes. |
| E06 | Ecology worker · proposed habitat and wildlife modules | E01, E03 | Seeded insect activity in two biomes, rain suppression and gradual return. No indoor spawns or oscillation at thresholds. |
| E07 | Water worker · wet materials and proposed water adapter | E03 | Standing water and moving water share weather inputs. Verify puddle persistence, dry shelter, shoreline and low-tier fallback. |
| E08 | Audio owner · ambience and weather audio only | E01, E03, E06 | Rain surfaces, wind, wildlife and room occlusion crossfade. No duplicate loops after ten transitions. Reserve room for future music. |
| E09 | Companion owner · approved companion adapters | E01, E06 | Contextual attention, shelter and idle reactions with cooldowns. Preserve trust, player movement, scripted scenes and existing controls. |
| E10 | Climate and memory owner · proposed climate and history modules | E03, E07 | Derive humidity, visibility, pressure trend and recovery from the same weather driver. Test pause, travel and event restoration without changing saves. |
| E11 | Tools owner · standalone World Studio | E02, E03 | Preview weather, time, zones and costs using existing interfaces. No production globals or extra game startup work. |
| E12 | Integrator · integration, profiling and handoff | Completed tickets | Validate the first playable milestone, run regression matrix, record hardware limitations and remaining approvals. |

**Fastest order** — E01 and E02 start together. After the contract lands, E03, E04 and E05 can run separately. E06 and E07 share E03 outputs. E08 and E09 may prototype against fixtures while E06 is underway. Integrate dependencies first. E11 grows alongside the tools. E12 runs at each playable milestone. No two workers edit the same file concurrently. Reserve one Chromium queue per shared machine.

### Copyable worker briefs

Append one of these to the start prompt.

**E01 / E02 — foundation and evidence**

> Trace one frame from weather selection through ENV, room state and rendering. List every duplicate writer and map-ID special case with file and symbol. Keep geometry-specific exceptions. Publish a minimal profile resolver, synthetic map fixture and transition tests. The tools worker separately records existing visuals and costs before behavior changes. Give other workers a sample input, expected output, units and ownership table.

**E03 / E07 — ground and water**

> Start with soil, grass and asphalt. Compute local rain from effective precipitation and shelter. Track fast surface wetness separately from slower soil saturation. For stable recovery, interpolate toward a target using 1 − exp(−rate × elapsed). Test saturation caps, drainage, shade, repeated storms, dry intervals and map re-entry. Feed wetness into existing wet materials before adding another pass. Extend to mud, gravel, concrete, wood, metal, stone, sand and shallow water. Each material defines absorption, drying, reflection, splash, footprint and sound properties. Add ripples, dew and drips first. Later support rivers, ponds, ocean glints, shoreline foam and flooded roads.

**E04 / E05 — lighting and movement**

> Use the existing key direction, cloud density, wind drift and quality settings. Measure a fixed view in clear, cloudy, mist and storm conditions. Keep fog anchored as the camera moves. Separate crown light from understory shadow, preserve sprite readability and avoid bright foliage streaks. Vegetation uses category stiffness, height and local shelter. Bend nearby grass under footsteps and recover smoothly. Drive leaf flutter, cables and branches at distinct frequencies from the same gust. Verify no leaf, shadow or rope detaches during movement.

**E06 / E09 — ecology and companions**

> Deliver one complete species behavior before widening the roster. Begin with insects near habitat anchors. Use active, sheltering and returning states with separate enter and leave thresholds. Cap density by habitat and quality. Add dawn birds, perches, startled flocks, dusk fireflies, moths near active lamps and amphibians near wet areas only when art and canon permit. Reuse the same activity sample for visuals and sound. Shu is a black female tuxedo cat. Bimo is a dark brown German Shepherd. The player is the Logbook Drifter. Use ear turns, glances, idle settling and shelter preferences only where supported. Do not invent dialogue, enemies, quests, rewards or trust rules.

**E08 / E10 — sound, weather and memory**

> Model one storm passing over different surfaces. The station roof, forest floor and city street hear the same storm through different shelter and material responses. Attenuate and filter exterior sources indoors. Test doorways, mute, pause and repeated travel. Keep musical cues out of this milestone. Store only compact in-session summaries for unloaded maps. Reconstruct elapsed wetness from bounded weather history. Never replay old sounds or spawn every missed particle. Treat black rain and unusual sky events as authored conditions. Propose any persistent schema separately to the save owner.

**E11 / E12 — authoring and review**

> Make it easy to compare the same scene under two configurations. Provide map, room, hour, weather, quality, seed and camera controls. Display wind vectors, wetness, shelter, habitat density, active voices and timings. Export reproducible scene settings and comparison sheets outside production assets. Use a standalone page or harness. Verify leaving the tool creates no runtime dependencies.

## Art direction

The target is an original, quiet, post-collapse HD-2D world. Siharu's Octopath Traveler references highlight sharp characters, amber pools of light, blue night fill, soft foregrounds and sparkling water. Preserve Cygnus artwork and composition. Use atmosphere to direct attention.

**Interior decision takes precedence** — At `2b2285b` Siharu preferred the earlier, subtler interior image on the left. Preserve that blur kernel, restrained bloom and matching Drifter tint. Do not reapply the exterior orange grade indoors. Keep local window, door, dust, roof and lamp effects.

| Place | Desired feeling | Check |
|---|---|---|
| WNCORE Station | Fragile safety | Warm windows stay readable through blue rain |
| Silvan | Watchful woodland | Layered canopy, soft mist, shafts only through gaps |
| Overlook | Scale and isolation | City breaks through low fog, sea retains detail, rope stays aligned |
| Meadow | Temporary peace | Wind waves, dew, insects, no horizontal fog stripe |
| Wet Road | Isolation | Broken reflections and moving foliage guide travel |
| Embankment | Exposure | Long sight lines and stronger winds without blown highlights |
| City | Human absence | Light in scattered windows, echoes and rain on hard surfaces |

**Daily progression** — Pre-dawn indigo and residual mist, pale sunrise, low golden light, crisp midday, warmer afternoon, amber sunset, violet dusk, blue moonlight. Interpolate continuously. Weather can mute the palette. Preserve zero shafts under clear or fully covered skies, no moon rings, and no sharp solar disc through dense mist. The sky remains dynamic.

**Longer-term rendering** — Prototype depth-aware focus, ambient occlusion, contact shadows, local volumetric lamp glow, wet reflections and gradual exposure adaptation separately. Current focus uses screen height. Compare against the existing approach before adding render targets. Consider gentle camera easing, look-ahead and foreground parallax with reduced-motion support. Keep movement responsive.

**Small moments** — Ambient events declare habitat, time window, weather, recent history, probability per simulated interval, cooldown and maximum simultaneous instances. Examples include a gate swaying, leaves shedding rain and fireflies returning. Environmental storytelling props such as an abandoned meal or a maintenance cart require appropriate approved art and narrative context. Consult [the storytelling spec](../../docs/ENV_STORYTELLING_SPEC.md). Do not invent canon.

## Performance and memory

Use these as initial experiments, then adjust from measurements.

| Distance in world units | Work |
|---|---|
| 0–12 | Footsteps, local bends, splashes and nearby interaction |
| 12–35 | Active wildlife, vegetation and sound emitters |
| 35–100 | Batched motion and sparse decisions |
| 100–500 | Distant silhouettes, shared wind and reduced detail |
| Beyond view or unloaded | Coarse state and elapsed-time recovery only |

Use spatial cells, instance batching, bounded pools and hysteresis at distance boundaries. Confirm units and camera scale before choosing thresholds. Short-lived marks, particles and sound events expire. Moisture, disturbance and habitat activity can survive travel. Permanent facilities, exploration and story states remain with their current owners.

- **Low** retains readable lighting, essential cues, simple fog and sparse effects.
- **Medium** adds layered haze, local disturbance and selective reflections.
- **High** adds richer canopy movement, more wildlife and improved scattering.
- **Ultra** is an experimental target for depth-aware focus and additional samples. Map these intentions onto existing quality controls first.
- Measure warm frame time p50 and p95, draw calls, triangles, textures, active particles, voices and heap trend on the same device and viewport. Compare ten travel cycles. Investigate monotonic growth. At 60 FPS the entire frame has 16.7 ms, at 30 FPS 33.3 ms. Establish actual subsystem budgets from hardware traces. Headless software rendering is useful for correctness only.

## Validation

### Six recurring scenes

| Scene | Setup | Reject if |
|---|---|---|
| Station | Map 0, 00:00 rain | Windows disappear, shelter leaks, rain audio doubles |
| Silvan | Map 1, 06:30 mist | Solar disc cuts through fog, canopy or wildlife freezes |
| Overlook | Map 3, 18:30 cloudy, arrive directly from station | Sea clips white, mountains vanish, player loses focus |
| Meadow | Map 4, 08:00 storm into clearing | Moisture disappears instantly, mist bands follow camera |
| City | Map 2, 17:00 storm | Wet streets blind the player, shelter has no effect |
| Cottage | Station room cottage, 18:15 storm | Orange wash, exterior fog, Drifter tint mismatch |

Also check city-to-Overlook rope travel, Wet Road and Embankment. Hold viewport, spawn, seed, camera, weather and hour constant for comparisons. Record a short walk and weather transition. Inspect both stills and motion. Verify that the physical weather values changed along with the label.

### Commands

From the repository root with Node, Playwright and Chromium available, run each browser job sequentially. The environment checker can start its own server. The room matrix expects a running game server.

```sh
git diff --check
for f in tests/*.test.mjs; do node --test "$f" || exit 1; done
node tools/env_check.mjs
# If needed, start in a separate terminal
python3 -m http.server 3000 --bind 127.0.0.1
# Back in the test terminal
node tools/interior_matrix.mjs --url http://127.0.0.1:3000/ --shots /tmp/env2-rooms
```

For a quick room check append `--room cottage`. At the planning baseline the environment checker covers seven registered maps × six hours × eight presets. The full indoor matrix captures ten rooms × three times × three weathers. Counts can grow. A passing matrix alone cannot establish artistic quality, sound behavior or GPU performance.

**Regression checklist**

- [ ] Unknown map fixture resolves defaults. Zero overrides survive. No missing habitat crashes.
- [ ] Identical seed and simulation time yield equivalent state at different frame rates.
- [ ] Enter, exit, travel, pause, resume and revisit leave no stale uniforms or duplicated resources.
- [ ] Weather and story overrides restore cleanly. World yaw and ground shadows agree.
- [ ] Clear, mist, downpour, black rain, dusk and night remain readable.
- [ ] Low quality, reduced motion, narrow screens and muted audio preserve essential cues.
- [ ] Before and after evidence, measured costs and unresolved issues are attached.

## Handoff

Only the integrator updates shared progress files during parallel implementation. Each worker returns this block before context runs low. Keep [PROGRESS_STATUS.md](../../PROGRESS_STATUS.md) current and update AGENTS.md when durable rules change.

```text
Ticket / owner / status (planned, active, blocked, verified, integrated)
Base SHA / branch / commit SHA / push status
Files changed and interfaces introduced
What works in game and what is fixture-only
Exact commands, counts, failures and skipped checks
Screenshots or audio evidence and reproducible scene settings
Performance device, settings, before and after, or unmeasured
Known issues, dependencies and decisions for Siharu
Next exact action, file and symbol
```

**Recommended next assignment** — Review the World Studio route on a physical GPU and a low-end device, listen across actual doors, and observe a recruited party around shelter in the modular city. Compare footage against the acceptance criteria before adjusting the grade. Keep music pending until Siharu supplies tracks.
