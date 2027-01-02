# Field chart audit — 2027-01-02

Baseline: `experiment/map-integration`, `3557730`. This is a source/code-test audit, not a completed new cartography design.

## Status: current discovery data, incomplete world geometry

The playable world and the player's field chart are separate renderers. They share some metadata, but the chart is not a live overhead render of the world.

- `src/station/story/chart_exploration.js` recognizes 23 public map IDs: 0–8, 10, 12–23 and 26 (count the registered keys rather than assuming sequential IDs). It tracks 32×32 survey cells and can reproject old surveyed cells when compatible bounds change. The secret boss map and Backrooms do not belong on the public chart.
- `src/station/story/game.js:237` refreshes map bounds from the live region or saved exploration; `map3d.js:15–41` assigns region centers and normalized half-extents. Thus region discovery and the player's marker can track expansion, but the map remains schematic rather than a single meter-accurate world.
- `src/station/main.js:2818–2827` supplies actual ground/known sprite positions and lamps. The non-Station region adapter supplies sampled surfaces and elevation, but **does not transfer native environment building descriptors**. `village_architecture.js:110–118` and `tide/scenery.js:158` already publish solid footprints to other systems.
- `overhead_map_art.js:226–234` renders a coarse 42×42 surface grid; `surfaceKind` has no dedicated water/rock mapping. The Low Water adapter supplies only earth/grass (`tide/shore.js:63`). Current ship/sea and island geography are not faithfully represented by that fallback.
- `overhead_map_art.js:273–311` renders exact Station roof footprints, but other regions' object rendering only consumes rock/foliage keys. New Low Water architecture, expanded village structures and ship deck plans require explicit chart geometry.
- `map3d.js:185–193, 258–264` only draws legacy connector routes (Station/Silvan/Meadow/Overlook/City/Rain Road/Embankment). New routes are not represented as equivalent chart paths; region names/pins do not prove corridors are charted.

- `src/station/story/ui.js:512` hardcodes chart focus shortcuts for the original regions; visited newer areas lack equivalent direct focus controls. Derive shortcuts from discovered public region metadata.

## Verified checks

`node --test tests/chart*.test.mjs`: 22 passed, 0 failed. Coverage includes map model, explored-area rules, chart anchoring and no-generated-art policy. It does not establish a faithful overhead depiction of every added map or building. The reef reports water, but the chart falls back to grass; ship metal also falls back to grass. No claim that native map rendering has been reworked.

## Repair order

1. Define renderer-independent per-region survey geometry from actual layout: terrain/water boundaries, road edges, house footprints, deck floor plans, gate transitions. Preserve the discovery fog; never disclose hidden areas automatically.
2. Use stable layout metadata rather than active sprite arrays, so an explored unloaded region remains correctly charted after save/reload. Distinguish map-local scale from schematic inter-region links.
3. Draw true coastlines, new roofs, and reachable paths; make ship decks separate selectable plans rather than overlapping island silhouettes. Preserve actual in-game coordinates and existing player/assignment markers.
4. Verify actual native chart screenshots of Station, expanded village, Low Water, island, ship decks and Reef before/after exploration, after save/reload, both PC and mobile. Compare mapped building footprints with authored alignment and path connectivity; do not reveal secret boss entrances or Backrooms.
