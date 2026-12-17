# Asset-first journal vignette renderer

Run `node tools/render_journal_scenes.mjs` from the repo root with Playwright/Chromium (same tooling as smoke tests). Optional scene names: station silvan city relay sighting. JOURNAL_OUT overrides output; CHROMIUM_PATH selects browser.

Outputs five 432×270 perspective PNGs, with no HUD or text. Reuses Three.js r128 and actual game assets: fol_* trees/plants, rok_* rocks, bld_relay_station and station buildings, city POI sprites, interior rack/door/wall/floor/transmitter sprites and furniture. Trees and mast are original art billboards; the city building and rack faces are rectified directly from painted sprites onto perspective surfaces. Only basic support surfaces, fence, lamps and terrain geometry are procedural. Real shared sky/fog/lighting snippets and the production applyPolaroidFilter provide the photographic grade. No replacement low-poly trees, tower or rack art. These remain art-directed compositions, not exact map screenshots; the rendered border is left to the Logbook UI.

Lane B owns src/station/story/art.js; no gameplay source edits.