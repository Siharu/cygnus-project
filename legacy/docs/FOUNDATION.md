# Surface light and ground cover

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).
Local patch for Dot's 5abab50fe71061e0828eff71904935bdf5bd46ba, experiment/local-ship-backrooms. The GitHub experiment/area head checked during review did not contain these modules. Do not apply this patch to that older tree.

Apply with git apply --check Foundation.patch and git apply Foundation.patch from the matching game root. Run node --test tests/foundation_cover.test.mjs.

The shared authoredSurfaceIrradiance now targets the shoreline study's clear daylight and dusk energy. Weather gates and fixed light camera stay in place. The opted-in instanced material writes the source plate depth for aligned orthographic cameras so a raised flat card no longer masks nearby tufts. Other camera directions retain card depth. Inspect player overlap and water at the pier on device. Fragment depth writes may cost early depth rejection.

Tide scenery handles new maps using its ordinary item and footprint contracts. Grounded props and rocks automatically get up to ten small cover instances per site. Multi-foot supports use their actual oriented boxes. Existing grass textures, batching and wind are reused. Optional L.environment.groundCover accepts false or {density: 0.7, scale: 0.9}. L.environment.plateDepth=false disables relief depth and the extra foundation sink. Other map factories can call foundationCover(feet, sample, options) once during population with local metre coordinates, bank edge positive offshore and road distance in metres. Feed returned x,z,h,tone into the native vegetation batch. No scene traversal or frame-time placement. Separate map factories still need this connection.

Reference image is a study using the same placement helper and original shoreline shader with proxy terrain and procedural grass. It is not game capture. The checkpoint was partial. Validate each map and compare noon, dusk, rain, night, player traversal and low-tier frame times before merging. No changes to collisions, chapter gates or saves.
