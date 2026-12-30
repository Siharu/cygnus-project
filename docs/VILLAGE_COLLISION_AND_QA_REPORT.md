# Secluded Overgrown Village (Map 10) — Collision & QA Report

**Branch:** `experiment/overgrown-village` (isolated; not merged/pushed)  
**Verifier:** `qa` (independent verifier — zero production source files edited)  
**Date:** 2026-12-30  
**Verdict:** **PASS** (after Round 1 defects fixed in board posts `#16`, `#17`, `#18` and re-verified in Round 2)

---

## 1. Automated Verification Summary

| Check | Result | Details |
| --- | --- | --- |
| `tests/village.test.mjs` | **7 / 7 PASS** | `MAP_ENV[10]`, `windShelter`/`roofZones` inside `VILLAGE_BOUNDS`, `MAP_ENEMIES[10].entries.length === 0`, 0 exterior/tree/interior overlaps, BFS walkability, 20/30/60fps swept wedge checks, `travel.js` round-trip, `migrate()` Map 10 save checks, `villageRoomRestore` clamping, lore guardrails, interior assets on disk, protected shared files empty diff |
| Full Node test suite (`tests/*.test.mjs`) | **281 files, 1609 PASS, 0 FAIL** | Verified both before and after Round 1 fixes |
| Protected shared files diff (`git diff experiment/area -- ...`) | **EMPTY** | `src/env/{light,env,storm}.js`, `src/station/{lighting,weather}.js`, `src/station/story/{chapter,assignments,content}.js` untouched |
| `SAVE_VERSION` | **4 (unchanged)** | `src/station/story/core.js:710` updated to accept `q.map <= 10` while keeping `q.map === 9 && q.room >= 0` guard |
| Map 10 enemies | **0** | Verified in `MAP_ENEMIES[10].entries` and live browser (`enemies: 0`) |

---

## 2. Programmatic Collision & Walkability Audit (`auditVillageCollisions`)

### Exterior (layout solids — buildings, porch posts, well, beds, fences, landmarks)
- **Exterior solid count (layout):** `50` (plus `85` solid woodland tree trunks generated deterministically by `buildVillageTerrain` in headless test)
- **Raw AABB overlaps (`> 0.03m`):** `0`
- **`dev_asset_diagnostics.js` overlaps:** `0` (`30` pair checks, `truncated: false`)
- **Blocked / unreachable targets:** `0 / 0` (exit, all 3 doors, all garden gates/interiors, hall side lanes, all 8 exterior notes)
- **Exterior BFS reachability (`0.5m` grid, `r = 0.4m`):** `26308 / 28561` nodes visited
- **Tree trunk spacing:** `>= 3.0m` between all trunks; `0` overlaps with buildings, fences, well, beds, or benches

### Interiors (`village_hall`, `village_gardener`, `village_east_house`)

| Interior | Solids | Overlaps | Diag Overlaps | Wall Overlaps | Blocked / Unreachable | BFS Visited / Grid |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| `village_hall` | 9 | 0 | 0 (`8` checks) | 0 | 0 / 0 | `1364 / 2067` |
| `village_gardener` | 8 | 0 | 0 (`7` checks) | 0 | 0 / 0 | `1120 / 1764` |
| `village_east_house` | 5 | 0 | 0 (`2` checks) | 0 | 0 / 0 | `605 / 975` |

### Swept 20 / 30 / 60 fps Wedge Checks (`playerMotorSlices` + `moveVillagePlayer` / `moveStationPlayer`)
- Tested at both walk (`4.6 m/s`) and sprint (`9.4 m/s`) for 2 simulated seconds per direction/fps across:
  - 5 exterior probes (hall south wall & posts, stone well, gardener east door, east cottage south door, kitchen garden corner)
  - All 3 interiors in 6 cardinal/diagonal directions from spawn
- **Result:** `0` penetrations, `0` illegal ejections.

---

## 3. Defects Caught in Round 1 & Verified Fixed in Round 2

1. **CRITICAL — Save loader rejected Map 10 (`src/station/story/core.js:710`)**
   - *Round 1:* `migrate()` checked `q.map > 9`, returning `null` for any Map 10 save (disabling title `Continue`).
   - *Fix (`#16`):* Changed to `q.map > 10` (kept `q.map === 9 && q.room >= 0` and `SAVE_VERSION = 4`).
   - *Round 2 verification:* Passed `migrate()` assertions in `tests/village.test.mjs` **and** resumed a seeded Map 10 save directly via the live title `Continue` button (`9018.0, 9001.8`).
