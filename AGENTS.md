# AGENTS.md — start here

Handoff for any AI agent working on this repo. Written 2026-12-09.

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

## Current state
- Newest work is on **`integration/wave2-merge`** (see Wave 2 status below), not on `main`. Older work on `feature/drifter-sprites` has: new Blender-rendered drifter sprites, furniture in all ten interiors, the embankment road map, Silvan trail lamps, ground cloud shadows, Bimo area scout, fading HUD labels, and `main`'s relay lighting (Siharu prefers it; keep it).

## Wave 2 status (2026-12-15)
- **`integration/wave2-merge`** holds agents A (WNCORE 3-6), B (HUD) and C (lighting), tested (125 unit, smoke 18/18, hud_check clean). Agent D skipped. Not merged to `main`; Siharu reviews first.
- Lighting: read `docs/LIGHTING_AUDIT.md`. HUD: `docs/HUD_NOTES.md`. Do not add debug hooks (`__W.SSH`, `castDbg`) to shipped code.
- Gotcha: any material with `stencilWriteMask=0` must be followed by `fixStencilMask()` logic (see `main.js` loop) or all sprite shadows vanish.
- Cloud shadows exist only on iso maps 0-2 (post shader `pu.ck`, ortho ground mapping). Maps 3-6 have none.
- Siharu is having a separate Claude build a sample "Cygnus environmental and shadowing module" (one shared sun/sky/cloud/shadow source for every map). Do not start a competing lighting refactor; integrate with that module when it arrives.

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
    node --test tests/*.test.mjs   # 125 passed on 2026-12-15
    node tools/smoke.mjs           # every map + interior in headless Chromium (needs Playwright)

Also load the game and check for page errors; tests do not cover visuals.

## Art
Detailed pixel art, dark outline, muted worn colours. Isometric camera: pitch 35.264, yaw 45. Full brief: `BLENDER_PROPS.md`.

## Story
Act One, Part 1 is the current release. See "Story plan" in `PLAN.md`. Do not raise, answer or invent the held mysteries.

## Next
See `NEXT_PLAN.md` for the plan after wave 2 (environment module, dappled canopy light, review and merge). Older list:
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
