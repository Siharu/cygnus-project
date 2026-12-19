# NEXT PLAN — after wave 2 (written 2026-12-15)

**Active plan** · [Chapter 1 and progression](../CHAPTER_ONE_PROGRESSION.md). Start with the uninterrupted route and save checks. The remaining wave notes below are historical.

> **Status note — 2026-12-17, source `0a17c45`:** Historical post-wave-2 plan. Shared environment and cloud shadows on both outdoor camera types are implemented, including WebGL2 depth receivers. Use ENVIRONMENT_2.0.md and PROGRESS_STATUS.md for remaining work; do not repeat completed tasks.


> 2026-12-16: superseded by `CLEANUP_PLAN.md`, `ATMOSPHERE_PLAN.md` and `AGENT_PROMPTS_ATMOSPHERE.md`. Kept for the open-items list in sections 4+.

Wave 2 (agents A WNCORE 3-6, B HUD, C lighting) is in `integration/wave2-merge`, tested, awaiting Siharu's review before `main`. Agent D skipped.

## 0. Before anything else
1. Siharu reviews `integration/wave2-merge`. Then merge to `main` (only with his approval).
2. Real-save checks still open: companion shadows on maps 3-6, ground-shadow rebake, `city_sea.js` against the new sun arc.

## 1. Environment + shadow module (the big one)
Goal: one shared source for sun, sky, cloud, wind and shadows, so every map gets the same lighting and new maps get it for free. Siharu is having a separate Claude build a sample module; integrate with it, do not start a competing refactor. Reference: `Cygnus_look_test` demo (cloud shadow projection `cloudSh`, sky dome, time-of-day state table, wind controller, planar water reflection). It is a standalone city demo, not a module; take the ideas, not the scene.
Check any module against: (a) reads/writes shared `TOD`/`WX`, (b) owns one post pass, (c) per-map caster list API, (d) works with sprite cards, not only lit meshes, (e) runs on Three r128, (f) a test that sun, sky disc and shadows agree on every map.

## 2. Look target: dappled canopy light (Siharu's references)
Dappled sun through leaves, foliage-shaped hard shadows, soft long trunk shadows, warm lit patches vs cool teal shade, light shafts through gaps, moving cloud shadows on every map.
Plan: invisible proxy geometry for lighting (trunk cylinders and alpha-cutout canopy cards for trees, boxes for buildings, capsules for characters) rendered only into a small shadow map that follows the player; optional baked normal/depth maps for sprites from Blender; fallback for low-end devices = canopy dapple cookie + leaf-noise holes in existing silhouette shadows.
Prototype on map 0 (10:00 and 17:30) and maps 3/4, compare side by side with the references, then roll out through the module. Needs a quality toggle for mobile.

## 3. Leftover lighting items
- Cloud shadows only exist on iso maps 0-2 (post shader `pu.ck`); extend to 3-6.
- Per-prop directional shading (currently screen-space sun-side falloff only).
- Moon unchanged; moon shadows on maps 3-6 unchecked.

## 4. Other open work
- WNCORE: text marked DRAFT / SPEC_TEXT_NEEDED needs the spec text (see CHANGELOG 2026-12-14).
- Agent D (horizontal lines diagnosis): skipped, still unexplained.
- Companion following investigation (not lighting).
- Technical tasks in `PLAN.md` (collider push speed, Shu/Bimo stuck, `main.js` split, visual tests).
- Drifter sprite cleanup (needs `D:\drifter\drifter_boxtrace_wide_runfix.blend`), new scenic maps, enterable city interior (see `IMPROVEMENTS.md`).
