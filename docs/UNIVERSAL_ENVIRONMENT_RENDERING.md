# Universal environment rendering — first integrated pass

Base: local Landscape Offshore checkpoint 661ff75879f223f6329d995f46baf0c900425581.
Comparison reference: Codex Offshore-Light(1).html. That file is a standalone
shoreline study using a fixed local point cloud, CPU projection and bespoke
GLSL; it is not a map-independent Three.js runtime. Offshore-4D.zip includes a
separate art/reef/enemy/ocean patch. Neither is blindly applied here.

## Engine contract

The game already has one 24-hour/weather/environment clock, shared directional
sun/moon and cloud field (env/light.js), alpha-correct geometry shadow atlas
(env/object_shadows.js), geometry-gated sun scattering (env/geometry_sun.js),
optical aperture lighting and blockers (env/window_sunlight.js), local moisture,
water and wind. The important improvement is to use this same physical receiver
layer for contact shading and material responses, not project one offshore
prototype over the other maps.

* On an exterior's existing receiver activation, the grounding field consumes
  `environmentObjects`, the station shell entries, legacy sprite metadata,
  `environmentCards`, weather trees / shadow casters, and optional native
  `groundingFootprints`. No map ID in its stamp or shader. New ordinary maps inherit
  the effect automatically when they use these existing placement contracts.
* Native coastal batch factory returns immutable grounding footprints at the
  actual physical world anchors. Reef and ship indoor weather retain their
  existing sources. Naturally embedded rock sprites in coastal batches use the
  shared placement helper; horizontal locations and collision stay unchanged.
* The field stores contact shade, physical terrain Y and narrow terrain-blend
  apron. It uses the existing receiver grid and terrain-height samples, with a
  max 384×384 RGBA float texture (2.25 MiB), replaced/disposed on travel or
  environment revision. Duplicate and overlapping stamps use maximum, never
  additive black. No additional draw calls or per-object GPU lights.
* Shared geometry sunlight now separates direct, warmer pools from cooler obstructed diffuse light using the same real light atlas. No map-specific grade and no screen-side tint.
* The world-space post pass reconstructs real depth; flat legacy isometric
  ground uses its plane, while clear perspective depth is sky and is excluded.
  Ground-height weighting avoids shading elevated geometry and upper sprites;
  no shadow leaks into covered or underwater areas. The effect respects graphics
  shadows setting and uses lower-tier strength. World-space shading is not a UI
  filter; it does not paint new map art.
* Painted sprite material response uses a shared wet absorption factor (stone,
  wood, metal, cloth, vegetation), existing rain/wet and exposure, before
  practical lamp light. Explicit `userData.surfaceMaterial` overrides inferred
  semantic asset tags. Existing custom terrain/water shader and physically lit
  materials retain their own response, not a duplicated blanket darkening pass.
* The existing window aperture, storm, atmosphere, ocean and creature code is
  left intact. This is an incremental engine layer, not an implementation of
  real-time GI or a conversion of all sprites into physically based 3D assets.

### New physical prop / map authoring

Use the existing world anchor and either `userData.key` / `userData.w/h`,
`userData.grounding={x,z,rx,rz,kind}` (pure render footprint), or the native batch
zone-level `groundingFootprints` list. The physical environment object registration
still owns rain blockers and collision proxy geometry; do not add false blockers
to get an artistic contact shadow. Explicit `environmentRevision` invalidates
the field when a prop is removed or moved. For new natural cutouts, use
`groundedPlacement` on the authored terrain support; opt out for architecture,
raised boardwalks, moving objects or deliberate floating supernatural objects.
No new map-specific shader is necessary.

### Acceptance boundaries

Existing map geometry, sprites, camera, gameplay, UI, saves and IDs are retained.
The separate Offshore-4D art/reef/AI patch is not imported. The current work
provides universal contact shading + weather-material response and physical
coastal rock rooting, not every possible feature in the reference. Real
indirect bounce, automatic moss/grass geometry/debris, per-pixel normal/roughness
for old painted sprites, fully replacing shoreline art and mobile performance
still need dedicated visual/technical acceptance. Existing window-lighting and
ocean systems are shared but some bespoke map renderers still need migration to
the physical receiver/material registration contract.

`node --test tests/*.test.mjs` and `tests/environment_grounding.test.mjs` cover
the source behavior including unlisted map, anchoring, quality and registration
semantics. Browser checks are separate from source tests.
