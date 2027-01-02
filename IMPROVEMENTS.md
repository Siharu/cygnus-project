# A Different Sky — current improvement roadmap

**Experimental integration baseline `3557730` · 2027-01-02.** This is a prioritized review/implementation backlog, not a declaration of completion or authorization to change protected branches. Consult [current handoff](PROGRESS_STATUS.md) for evidence and [archived wave roadmap](legacy/docs/IMPROVEMENTS_2026-12-17.md) for original decisions. Do not restart obsolete implementation waves.

## P0 — verify the field build

Confirmed priority defects from the January 2 source audit: ship collision can jump Drifter to spawn (6–10m), and Low Water kind 7 crosses physical boathouse and bank footprints. See [placement/combat regression](docs/PLACEMENT_COMBAT_REGRESSION_2027-01-02.md). Preserve exact collision repros before revising either solver.

- [ ] Three independent fresh-game runs using actual input; checkpoint/ending outcomes, route, controls, failures, screenshots and exact reproduction steps. Save restoration and developer staging must be labeled separately.
- [ ] Verify in-game chart geography, known/unknown masks, pins, exterior and indoor anchoring, objective paths, region updates for village/tide/ship/island/reef; do not reveal reserved/secret maps. [Current source audit](docs/FIELD_CHART_CURRENT_AUDIT.md) confirms missing native building footprints, water/rock treatment and newer path connectors. Inspect actual G/chart presentation at normal camera and touch dimensions.
- [ ] Map and room placements: colliders align with visible furniture/buildings, reachable interactions and route bends, wall/roof cutaways, floor/door height, stairs/ship landings. Check old saves and player body clearance; distinguish deliberate clutter/stacking from unintentional overlap.
- [ ] Player/creature art: pixel scale, rear silhouette, neck/scarf/pack separations, leg/arm motion, animated hair, action pose/ground contact, lighting under canopy and indoor window beams. Do not replace accepted face or proportion by assumption.
- [ ] Combat: sensed vs unseen targets, sound and memory (especially Jawie), pursuit around props, warning/attack reads, multi-enemy spacing, contact, dodge recovery/stamina, accessibility on both PC/touch. Confirm actual fights; tests are not a combat quality score.

## P1 — coherent shared environment

The [January 2 environment regression](docs/ENVIRONMENT_REGRESSION_2027-01-02.md) records verified remaining bypasses: sky-event derived strength/color, military-base materials, unlit generic grass, B8 wind animation, limited shadow coverage, player-dependent indoor tint and LDR bloom.

- [x] Canonical world celestial frame consolidates direction, intensity, phase, transmittance and source handoff; compatibility shader re-export retained. [Exact source/evidence](docs/WORLD_LIGHTING_DEPENDENCY_AUDIT.md).
- [ ] Finish receiver and caster ownership across all map/room material families. Unify near/mid/far coverage, actual opaque/cutout/animated silhouette shapes, ground anchoring and shaded-surface direction; preserve depth/stencil compatibility and prevent double direct lighting.
- [ ] Distinguish linear irradiance/material pigment from exposure. Validate day, dawn, dusk, moon phase, cloud cover, shadow crossing and actual light direction; add explicit receiver/material metadata and emission ownership where appropriate rather than relying on temporary alpha conventions.
- [ ] Shared local/window/torch lighting: exterior aperture visibility, nearby body/objects/ground receiving the same source, shelter and occluders, coherent practical-lamp shadows; remove player proximity effect on unrelated room brightness.
- [ ] Bloom/HDR: verify output format and color management, emission masks, controlled highlight rolloff on actual emissive surfaces; do not solve lighting with global exposure, saturation or more rays.
- [ ] Weather/ecology: one world gust with local shelter/lee and asset response, wind-driven plant/grass/scarf/hair (rooted motion), animal and enemy reactions, rain/roof/layers, rain contact and wetness, painted moving water/foam/reflections through day/night and storm. Profile real devices.

## P2 — content and art completion

- [ ] Complete village visual/collision acceptance; flower fields retain natural grasses and color density, mountain depth, wind/contact shading. Roll Call’s unique secret encounter, corruption and restored bloom are authored direction, not declared finished.
- [ ] Complete Low Water shoreline/reflection and second Unaccounted night contrast; harbour interior studies are not yet playable. Preserve Listening Field chapter gate.
- [ ] Ship: finish prop/detail pass, reduce repetitive cargo/roof tiled look, audit deck transfers, moving fans and cabin lighting; separate actual sailing functionality from a staged voyage preview.
- [ ] Expand island/reef progression only when author-approved; reserve maps24/25 and do not insert arbitrary offshore ladders/gates.
- [ ] Build remaining bespoke Unaccounted encounter triggers/attack styles, preserve author-only lore and no generic routine/same boss behavior. Improve ordinary enemy feeding/prey/activities and genuine horde coordination, no omniscient player detection.
- [ ] Finish action/reaction audio and dialogue gating, verify actual speaker/headset mix, weather ambience/seagulls and no duplicated playback; distinguish wired sounds from physical listening.

## P3 — release and device checks

- [ ] Measure real hardware frame-time percentiles, memory, draw calls including shadow passes, loading/streaming, touch/desktop layout, reduced effects, and audio latency. Software rendering does not establish phone FPS.
- [ ] Repeat full source and offline launcher tests; native renders from fixed poses and natural use; prove correct saves/restores, browser errors/network and package exclusions. Confirm public experimental branch is clean and intentionally isolated.
- [ ] Author acceptance of visual style, narrative continuity, controls, collisions and combat before a production decision.

Preserve source art, Blender files, GLBs and enemy assets. The [archived cleanup plan](legacy/docs/CLEANUP_PLAN.md) retains original retention constraints; moving historical Markdown does not authorize asset deletion or branch promotion.
