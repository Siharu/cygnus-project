# EXPERIMENTAL AREA — DO NOT MERGE

> This branch (`experiment/area`) is strictly experimental. It is a sandbox for prototypes, tests, and non-serious experimentation, not production development.
>
> **Never merge, push, cherry-pick, or transfer experimental changes into `main`, `feature/env-bundle`, or any other active development branch. Do not open integration pull requests or promote experimental deployments to production. Keep all experimental work isolated on this branch.**
>
> These branch-specific rules take precedence over the historical workflow instructions below.

---

# AGENTS.md — start here

> Start with [the current handoff](PROGRESS_STATUS.md). Gameplay through `5148b92` is on `feature/env-bundle`. [Earlier field reviews and capture commands](docs/archive/FIELD_CHECKPOINTS.md) cover the individual maps. Keep the changes local pending review. City to overlook starts on the rope, so capture the overlook from the hub.

> Ground and footsteps are under local review. Wildlife is paused. See PROGRESS_STATUS.md for map coverage.
> Review layered skies and outdoor emission with tools/sky_layers.json. Read PROGRESS_STATUS.md first. Hold the push for user review.

> Startup uses assets/relay-night.webp and revealTitle in title_menu.js. Keep the loading still independent of WebGL boot. Read PROGRESS_STATUS.md for cloud tempo and moonlight changes.

> **Day clouds on feature/env-bundle.** Review tools/day_clouds.json and PROGRESS_STATUS.md. Title and gameplay use the same sky dome. Keep the weather and shadow sampler separate from fine visual detail.

> **Outdoor nights on feature/env-bundle.** See PROGRESS_STATUS.md and tools/night_light.json for the review route. Keep the shared night treatment in src/env/light.js and the station puddle pass separate from city reflections.

> **Previous handoff after 02eb01a on feature/env-bundle.** Review shared night clouds with tools/night_clouds.json. Keep the sky depth mask and avoid additive moon sprites. See PROGRESS_STATUS.md for the capture command.

> **Previous handoff after 78f1399.** Read the first section of PROGRESS_STATUS.md. The integrated enemy ecosystem lives in src/station/enemy_ecosystem.js. Keep one update path, the full warning before harm and the safe map gates. Preserve the reduced lamp bloom from 9b27f6e and the sky depth mask from 27aa828. Music remains pending.

> **Previous checkpoint after 9fbe4aa on feature/env-bundle.** Environment 2.0 living world pass pushed after the relay chair work. Fetch and fast-forward this branch only. Keep main untouched. Music is pending Siharu's tracks. Preserve ambient sound and the restored relay0 furniture. Read the top of PROGRESS_STATUS.md and the World Studio section in legacy/docs/ENVIRONMENT_2.0.md before continuing. Next work is validation on hardware, live companion shelter navigation and the expanded route. Run one Chromium job at a time.

> [PROGRESS_STATUS.md](PROGRESS_STATUS.md) is the live implementation status. Older plans are historical acceptance/reference material, not instructions to restart their branches.


Handoff for any AI agent working on this repo. Written 2026-12-09, handoff section updated 2026-12-16.

## Relay interior art

Keep the original painted furniture sprites on relay0, including all desks and both chair orientations. The wall clock follows ENV.time.hour. Relay1 uses modular equipment. Relay2 uses three custom chairs with the same worn finish. The original folding_chair layout entries remain the placement anchors. Select each model by table side in briefingChair(). The modular desk and chair models remain available but unused.

Relay pickups use visual offsets in interior.js to match the painted surfaces. Keep interaction coordinates accessible. The original milk_carton.png shows a sandwich. Use relay_milk.svg for the carton.

## Environment 2.0

E06 fireflies — Station and Silvan use src/env/fireflies.js. Keep the existing Meadow effect separate. Use tests/fireflies.test.mjs for world anchoring, disturbance and shelter.

Modular city handoff — Integrated Antigravity gables from c09a7c8. Keep userData.modularType on static meshes and material group 2 on roof triangles. The shared shadow pass reads the mesh and bakeRoofs uses that group for visual rain cover. Keep the one-byte height texture compatible with both WebGL versions. See E07 in legacy/docs/ENVIRONMENT_2.0.md before changing geometry or streamed pavement.

