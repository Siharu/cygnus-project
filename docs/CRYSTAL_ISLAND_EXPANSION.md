# Crystal Island (map 17) — compatible expansion candidate
Local-only delta from the daily-life checkpoint at 6698d12. Native Three.js runtime, existing terrain tile library, existing camera and live sky/weather/water; no new generated map image, story condition, enemy, interactable observation or map ID.

## Geography and art
- Preserve every old path, the ship return at local (0,110), landing at (0,106), 7 existing evidence anchors and the exact ordered 413 old collision/art records. Old dry terrain stays at its original height. Map 16 remains East Siding.
- Bring over Codex's authored offshore expansion from the recovered Lantern-Reef kit: 8 additional loop/bypass trails and 9 coastline lobes. Map 17 bounds and environment/chart contract now match a 372 × 372m envelope instead of 248 × 248. Render sea/ground span increases from 280 to 420m.
- Reuse the recovered native procedural pixel cutout code for the rib, bell, wreck, spindle and husk-shaped rock silhouettes. Fit all 13 large authored pieces onto dry land along the outer routes. Lower native boulders, grasses and mineral clusters fill the new shelves with deterministic seeds; new blockers do not touch the former land.
- Rich outer regions have gradual 0–4.83m terrain relief with different mineral pigments. Ground mesh and player height, decorative feet and contact decals share the same elevation. All original maps retain existing terrain shader behavior; added island slope contrast uses the shared sun/moon/weather uniforms. Large formations register with shared static-light depth alongside the existing projected shoreline shadows.
- Recovered future approach coordinates are reserved at the landing/dive and three cave mouths; no portals opened here. The future map-24/25/26 integration may use these exact approaches. Current island still only exits to map 14.

## Performance
- Ground+water mesh budget stays at 495,616 triangles (352 × 352 grids), not proportional to expanded area.
- Collision footprint index uses 10m local cells and exact expanded rectangles; a full traversal sampled max 9 and mean 3.2 collision candidates (vs full list of 1,235).
- Native scenery remains instanced: 29 batches including contact decals and bulbs in source fixture using actual image dimensions. A bounded second foliage pass rather than doubling the existing area density. No new source textures/downloads.

## Verification
- 5 focused source tests: bounds/legacy hashes/nodes/spawn; dry surface and scenic footholds; collision flood and all new scenic/vista/reserved approaches plus return points and old evidence; chart reprojection/save validity; actual native mesh heights, budget, shared depth caster tags, and legacy exit.
- 16 existing drift regression tests pass.
- Exhaustive .9m-grid collision flood from landing: 94,925 standable samples ≈76,889m² (65,677 samples on new land; 29,248 on original land). Actual dry signed distance sampled at 1.5m increases 3.22×. These are sampled navigation metrics, not measured real-player travel or hardware performance.
- Full natural playthrough and mobile performance acceptance remain unverified. Staged native views, if delivered, demonstrate renderer only, not natural travel.
