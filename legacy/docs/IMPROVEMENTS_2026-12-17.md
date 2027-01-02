# A DIFFERENT SKY — Improvements Roadmap

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

> **Current reconciliation (2026-12-17, `0a17c45`):** Documentation sync: 2026-12-17, source baseline `0a17c45` on `feature/env-bundle`. Siharu confirmed Codex (Astra 6.3) is paused on quota and will resume Lane A later; Gemini Antigravity is actively working on HUD/Logbook and related Lane B systems. GPT-6.2 is synchronizing Markdown only. Fetch the latest branch before resuming; do not overwrite another worker's changes or merge to main.
>
> Implemented: shared environmental foundation/lighting, local moisture, cloud receivers, partial leaf/ecology work, enemy gates/memory and contact feedback, smoke tooling. Active: HUD/Logbook. Remaining: hardware/visual/audio verification, unimplemented environment tickets, city interiors and story expansion. See `PROGRESS_STATUS.md` for live status.


Living backlog of gameplay, world, visual, and technical improvements for **A Different Sky** (WNCORE Station 01).
Updated: 2026-12-17 (original wave notes retained).

---

## Wave 1 — Completed (`feature/improvements-wave1`)

- [x] Create `IMPROVEMENTS.md` roadmap
- [x] **Utility Shed Weapon / Tool: Iron Crowbar**
  - Pixel-art prop sprite (`assets/game/props/crowbar.png`) + Field Bag `Equipment` entry (`crowbar`, protected/reusable).
  - Placed visibly inside the Utility Shed near the workbench; pressing `E` picks it up (saved in `taken`).
  - **Pry / Break interactions**: Nailed/jammed supply crates in the Utility Shed and Maintenance Depot. Without the crowbar, examining hints you need a prybar; with the crowbar, `E` or `Space` cracks them open (wood-splinter + metal clank SFX, open-crate visual swap, real supplies).
  - **Combat swing**: `Space` swing gains a crisp steel arc flash, heavier metallic whoosh/hit SFX, and knocks back/staggers enemies.
- [x] **Live 8D Enemy Encounters in the Ruined City (`src/station/enemies.js`)**
  - Wired our Blender-rendered 8-direction sprite sheets (`husk_skoth_*_8d.png`, `husk_glowbub_*_8d.png`) into the ruined city (`MAP == 2`), clear of The Figure's Act One story route.
  - **Glowbub**: crouches motionless fixated under an east cross-street lamp; snaps toward the player if they intrude closely into its light cone.
  - **Skoth**: staggers along the west cross street; sprint noise attracts it from farther away while sneaking (`C`) keeps you quiet; feeds Shu's scent warning; can be staggered/driven back with the Crowbar (`Space`).
- [x] **Interior Polish**
  - Checkpoint booth: moved `drawer_unit_se_closed` + desk lamp flush against the left wall, completely clearing the exit door.
  - Water tower pump room: repositioned `valve_wheel_back`, `conduit_straight_back`, and `junction_box_left` onto clear visible wall spans.
  - Hub interior floor tiles (`interiors_hub.js`): sealed floor-tile notches and hairline seams with slight quad overlap, tighter UV trim, and dark sub-floor backing.
- [x] **Shu & Bimo live 3D (experiment, opt-in)**: rigged GLBs drawn in place of the sprites, with the drifter's lighting tint and flattened cast shadow (`assets/companion/model3d.js`). Normal play uses the SpriteV2 packs; add `?glb` to try the GLBs (`?sprites` always wins); GLB load failure falls back to the sprites. Size/animation speeds are first-pass; check by eye.
- [x] **Shu & Bimo Blender v2 Sprites + Utility Brain Default**
  - Flipped Shu v2 (176 frames) and Bimo v2 (170 frames) Blender sprite packs to default ON (`?v1` fallback), added `{ willReadFrequently: true }` to eliminate GPU readback stalls during load, and enabled the A* utility brain (`brainOn`) by default (`?nobrain` fallback).
- [x] **Daylight HUD Legibility**
  - Strengthened text-outline readability on top-left `#st` (`WNCORE NET`) and bottom-left `#wx` (clock/weather) over bright midday terrain while preserving the minimal no-panel look.

---

## Wave 2 — World & Scenic Depth (in progress on `feature/improvements-wave2`)

