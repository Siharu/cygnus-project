# Field map — atmospheric overhead direction

The author's latest reference replaces the earlier paper-atlas treatment.
The target is a rich, overhead environment view: textured ground, real roofs,
canopy, vegetation, winding paths, cast/contact shadows, local lamps and
subtle atmospheric haze. Match the existing game's material and environmental
language, not the example's cemetery, logo, art, or world layout.

Do not use image generation or the reference image as a texture. Reuse the
game's existing native ground tiles, roof textures, foliage and other game art
where appropriate, and render the composition in code. Preserve the real
game positions and map projection where data is available; use the existing
survey model for the currently known regions. An unobserved area remains
unrevealed, not an island boundary. Pins, objective and player markers, zoom,
pan and first-use chart controls retain their semantics.

The station map is based on the actual game's baked ground texture and
read-only native placement and light data. The chart is not a live omniscient
view of the whole island: it only shows observations that 010 has earned.

### Geographic survey spacing and uncertainty

The chart preserves the native station ground and its true local projection.
Beyond that clearing, the walking scenes are compressed game sections, not a
continuous geodetic model. The Meadow now lies farther down the southbound
trail, and Silvan is considerably farther beyond it; the Wet Road and Deepwood
are placed relative to Silvan. Sector coordinates and the route spacing are
schematic. A metre bar is only a local station reference, not a measurement of
the island or distances between sections.

The station road continues in both directions beyond its boulder blockades.
The map shows only the actual surveyed road; no synthetic road extensions
appear over the clouds or reveal unvisited terrain. The Overlook's observed
vista includes a broad irregular cliff face and lower valley, not just its
small traversable ledge. Reports and scout evidence remain approximate; the
expanded relief is shown only after the overlook has been visited. Its hidden
city remains unrevealed until story evidence establishes it.

Existing saved chart-coordinate pins remain at their original positions.
They are approximate personal notes, not geolocation fixes; moving them by
guesswork would alter the player's own annotation. New markers and pins use
the revised chart projection.

### Cloud veil

Unsurveyed regions use a seamless, deterministic world-space cloud veil,
drawn from multi-scale periodic noise rather than an image asset. The
survey evidence mask alone controls transparency; cloud brightness never
exposes unobserved geography. The tile is cached and follows chart pan/zoom,
with known locations, routes, and markers remaining readable.
