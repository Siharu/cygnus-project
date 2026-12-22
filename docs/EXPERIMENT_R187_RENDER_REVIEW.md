# Experimental r187 rendering and code review

**Branch isolation:** experiment/area only; never merge, push or promote to main or feature/env-bundle. Review baseline: 0ddf7ce (offline launcher).

## Findings and fixes

- r187 clears depth and stencil write masks itself. The existing explicit stencil reset remains as a safeguard, and the 4x multisample color/depth-stencil target remains intact. On interrupted moon-map capture, restore the renderer state and invalidate the cached map for a retry.
- Transparent, double-sided planar room overlays and sprite cast shadows were being drawn twice in r187. Force the single pass for those flat effects only; closed meshes keep their material behavior. Hide indoor room lights when their room is inactive and exclude off-map station/practical lights from the active lighting count. Keep time-of-day intensities continuous and the existing visual grade.
- Puddle capture now restores exact visibility, custom sprite geometry, anchors, and actor/glow transforms even if the draw fails. Disable just the live mirror on failure, leaving wetness, sky reflection and rain ripple shaders in place. The actual scene fog color follows the wet-ground sky uniforms.
- The embankment captures its water reflection before the main scene rather than nesting another render in the surface callback. Clip submerged mirrored card fragments at the water level, keep the visible-water frustum check, and publish the matching projection only after a successful capture. Failed captures fall back to sky while retrying.
- Glass capture clips its reflected floor, keeps wetness and the actual directional/hemisphere light response synchronized with the visible area, and falls back rather than showing a partially updated texture. Recording cubemap face/mip, clear color, clipping, and shadow state prevents capture-side changes leaking into subsequent rendering.
- Offline save import rejects invalid map IDs/coordinates and malformed record IDs; settings sanitize invalid dimensions, volume and controls. Failed map restoration leaves the Drifter at a valid world position and pauses autosave to protect the original save. A failed storage write clears the temporary staging entry.

## Verification

- 516 tests passed in the full Node suite, and a 31-test updated subset passed (including one newly added restore-position regression). **517 distinct Node tests and 4 Python launcher tests passed.** No skipped/failed tests. Main/game syntax and Git diff checks passed.
- Actual game, baseline r187: same Station entrance viewpoint at noon and dusk, shadows on, quality tier 1, 4x MSAA/depth target and active 1024/512 shadow targets. Light and lamp response changed correctly; no WebGL errors. The baseline frames were captured before the final corrective patches.
- **9/9 actual WebGL2 pixel probes** passed: consecutive stencil mask/clear passes, resolved depth (113 and 255 exchanged between sides), half-intensity ambient and directional light (128), half-range finite point falloff (127), preserved gray palette (128), no GL errors. Independent native GLES3 probes also exercised packed moon-depth encoding/decoding.
- Final source, actual map module fixtures (no HUD, Drifter or final grade): embankment noon clear and rainy dusk, successful live water mirror in both, visible tree silhouettes/ripples, no GL errors. Command post noon/night: recessed glass darkens with the scene, 21/42 panes have facing live reflection groups, no GL errors.
- Neither software renderer timing nor module draw counts establish player hardware FPS. Whole-Chapter 1, every room, city and Silvan under the final patches, and complete old/new visual parity are still unverified.

## Repeat the GPU checks

Serve the repository root through a local development HTTP server (the offline player launcher intentionally serves runtime paths only). Open:
- /tools/r187_render_probe.html — returns the pixel-check result on screen and in `window.__renderProbe`.
- /tools/r187_environment_probe.html?map=6 — actual embankment builder; call `captureMap({hour:12,rain:0})` and `captureMap({hour:18.25,rain:.78})` from developer tools.
- /tools/r187_environment_probe.html?map=7 — actual military base builder; call `captureMap({hour:12,rain:0})` and `captureMap({hour:23,rain:0})`. Each returns PNG data, active mirror values, draw calls and GL error code.

These are isolated test tools, not new maps, changes to story progression or a visual overhaul.
