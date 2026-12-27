# Approved art integration queue — A Different Sky
John approved the painted yard and relay renewable kit V2. This is an asset-only staging branch derived from experiment/area at cdada7fb8e39fbd4fba2db2daa74cdc02f3627d2; it contains both approved packages. No gameplay or weather source changes. Do not merge into main or feature/env-bundle.

## Integration order
1. Follow [PAINTED_YARD_ASSET_HANDOFF.md](PAINTED_YARD_ASSET_HANDOFF.md). Replace only the seven procedural yard model visuals (nine placements), preserve all colliders/inspection points and use real shared shadow/reflector/weather receivers. New truck wheel topology fixes intersecting box tires. Load failure must fall back to source visuals.
2. Follow [RELAY_POWER_ASSET_HANDOFF.md](RELAY_POWER_ASSET_HANDOFF.md). Use latest V2 only: 328,296-byte single GLB, one turbine with real rotor/yaw, TWO clones of six-panel rack (12 modules), one battery cabinet. Read candidate_positions from manifest, verify actual seeded foliage/collisions and station entrances. Use ENV.wind and shared rendering system; keep the same quest/save state and do not introduce fictional power gating.
3. Verify both with browser screenshots and real controls: day/night/rain, actual glass reflections, native shadow and vegetation response, game camera, no extra duplicated models. Test fresh new game and existing saves, all station and base entrances, all quest/inspection markers, weather and low-quality/mobile. Report any failures honestly; the asset-side Blender tests are not proof of runtime integration.

## Preserved references
- Painted yard asset commit: 806756caad9b132ef244f7a08618ef30e4c21d18
- Renewable V2: 0d14195c1b93823155ef5ed6c7e03417e7ed4416
- Asset package runtime: approximately 2.26 MB total (excluding offline art-source assets). No need to copy both V1 and V2.
