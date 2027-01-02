# Current handoff — experiment/map-integration

**Baseline reviewed: 2027-01-02 · `3557730d169e63ce0618d7cea7d15cecf36a573d`.** This is the cumulative experimental integration candidate, not a production release. The published branch contains the previous local work (22 commits over `a97ca20`; matching file tree `72c24ab5ffa6c4aa800c32936a945a67427138e1`). Do not reapply any old ZIP/patch installer or transfer the experiment into protected branches.

The active engine is the locally vendored Three.js r187 (WebGL2); the Godot experiment and Nexus Engine are separate, not dependencies. This summary describes the current source and prior verified results, not a new end-to-end QA claim. [Current roadmap](IMPROVEMENTS.md) · [Implementation/document index](docs/README.md) · [Historical status through December 24](legacy/docs/PROGRESS_STATUS_2026-12-24.md).

## Current implementation and boundaries

| Area | Integrated in this source checkpoint | Still to verify or finish |
| --- | --- | --- |
| Chapter 1, logbook, flowchart | Evidence-driven investigation, witnessed route archive, save/recovery, guide and interactions; chapter completion checks [progression](docs/CHAPTER_ONE_PROGRESSION.md) and [Scattered Pages](docs/SCATTERED_PAGES_INTEGRATION.md) | Three independent fresh-player journeys and full pacing/continuity; archive disclosure and legacy saves across all routes |
| Field map / chart | Native Station ground and surveyed placements; field survey records, current region and indoor-position logic; registered region descriptors for new village, tide, ship and island/reef regions [chart art](docs/CHART_ATLAS_ART.md) | Confirmed incomplete geography: native building footprints, water/rock surface treatment, new region connectors and separate deck plans are missing or schematic. [Current chart audit](docs/FIELD_CHART_CURRENT_AUDIT.md) — 22 chart tests pass; full visual accuracy is not established. |
| Village and field | Map 10 expanded to 212 × 176 m; additional buildings, props, accessible interiors and flower basin; native grass, local foliage and terrain changes | Natural traversal, full art/physical contact review, flower field story encounter; no completion asserted for the secret-boss scene |
| Low Water / Listening Field | Map 12 has six original waterfront architecture families, 14 native props, routes and receiver footprints; two native Unaccounted use live pose/color/depth pixels and projected limb masks | Playable harbour interiors not implemented; map 13 final arena remains gated in Chapter 1; further night/shore art polish and combat validation |
| Ship / expanded island / reef | Eight registered deck regions with paired transition landings, modular maritime art, painted animated sea, expanded map17 island and native map26 reef; reef O₂ / depth control and swim movement | Sailing preview is not proof of a complete navigable voyage; maps24/25 reserved, not open; physical hardware, marine audio, comprehensive ship route/prop/collision check |
| Backrooms | Secret map 27 from a lower ship hatch, deterministic looping chunks, no exit route and protected saves/restore; intentionally absent from public chart | User-facing recovery discoverability and device load testing; no ordinary auto-save allowed |
| Environment | Shared ENV/map descriptors and canonical celestial irradiance; solar/lunar direction, phase, macro weather attenuation, shared receiver and shadow paths, terrain/grass/Drifter adapters; native Low Water lighting and rigs now use that source | Not every material, object, map or room uses identical receiver/caster/shading; bloom/output, indoor light, shadow atlas coverage, wind/wetness and physical device profiling remain open |
| Enemies / combat | Source-driven sensing, pursuit, attack cues, crowbar, dodge/crouch; 16 ordinary land species have distinct four-time-of-day routines, seeded individuality and local weather cover; Jawie's hearing-only combat gate repaired | Native balanced horde fight, reaction/placement, feeding and prey routines, complete ordinary species art/audio and bespoke Unaccounted boss encounters; no human-IQ equivalence claimed |
| Drifter / companions | Pixel B8 movement, direction/pose sheets and hair/scarf presentation, wardrobe assets and active companion interactions | Independent eight-heading body/animation/contact/clipping review and all gameplay clothing paths; speaker/headset and devices not validated |

## Validation at baseline

- Integrated Node suite: **1,816/1,816 passing** on the final local content-equivalent tree before publication; latest Low Water five actual game-renderer staged captures (office/workshop, day, active enemy pair and full moon) returned no observed browser/asset/shader errors. This included authored scope: 41,724 reachable samples, six frontage candidates, three story nodes and exits. [Low Water evidence and limits](docs/LOW_WATER_PIXEL_INTEGRATION.md).
- The source consolidation previously passed 1,807/1,807 tests and 57,600 environment combinations (synthetic map/hour/weather/phase sampling). Four controlled native captures and same-pose sun-direction reversal showed coherent lighting changes. [World lighting dependency audit](docs/WORLD_LIGHTING_DEPENDENCY_AUDIT.md), [directional study](docs/MEADOW_DIRECTIONAL_LIGHT_AUDIT.md). Evidence is not a full universal-material certification.
- Archived earlier Chapter 1 rounds include honest staged touch/PC checks, ordinary save restore, actual Bimo release and a prior Chapter 1 archive completion. The source checkpoint and route conditions in those reports matter: they do not certify uninterrupted fresh-game completion on this baseline.
- Staged software-WebGL screenshots, isolated rig/texture checks, and Node simulations are different from natural gameplay, hardware device frame time, and speaker listening. No completed fresh-game run, final art acceptance, measured mobile FPS or final production release is inferred from the source test count.

## January 2 regression follow-up

[Integrated regression review](docs/REGRESSION_REVIEW_2027-01-02.md) — the three replay attempts and source specialist results, including concrete ship collision and Low Water enemy world-collision defects. [Working 2.0](docs/working%202.0.md) is the implementation queue with exact file ownership, including companion defects. [Whole-world placement follow-up](docs/WORLD_PLACEMENT_AUDIT_2027-01-02.md) adds source-measured lamp, terrain, rail/ship, window, root and prop geometry defects. This is current QA scope; do not confuse with prior staged screenshot acceptance.

## Where to continue safely

1. Confirm actual branch tip, keep protected branches intact and use the current repository; no archived patch installer.
2. Run independent fresh gameplay, placement/accessibility/collision, combat and map acceptance; retain screenshot evidence and distinguish staged developer travel.
3. Repair concrete blocking/regression issues before broad environment changes; preserve story gates, normal saves, chart discovery and art direction.
4. Finish shared rendering integration one layer at a time (see [roadmap](IMPROVEMENTS.md)); use actual matches in native day/night/rain and source tests, no exposure-only workaround.
5. Verify on real desktop and mobile GPUs and listen to audio before claiming complete release.

Active contracts and source ownership: [ENV](docs/ENV_CONTRACT.md), [world lighting](docs/WORLD_LIGHTING_DEPENDENCY_AUDIT.md), [receivers](docs/ENVIRONMENT_RECEIVERS.md), [new map](docs/NEW_MAP.md), [chapter progression](docs/CHAPTER_ONE_PROGRESSION.md), [chart](docs/CHART_ATLAS_ART.md), [current chart audit](docs/FIELD_CHART_CURRENT_AUDIT.md), [daily enemies](docs/ENEMY_DAILY_LIFE_LOCAL.md), [ship](docs/SHIP_DECK_EXPANSION.md), [island](docs/CRYSTAL_ISLAND_EXPANSION.md), [reef](docs/LANTERN_REEF_NATIVE.md), [Low Water](docs/LOW_WATER_PIXEL_INTEGRATION.md).
