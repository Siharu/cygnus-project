# Experimental Three.js r187 migration

**Strictly experimental:** `experiment/area` only. Do not transfer or merge this work
into `main`, `feature/env-bundle`, or any other active development branch. The
pre-migration experiment checkpoint is `f891c43` (Chapter 1 score and ambient detail).

## Runtime

- The game now loads the official Three.js **r187** WebGL engine and matching glTF
  loader locally from `lib/three-r187/`. The official package's license, release
  identity and both upstream and local build checksums are recorded there.
  The engine modules are reproducibly minified with esbuild 0.28.2; addons remain
  as published. The import map and module bootstrap
  require no bundler, npm install or runtime CDN for Three.js.
- Existing game modules can continue taking the same mutable `THREE` namespace,
  initialized before `src/station/main.js` loads. Browser and Node tests use the same
  ES-module instance and loader. Other external resources, such as optional fonts,
  are unrelated to the engine migration.
- **WebGL 2 is required** by r187's WebGLRenderer. This is not a migration to WebGPU,
  and WebGL 1-only devices are outside the new engine's support.
- The previous multisample target is replaced by WebGLRenderTarget with a bounded
  sample count and resolved depth-stencil attachment, preserving the environment's
  depth-based lighting and stencil-shadow path. Modern geometry/texture/loader
  interfaces replace removed APIs.
- This is deliberately not an art or lighting regrade. The experimental compatibility
  hook keeps the established numerical RGB workflow and legacy light transfer
  functions while the engine changes. No upstream engine logic was changed;
  `src/env/r187_lighting_compat.js` owns the isolated runtime adaptation. The future
  decision to adopt physically based lighting should be a separate, visual review.

## Checks

Run from the repository root:

```sh
node --test --test-concurrency=2 tests/*.test.mjs
```

Migration verification on 2026-12-22: **500/500 automated tests passed**,
with no failures or skips. The serial low-priority run completed in 66.55 seconds
while browser QA was also running; this is not a game-performance benchmark.

Thirteen existing engine-backed test files now import the r187 bootstrap instead of
the old r128 bundle. Their checks exercise the real geometry, collider intersections,
vegetation, object shadows, roof texture, windows, weather, and GLTF asset loading.
Dedicated migration tests additionally exercise the local engine pin and bootstrap,
actual military GLB geometry and paint coordinates, depth-stencil target lifecycle,
and the legacy palette and lighting contract. Focused suites can be run with:

```sh
node --test tests/r187*.test.mjs
```

Browser smoke on 2026-12-22: loaded the actual entry point and selected New Game,
confirmed real keyboard movement at Station, then used the existing staged-travel
tool to load the military base (map 7) and embankment (map 6) in rain at 16:00.
No runtime, asset-request or shader compilation errors were reported at those
stops. A native map 7 game screenshot confirms visible terrain, foliage, Drifter,
rain and HUD. Software WebGL was very slow (title and station capture timed out),
so this is not a hardware performance measurement or complete art-parity review.

Node tests check construction and math, not GPU shader compilation or visual
parity. Verify real browser rendering for title/startup, Station, Silvan, city,
overlook and perspective roads, army-base glass reflections, room windows,
wet-weather and black-rain effects, shadow receivers, transitions, and optional
3D companion models. Compare screenshots and frame timings on the user's hardware
before making any performance or production-readiness claim. No production
promotion is authorized by this experimental migration.

## Sources

- [Three.js r187 release](https://github.com/mrdoob/three.js/releases/tag/r187)
- [Official migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)
- [Official npm distribution](https://www.npmjs.com/package/three/v/0.187.0)