2. **CRITICAL — Low stone wall `+` crossbars & oversized contact shadows (`src/station/village_architecture.js`)**
   - *Round 1:* Vertical `stone_wall` moss caps used `pw = d + 0.04` instead of `w + 0.04` (projecting ~6m green strips across garden beds), and `registerSolid` stamped `large=true` (`+1.5m`) dark rectangles onto thin wall runs (`06`, `06b`, `06c`).
   - *Fix (`#18`):* Fixed vertical moss cap width to `w + 0.04`; limited `large` contact stamps to `Math.min(rx, rz) >= 1.2` with tight subtle stamps (`+0.16`, `0.34`, `false`) for thin walls.
   - *Round 2 verification:* Visually clean continuous drystone walls with mossy caps in `05`, `06`, `06b`, and `06c`.
3. **HIGH — Flat untextured porch canopies, well hood, noticeboard hood, and lean-to roof (`src/station/village_architecture.js`)**
   - *Round 1:* `matRoofShingle` used a flat untextured `0x47493e` material.
   - *Fix (`#18`):* Replaced with repeating mossy shingle texture derived from native `cottage/roof.png` (`NearestFilter`, no ridge/chimney artifact).
   - *Round 2 verification:* Canopies, well hood, and woodpile lean-to match the mossy cottage gable roofs in `03`–`07`.
4. **MEDIUM — Well base noisy speckled ring (`src/station/village_architecture.js`)**
   - *Fix (`#18`):* Replaced wide speckled apron disc with a tight chamfered stone curb collar, brighter masonry parapet (`0xb6bbb0`), and tighter contact stamp.
   - *Round 2 verification:* Reads cleanly on the flagstone green in `03`, `04`, `05`, and `07`.
5. **MEDIUM — Arrival view bottom-left ground cutoff & blocky lane edges (`src/station/village_terrain.js`)**
   - *Round 1:* Visible diagonal `136×136` ground edge in `02_village_arrival_day.png` bottom-left; mild stair-stepping where dirt lanes met green/orchard masks (`MASK_RES = 384`).
   - *Fix (`#17`):* Expanded `GROUND_SIZE` to `200`, ramped verge fog smoothly to `1.0`, added SW/S framing woodland trees/shrubs, bumped `MASK_RES` to `512`, and used unquantized multi-octave noise warp.
   - *Round 2 verification:* Seamless woodland horizon framing in `02` and noticeably softer organic lanes in `03`–`06c`.
6. **Minor — Playtest debugger area label (`src/station/playtest_debugger.js:6`)**
   - *Fix (`#16`):* Added `10: 'Overgrown Village'` to `PUBLIC_MAPS` (no longer redacted as `'Optional area'`).

---

## 4. Live Browser QA (`tools/village_qa_browser.py` + final tail run)

- **Browser / Renderer:** `/usr/bin/google-chrome` (headless, `1280×720`, SwiftShader ANGLE WebGL2)
- **Console errors / `pageerror` / failed or `>=400` local requests:** `0 / 0 / 0`
- **Live Playtest Debug HUD:** `0 errors · 0 review` across every Round 2 screenshot (`02`–`11`)
- **Live in-browser `dev_asset_diagnostics.js`:**
  - Exterior (`10:-1:null`): `candidates: 1114`, `physical: 352`, `overlap: 0`, `oversize: 0`, `pairs: 0`, `pairChecks: 30`, `truncated: false`, `meshCount: 367`
  - `village_hall` (`10:9:village_hall`): `candidates: 16`, `physical: 9`, `overlap: 0`, `oversize: 0`, `pairs: 0`
  - `village_gardener` (`10:9:village_gardener`): `candidates: 10`, `physical: 8`, `overlap: 0`, `oversize: 0`, `pairs: 0`
  - `village_east_house` (`10:9:village_east_house`): `candidates: 10`, `physical: 5`, `overlap: 0`, `oversize: 0`, `pairs: 0`
- **Doorway return accuracy (all 3 via real `KeyE`):** `village_hall: 0.000m`, `village_gardener: 0.000m`, `village_east_house: 0.000m`
- **Round-trip (`5 -> 10 -> 5` via real `KeyE`):**
  - `5 -> 10`: arrived at `(9000, 9034)`, `0` enemies
  - `10 -> 5`: arrived at `spawnEnd` `(4012.098, 3896.0)`, `zErr = 0.0m`, facing south (`dr = 4`)
