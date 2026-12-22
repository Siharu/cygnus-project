# Experimental natural daylight pass

Reference: real aerial woodland, lake and morning countryside photographs supplied by the author. Keep the gritty HD-2D look; sunny areas should feel warm and directional, not uniformly bright.

- Shared outdoor lights trade diffuse fill for directional key energy in open sunshine. The sunny palette retains cool skylight in shade; low solar angles warm the key. A small warm contribution to the existing depth-constrained near-ground air is forward-scattered, not a decorative screen ray.
- Sprite shadow length follows cotangent of solar elevation, with a 3.5 multiplier cap for readable low-angle shadows, shorter noon shadows and legacy moon/weather/event behavior. Sunny canopy tips retain more cast-shadow opacity.
- Isometric art retains original painted textures and dark outlines, with a stronger sun-facing crown/side response under open light.
- Embankment terrain samples an amortized, local canvas shadow field built from the existing tree alpha silhouettes. It projects along the real sun direction on the terrain, including the distant groves; no new art or per-tree draw calls. Existing visible tree stencil shadows fade in proportion to the terrain field. Clear sky suppresses the old independent false cloud patches. River reflections retain the same live foliage materials.
- In-game graphics shadow setting disables the new terrain field. Dark weather, moonlight, interiors and special sky events do not enable the new sunny treatment.

Focused tests cover projection direction, length and invariant anchor, weather gates, sprite hooks and light/ambient behavior. Verify with the production map module fixture and normal game on hardware. Aerial photo composition is a lighting reference, not a camera or art style change. No merge into protected branches.
