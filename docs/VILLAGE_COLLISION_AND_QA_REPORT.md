# Secluded Overgrown Village (Map 10) — Collision & QA Report (Round 2 Final)

**Branch:** `experiment/overgrown-village` (isolated; not merged/pushed)  
**Verifier:** `qa` (independent verifier — zero production source files edited)  
**Date:** 2026-12-30  
**Verdict:** **PASS** (Round 1 fixes verified + Round 2 polish, eerie landmarks, and redesigned interiors all verified clean)

---

## 1. Automated Verification Summary

| Check | Result | Details |
| --- | --- | --- |
| `tests/village.test.mjs` | **8 / 8 PASS** | `MAP_ENV[10]`, `windShelter`/`roofZones` inside `VILLAGE_BOUNDS`, `MAP_ENEMIES[10].entries.length === 0`, 0 exterior/tree/interior overlaps, Round 2 eerie landmarks (`stoneEffigy`, `rootHollow`, `handcart`, 4 lanterns), BFS walkability, 20/30/60fps swept wedge checks, `travel.js` round-trip, `migrate()` Map 10 saves, **0 unsliced `grass_*` strips** in `village_terrain.js`, removed Round 1 props absent, lore guardrails, interior assets on disk, protected shared files empty diff |
| Full Node test suite (`tests/*.test.mjs`) | **281 files, 1610 PASS, 0 FAIL** | Re-run cleanly after all Round 2 changes |
| Protected shared files diff (`git diff experiment/area -- ...`) | **EMPTY** | `src/env/{light,env,storm}.js`, `src/station/{lighting,weather}.js`, `src/station/story/{chapter,assignments,content}.js` untouched |
| `SAVE_VERSION` | **4 (unchanged)** | `src/station/story/core.js:710` allows `q.map <= 10` (retains `q.map === 9 && q.room >= 0`) |
| Map 10 enemies | **0** | Verified in `MAP_ENEMIES[10].entries` and live browser (`enemies: 0`) |

---

## 2. Programmatic Collision & Walkability Audit (`auditVillageCollisions`)

### Exterior (Round 2 layout solids + landmarks)
- **Exterior solid count (layout):** `56` (buildings, porch posts, well, garden beds, broken stone walls, wattle fences, `stoneEffigy`, `rootHollow`, `handcart`, 4 crooked unlit lanterns, weathered/broken benches, barrels, crates, woodpile; plus `85` solid woodland tree trunks from `buildVillageTerrain` in headless test)
- **Raw AABB overlaps (`> 0.03m`):** `0`
- **`dev_asset_diagnostics.js` overlaps:** `0` (`35` pair checks, `truncated: false`)
- **Blocked / unreachable targets:** `0 / 0` (exit, all 3 doors, all garden gates/interiors, hall side lanes, all 11 exterior notes, `stoneEffigy`, `rootHollow`, `handcart`)
- **Exterior BFS reachability (`0.5m` grid, `r = 0.4m`):** `26299 / 28561` nodes visited
- **Tree trunk spacing:** `>= 3.0m` between trunks; `0` overlaps with buildings, fences, well, beds, benches, or landmarks

### Interiors (`village_hall`, `village_gardener`, `village_east_house`)

| Interior | Solids | Overlaps | Diag Overlaps | Wall Overlaps | Blocked / Unreachable | BFS Visited / Grid |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| `village_hall` | 10 | 0 | 0 (`8` checks) | 0 | 0 / 0 | `1272 / 2067` |
| `village_gardener` | 7 | 0 | 0 (`5` checks) | 0 | 0 / 0 | `1217 / 1764` |
| `village_east_house` | 6 | 0 | 0 (`5` checks) | 0 | 0 / 0 | `570 / 975` |

### Swept 20 / 30 / 60 fps Wedge Checks (`playerMotorSlices` + `moveVillagePlayer` / `moveStationPlayer`)
- Tested at walk (`4.6 m/s`) and sprint (`9.4 m/s`) across 5 exterior probes and all 3 interiors in 6 directions: **`0` penetrations, `0` illegal ejections**.

---

## 3. Round 1 & Round 2 Fixes Visually Verified

- **Round 1 fixes verified retained:**
  - `src/station/story/core.js:710` Map 10 save loading (`Continue` resumed saved Map 10 game directly at `(9000, 8990.5)`).
  - `src/station/playtest_debugger.js:6` `10: 'Overgrown Village'` area label.
  - Zero stone-wall `+` crossbars, zero oversized thin-wall contact shadows, mossy shingled canopies/well hood/lean-to, crisp well collar, seamless SW/S arrival horizon (`GROUND_SIZE = 200`), soft noise-warped lanes (`MASK_RES = 512`).