- [ ] **New Scenic Landmark / Silvan Pocket**: Four smaller off-trail landmarks now exist; a larger distinct scenic area remains a separate proposal.
- [ ] **Enterable City Interior**: Add 1–2 ruined city interiors (e.g., shuttered corner pharmacy / transit kiosk) with crowbar-pryable doors/lockers and field supplies.
- [x] **Surface-Aware Footsteps & Zone Ambience**: Differentiate footstep audio across asphalt, puddles, wood floors, gravel, and forest earth.
  - Done: per-surface table in `main.js` (`STEP`, `ROOM_FLOOR`, `surface()`); wood/board rooms get a low thump and an occasional creak, hard rooms an echo; embankment is gravel, overlook rock, the city cliff trail earth. Indoor room tone plus leak drips in concrete rooms after rain. Untested by ear (headless).
- [x] **Light Survival Consequences**: Subtle stamina recovery penalty and muted peripheral vignette when food/water run critically low (atmospheric, never tedious).
  - Done: ramps in below 12% (was only at empty); stamina recovers up to 55% slower; screen edges desaturate (`#vit-vig` backdrop filter, centre stays clear). Calm mode and the sway setting still turn the vignette off.
- [x] **Additional Enemy Variety**: Bring Noire (nocturnal ambush pack) and Bloater (distant vocal attraction) into outer city blocks once Wave 1 Skoth/Glowbub feel right.
  - Done: Noire pack of 3 at the east outer crossing (54, −62), night only: holds frame 0 folded, its shadow stretches toward you for 1.6 s, then the pack runs you down; it never steps into a lamp pool. Bloater at the west outer crossing (−54, −106) with two Skoth on nearby streets: hears far (rain halves it), swells 1.8 s, screams, and every Husk within 48 m walks to where you stood. Logbook notes, WNCORE advisories, hit toasts, tests in `tests/enemies.test.mjs`.

---

## Wave 2b — Agents (done, in `integration/wave2-merge`, 2026-12-15)

- [x] **WNCORE steps 3-6** (agent A): Husk report, forum, factions, reporting flags. See CHANGELOG 2026-12-14.
- [x] **HUD redesign** (historical wave 2): original text-only design was implemented, then superseded by a translucent status card and responsive menu. Gemini continues HUD work.
- [x] **Sky lighting** (agent C + takeover): stencil shadow fix, sun arc, shadows on maps 3/6, sun-side falloff, shafts, dusk tail. See `docs/LIGHTING_AUDIT.md`.
- [ ] Agent D (horizontal lines) skipped.
- Next: use `ENVIRONMENT_2.0.md` and `PROGRESS_STATUS.md`; the shared environment and cloud shadows are already integrated.

---

## Wave 3 — Art, Polish & Technical Foundation

- [ ] **Drifter Sprite Cleanup** (requires PC `.blend` at `D:\drifter\drifter_boxtrace_wide_runfix.blend`):
  - Re-render `drifter_player_roll_8d.png` with wider ortho framing so roll frames stop clipping at cell edges.
  - Replace legacy `player_climb.png` with matching Blender-rendered climb frames.
- [x] **Resilient Map Asset Loading**: Missing non-critical images fall back cleanly without blocking a map load.
  - Done: `src/station/safe_img.js` (retry once, then a transparent canvas of the catalogued size, listed in `window.__missing`), used by `city.js` and `cliff.js`. Core assets in `main.js` already fell back; checkpoint and fences were already guarded. Verified with `node tools/smoke.mjs --block 'SRC-01*'` (20 files blocked, 18/18 stops clean; before the fix maps 2 and 3 failed). A blanked building is invisible but still solid.
- [ ] **Modularize `src/station/main.js`**: Split world transitions, player controller, and atmospheric FX into focused ES modules.
  - Started: sound effects (SFX table, footsteps by surface, breath, drips) moved to `src/station/sfx.js` with `pickSurface()` unit tests. Atmospheric FX, touch, vitals and shared environment pieces were subsequently extracted. World transitions and player controller remain candidates.
- [x] **Automated Multi-Map Smoke Test**: Headless Playwright script verifying maps `0`–`6` and all 10 interiors load with 0 console/page/WebGL errors.
  - Done: `node tools/smoke.mjs` (serves the repo itself; `--shots dir`, `--url`, `--block glob`). Also fails on 404s and failed local requests. Needs Playwright installed globally; not a game dependency.

---

## Future Visual Experiment (Hold for Later)

- [ ] **Dark-Anime Atmospheric Grade (Experimental Toggle)**:
  - Explore a subtle post-process / lighting experiment leaning toward moody dark-anime cinematography (deeper ink-indigo shadow crush, restrained cool-cyan / warm-amber rim contrast, crisp dark-silhouette pop) **without** losing Cygnus's gritty, weathered post-collapse texture.
