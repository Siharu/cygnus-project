# Developer diagnostics candidate
Base: experiment/area 82f2ca1e926c8593a58d20ed242104cb9e7428fe. Godot remains on hold. Do not merge into main or feature/env-bundle.

## Implemented
- Default-off toggle in Settings; diagnostic-only placement, overlap, and oversize toggles. Cyan=placement; coral=possible footprint penetration; amber=large footprint. Bounds are evidence, not exact mesh intersection. Nearby named issues and world X/Z coordinates; sampled geometry attribute memory and RGBA base-level texture estimate (not total GPU usage). Conservative exclusions for terrain, foliage, interiors' intentional component overlaps and unknown geometry; explicitly flag incomplete scans. Scene-local overlay, never in saved field photos.
- Diagnostic toggle is not sandbox admission; keeps objectives, arrival, exploration, and autosave. Explicit developer teleport/weather/spawn actions latch a separate sandbox; returning to title ends it. Existing legitimate saves remain separate. Fix initial frame autosave race by gating until begin completes.
- Placement collection uses real world matrices, collider association and bounded spatial broadphase with sampling. No traversal when disabled. Not a map fix or automatic collider editor.
- All changed production JS syntax checked; state isolation test passed, 9 settings tests passed, 5 diagnostic tests passed, real vendored Three.js scene geometry sanity checked with explicit independent props. Browser harnesses included but not executed: local Chromium binary absent; download denied; separate cloud browser unavailable at local server. Do not claim rendered or end-to-end pass. Test clean New Game/Continue, ordinary dev toggle both ways, all areas/rooms, actual overlay alignment, mobile settings, sandbox save isolation, and no performance regression before promoting.

## Godot -> Three.js transfer plan (read-only)
1. Keep native Three.js reflections, lighting, weather, and pixel materials. Compare matched screenshots of Station, Overlook, Shore/City, Silvan and caves; measure first.
2. Port semantic canopy wind concepts: wood/roots stationary, canopy motion synchronized in depth/shadow passes; universal semantic asset classification.
3. Use actual roughness/normal detail and moisture on mesh materials, maintain painted sprite color and light response. Prefer subtle moss/nature on 3D mesh surfaces; avoid flattening textures with global filters.
4. Strengthen contact shadows, dynamic casters/receivers, rain light response, splash and water/weather synchronization. Do not replace working Three.js water with inferior Godot approximations.
5. Profile package duplicates and actual transfer size, stream region assets when proven beneficial; retain shared resources and pixel identity. No Godot asset dumps or engine rewrite.
6. Native Godot SDFGI/SSR/SSAO/volumetric fog are not drop-in web effects; test browser equivalents selectively under mobile/PC budgets, preserve art style. No new effects promoted without paired day/night/rain captures and measured performance.
