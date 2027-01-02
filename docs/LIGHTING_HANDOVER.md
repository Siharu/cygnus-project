# Lighting, shadows and sky: handover for the next Claude

> **Status note — 2026-12-17, source `0a17c45`:** Historical wave-2 handoff, superseded for current implementation by src/env/light.js, WORLD_LIGHTING_DEPENDENCY_AUDIT.md and PROGRESS_STATUS.md (historical design in legacy/docs/ENVIRONMENT_2.0.md). Both camera types now receive shared cloud shadows, including WebGL2 depth-writing receivers and plane fallback. Keep the stencil fix; real GPU review still pending.


Written 2026-12-15. Read this, then `docs/LIGHTING_AUDIT.md`, `docs/archive/NEXT_PLAN.md`, `AGENTS.md`. Branch: `integration/wave2-merge` (not on `main`; Siharu approves merges). Three.js r128, plain ES modules, no build step. Siharu is terse and wants action, honest limits, screenshots for visual work.

## 1. What exists now
- **State**: `TOD` (`day_night.js`, `sampleDayNight(hour)`): `sunDir`, `lightDir`, `shadowAng`, `shadowLenMul`, `shadowStrength`, `daylight`, `twilight`, `skyHex`, `shaftHex`. `WX` (`weather.js`): `cloud`, `sun`, `rain`, `wind`, presets with `shaft`. Clock starts 18:21; URL `?hour=N`, `?weather=clear|cloudy|...`.
- **Sun arc**: `sunAz = SUN_AZ_BIAS(.72) - SUN_AZ_AMP(1.05)*sin(ha)`. Dawn sun is behind-right of the scenic cameras; golden hour and sunset are in frame. Dusk tail: sun shadow keeps strength .3 down to sunY -0.03, then the moon takes over at 0 strength both sides (test `day_night.test.mjs` #12 enforces strength 0 at handover).
- **Sprite shadows** (`sprite_shadows.js`, `SSH`): pool of 240 stencil-masked silhouette meshes (`NotEqual ref 1`). Opacity `min(.7,.6*strength)`, length cap 1.3 (higher made a black blob at golden hour). `extra`/`extraMax` supports per-map casters (`shadowCasters` in `cliff.js`, `embankment.js`). `castStr = TOD.shadowStrength*(.20+WX.sun*.85+WX.flash*.65)`.
- **Stencil bug (key)**: shadow materials with `stencilWriteMask=0` leave the mask at 0; three.js only resets it when a material writes stencil, so the next `clear()` fills stencil with 1s and every shadow is rejected. `fixStencilMask()` in `main.js` (loop start, before the reflection clear) fixes it. Never remove it. Never add a material that changes stencil state without keeping this in mind.
- **Post shader** (`main.js`, uniforms `pu`): sun-side falloff (`uSun`: warm/bright toward sun, cool away, scaled by shadow strength, cloud, twilight), vignette, grade, **cloud shadows `pu.ck` (iso maps 0-2 only, ortho ground mapping `g0/gx/gy`)**.
- **Shafts**: atmos shafts boosted on iso maps; on maps 3-6 a ring of respawning shafts in front of the camera (`NATM` = count right after `createAtmosFx`). Lights: `hemi` (sky/ground colours from `TOD`), `dl` follows `TOD.lightDir`.
- Map 4 (meadow) has its own shadowing in `moon_shadow.js`.

## 2. Known gaps (do these)
1. **Cloud shadows on maps 3-6** (none today).
2. **Dappled canopy light** (Siharu's references: leaf-gap light patches on the ground, foliage-shaped hard shadows on walls, soft long trunk shadows, warm lit patches vs cool teal shade, shafts through gaps). Plan in `docs/archive/NEXT_PLAN.md` section 2: invisible proxy geometry (trunk cylinders + alpha-cutout canopy cards, boxes for buildings, capsules for characters) rendered only into a small player-following shadow map; optional baked normal/depth maps for sprites from Blender; cheap fallback = canopy dapple cookie projected along the sun + leaf-noise holes in silhouette shadows. Prototype on map 0 (10:00 and 17:30) and maps 3/4, compare side by side with Siharu's references, add a mobile quality toggle.
3. Per-prop directional shading (only screen-space falloff now).
4. Moon shadows on maps 3-6 unchecked; `city_sea.js` sky/sun not rechecked against the new arc; sky disc vs shadow direction on every map unverified.
5. Needs a real save: companion shadows on maps 3-6, ground-shadow rebake.
6. Cloudy weather (40% of starts) weakens shadows by design (`WX.sun` .4).

## 3. Shared environment module (Siharu's other Claude)
Siharu is having a separate Claude build a sample "Cygnus environmental and shadowing module" (one source of truth for sun, sky, cloud, wind, shadows). Do NOT start a competing refactor. Reference: `Cygnus_look_test.html` (standalone demo: `cloudSh()` projects world pos along the sun onto a cloud plane with a moving noise mask via shader chunks; sky dome with sun/moon arcs; time-of-day state table; wind controller; planar water reflection; bloom/streaks/grade). It uses real shadow maps on lit meshes, which our sprite cards cannot use directly. Judge any module against: (a) reads/writes `TOD`/`WX`, (b) owns one post pass, (c) per-map caster list API, (d) works with sprite cards, (e) runs on r128, (f) a test that sun, sky disc and shadows agree on every map.

## 4. Debug and verify
- Screenshots: run the game with Playwright (global); the repo smoke test `node tools/smoke.mjs` serves it. `window.__W` exposes `TOD`, `WX`, `MAP`, `travel(n)`, `start()`, `P`. Skip the intro with ~14 Escape presses. Use `?hour=10&weather=clear`.
- Checks: `node --test tests/*.test.mjs` (125), `node tools/smoke.mjs` (18/18), `node tools/hud_check.mjs`.
- Do NOT ship debug hooks (`__W.SSH`, `castDbg`). Do not bump `SAVE_VERSION`. Do not touch WNCORE files (`core.js`, `content.js`, `forum.js`). Commit messages end with the Co-Authored-By and Claude-Session lines given by the session reminder.
- Maps: 0 station, 1 Silvan, 2 city (iso ortho); 3 overlook, 4 meadow, 5 wet road, 6 embankment (perspective, `view>0`, `skyYaw=pi`).

## 5. Gotchas
- A design test was changed on purpose: sunrise az now outside the FOV, golden hour/sunset inside.
- Sun-side post effect uses `cam.matrixWorld` right vector; check it again if cameras change.
- Shaft brightness depends on facing the sun and `(1-WX.rain)`.
- Vercel: `.vercelignore` must NOT list `assets/companion/final/` (3D Shu/Bimo 404 otherwise).
