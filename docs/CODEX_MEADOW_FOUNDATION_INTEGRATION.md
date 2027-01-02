# Codex meadow, foundation and shared light integration

Local experimental branch, based on verified 5abab50. Do not promote to production.

## Recovered author-approved direction

Read the "Wait for findings" conversation through 1 January 2027 11:42 UTC. Imported the final `Rose-Meadow-Sunlight.zip` patch (supersedes the earlier Ground and Relief iterations), `Grass-Layers.patch`, and `Foundation.patch`. The Codex images were rendering studies rather than native gameplay captures. The final pasture PNG is the original Codex file, not a recreation or a map screenshot.

- Foundation: use actual per-pixel source depth for aligned orthographic plates, modest support sink, reusable deterministic varied short vegetation around the true feet; excludes paths, water and the opposite support. Retain previous source normals and true solid shadow casters.
- Shared grass: cached pigment treatment on native grass tiles, short understory triangles using the original painted native blade atlas, height diversity, existing wind and walking interactions, edge clearance and distant LOD.
- Rose Meadow: denser local elevation mesh and analytic same-height query; native flowers, smaller grass, soft roots/contact, new pasture tile with matching leaf pigment, sunlight direction, weather and night bloom; same entrance, scenery camera style and encounter phase authority. The original dense extra ribbon layer was superseded because it used a different illumination shader. A few tiny white blooms remain around the encounter center, not on the sparse western tread.
- The meadow ground, cards, close flower meshes, short blades and understory use the same live sky/key uniforms and fixed world shadow atlas. The shared receiver marker avoids redundant fixed post-shadow for fully lit-surface materials. Dynamic projected shadows still work. Terrain root AO is bounded to its authored patch.
- Drifter outdoor material uses the current exact animated frame (no modifications to sprites, gear, pose, UVs or character art), an approximate curved visible form, real direction, cloud/rain, local practical-light contribution and per-fragment static atlas visibility. Existing interiors, covered decks, underwater, Backrooms, cinematics and special-sky combat remain on their prior material paths. There are no authored normal atlases for every Drifter motion; this is a conservative form approximation and not a rig replacement.

## Test changes

Canvas fixtures now return the requested getImageData size rather than the initially constructed size; the native-size grass tiles are deliberately processed too. Updated the meadow terrain invariant for authored physical banks (continuous edges and preserved building foundations, actual grade under .70, height within [-1.6,.55], mesh sampling agreement within 31 mm), plus small flowers at encounter center. The Codex calibrated light energy is tested exactly by foundation_cover and the earlier energy contrast threshold now accommodates the reference-tuned 2.35:1 ratio.

## Boundaries

The shared native vegetation batch and terrain tile treatment are inherited by compatible maps. Bespoke materials in other maps still need their own receiver binding and visual verification. This is not a claim of universal material parity, full gameplay replay, actual mobile performance, or complete lighting for companions and enemies.

## Native-daylight correction after owner rejection

The first native review was not accepted. The 08:00 image still had stretched cloud filaments, dark foliage and a dark actor, while the 14:00 capture was too vivid: lower-frame green-pixel median luma was 66.7 and 106.8 versus 86.4 in Codex's controlled image (reference image about 80.9). These are scene-dependent diagnostics, not an exact color-match metric.

- Source-owned scenic lighting opts out of the duplicate legacy display grade and screen/sprite solar beams. Geometry-based sunlight/occlusion, depth-aware atmosphere and shared cloud transmission remain.
- Meadow surfaces receive a bounded, separate sky ambient and direct beam with weather gating. Avoid legacy daylight gain a second time on the meadow region. Turf and leaves share a more neutral olive pigment and distant petals blend into the existing turf at distance, not a blanket blur or removal of the flower population.
- Source-lit perspective cloud transmission uses actual receiver depth, rather than projecting every object onto a flat plane. Other renderer routes keep the original fallback.
- Straight, high-aspect-ratio cirrus strands are limited to real twilight; above sunrise the sky uses the existing broad vapor model and less visible tonal dithering. The physical sky, clouds and sun are still rendered live.
- Player daylight fill is calibrated separately from direct sunlight, retaining authored pixels and world-shadow reception, while weather attenuates the fill floor.

Native captures must wait for the real isometric-to-vista fade to reach zero; a test that captures during the camera transition is not a valid daylight reference.