Sheltered air — Use airCover in src/env/ground_air.js for low fog and storm particles. Modular roofs use world height. Authored masks fade with height above ground. Keep this visual response separate from gameplay exposure.

Storm recovery — The existing moisture clock also advances canopy water and wildlife disturbance. Keep it once per frame. Drips share nearby foliage and the storm particle allowance. See the recovery notes in legacy/docs/ENVIRONMENT_2.0.md.

Leaf litter — src/env/leaf_litter.js reads foliage sprites, shadow casters, wind cards and habitat.river. Keep the pool within the storm debris budget. At 85% capacity older settled leaves make room for new gusts. Read local film through moisture.sample. The soft sprite trail in wind.js clears on travel and reduced motion. Test with tests/leaf_litter.test.mjs.

Object shadows — For wrapped sprites and rigid models see [the registration example](legacy/docs/ENVIRONMENT_2.0.md#object-shadows). Depth-writing surfaces receive automatically on WebGL2. Register the caster once, release it on unload, and avoid duplicate sprite and proxy casters. Keep the stencil ground path intact.

Cloud receivers — WebGL2 uses the resolved depth-stencil texture in light.js. Keep depth writes on for opaque and alpha-tested receivers. Check Silvan WNC-01B with broken clouds and verify both camera types with env_check. Leave stencil settings alone.

Low sun reference — Compare Silvan WNC-01B at 06:30 and 18:30 clear. Check the path and lantern against shaded foliage. At cloudy noon advance ENV.cloud offsets with the camera fixed to review ground shadow travel. Keep the shared wind and sky field in sync.

High sun reference — Check the Silvan WNC-01B clearing near world (924, -28) at 14:00 clear before tuning bloom. Preserve readable concrete and player silhouettes. The outdoor response in light.js eases off in low sun, thick mist and full overcast. Use biome canopy density instead of map IDs.

Read [legacy/docs/ENVIRONMENT_2.0.md](legacy/docs/ENVIRONMENT_2.0.md) for the historical living-world plan and worker assignments; consult [ENV contract](docs/ENV_CONTRACT.md) and [world-light consolidation](docs/WORLD_LIGHTING_DEPENDENCY_AUDIT.md) for the active contract. Continue from the latest status in [PROGRESS_STATUS.md](PROGRESS_STATUS.md). Use [site.js](src/env/site.js) for raw site conditions and `moisture.sample` in [moisture.js](src/env/moisture.js) for local ground water. The main loop already advances moisture, so rendering and audio consumers must only read it. Keep player exposure and the frozen ENV schema intact. Preserve the restored indoor look at `2b2285b`, including the room-specific focus, glow and Drifter tint.

## The project
- **A Different Sky** (formerly Drifter's Tale): an atmospheric HD-2D exploration game at WNCORE Station 01.
- Part of the **Cygnus Signal Series** (novel, games, ARG; 88.7 FM runs through all of them).
- Author: Siharu, solo dev, Haru Nexis Studio.
- Tone: quiet, post-collapse, lived-in then left. Atmosphere over gameplay systems.
- Three.js r187 (local modules in `lib/three-r187/`, global `THREE` facade), plain ES modules, **no build step**. The archived r128 tools remain isolated; the live game requires WebGL2.
- Live: https://drifter-tale.vercel.app (Vercel project `drifter-tale`; pushed branches get previews).

## How to work with Siharu
- Terse and direct. Act, don't ask long question rounds.
- Read the reference files and look at the art. Don't guess from descriptions.
- Say honestly what is rough or untested.
- Show screenshots for anything visual. Send short progress notes on long tasks.
- Rotate and fit placed art so it sits well in the scene; don't drop it in as-is.

## Git rules
- Work on a feature branch. Never push unfinished work to `main`.
- Never reset or discard existing changes. Keep changes modular.
- **Do not merge into `main` until Siharu has seen it and approved.**

## PICK UP HERE — feature/env-bundle

**Start from `feature/env-bundle`.** The earlier checkpoint `wip/master-bundle-2026-12-16` (e227fdd) and all six WIP snapshot branches are already ancestors. Do not merge the snapshots again. Never push to `main`. Keep user changes. Read the top of `PROGRESS_STATUS.md` for the latest results and remaining checks, then the relevant parts of `docs/archive/MASTER_BUNDLE.md` for acceptance criteria.

If the cloud checkout is still pinned to an earlier commit, check `git status -sb` first. With a clean tree run:

    git fetch origin refs/heads/feature/env-bundle:refs/remotes/origin/feature/env-bundle
    git switch feature/env-bundle || git switch -c feature/env-bundle --track origin/feature/env-bundle
    git merge --ff-only origin/feature/env-bundle

If work has diverged, inspect it before integrating. Continue on `feature/env-bundle` (or a short-lived sub-branch off it). Use the existing checkout, one Chromium job at a time.

### AI Work Split (Siharu, 2026-12-16)

To avoid file collisions and use each model's strengths while quotas refresh, work is split into two non-overlapping lanes:

#### Lane A — Codex (Astra 6.3): Atmosphere, Sky, Lighting, Storm FX, Interior Mood
**Owns:** `src/station/cliff.js` (Overlook visuals), `tools/sky_proto.html`, `src/env/cloud_field.js`, `src/env/light.js`, `src/env/storm.js`, `src/env/interior_mood.js`, `src/station/city_sea.js` (sky shader), `src/station/atmos_fx.js`, `src/station/lighting.js`, `src/station/moon_shadow.js`, `src/station/wind.js`, `src/station/weather.js` (visual/particle sections ONLY), `src/station/interior.js`, `src/station/interiors_hub.js`, `tools/env_check.mjs`, `tools/interior_matrix.mjs`.

**Lane A resumed.** Preserve `src/env/leaf_litter.js`, `src/env/site.js`, `src/env/moisture.js` and `src/env/ground_air.js` integration; resume from the live progress summary rather than the old snapshots.
**Lane A handoff** — The approved sky is wired into play. The prototype imports the same `SKY_FRAG` from `city_sea.js`. Change it there to keep the two views together. `bindGameSky(TOD)` attaches the cloud sampler on game start. The title runs before the first ENV update. Keep cloud drift in `ENV.cloud.offsetX/Z` and apply map yaw only once. Shaft brightness is limited across overlapping rays in `light.js`.

Siharu prefers the softer original overcast and mist. Reserve strong rays for broken clouds. Dense mist should obscure the solar disc and soften distant trees. Keep clear skies free of rays, preserve detail at night and avoid moon rings. The universal atmosphere pass lives in `src/env/light.js`. The Overlook in `cliff.js` samples valley fog along view rays. Keep the walking strip level for player, shadow and rope alignment. Compare map 3 overcast at 15:00, cloudy at 17:00, and map 4 mist at 17:00 before changing contrast.

**Game-wide atmosphere** — New maps inherit `ATMOSPHERE_GLSL` through the existing game camera and post pass. Register map data in `MAP_ENV` and supply the usual camera, ground elevation and room state. Avoid map-ID branches for grading, darkening, near-ground mist or scattering. Tune shared response in `src/env/light.js` and source weather from ENV. Scene-specific geometry and true height-dependent effects stay local. Rooms retain authored lights and use the shared grade at reduced strength. The title bypasses it. The lightweight tier skips the extra noise and beam taps.

**Art direction across the game** — Siharu supplied HD-2D lighting references. Keep sprites legible in a sharp band, foreground and distance soft, lamp highlights amber against cooler fill and low suns richly coloured. Tune the shared `FOCUS_GLSL` and `ATMOSPHERE_GLSL` in light.js. The exterior focus effect is screen-space, so check player framing and bright foreground plants during traversal. Compare 18:30 cloudy Overlook, midnight station, misty Silvan and dusk cottage. Avoid clipping the entire sea white or adding a sharp band of fog across the Meadow.

**Overlook review** — Siharu asked for a much stronger change after `424f1b1`. Keep the foreground cool and sheltered, with light catching the crowns and opening onto the city. Check that the drifting fog breaks around rooftops and leaves parts of the forest visible. The new `uBeam` pass samples bright openings in the rendered scene. It inherits the key light's weather envelope and turns off on the lowest tier. Check for streaks on camera movement, especially near bright leaves. Compare on a real GPU before increasing the sample count.

Run the unit suite, then `node tools/env_check.mjs` (six hours × eight weather presets per registered map). With a static game server on port 3000, run `node tools/interior_matrix.mjs --shots /workspace/review/rooms`. Run one Chromium job at a time. Read the current results in `PROGRESS_STATUS.md`.

#### Lane B — Antigravity (Gemini / Claude): Enemies, Combat Feel & SFX, Exposure, Audio, Map Chart, Cleanup
**Owns:** `src/station/enemies.js`, `src/station/enemy_roster.js`, `src/station/enemy_senses.js`, `src/station/enemy_spawns.js`, `src/station/sfx.js`, `src/env/ambience.js`, `src/station/weather.js` (audio sections ONLY), `src/env/exposure.js`, `src/station/vitals.js`, `src/env/chart_env.js`, `src/station/story/*`, `tools/enemy_probe.mjs`, `tools/audio_levels.mjs`, cleanup/quarantine.
**Current priorities from Siharu (2026-12-17):**
- Gemini Antigravity is actively working on HUD and related systems, including the Logbook; do not edit its source files during docs work.
- Maps 0 and 1 are permanently enemy-free, including after visiting the city. Non-city threats require the city visit flag; maps 3–6 currently have empty spawn lists. City roster, memory/senses, Oldbones deferred, Ghuul presence and Aquatic seafront sighting remain as implemented. Gating assertions exist in tests/enemies.test.mjs. Combat contact timing, hit-stop, camera shake, recoil and hit feedback are implemented; playtest and audio review remain.
- Curated journal artwork: Five asset-first first-person journal PNGs (station, silvan, city, relay, sighting) replace the rejected low-poly renders at 432×270 in `assets/game/journal/`. Reproduce with `node tools/render_journal_scenes.mjs`. Uses the actual foliage, rocks, station mast/buildings, city POI and interior rack art; city/rack painted faces are rectified onto perspective geometry, with shared atmosphere and the production `applyPolaroidFilter`. Actions run `49969852781` passed and all five images were visually inspected. These are reconstructed perspectives, not exact gameplay screenshots. Lane B wired FILES at `33fd693` and owns UI checks.
- Logbook: `4ea5bd0` added live 216×135 JPEG field photos, Polaroid/graphite filters, a 24-image cap and record/location lookup; `9cb4a66` added an optional eye-level render path; `0a17c45` limits automatic Polaroids to arrivals on perspective maps 3–6 and prioritizes curated PNGs in `story/art.js`. The curated FILES mapping landed in `33fd693`; procedural artwork remains fallback. Graphite trigger, save/load round-trip, capture timing and browser performance still need verification. Save format remains 4.
- Hold C1/C4 cleanup until Siharu resolves the three retention questions.

### Task board

| Piece | Owner Lane | Status | Next step |
|---|---|---|---|
| Chapter 1 continuity | Codex | Calls, search markers and animal care in local review | Check the complete route and reduced motion on device |
| Foundation + chart | Lane B | Integrated (`env.js`, `maps_env.js`, `chart_env.js`, HUD) | Polish/verify unlocked chart |
| Sky + Clouds | Lane A (Codex) | Shared dome, denser overcast and cloud sampler integrated | Check the look and GPU budget on device |
| Light + Shafts | Lane A (Codex) | Broad rays through gaps, subdued mist, Overlook valley scattering | Profile on hardware and review with Siharu |
| Storm FX | Lane A (Codex) | Captured and reviewed on maps 0, 1, 3, 4, 5, 6 | Check frame time on hardware |
| Interiors | Lane A (Codex) | 90/90 combinations captured, ten room sheets reviewed | Repeat matrix after changes to room lighting |
| Enemies | Lane B (Antigravity) | Gating and roster integrated | Re-run enemy probe; review actual play |
| Attack Feel & SFX | Lane B (Antigravity) | Contact feedback implemented | Playtest and check audio mix |
| Audio | Lane B (Antigravity) | Integrated | Check `audio_levels.mjs` + combat SFX mix |
| Exposure | Lane B (Antigravity) | Integrated (save v4) | Verify warning, shelter recovery, v3→v4 migration |
| Cleanup | Lane B (Antigravity) | C0/C1-prep/C2 done | Hold C1/C4 until Siharu answers the 3 asset questions |
| E01–E03 | Lane A / integrator | Profiles, benchmark, local moisture integrated | Preserve contract; verify current branch |
| E04–E05 | Lane A (Codex) | Local fog, object shade, cloud receivers and leaf litter integrated in part | Review low plant recovery and GPU cost on hardware |
| HUD / Logbook | Lane B (Gemini, active) | Compact status card; photo pipeline in progress; five curated PNGs rendered | Verify journal UI after wiring at `33fd693` |

The shared system is `ENV` in `src/env/env.js` with `MAP_ENV` per map. See `docs/ENV_CONTRACT.md` and `docs/NEW_MAP.md`.

### Rules that cost us time before (apply to every agent)
- Own your lane's files. In shared files (`main.js`, `weather.js`), keep edits minimal and in your own section only.
- Never touch `fixStencilMask()` or stencil settings on shadow materials (sprite shadows vanish).
- No new lighting system. Connect the existing `TOD` and `WX` through `ENV`. No per-map `if (MAP==4)` lighting tweaks; use `MAP_ENV`.
- No debug hooks (`__W.SSH`, `castDbg`) and no debug URL params in shipped code. Put probes in `tools/`.
- Only the exposure piece bumps `SAVE_VERSION` (currently 4).
- Never delete GLBs, Blender sources or `assets/enemies/*`. Cleanup only moves files into `_to_delete/`.
- **Story & enemy hard rules:** Do not invent held mysteries. **Zero enemies in map 0 (relay station / first area) and zero enemies in map 1 (Silvan). No enemies appear outside the city until the player has checked out the city (map 2).** Oldbones goes on a later map. Aquatic is a sighting only (seafront, map 2). Ghuul is sighting/presence only.
- No sky is locked on any map. Special sky events go through `registerSkyEvent`.
- Keep tunable constants (cold, wetness, particle counts, combat feel) in one block at the top of the file so Siharu can tune them.

### Checks before you call anything done
    for f in tests/*.test.mjs; do node --test "$f"; done    # run each test file separately
    node tools/env_check.mjs                                  # sun/moon/shadow agree on all 7 maps (needs Playwright)
    node tools/smoke.mjs                                      # 18/18 stops clean (about 7 min, software GL)
Install Playwright if missing: `npm i -g playwright && npx playwright install chromium`. Run one Chromium job at a time on small machines. Screenshots are required for anything visual. The sandbox renders in software, so Siharu must check frame time on his own device.

### If you are a different AI than the one that wrote this
- Style: terse, direct, honest about what is rough or untested. Short progress notes. Screenshots for visuals.
- Do not assume tools. Everything here uses plain git, node and Playwright.
- Keep this table and `PROGRESS_STATUS.md` current. When quota or time runs out, commit, push to `feature/env-bundle`, and update your row so the next agent can continue without asking.

## Earlier state (before the environment work)
- `integration/wave2-merge` holds wave 2: WNCORE steps 3-6, HUD, lighting. Tested at the time (125 unit, smoke 18/18). Older art work on `feature/drifter-sprites` (drifter sprites, furniture in all ten interiors, embankment road, Silvan lamps, Bimo scout, fading HUD labels, `main`'s relay lighting which Siharu prefers; keep it).
- Lighting: read `docs/LIGHTING_AUDIT.md` and `docs/LIGHTING_HANDOVER.md`. HUD: `docs/HUD_NOTES.md`.
- Gotcha: any material with `stencilWriteMask=0` must be followed by `fixStencilMask()` logic (see `main.js` loop) or all sprite shadows vanish.
- Cloud shadows: shared light.js covers both outdoor camera types; WebGL2 depth receivers added at `5d0e838` (plane fallback retained).
- The "separate Claude environmental module" Siharu mentioned is now this `src/env/` system. Do not start a competing lighting refactor.

## Maps
| id | place | camera |
|---|---|---|
| 0 | station / relay | isometric ortho |
| 1 | Silvan forest | isometric ortho |
| 2 | city (`???`) | isometric ortho |
| 3 | overlook | low perspective, 2D cards |
| 4 | meadow | low perspective, 2D cards |
| 5 | wet road | low perspective, 2D cards |
| 6 | embankment road (`embankment.js`) | low perspective, 2D cards |

On maps 0-2 the drifter uses material `pmat`; on 3-6, `cmat`.

## Code
- `src/station/main.js`: loop, player, travel, HUD, audio. `go(i)` (`window.__go`) opens relay rooms, `goB(id)` building rooms.
- Interiors: `interior.js` + `interior_layout.js` (relay rooms 0-2), `interiors_hub.js` + `interiors_hub_layout.js` (cottage, booth, wtower, shed, depot, wtch, ruin).
- `furniture.js`: Blender prop placements per room. Sprites in `assets/game/furniture/`.
- `lighting.js`, `weather.js`; story in `src/station/story/`; companions in `assets/companion/` — Shu and Bimo use **SpriteV2** (`SHU_BIMO_sprite_pack_v2/`) by default, with 3D GLBs (`assets/companion/final/`) kept as opt-in (`?glb` / `?model3d=1`) and `?v1` fallback.
- Asset inventory & quarantine status: see `assets/README.md` and `docs/DEDUPE_LIST.md`.
- Player atlases `assets/game/player*.png`: 64x96 cells, rows N,NE,E,SE,S,SW,W,NW. Walk 8 frames, run 8, idle 6, swing 6. Climb is the older art on purpose.

## Run and check
    npx serve .
    for f in tests/*.test.mjs; do node --test "$f" || exit 1; done
    node tools/smoke.mjs           # every map + interior in headless Chromium (needs Playwright)

Also load the game and check for page errors; tests do not cover visuals.

## Art
Detailed pixel art, dark outline, muted worn colours. Isometric camera: pitch 35.264, yaw 45. Full brief: `legacy/docs/BLENDER_PROPS.md`.

## Story
Act One, Part 1 is the current release. See "Story plan" in `legacy/docs/PLAN.md`. Do not raise, answer or invent the held mysteries.

## Next
First: live `PROGRESS_STATUS.md` and the task board above. Use `legacy/docs/ENVIRONMENT_2.0.md` for the historical living-world design. Older backlog items below are historical or need revalidation:
1. Furniture polish: booth drawer crowds the exit door; some pump-room wall pieces barely show; drifter too bright near lamps in pump room, shed, depot.
2. Buildify city test: make a small sample block in this art style and see if it works in-game. File on Siharu's PC: `D:\buildify_1.0.blend`. Not started.
3. More maps and scenic places before more story (Siharu's direction). Rail-crossing scene is an idea.
4. Drifter sprites: dim and soft at isometric size (outline offered, not requested); some roll frames clipped; dark blocks under boots on a few frames.

Drifter Blender source on Siharu's PC: `D:\drifter\drifter_boxtrace_wide_runfix.blend`.

## Needs improvement

**Looks**
- Drifter is hard to see on the dark relay map; sprites are soft at isometric size. A dark outline may help.
- Drifter too bright near lamps in pump room, shed, depot.
- Some roll frames clipped; dark blocks under boots on a few frames; rope climb is still the old art.
- Furniture: booth drawer crowds the exit; some pump-room wall pieces barely show.
- Hub floor tiles show notches and gaps.

**World**
- Silvan is a big forest with little to do; needs an area with its own character.
- City is exteriors only, and a richer one needs more assets.

**Gameplay**
- Low food/water has stamina and vignette penalties; exposure adds wetness and warmth. Review balance.
- No complete gameplay sequence beyond the Act One story yet.

**Technical** (details in `legacy/docs/PLAN.md`)
- Collider speed fix implemented in Foundation Plan Task 2; regression-test when changing movement.
- Shu and Bimo get stuck and can overlap (Task 3).
- City/overlook missing-art fallback exists in safe_img.js; other loader coverage remains a regression concern.
- `main.js` is large; split it one system at a time.
- Browser checks exist: smoke, HUD, env_check, interior matrix and benchmarks; fresh visual/hardware validation remains.

## Older docs
`docs/archive/NEXT_PLAN.md`, `docs/archive/MASTER_BUNDLE.md` and the earlier atmosphere prompts are historical plans. `IMPROVEMENTS.md` is the backlog; `legacy/docs/ENVIRONMENT_2.0.md` is the archived living-world design. `docs/LIGHTING_HANDOVER.md` and `docs/LIGHTING_AUDIT.md` retain historical context. `docs/HUD_NOTES.md` describes current controls. `README.md` is the public overview; `legacy/docs/PLAN.md` is the archived original foundation plan.
