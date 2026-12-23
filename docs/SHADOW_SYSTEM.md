# Shared world shadow casters and receivers
Experimental renderer architecture; not a separate Nexus Engine integration.

## Principle
Use a common sun/moon direction and weather attenuation. Choose geometry appropriate to the visible object instead of inventing a separate shadow algorithm per map. This does not mean every map receives a flat ground projection: cliff faces, heightfields, water, and streamed street chunks have different receiver capabilities.

- Actual mesh / upright alpha card: project its authored world geometry into the fixed light-depth pass.
- Billboard sprite: preserve its texture alpha and foot anchor; the existing stencil-ground path remains useful for these.
- Thin painted object: opt into a compact solid shadow proxy via `object.shadowProxy`. City lamp posts use cached merged cylindrical silhouettes, including the arm and head: one fixed-depth draw per selected lamp, no new visible geometry or collider.
- `tagStaticShadow(root,{solid,range,extent})` marks a real static world root. The shared renderer discovers newly tagged roots, culls by actual world position, and skips hidden owners. Terrain, VFX, water and unrelated meshes remain untagged.
- Direction/strength comes from the unified ENV.key system, with reduced cast strength and soft sampling during rain/cloud. Shadows on elevated receivers reconstruct world position from the active render depth.
- A zone with non-depth-writing flat streamed terrain can opt into `groundShadowReceiver:'streamed-flat'`; it gets an orthographic ground projection plus independent permanent contact shading. Other existing terrain shadow fields and stencil passes remain rather than layering a false planar cast onto hills.
- Shadow toggle and environment quality retain their intended low-cost bypass. No per-frame CPU rebake of city terrain or newly drawn visible lamp geometry.
- Station cottage/depot, city modular/wrapped objects, Rain Road cabin and base structure roots declare the same static caster capability. Preserve original native material artwork and distinct map atmosphere.

## Review and extension
1. Choose the caster shape based on actual art/geometry, not model naming.
2. Use real local world position and cull radius. Never fake opaque boxes for foliage or fences with transparent holes.
3. Validate a near and far receiver, actual wall-to-wall occlusion, sky direction changes, rainy/night fade and low tier. Test map handover and a late asynchronous static caster load.
4. Avoid unverified claims of physically perfect bounce light, ray tracing, or hardware performance. This is a practical HD-2D shadow pipeline with staged browser QA; broader per-map/device coverage is part of acceptance.
