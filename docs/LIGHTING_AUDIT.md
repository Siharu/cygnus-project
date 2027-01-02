# Lighting audit (agent C takeover)

> **Status note — 2026-12-17, source `0a17c45`:** Historical wave-2 audit; retain the original findings and stencil invariant. Current lighting is described in WORLD_LIGHTING_DEPENDENCY_AUDIT.md and PROGRESS_STATUS.md; the former design is in legacy/docs/ENVIRONMENT_2.0.md; later shared cloud receivers and atmospheric changes supersede earlier limits.


## Root cause: no shadows on any map
three.js only resets the stencil write mask when a material writes stencil. Several shadow materials (lighting.js shMat, main.js companion/player shadows) set `stencilWriteMask=0`. If one was last drawn in a frame, the next `clear()` did not wipe the stencil buffer, it filled with 1s, and every sprite shadow (`NotEqual ref 1`) was rejected. Fix: `fixStencilMask()` at loop start and before the reflection clear. This also explains C's "stencil issue" and the vanished player shadow.

## Changes
- Sun arc (`day_night.js`): azimuth sweeps (bias .72, amp 1.05); dawn sun is behind-right of the scenic cameras, golden hour/sunset stay in frame.
- Per-map shadow casters on maps 3 and 6 (C's experimental diff, workaround line removed).
- Post-shader sun-side falloff: warm/bright toward the sun, cool away, scaled by shadow strength, cloud and twilight.
- Visible light shafts: boosted on iso maps; ring of respawning shafts in front of the camera on maps 3-6.
- C's patch: clock/title update, companion shadow gate, ground-shadow rebake.

## Design-test change (disclosed)
`tests/day_night.test.mjs`: "sunrise azimuth inside camera FOV" replaced with golden-hour/sunset inside FOV and sunrise outside it (deliberate).

## Not done / limits
- After-sunset gap closed: sun shadow keeps a faint long tail (to sunY -0.03), moon takes over at zero strength both sides (no swing). Shadow opacity raised (cap .8).
- Ambient colour was already sky-driven (hemi light from skyHex/gndHex, sun light follows the new arc); no change needed.
- Per-prop directional shading is covered by the screen-space sun-side falloff; no per-sprite shader change (risk/benefit).
- Map 4 uses its own moon_shadow.js; city_sea.js not rechecked against the new arc.
- Companion shadows on maps 3-6 and ground rebake need a real-save check.
- Cloudy weather (40% of starts) weakens shadows by design.
- hud_check not run (lives on the HUD branch).

Screenshots: docs/lighting/.
