# AGENTS.md — start here

Handoff for any AI agent working on this repo. Written 2026-12-09, handoff section updated 2026-12-16.

## The project
- **A Different Sky** (formerly Drifter's Tale): an atmospheric HD-2D exploration game at WNCORE Station 01.
- Part of the **Cygnus Signal Series** (novel, games, ARG; 88.7 FM runs through all of them).
- Author: Siharu, solo dev, Haru Nexis Studio.
- Tone: quiet, post-collapse, lived-in then left. Atmosphere over gameplay systems.
- Three.js r128 (`lib/three.min.js`, global `THREE`), plain ES modules, **no build step**, no root `package.json`, no new dependencies.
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

## PICK UP HERE (handoff, 2026-12-16)

This section is for ANY agent (Claude, Gemini, ChatGPT/Codex, a human). Work was done by several agents in parallel and stopped when model quota ran out. Everything below is on GitHub (`Siharu/cygnus-project`); you need nothing from the old session. Read this section, then `MASTER_BUNDLE.md` (the full plan, decisions and per-agent specs) and `PROGRESS_STATUS.md`.

### Where things are
- **Checkpoint branch (start from this): `wip/master-bundle-2026-12-16`.** It is `integration/wave2-merge` + four finished pieces: foundation, sky prototype, map chart, cleanup. 149 unit tests pass.
- **Never push to `main`.** Siharu reviews before any `main` merge.
- The shared design: one `ENV` object (`src/env/env.js`) that every system reads (sun, moon, key light, clouds, weather, wind, exposure). Per-map data lives in `MAP_ENV` (`src/env/maps_env.js`). Contract: `docs/ENV_CONTRACT.md`. New map checklist: `docs/NEW_MAP.md`.

### Task board
| Piece | Status | Where the work is | Next step |
|---|---|---|---|
| Foundation (`ENV`, `MAP_ENV`, 16-day moon) | **done, verified** | `feature/env-foundation` `7d47cdd`, merged in checkpoint | none |
| Map chart (declutter, lit by key light, moon phase) | **done, verified** | `feature/env-map-chart` `db838d0`, merged | pass imported `ENV` to `map3d.js` instead of `window.__ENV` (one line) |
| Cleanup (manifest, dedupe list, `_to_delete/`) | **done, verified (C0, C1-prep, C2)** | `feature/repo-cleanup` `d402805`, merged | C1 loader-path edits and C4 delete wait for the other pieces to merge; needs Siharu's answers (see `PROGRESS_STATUS.md`) |
| Sky (clouds, moon behind cloud, sunset) | **prototype done, game wiring NOT started** | `feature/env-sky` `c177357`, merged | **Blocked on Siharu approving the look** (`tools/sky_proto.html`). Then wire `city_sea.js` sky shader and `setCloudDensityFn` |
| Storm and wind FX | half built, untested | `wip/snapshot-env-storm-fx` | check `src/env/storm.js` against the spec, run tests, smoke, 3 storm screenshots |
| Interior mood (window light, weather in rooms) | half built, untested | `wip/snapshot-env-interior-mood` | same |
| Exposure (cold, wet, shelter; bumps `SAVE_VERSION` 3 to 4) | half built, untested | `wip/snapshot-env-exposure` | same. It is the ONLY piece allowed to bump `SAVE_VERSION` |
| Light (one key light, shafts, cloud shadows on all maps) | early | `wip/snapshot-env-light` | same |
| Audio (muffled rain per room, thunder) | early, lower priority | `wip/snapshot-env-audio` | same. Conflicts with storm in `weather.js` (storm = visuals, audio = sound) |
| Enemies (memory, per-creature AI, safe base) | mostly built, 148 tests passed per its author, no probe or smoke yet | `wip/snapshot-env-enemies` | run `tools/enemy_probe.mjs`, smoke, screenshots |

Snapshot branches hold one commit of the author's uncommitted files on top of the base branch noted in `PROGRESS_STATUS.md`. They are unreviewed. Treat them as a head start, not as finished code.

### How to resume a piece
1. `git fetch origin && git checkout -b feature/env-<piece> origin/wip/snapshot-env-<piece>`.
2. `git merge origin/wip/master-bundle-2026-12-16` (resolve conflicts; `main.js` is the usual one, keep both sides' hook lines).
3. Read the piece's spec in `MASTER_BUNDLE.md` (Part 2 section 4 and Part 4; enemies are Part 3).
4. Finish it, run the checks below, push the branch, and add a row of notes to `PROGRESS_STATUS.md`.
5. Merge order when combining: foundation, light, sky, storm, audio, interior, exposure, chart, enemies, cleanup.

### Rules that cost us time before (apply to every agent)
- Own your files. In other people's files, add only one-line hooks. `main.js` is shared and huge: put logic in `src/env/*.js` or your own module.
- Never touch `fixStencilMask()` or stencil settings on shadow materials (sprite shadows vanish).
- No new lighting system. Connect the existing `TOD` and `WX` through `ENV`. No per-map `if (MAP==4)` lighting tweaks; use `MAP_ENV`.
- No debug hooks (`__W.SSH`, `castDbg`) and no debug URL params in shipped code. Put probes in `tools/`.
- Only the exposure piece bumps `SAVE_VERSION`.
- Never delete GLBs, Blender sources or `assets/enemies/*`. Cleanup only moves files into `_to_delete/`.
- No invented story: do not answer the held mysteries. Station base is a safe zone: no enemies inside the compound. Oldbones goes on a later map. Aquatic is a sighting only (seafront, map 2).
- No sky is locked on any map. Special sky events go through `registerSkyEvent`.
- Keep constants (cold, wetness, particle counts) in one block at the top of the file so Siharu can tune them.

### Checks before you call anything done
    for f in tests/*.test.mjs; do node --test "$f"; done    # 149 pass on the checkpoint branch
    node tools/env_check.mjs                                  # sun/moon/shadow agree on all 7 maps (needs Playwright)
    node tools/smoke.mjs                                      # 18/18 stops clean (about 7 min, software GL)
Install Playwright if missing: `npm i -g playwright && npx playwright install chromium`. Run one Chromium job at a time on small machines. Screenshots are required for anything visual. The sandbox renders in software, so Siharu must check frame time on his own device.

### If you are a different AI than the one that wrote this
- Style: terse, direct, honest about what is rough or untested. Short progress notes. Screenshots for visuals.
- Do not assume tools. Everything here uses plain git, node and Playwright.
- Keep this table current. When quota or time runs out, commit, push your branch, and update the row so the next agent can continue without asking.

## Earlier state (before the environment work)
- `integration/wave2-merge` holds wave 2: WNCORE steps 3-6, HUD, lighting. Tested at the time (125 unit, smoke 18/18). Older art work on `feature/drifter-sprites` (drifter sprites, furniture in all ten interiors, embankment road, Silvan lamps, Bimo scout, fading HUD labels, `main`'s relay lighting which Siharu prefers; keep it).
- Lighting: read `docs/LIGHTING_AUDIT.md` and `docs/LIGHTING_HANDOVER.md`. HUD: `docs/HUD_NOTES.md`.
- Gotcha: any material with `stencilWriteMask=0` must be followed by `fixStencilMask()` logic (see `main.js` loop) or all sprite shadows vanish.
- Cloud shadows: older notes say only iso maps 0-2 have them (post shader `pu.ck`). `main.js` also has a perspective path (`pu.uPer`), so this may be stale; the light piece should verify on maps 3-6.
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
    node --test tests/*.test.mjs   # 149 passed on the checkpoint branch, 2026-12-16
    node tools/smoke.mjs           # every map + interior in headless Chromium (needs Playwright)

Also load the game and check for page errors; tests do not cover visuals.

## Art
Detailed pixel art, dark outline, muted worn colours. Isometric camera: pitch 35.264, yaw 45. Full brief: `BLENDER_PROPS.md`.

## Story
Act One, Part 1 is the current release. See "Story plan" in `PLAN.md`. Do not raise, answer or invent the held mysteries.

## Next
First: the task board in "PICK UP HERE" above. Then `NEXT_PLAN.md` (partly superseded by `MASTER_BUNDLE.md`) for the plan after wave 2 (environment module, dappled canopy light, review and merge). Older list:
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
- Low food and water only warn; no consequences.
- No complete gameplay sequence beyond the Act One story yet.

**Technical** (details in `PLAN.md`)
- Being pushed out of a collider can add speed (Task 2).
- Shu and Bimo get stuck and can overlap (Task 3).
- A missing map image stops that map loading.
- `main.js` is large; split it one system at a time.
- No visual or page-load tests.

## Older docs
`NEXT_PLAN.md` is the current plan after wave 2 (read it first). `IMPROVEMENTS.md` is the backlog. `docs/LIGHTING_HANDOVER.md` is the handover for lighting and shadow work; `docs/LIGHTING_AUDIT.md` and `docs/HUD_NOTES.md` cover the wave-2 lighting and HUD work. `README.md` is the public overview. `PLAN.md` holds open technical tasks; its map list is older than the table above.
