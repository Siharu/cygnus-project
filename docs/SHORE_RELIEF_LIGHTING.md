# Source-surface lighting review (experimental)

John's acceptance target is the **lower** Codex comparison image, not just a
darker frame or rotating shadows. That study uses a different scene layout
from the mineral island; the existing island is not reconstructed as a new
map. This pass retains gameplay, coordinates, collision, navigation, existing
painted art, and camera.

The initial directional shading estimated normals from quantized depth and
rendered a tilted card into the light camera. It could not reproduce actual
solid form, contact or aperture transmission.

- Recover source point normals for all 64 authored views and the original
  primitives used to bake them. RGB normal components are plate-space; the
  existing art and depth alpha masks match exactly (349,429 opaque pixels).
  The tool offshore_relief_export.cjs can regenerate these derived assets
  using @napi-rs/canvas (development only). Original art/depth are unchanged.
- Build source-model shadow-only geometry using the same instance matrices,
  consistent plate projection and pivots; the rendered sprites and collision
  remain unchanged. Cull each source geometry instance in the actual fixed
  shadow-camera frustum. No distant whole-island shadow submission.
- Use actual per-pixel depth/world light visibility and real source normals.
  Keep the fallback for assets without normals. Separately calculate a cool
  ambient fill and warm direct key; direct light passes through real gaps.
- Coastal terrain and sea use the same light-depth sampler, with legacy
  projected fallback at atlas boundaries and moon/night. Only physical
  direct-sun receivers mark their pixel to avoid double fixed-shadow shading;
  moving actor shadows and legacy shadow reception remain.
- Foundation vegetation grows around the separate stone feet; moss blends
  existing painted grass ground locally, not an overlay image. Painted
  foliage receives bounded local key/occlusion using its instance root.
  The arch opening is not a fake central contact oval.
- On optional asset load failure, revert to the original depth-only material.

Five independent reviewers inspected the images and renderer. Their first
visual mark was 6/10. They confirmed the new geometry resolves previously
flat stone faces and aperture shadows, but the crest and path needed warmer
direct energy and stronger visible plant masses. They identified a fixed-pass
cost of about 1.01M submitted source triangles before per-instance filtering;
the conservative light volume simulation predicts 21–97k at the four tested
times. They additionally flagged double-shadow, moon and distant atlas
boundary regressions, now addressed in this revision.

Acceptance requires native clear screenshots from a common camera, plus
sunset/night/storm checks. Exact artistic equivalence, mobile frame rate,
all-map conversion of legacy art and indoor lighting are not claimed.

Second judge pass: **7.8/10**. At the same 14:00 camera, arch crest median
RGB approximately 165/158/127 (warm instead of neutral); the lit path was
120/111/72, with the shaded stone faces still cool. The judge approved the
light split but flagged glowing chartreuse shrubs and crushed dark cast
regions. The final revision reduces only the new plant material exposure,
retains sunlit tips, adds bounded ground bounce, and broadens low-sun softness.

Legacy crystal/rock sprites now export the actual projected basalt and
prism source drawing parameters. For their invisible shadow pass, a bounded
solid six-sided proxy infers unseen thickness and preserves projected part
anchors, lean, heights, and the original visible art. This is not a claim
to have recovered an authored 3D model of the old sprites. The same light
frustum compaction is pooled across updates, and a conservative source
proxy can remain off-screen and still cast into the shadow volume.

The first post-review native validation (before the final foliage exposure
and legacy-solid refinement) captured 14:00, 10:30, 17:30, 00:30, and storm
with no recorded browser errors. Final revision requires a fresh render.

Final independent visual judge: **8.2/10** versus the lower reference, from
6/10 after the first proxy correction. No further artistic changes before
owner review. Coast shadow submission instrumentation (source + legacy
geometry and minor flat instanced batches, not device FPS): 143,912 triangles
at 08:00; 47,356 at 14:00; 82,372 at 17:30. Native final review captured
14:00 clear, 17:30 evening, 00:30 night and 14:00 storm at exactly the same
camera with no browser errors. The post-pass alpha marker is intentionally
restricted to sunlit material receivers; moving/legacy/moon shadows retain
their conventional response. Remaining risks: long low-sun shadows, some
overly bright vegetation, player-occlusion dither, approximate legacy rock
thickness, device performance, and not yet verified across all game maps.

Final complete source test run: 1,787/1,787 passed. Original art and depth PNG bytes were not modified; the derived normal and shape exports regenerate byte-for-byte. Local review only; no remote push.