- **Movement disclosure:** Because software SwiftShader runs slow per frame (~21–27 smoothed fps / multi-second wall intervals during `wait_frames`), `KeyW` movement was verified on Wet Road (`z: 3897 -> 3893.955`, plus final step from `-108` into the north exit prompt), on Map 10 arrival (`z: 9034 -> 9031.63`), and inside `village_east_house`; `window.__W.tp` was used to stage between distant village landmarks and the remaining approach distances. All map transitions (`5 -> 10`, `10 -> 5`) and all 3 interior entries/exits used real `KeyE`, and rain/dusk used the real UI `dev-weather:rain` control + `TOD.setHour(18.5)`.
- **Saved data note:** `review/village_qa/qa_diagnostics.json` consolidates the Round 2 full pass (`01`–`09`) and the follow-up Map 10 resume + `village_east_house` + `10 -> 5` tail run (`qa_final_tail.json`). Note: Round 2's full single-script invocation timed out at the 10-minute shell cap right after exiting `village_gardener`; the tail run completed cleanly with exit code `0` and verified `10_interior_east_house.png`, Map 10 `Continue`, and `11_return_wetroad_north.png`.

---

## 5. Screenshot Manifest (reviewed visually via `view_file`)

All 13 final PNGs are stored in `review/village_qa/` and copied to `/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/0344ba07-4a72-4787-b423-158b11cf217d/village_screenshots/`.

1. `01_wetroad_north_exit.png` — Wet Road north exit prompt (`E Follow the overgrown lane`)
2. `02_village_arrival_day.png` — Map 10 arrival (14:00 clear), seamless woodland framing, `0 errors`
3. `03_village_green_and_well.png` — Central flagstone green, clean stone well with shingled hood, noticeboard, kitchen garden
4. `04_village_gardener_cottage_and_garden.png` — Gardener's Cottage, wattle kitchen garden, raised soil beds
5. `05_village_communal_hall_exterior.png` — Communal Hall exterior, shingled porch canopy, clean stone orchard/herb walls
6. `06_village_east_cottage_and_ruin.png` — East Cottage, terraced herb garden, closed SE cottage & woodpile lean-to
7. `06b_village_nw_ruin.png` — Collapsed NW stone cottage ruin with native ferns peeking inside masonry
8. `06c_village_back_orchard.png` — Back communal orchard, continuous mossy drystone walls, beds, rainwater barrel, bench
9. `07_village_rain_dusk.png` — Rain + dusk (18:30) using shared `ENV` weather/lighting/fog pipeline
10. `08_interior_communal_hall.png` — Communal Hall interior (`camp_floor`/`camp_wall`/`camp_window`, native glazing shafts)
11. `09_interior_gardener_cottage.png` — Gardener's Cottage interior (`cottage_s_*`, wood-framed window light shaft)
12. `10_interior_east_house.png` — East Cottage interior (`school_floor`/`camp_*`, native glazing shafts)
13. `11_return_wetroad_north.png` — Return to Wet Road `spawnEnd` facing south (`BACK 133M`, `0 errors`)

---

## 6. Honest Caveats & Non-Blocking Notes

- **Software GL only:** All screenshots and timings were captured under headless Chrome + SwiftShader (`~22k KB` RGBA base texture estimate for Map 10 exterior); real-device GPU frame time and shadow/rain feel still need Siharu's hardware playtest.
- **Minor non-blocking visuals:**
  - `05`/`06c`: the wide Communal Hall porch canopy repeats the shingle patch horizontally with a subtle vertical seam at center.
  - `09`: the native `cottage_p_stove.png` sprite shows faint grate embers even though the environmental note describes a cold stove.
  - `01`/`11`: pre-existing Wet Road camera/fog strip near the lower road is unrelated to Map 10.
  - `07`: 18:30 rain is intentionally moody/dim under shared `light.js` with no village-specific ambient boosts; silhouettes remain readable.
- **Audio & full manual playthrough:** Automated checks verified `ROOM_FLOOR` `'wood'` entries and `villageSurfaceAt`, but audio mix and full end-to-end manual feel across all 20 inspection notes should be playtested interactively on hardware.