- **Round 2 polish & eerie landmark checklist (verified across `01`–`11`):**
  - **Zero unsliced 4-frame `grass_*` dot strips:** confirmed both via regex test (`0` hits in `village_terrain.js`) and visually across every exterior screenshot.
  - **Porches & roofs:** `village_gardener` and `village_east_house` porches narrowed cleanly over doorway bays without slicing flanking windows; `village_east_house` shows aged sag/tilt; `village_hall` tightened (`9.8×6.2×6.4`), raised porch above windows, and topped with the crooked timber **belfry / bell-cote** with motionless iron bell (`03b`, `05`, `06c`).
  - **Abandoned atmosphere & eerie landmarks:** symmetrical park benches replaced with darkened weathered/broken benches; derelict wattle fences; root-heaved broken Back Orchard stone wall remnants; **Moss-Veiled Stone Effigy** (`03b`) with pale pebble half-ring & briars; **Pale-Blossom Root Hollow** (`06c`) with ancient banyan, native `ruin_p_dead_tree.png` stumps, seepage pool, pale wildflowers/reeds, and mossy boulders; NW ruin dead tree & rubble (`06b`); 4 crooked unlit lantern posts; low drifting ground mist wisps visible in rain/dusk (`07`).
  - **Redesigned interiors (`08`, `09`, `10`):**
    - `village_hall` (`08`): `wall_clock` & `lamp_wall_back_off` cleanly on solid wall panels (no window clipping), `ruin_p_overturned_desk` replaces modern `filing_cabinet`, `rug` centered in aisle, hanging vine & corner rubble.
    - `village_gardener` (`09`): roaring `cottage_p_stove` & steaming `cottage_p_table` removed; replaced with `ruin_p_cracked_sink` + jug and bare `mess_table` + `bench_wood_sw`; window card centered cleanly on one wall panel; overlapping left lamp removed; crate & box tucked along left wall; hanging vine added.
    - `village_east_house` (`10`): backwards exit-blocking `chair_wood_nw` removed (`chair_wood_se` tucked cleanly beside `mess_table`); `shelf_archive` flush against left wall; loose mid-floor pot/crockery removed; `lamp_wall_back_off` on solid right panel; corner rubble & hanging vine added.

---

## 4. Live Browser QA (`tools/village_qa_browser.py` — `--part exterior` + `--part interiors`)

- **Browser / Renderer:** `/usr/bin/google-chrome` (headless, `1280×720`, SwiftShader ANGLE WebGL2; ONE Chromium instance at a time)
- **Exit status:** `--part exterior` **`OK=True`**, `--part interiors` **`OK=True`**
- **Console errors / `pageerror` / failed or `>=400` local requests:** **`0 / 0 / 0`**
- **Live Playtest Debug HUD:** **`0 errors · 0 review`** on every screenshot (`01`–`11`)
- **Live in-browser `dev_asset_diagnostics.js`:**
  - Exterior (`10:-1:null`): `candidates: 1316`, `physical: 479`, `overlap: 0`, `oversize: 0`, `pairs: 0`, `pairChecks: 35`, `truncated: false`, `meshCount: 490`
  - `village_hall` (`10:9:village_hall`): `candidates: 18`, `physical: 10`, `overlap: 0`, `oversize: 0`, `pairs: 0`, `pairChecks: 8`, `truncated: false`
  - `village_gardener` (`10:9:village_gardener`): `candidates: 11`, `physical: 7`, `overlap: 0`, `oversize: 0`, `pairs: 0`, `pairChecks: 5`, `truncated: false`
  - `village_east_house` (`10:9:village_east_house`): `candidates: 10`, `physical: 6`, `overlap: 0`, `oversize: 0`, `pairs: 0`, `pairChecks: 5`, `truncated: false`
- **Doorway enter/exit (all 3 via real `KeyE`):** `village_hall: 0.000m`, `village_gardener: 0.000m`, `village_east_house: 0.000m`
- **Save resume & round-trip (`5 -> 10` & `10 -> 5` via real `KeyE`):**
  - `5 -> 10`: arrived at `(9000, 9034)`, `0` enemies
  - Saved Map 10 `Continue`: resumed directly at `(9000, 8990.5)`
  - `10 -> 5`: returned to `spawnEnd` `(4012.098, 3896.0)`, `zErr = 0.0m`, facing south
- **Movement disclosure:** Due to slow software SwiftShader frame times, `KeyW` movement was exercised on Wet Road (`z: 3897 -> 3893.955` + final step from `-108` into the north exit prompt), on Map 10 arrival, and inside each interior (`KeyW`/`KeyS`). Distant landmark positions used `window.__W.tp` staging. All map transitions and doorway enter/exit interactions used real `KeyE`, and rain/dusk used the real UI `dev-weather:rain` control + `TOD.setHour(18.5)`.
- **Saved data:** Merged results in `review/village_qa/qa_diagnostics.json` (plus raw `qa_r2_exterior.json` and `qa_r2_interiors.json`).

---

## 5. Screenshot Manifest (14 Round 2 PNGs, all inspected via `view_file`)

Stored in `review/village_qa/` and copied to `/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/0344ba07-4a72-4787-b423-158b11cf217d/village_screenshots/`.

