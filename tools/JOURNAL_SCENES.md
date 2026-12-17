# Standalone journal vignette renderer

Run from the repository root (Node + Playwright Chromium, as for the existing smoke tools):

    npm i -g playwright
    npx playwright install chromium
    node tools/render_journal_scenes.mjs

Optional scene names: station silvan city relay sighting. JOURNAL_OUT overrides the destination for review; CHROMIUM_PATH selects an installed browser. The default output is assets/game/journal/*.png, 432 x 270 RGB(A) PNGs, with no border, HUD or text. The runner stages all selected captures in memory, rejects missing assets or browser errors, and only then writes them. The game is not loaded.

The vignettes use the repository's r128 library, shared sky shader and uniforms, day/night ephemeris, atmosphere/focus/cloud shader fragments, existing mist/shaft art and game asphalt, soil, paving, grass and vegetation textures. Dedicated 3D geometry creates the mast, trees, buildings and server racks. This is an art-directed reconstruction, not a promise of one-to-one map geometry. Water reflections use a tool-only reflected camera; fog and grading use the shared palette and shaders. Camera height is 1.68 above local ground (including the overlook ledge). The final 432x270 PNG is downsampled from a 2x render.

Lane B owns src/station/story/art.js and the curated FILES mapping. This tool does not modify it. No game source or schema changes.
