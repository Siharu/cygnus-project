# Journal imagery

City is an actual in-game capture, not the older staged street vignette. `assets/game/journal/city.png` (432×270) was rendered in the r187 runtime from the existing built city, near the central residential/cross-street district (camera at -21, 1.78, 1009, looking toward -14, 3.2, 1048), at late afternoon in mist. Native geometry, sprites, painted ground and the existing Polaroid filter were used. The bins and dumpsters now use grounded, native-art textured 3D shells. The other existing photos are unchanged. Preserve the city photograph when regenerating the older vignettes.

Run `node tools/render_journal_scenes.mjs` from the repo root with Playwright/Chromium for the remaining four archive compositions. Optional scenes: station silvan relay sighting. JOURNAL_OUT overrides output; CHROMIUM_PATH selects browser.

These four archive vignettes share the game's r187 renderer, real game assets and palette, but are art-directed compositions rather than live map screenshots. City is deliberately excluded from this generator.
