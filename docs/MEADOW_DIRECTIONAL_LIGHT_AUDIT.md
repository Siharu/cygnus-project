# Meadow directional light audit (AFTER scene only)

Base: d0ed6e3. Local experimental branch, not a production push. No map art,
geometry placement, collision, camera, UI, quest, sprite frames, exposure,
god-rays or global ambient settings changed for this pass.

## Verified pipeline defects in the base

- The field had a large sky/fill term (.82/.84/.86 in clear daylight) and
  nonzero direct energy even when the surface normal faced completely away
  from the sun. This flattened the response to actual slope orientation.
- Root normals (terrain slope) were doing most of the lighting on grass cards,
  individually instanced blade triangles and volumetric flower meshes. Actual
  flower normals only supplied a small extra multiplier. Camera-facing
  foliage was receiving almost uniform brightness rather than leaf illumination.
- Far woodland used a different sky/key model and ground-slope facing. Its
  trees were absent from the 46 m player-centered fixed-depth atlas. Ridge
  shadows had a terrain heightfield but only a crude offset forest-contact
  mask, not crown-height occlusion. Local canopy ground shadow and source
  receiver paths also had inconsistent blending.
- Drifter used a separate material equation with its own direct floor and
  strong uniform sky. It sampled static depth but not the scenic woodland.
- The small root-contact texture covered only a 12 m clearing; most flowers
  and grass lacked local root contact. The source receiver blend changed based
  on flower-region masks instead of one continuous lighting region.

## Repairs

- One source-material irradiance implementation: sky irradiance + the
  weather-attenuated directional key times the positive normal/sun cosine
  times visibility. The opaque back face receives no direct floor; leaf
  transmission is weaker than front illumination and depends on the same sun
  visibility. Shadowed surfaces retain cool nonzero skylight.
- Terrain uses actual interpolated mesh normals. Grass geometry uses the
  differentiated deformed triangles; card strips reconstruct independent
  blade directions from stable planted world positions and a continuous curve across the painted leaves.
  Flower volumes use actual normals and world sample positions; flat ground
  cover uses its oriented surface normal. Source lighting runs after alpha
  discard on the cutout batches, avoiding shadow samples on transparent pixels.
- Native tree/rock/shrub sprites at the meadow edges receive a painted relief
  normal and actual world-position illumination; scenic woodland and ridges
  use the same source key. The actual rendered woodland size/site data and
  native perimeter trees produce a compact crown envelope atlas with lower
  and upper crown heights. Rays march toward the world solar vector to
  determine occlusion, including beyond the fixed near-depth map. The near
  atlas and scenic crown visibility are combined with min(), not multiplied
  repeatedly. Ridges retain their pre-existing physical terrain-height ray
  occlusion. The crown envelope is a bounded approximation for native 2D
  foliage, not a fully modeled 3D tree or a new random shadow texture.
- Grass and flower root contact is baked at actual planted positions across
  the continuous visible bed, using max composition rather than stacking
  shadow opacity across the entire meadow. Existing short projected plant
  shadows remain direction-dependent.
- Drifter's existing atlas frames, pixel filtering, alpha cutout and
  animation remain untouched. In the field his material uses the same sky/key
  kernel and near/far visibility. Per-row alpha silhouette relief and upward-facing silhouette edges help
  distinguish the narrower head, body, hands and pack without changing pixels.
  This is a 2.5D relief approximation, not true 3D anatomical normal maps.
  Original lighting is retained away from the meadow and in other maps.

## Verification

The source checks include directional canopy reversal and cleared-above-crown
visibility, actual blade normal inputs, flower normals, stable world-relative
card inputs, actor material/alpha/depth contract, and terrain slope reversal.
The native browser test uses a normal serialized map-10 fixture at (9091,
9025), ground-level camera and clear weather. It waits until the view
transition settles. The two diagnostic frames reverse only the solar azimuth
at a constant elevation/hour and weather, not ambient or exposure. These are
native render tests, not a natural playthrough or a mobile hardware FPS test.

The controlled native sun reversal confirmed the foreground cast-shadow
footprint moves from one side to the other and the same Drifter backpack
region changes measured luminance (approximately 78 to 41 on an 8-bit
display scale). The source check passed 1,804 tests and all three native
frames at the fixed meadow location had zero page, console, or HTTP errors.
That first proof still showed striping in the grass-card layers. A subsequent
LOD refinement filters the authored pigment contrast only as the blade detail
becomes unresolvable, and averages four directional leaf normals around the
actual per-tuft terrain normal with the *same* sun and world occlusion. This
does not raise the fill, change the sun, or sample a separate shadow. Actual
close blades remain independently lit. The native day/night recheck uses
normal time-of-day values rather than an artificial exposure slider.