1. `01_wetroad_north_exit.png` — Wet Road north exit prompt (`E Follow the overgrown lane`)
2. `02_village_arrival_day.png` — Map 10 arrival (14:00 clear), seamless woodland framing, zero grass dot strips
3. `03_village_green_and_well.png` — Moss-cracked flagstone green, well, crooked unlit lanterns, weathered/broken benches
4. `03b_village_stone_effigy.png` — Moss-Veiled Stone Effigy landmark close-up (pebble half-ring, briars, prompt)
5. `04_village_gardener_cottage_and_garden.png` — Narrowed bay porch clear of windows, derelict wattle kitchen garden
6. `05_village_communal_hall_exterior.png` — Tightened Communal Hall + raised porch + crooked timber belfry/bell-cote
7. `06_village_east_cottage_and_ruin.png` — Sagged East Cottage bay porch, herb garden walls, boarded SE cottage
8. `06b_village_nw_ruin.png` — Collapsed NW stone ruin with native dead tree, rubble, and briars
9. `06c_village_root_hollow.png` — Pale-Blossom Root Hollow (ancient banyan, dead stumps, seepage pool, broken walls)
10. `07_village_rain_dusk.png` — Rain + dusk (18:30) with low drifting ground mist wisps around effigy/well/porch
11. `08_interior_communal_hall.png` — Redesigned hall (overturned mossy desk, centered rug, clock/lamp clear, vine, rubble)
12. `09_interior_gardener_cottage.png` — Redesigned cottage (cracked sink, bare table/bench, centered window card, no fire/coffee)
13. `10_interior_east_house.png` — Redesigned east house (flush shelf, clear exit, no mid-floor crockery, rubble, vine)
14. `11_return_wetroad_north.png` — Wet Road `spawnEnd` return facing south (`BACK 133M`, `0 errors`)

---

## 6. Honest Caveats & Minor Non-Blocking Notes

- **Software GL only:** All captures/timings ran in headless Chrome + SwiftShader (`~26.9 MB` RGBA base texture estimate for Map 10 exterior); real-GPU frame times, audio mix, and full interactive playthrough still need Siharu's hardware test.
- **Minor non-blocking visuals:**
  - `05`/`06c`: `MirroredRepeatWrapping` on the wide Communal Hall porch canopy produces a faint symmetric moss line down the center of the porch roof (no hard seam, purely cosmetic).
  - `07`: At the exact staging coordinate `(-3.0, 4.5)` north of the well, isometric sprite sorting overlaps the Drifter slightly above the well roof ridge (purely framing of that test spot).
  - `01`/`11`: Pre-existing Wet Road lower fog strip is unrelated to Map 10.
  - `handcart` at `(9.2, 14.5)` passed automated overlap/BFS/note checks cleanly, though in `06` it fell near the bottom-left frame edge rather than center-frame.

---

## 7. Round 3 Fix — Wet Road Floating Overhead Canopy Bushes

- **Issue reported:** In `01_wetroad_north_exit.png` and `11_return_wetroad_north.png`, two bush cards hung detached in the open sky near the north crest of Wet Road (Map 5) above the new village entrance.
- **Root cause (pre-existing on `experiment/area`):** `src/station/rainroad.js:212-218` placed overhead canopy mass cards (`fol_dense_bush`, `fol_flowering_bush`, `fol_low_wide_bush`) at `x = roadX(z) + rr(-1, 5.5)` and `y = groundY(x, z) + rr(10, 13.5)` out to `z = -135`. Near the north bend (`z ≈ -112..-135`), the road pulls away from the right-bank trees, exposing those cards in open sky. Our earlier QA pass only audited Map 10 assets and treated Wet Road (`01`/`11`) as untouched terrain.
- **Fix applied (`src/station/rainroad.js:212-218`):**
  - Constrained the canopy mass loop to `z > -100` (stopping before the open north crest / village exit).
  - Shifted `x` onto the right-bank tree line (`roadX(z) + rr(4.8, 8.6)` instead of `rr(-1, 5.5)`).
  - Anchored `y` to `roadY(z) + rr(7.4, 9.8)` (instead of `groundY(x, z) + rr(10, 13.5)`) so every canopy card blends into the right-bank tree crowns.
- **Verification:**
  - `node --test tests/rain_cabin.test.mjs tests/village.test.mjs tests/env_maps.test.mjs` — **14 / 14 PASS**.
  - Re-captured `01_wetroad_north_exit.png` and `11_return_wetroad_north.png` in headless Chrome (`1280×720`, SwiftShader WebGL2) with `CONSOLE_ERRS: []`, `NET_ERRS: []`, `PLAYTEST DEBUG: 0 errors · 0 review`.
  - Visually inspected both refreshed PNGs via `view_file`: zero floating bushes remain in open sky; the right-bank canopy reads cleanly along the slope.
- **Owner feedback noted (scale):** Siharu noted the current `84×84m` playable hollow feels compact for a full village (closer to a small hamlet); keeping this prototype branch intact pending review, with expansion into a larger multi-lane village as a follow-up option.

