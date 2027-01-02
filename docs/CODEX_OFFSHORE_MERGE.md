# Codex Offshore-8D — integrated experimental checkpoint

Imported the latest authorized `Offshore-8D.zip` patch from John's Codex chat,
not the earlier 4D patch and not the standalone `Offshore-Light(1).html` scene.
Parent: shared universal renderer checkpoint afe90171210db2053fd1febbad543a3119a8de78.

* Original 1280×1280 RGBA atlas contains 64 distinct nonempty, directional
  160×160 tiles. Actual nearest/UV inset art and per-world placement used for
  reef landmarks and matching island props. Existing collision/layout stays
  intact. The pier is an extra nonblocking landmark at the island dive approach;
  the reef exit has no floating ladder. Gallery maps 24/25 remain reserved.
* `Offshore-8D.patch` overlaps the newer shared ground receiver in drift/build.
  Resolved manually instead of replacing the file. Both alpha-cut world shadow
  atlas and existing shoreline optical projection support suffixed directional
  asset names. The duplicate separate island cast mesh path was not imported;
  underwater keeps the depth-specific reef projection and caustic shading.
* Fixed a double-transform in Codex's reef non-instanced vertex shader. The
  mesh remains in local space for rasterization, while lighting gets the
  actual world point minus the reef origin. Sun/moon ray uses the shared
  shoreline orientation. Wreck/coral art, seabed AO, swimming pose, local
  caustics and fish evasion are imported, without adding new map IDs or gates.
* The marine swell and optical surface upgrades are shared by the existing
  oceans. Matching JS/GLSL gradients use revised dispersion, multiple cross
  swells, faster runup/slower draining and broken foam. No gameplay water-level
  or save changes.
* Native actors receive local weather and sheltered light; preserve prior
  companion and daily AI. Imported optional visible-only pursuit lane,
  bounded investigation and path-aware returns. Fixed a Codex conditional split
  that could let an alert animation interrupt the special-move priority chain.
* Strengthened the shared physically occluded sunlight contrast and ground
  contact response toward the before/after image. The demo's exact baked
  32-metre art/depth/occlusion map is not a general game renderer: its 12/18
  sample shadow/contact, per-point CPU depth edges and staged geometry are not
  automatically reproduced. New runtime atlas uses the actual game geometry. The paired authored depth atlas now drives per-pixel surface normals, material height, sunlight, moonlight, rain and root shading on imported plates via the reusable sprite surface adapter (not screen-space luminance). The painted pixels remain the original asset. Real point-cloud self-shadow geometry itself remains preview-only.

No remote push. All source tests must pass; native browser evidence recorded
separately. Real-device cost, the full natural chapter route, and stronger
interior window/direct-vs-diffuse lighting remain future acceptance work.
