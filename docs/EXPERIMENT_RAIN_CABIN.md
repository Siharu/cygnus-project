# Rain Road shelter (experiment only)

**Original plan:** [A_DIFFERENT_SKY_STORY_v0.3.md](../A_DIFFERENT_SKY_STORY_v0.3.md), section 6, Intersections, describes Rain Road as "Road under the canopy, a lit hut, rain; first real black-rain role." The initial engine implemented the landmark as an illuminated dark silhouette below the road but did not provide access. This change replaces that silhouette with a weathered three-dimensional hut using the original cottage turnaround textures, keeps the lit windows, and connects the former stilt location with a walkable and railed wooden platform.

The door can be reached at world x3980.43, z3970 (Rain Road/map 5). Press Interact to enter the warm isometric shelter. Its dry bunk supports normal rest, drying, warming and injury recovery. The porch is sheltered from nearly all ordinary precipitation; the fully enclosed interior protects from black rain. One sealed tin and one bottled drink are available; they do not respawn, including after reload. These resources use unique cabin taken keys but ordinary inventory IDs. The nearby handwritten shelter log is deliberately mundane, not a new story reveal.

The shelter is a small optional rest stop within the existing intersection, not a new chapter or narrative location. Exit returns to the porch on map 5. A save made in the room restores to its exterior porch rather than the unrelated station.

`node --test tests/rain_cabin.test.mjs tests/interiors_hub.test.mjs tests/env_maps.test.mjs` checks the connected walkway, cliff boundary, every interior interaction's walkability, precipitation shelter, map registration and persistent supplies.
