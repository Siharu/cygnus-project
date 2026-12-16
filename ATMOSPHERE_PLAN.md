# ATMOSPHERE PLAN — sun, moon, clouds, light direction (written 2026-12-16)

Do `CLEANUP_PLAN.md` first (phases C0-C2 at least). Branch: `integration/wave2-merge`. Three.js r128, plain ES modules, no build step. Merges to `main` only with Siharu's approval.

## 0. Constraint: the environment module
`AGENTS.md` says a separate Claude is building the "Cygnus environmental and shadowing module". Do not start a competing refactor. Phase A below produces the contract and prototype that module is checked against. If the module owner delivers first, phases B-G become integration work on their API. Siharu decides which path before phase B starts.

## 1. Goal (Siharu's words and references)
- One real sun and one real moon, with phases over the month. Light, sky disc, shadows and shafts all derive from them, so no per-map lighting tuning and the sun and moon do not look identical on every map.
- Look target (reference photos and anime frames): moon sits BEHIND smeared, gassy clouds; thin cloud shows the disc, medium cloud gives a cloud-shaped smear, thick cloud gives only a glow. Sunsets: orange cloud undersides, dark tops, teal sky above, light rays only where cloud meets a gap. Also rainbows, valley mist, wet-road reflections, lightning lit from inside the cloud.
- Shafts only exist where cloud is in front of the light (already true at night since 2026-12-16: night shafts need cloud/mist).

## 2. What exists (do not rebuild)
- `day_night.js`: `sampleDayNight`, `rotateDomeDir`, `computeMoonPhase` (8-day cycle), `TOD.sunDir/moonDir/lightDir/activeBody/moonBounce/shadowStrength/daylight/twilight`. Sun azimuth `SUN_AZ_BIAS .72 - SUN_AZ_AMP 1.05*sin(ha)`.
- `city_sea.js`: sky shader draws the phased moon with terminator, earthshine and glow.
- `weather.js`: `WX.cloud` is ONE scalar (clear .1, cloudy .62, overcast .97, mist .55).
- `main.js`: cloud shadows in the post shader (`pu.ck`, ortho maps 0-2 and a ground-ray path `pu.uPer` for perspective maps); atmos shafts; `shaftAim()` in `atmos_fx.js` (new): projects each shaft through the live camera at the real light direction.
- Demo reference: `Cygnus_city.html` (other Claude, three r0.187): one `KEY` vector (sun, else moon) drives the light, a cloud shadow map projected along `KEY`, a sky-visibility AO map, and a sky shader that draws the moon behind layered clouds. No phases, no per-map yaw, no shafts.

## 3. Root gaps to fix
1. Cloud is one global number, so the moon fades whole and never shows through partly. Needs a spatial cloud density.
2. Sun/moon world direction is right, but the sky yaw per map is not a single declared value; maps 0-2 use a separate lighting path.
3. Shafts are not driven by cloud geometry, only by `WX.cloud`.
4. Sky disc vs shadow direction is unverified on every map (`LIGHTING_HANDOVER.md` gap 4).
5. Map 5 moon was off-screen in the 2026-12-16 test, so shaft alignment there is unmeasured.

## 4. Phases
### A. Contract + prototype page (small, first)
- `docs/ENV_CONTRACT.md`: world-space `sunDir`, `moonDir`, `phase`, one `skyYaw` per map, one `cloudDensity(dir, t)` function, `wind`. Everything else is derived.
- Standalone `tools/sky_proto.html` (r128): sky dome, moon with phase, cloud density field, moon behind cloud, sunset gradient. No game code touched. Siharu compares to the reference images side by side.
- Gate: Siharu approves the look in the prototype.

### B. Shared cloud density
- `cloud_field.js`: one function `density(u, v, t)` (layered noise, wind-advected, domain-warped for the "smeared gas" look, banded + dithered so it fits HD-2D pixel art). Uniform `WX.cloud` becomes its coverage input.
- Sky shader, moon glow, cloud shadows and shafts all call the same function (GLSL copy plus a JS copy for tests and shaft placement).
- Gate: unit test that JS and GLSL density agree at sampled points; perf budget below.

### C. Moon and sun behind cloud
- Sample density along the view ray through the disc: transmittance drives disc visibility, glow spread and a cloud-lit rim (silver-blue near the moon, dark away).
- Phases visible with the terminator; moon brightness follows phase into `TOD.moonBounce`.
- Sun: orange undersides at low sun, teal zenith, warm horizon band.
- Gate: screenshots at hours 22, 0, 3 and weather clear / cloudy / overcast / mist, plus golden hour. Moon pixel position matches `moonDir` projection within 1 px.

### D. Shafts from cloud and gaps
- Spawn shafts only where bright sky borders dense cloud along the light direction (sample the density field), keep `shaftAim()` for projection. Extend to maps 0-2 (ortho: light direction in screen space, not a vanishing point).
- Gate: extend `tests/shaft_aim.test.mjs`; measure map 5 (move the camera until the moon is in frame); no shafts in clear sky.

### E. One yaw per map, unify maps 0-2
- Declare `skyYaw` per map in `meta.js`; route maps 0-2 lighting through the same `TOD` direction.
- Gate: test that sun, sky disc and shadow direction agree on every map (NEXT_PLAN item (f)).

### F. Cloud shadows everywhere, moon shadows
- Verify cloud shadows on maps 3-6 in game (`pu.uPer` exists; NEXT_PLAN may be stale). Project the shadow along the same light vector as the sky.
- Moon shadows on maps 3-6 (unchecked), merge with `moon_shadow.js` on map 4.

### G. Weather and polish
- Rainbow opposite the sun when rain meets low sun; valley mist from `WX` mist state; wet-road sky reflection reads the same density; lightning lights cloud from inside.
- HUD: moon phase icon and a "next full moon" logbook line (ask Siharu before adding).

## 5. Budgets and constraints
- Frame cost: sky + cloud density at most 1 ms on the test machine at 1080p; a quality toggle for mobile drops to one noise octave.
- No new full lighting system. No change to sprite shadow stencil logic (`fixStencilMask()` stays).
- Keep the SpriteV2 companions default; GLB stays opt-in.
- Known limit: the sandbox renders in software (swiftshader), so real GPU performance is unmeasured; Siharu must check frame time on his device.

## 6. Verification checklist (every phase)
- `for f in tests/*.test.mjs; do node --test $f; done` all pass (135 now).
- `node tools/smoke.mjs` boots all maps, no new 404s or console errors.
- Screenshots in `docs/lighting/` for: maps 0, 3, 4, 5 at hours 18:21, 22, 3 and sunset; clear and cloudy.

## 7. Open questions
1. Siharu: prototype page first (phase A), or wait for the module owner's sample?
2. HUD moon phase and logbook line: now or later?
3. Per-map sky yaw: any map that must keep its current sun direction for story reasons?
