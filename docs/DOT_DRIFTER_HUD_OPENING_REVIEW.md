# Three.js review candidate — compact HUD + opening POV

Base: ee2fc9382f90c77f989968120e5d98e69e6c7791 (experiment/area).
No changes to main, feature/env-bundle, experiment/area, Nexus Engine, or Godot.

## Status
- HUD: isolated candidate implemented; 12 automated regression tests including real touch event handlers and five modeled mobile viewport/safe-area cases. Compact status strip retains live time/weather/signal; objective settles and can reopen; short single tutorial; accessible interactions remain 44px minimum; debugger and menu no overlap; fewer autosave notifications without changing saving.
- Opening: isolated candidate retains gameplay ground geometry, textures and weather shader, current placement data, fences, original depot/cottage/power and source-painted facade textures; preserves intro timing, skip and state ownership. Automated real Three.js tests exercise scene construction, ownership/disposal, visibility restoration and timing.
- Drifter: V5.2 Blender asset is a separate review (21 bone anatomical body, weighted limbs, direction-aware head turn, physical receiver draw/stow motion). Neutral right-facing approved V4.2 source art is preserved. New painted grip/hidden surfaces and all-direction in-game animation are still pending visual approval. Do not integrate older rejected mannequin versions.
- New device UI: standalone environment-driven receiver component (weathered case, local lamp visibility, time/signal, restrained LCD flicker). Not installed in this build: game controller must gate display on completed draw and arrange safe stow/cancel. Compact existing live status remains functional.
- Engine customization: explicitly deferred at John's request. Godot remains paused.

## Acceptance gate
The tests in this review validate source-level behavior and real Three.js scene objects. They do not run rendered gameplay because a local Chromium executable is unavailable. Before merging into experiment/area, compare actual opening frames at 26–35 seconds, run Skip and reduced-motion, confirm Chapter 1 objective and save/reload on a WebGL-capable browser, and check mobile portrait/landscape controls and actual text fit. Use the original visible game baseline for comparison, not a mockup. Do not claim full visual parity or full gameplay pass until tested.
