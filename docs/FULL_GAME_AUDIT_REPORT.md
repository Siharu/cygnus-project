# Full-Game Asset Placement & Overlap Audit Report

**Branch:** `experiment/overgrown-village` (based on `experiment/area` at `793b19f`, current HEAD `8c22a71`)
**Date:** 2026-12-30
**Tooling:** `tools/full_game_audit.py` — headless Google Chrome (`1280×720`) with SwiftShader WebGL2, `TOD.setHour(14)`, one Chromium instance at a time, each parent map seeded cleanly via `localStorage` (`drifter.auto` from `fresh()` + `exportSaveData(S)`).
**Scope:** All **10 public exterior maps** (`0, 1, 2, 3, 4, 5, 6, 7, 8, 10`; **24 vantage captures**) and all **21 public interiors** (**45 captures total**).
**Exclusions:** Map `9` (hidden optional encounter) is intentionally excluded to keep spoilers out of public audit reports.
**Changes made to production maps:** **None.** This pass is read-only reporting pending review and approval.

---

## Summary

- **Runtime health:** `0` console errors, `0` page errors, `0` failed/404 local network requests across all completed map and interior batches.
- **Automated `assetDiagnostics()` flags (3 distinct clusters):**
  1. **Map 0 (`Station`, exterior):** `overlap=2, pairs=1` — `bld_chk_jersey4 (-1.4, 8.8)` ↔ `bld_chk_farpost3 (-2.8, 8.7)` (reported on all 4 views; `truncated=true`).
  2. **Map 0 (`relay0`, interior):** `overlap=3, pairs=2` — `desk_radio (299.8, 294.8)` ↔ `cabinet_wood_sw_closed (302.4, 294.1)` ↔ `stairs_up (305, 295)`.
  3. **Map 2 (`City`, exterior central):** `oversize=2` — `city_p31 (37.1, 1002.2)` and `city_p38 (10.6, 979.9)` (review flags; persists as `1 review` in the City interior HUD badge).
- **Visual placement/clipping defects missed by `assetDiagnostics()`:** Found primarily inside interiors (window-blocking shelves/wardrobes, tool chest blocking a doorway, tripod clipping a cardboard box, barrel crowding an exit spawn, jagged underground tunnel cutaway) and on Wet Road / Station / Military Base exteriors (camera-clipping overhanging tree canopies, oversized perimeter rocks, stark flat black cabinet beside `army_stores`).
- **Wet Road floating bush regression check:** Confirmed fixed (`8c22a71`). `ext_m5_wetroad_north.png` sky is completely clear of floating bushes.
- **Scale note (Map 10):** `Overgrown Village` has `0` diagnostic overlaps and `0` console/network errors, though as noted during review its footprint is compact (more hamlet than sprawling village).

---

## 1. Prioritized Findings

### High / Confirmed Diagnostic Overlaps & Clear Clipping Defects

| # | Area | Kind | Exact Details | Screenshot |
|---|---|---|---|---|
| 1 | Map 0 — `relay0` (interior) | Diagnostic overlap (`overlap=3, pairs=2`) + visual | `cabinet_wood_sw_closed (302.4, 294.1)` is wedged/clipping directly between the right end of `desk_radio (299.8, 294.8)` and the back flank of `stairs_up (305, 295)`. | `int_m0_relay0.png` |
| 2 | Map 0 — `Station` (exterior) | Diagnostic overlap (`overlap=2, pairs=1`) | Checkpoint gate apron: `bld_chk_jersey4 (-1.4, 8.8)` ↔ `bld_chk_farpost3 (-2.8, 8.7)`. Present across all 4 Station vantage points. | `ext_m0_station_yard.png` |
| 3 | Map 0 — `shed` (interior) | Visual overlap (missed by diagnostics) | Left-wall jerrycan rack sits directly in front of / slicing across the left window pane (sky visible directly behind the top cans). | `int_m0_shed.png` |
| 4 | Map 0 — `depot` (interior) | Visual overlap / blocked door | Red rolling tool chest sits directly in front of a small recessed doorway on the left wall; upper corner of the tire rack slightly meets the rear window edge. | `int_m0_depot.png` |
| 5 | Map 0 — `wtch` (interior) | Visual clipping | Binocular tripod base/rear leg clips straight into an open cardboard box on the floorboards. | `int_m0_wtch.png` |
| 6 | Map 2 — `city_underground` (interior) | Visual geometry artifact | Jagged triangular cutaway stone wall shard juts up at the right corner of the tunnel bend; stone wall texture is heavily stretched/repeating; ladder top tucks slightly into the curved wall seam. | `int_m2_city_underground.png` |
| 7 | Map 7 — `army_stores` (interior) | Visual overlap (missed by diagnostics) | Tall metal storage rack overlaps the right half of the back-left window pane. | `int_m7_army_stores.png` |
| 8 | Map 7 — `army_mess` (interior) | Visual overlap | Left wardrobe rises slightly into the lower sill/bottom frame of the left window pane. | `int_m7_army_mess.png` |

### Medium / Visual Placement, Camera Clearance & Diagnostic Review Flags

| # | Area | Kind | Exact Details | Screenshot |
|---|---|---|---|---|
| 9 | Map 2 — `City` central (exterior) | Diagnostic oversize (`oversize=2`) | Review flags on `city_p31 (37.1, 1002.2)` and `city_p38 (10.6, 979.9)`. Triggers the `1 review` badge seen in City views and interiors. | `ext_m2_city_central.png` |
| 10 | Map 5 — `Wet Road` (exterior) | Camera-clipping overhang & fog seam | Roadside tree canopies hang directly in front of the camera at all 3 stops (`south`, `cabin`, `north`), causing heavy Bayer-dithered leaf fragments floating across the road. Also a sharp horizontal ground-fog/shadow cutoff line crosses the road near the player's knees in `north`, and an unwired dark T-utility pole stands in the left foreground of `south`. | `ext_m5_wetroad_south.png`, `ext_m5_wetroad_north.png` |
| 11 | Map 0 — `ruin` (interior) | Crowded spawn/exit | Rusty oil drum sits immediately beside the spawn/exit tile (`EXIT 1M`), overlapping the player's lower torso/legs from the camera angle. (The tree growing into the bed footboard looks intentionally overgrown.) | `int_m0_ruin.png` |
| 12 | Map 0 — `booth` (interior) | Tight prop placement | Glowing orange electric space heater sits pressed directly against/under the phone side table beneath the left window; cardboard box on the lower floor butts flush against the small wooden drawer cabinet. | `int_m0_booth.png` |
| 13 | Map 7 — `Military Base` yard (exterior) | Asset appearance / contrast | Tall flat-black cabinet/box with two tiny yellow dots beside the left cabin (`army_stores`) looks stark/untextured compared to adjacent pixel-art crates and drums. Tight sandbag-to-fence edge contact at the south checkpoint gate. | `ext_m7_base_yard.png` |
| 14 | Map 0 — `Station` outer ridge (exterior) | Oversized foreground rocks | Large blocky pixelated boulders clip against the left outer perimeter fence (`west_depot`) and crowd the bottom-center foreground edge (`east_cottage_ruin`). | `ext_m0_station_west_depot.png`, `ext_m0_station_east_cottage_ruin.png` |

### Low / Mood & Polish Notes

- **Map 0 — `relay2` (`int_m0_relay2.png`):** Upright white milk carton (`relay_milk.svg`) sits on the bare concrete floor behind the wooden chair rather than on a desk/table surface.
- **Map 1 — `Silvan` east (`ext_m1_silvan_east.png`):** Dense roadside foliage partially overlaps the trail signpost text (`...SSING ->`).
- **Map 2 — `City` north avenue (`ext_m2_city_north_avenue.png`):** One tree sprite grows directly out of solid concrete/asphalt near the bottom-center intersection with no soil pit/curb break.
- **Map 2 — `city_flat` (`int_m2_city_flat.png`):** Reuses the cottage's steaming-hot coffee cups and lit red lamp sprite inside an abandoned apartment (mood mismatch rather than collision defect).
- **Map 3 — `Overlook` (`ext_m3_overlook.png`):** Right-side cliff rope-anchor post looks slightly plain/blocky without visible rope from this angle.
- **Map 4 — `Meadow` mid (`ext_m4_meadow_mid.png`):** Flat-shaded low-poly pine cone silhouettes on the left midground edge contrast noticeably against the detailed pixel-art broadleaf trees.
- **Map 5 — `rain_cabin` (`int_m5_rain_cabin.png`):** Clean bright blue water bottle stands upright on bare floorboards next to the bed headboard (grounded, minor wear-and-tear contrast).
- **Map 6 — `Embankment` (`ext_m6_embankment_south.png`, `ext_m6_embankment_north.png`):** Bare grass mound on the far right of `south` looks slightly smooth/conical; `RESTRICTED AREA` signboard on `north` is very dark/low-contrast.
- **Map 7 — `Military Base` (`ext_m7_base_yard.png`):** Two olive canvas tents look smooth/flat-shaded compared to the surrounding detailed pixel-art cabins and trucks.
- **Map 10 — `Overgrown Village` (`ext_m10_village_hollow.png`, `int_m10_village_east_house.png`):** Clean wooden planter rim sits near the wild Root Hollow pool edge; slightly sharp oval pool edge; `EXIT 1M` marker sits snugly between bookcase and table/chair end in `village_east_house` (walkable).

---

## 2. Full Exterior Coverage Table (10 Public Maps, 24 Captures)

| Map | Name | Shot | Coords `(x, z)` | `cand` | `phys` | `overlap` | `oversize` | `pairs` | `trunc` | Notes |
|---:|---|---|---|---:|---:|---:|---:|---:|---|---|
| 0 | Station | `ext_m0_station_yard.png` | `(0, 6)` | 1273 | 805 | **2** | 0 | **1** | Yes | `bld_chk_jersey4 (-1.4, 8.8)` ↔ `bld_chk_farpost3 (-2.8, 8.7)` |
| 0 | Station | `ext_m0_station_north_relay.png` | `(-12, -8)` | 1238 | 805 | **2** | 0 | **1** | Yes | Same checkpoint pair |
| 0 | Station | `ext_m0_station_west_depot.png` | `(-24, -2)` | 1192 | 805 | **2** | 0 | **1** | Yes | Same pair; oversized rocks against left fence |
| 0 | Station | `ext_m0_station_east_cottage_ruin.png` | `(19.4, -2)` | 1209 | 804 | **2** | 0 | **1** | Yes | Same pair; giant foreground boulder bottom-center |
| 1 | Silvan\* | `ext_m1_silvan_west.png` | `(912, 0.51)` | 1410 | — | 0 | 0 | 0 | No | Clean |
| 1 | Silvan\* | `ext_m1_silvan_river.png` | `(986, -0.47)` | 1634 | — | 0 | 0 | 0 | No | Clean (spawned near rocky riverbank edge) |
| 1 | Silvan\* | `ext_m1_silvan_east.png` | `(1085, 0)` | 1347 | — | 0 | 0 | 0 | No | Foliage partly covers east trail signpost |
| 2 | City\* | `ext_m2_city_central.png` | `(0, 1020)` | 455 | — | 0 | **2** | 0 | No | `city_p31 (37.1, 1002.2)`, `city_p38 (10.6, 979.9)` |
| 2 | City\* | `ext_m2_city_north_avenue.png` | `(0, 895)` | 225 | — | 0 | 0 | 0 | No | Tree standing directly in solid concrete/asphalt |
| 2 | City\* | `ext_m2_city_seafront.png` | `(0, 1140)` | 384 | — | 0 | 0 | 0 | No | Clean pier, gulls, horizon |
| 3 | Overlook\* | `ext_m3_overlook.png` | `(1999, 2008)` | 206 | — | 0 | 0 | 0 | No | Clean; minor plain brown rope-anchor post |
| 4 | Meadow | `ext_m4_meadow_south.png` | `(3000, 3020)` | 1084 | 1 | 0 | 0 | 0 | Yes | Clean |
| 4 | Meadow | `ext_m4_meadow_mid.png` | `(3000, 2960)` | 1571 | 2 | 0 | 0 | 0 | Yes | Flat low-poly pine silhouettes on left edge |
| 5 | Wet Road | `ext_m5_wetroad_south.png` | `(4005.61, 4018)` | 164 | 158 | 0 | 0 | 0 | No | Canopy dither clip; unwired T-pole left foreground |
| 5 | Wet Road | `ext_m5_wetroad_cabin.png` | `(3988.91, 3972)` | 231 | 225 | 0 | 0 | 0 | No | Canopy dither overhang across road |
| 5 | Wet Road | `ext_m5_wetroad_north.png` | `(4012.1, 3896)` | 98 | 98 | 0 | 0 | 0 | No | Floating sky bushes fixed; sharp fog/shadow line; canopy clip |
| 6 | Embankment | `ext_m6_embankment_south.png` | `(5000, 5012)` | 2 | 0 | 0 | 0 | 0 | No | Clean (smooth conical grass mound far right) |
| 6 | Embankment | `ext_m6_embankment_floodplain.png` | `(4993.57, 4825)` | 1 | 1 | 0 | 0 | 0 | No | Clean |
| 6 | Embankment | `ext_m6_embankment_north.png` | `(4996.62, 4748)` | 20 | 14 | 0 | 0 | 0 | No | Clean (dark/low-contrast `RESTRICTED AREA` sign) |
| 7 | Military Base | `ext_m7_base_south.png` | `(6000, 6018)` | 1309 | 340 | 0 | 0 | 0 | No | Tight sandbag/fence meeting at south gate |
| 7 | Military Base | `ext_m7_base_yard.png` | `(6000, 5998)` | 1309 | 340 | 0 | 0 | 0 | No | Flat-black cabinet w/ yellow dots; smooth tents |
| 8 | Deepwood | `ext_m8_deepwood_spawn.png` | `(7000, 7010)` | 3500 | 3434 | 0 | 0 | 0 | Yes | Clean mossy plank trail |
| 8 | Deepwood | `ext_m8_deepwood_mid.png` | `(7000, 6915)` | 3500 | 3296 | 0 | 0 | 0 | Yes | Clean; macaws perched on right branch |
| 10 | Overgrown Village | `ext_m10_village_green.png` | `(9000, 9010)` | 1390 | 482 | 0 | 0 | 0 | No | Clean |
| 10 | Overgrown Village | `ext_m10_village_hollow.png` | `(9000.5, 8976.6)` | 1292 | 482 | 0 | 0 | 0 | No | Clean (sharp pool rim; straight planter near hollow) |

*\*Maps 1–3 (`task-282`) stdout metrics were recorded before the 10-minute command timeout stopped Map 4 prior to JSON flush; `phys` counts were not printed in stdout. All 7 screenshots were saved and visually inspected.*

---

## 3. Full Interior Coverage Table (21 Public Interiors, 21 Captures)

All 21 interiors had `truncated=False`, `oversize=0`, `0` console errors, and `0` network errors.

| Map | Room | Shot | `cand` | `phys` | `overlap` | `pairs` | Visual / Diagnostic Findings |
|---:|---|---|---:|---:|---:|---:|---|
| 0 | `relay0` | `int_m0_relay0.png` | 36 | 12 | **3** | **2** | **Overlap:** `desk_radio (299.8, 294.8)` ↔ `cabinet_wood_sw_closed (302.4, 294.1)` ↔ `stairs_up (305, 295)` |
| 0 | `relay1` | `int_m0_relay1.png` | 42 | 15 | 0 | 0 | Clean |
| 0 | `relay2` | `int_m0_relay2.png` | 42 | 12 | 0 | 0 | White milk carton upright on floor behind chair |
| 0 | `cottage` | `int_m0_cottage.png` | 60 | 54 | 0 | 0 | Clean (tight wardrobe/stove spacing) |
| 0 | `booth` | `int_m0_booth.png` | 10 | 6 | 0 | 0 | Heater pressed under phone table; floor box flush vs drawer |
| 0 | `wtower` | `int_m0_wtower.png` | 13 | 5 | 0 | 0 | Clean |
| 0 | `shed` | `int_m0_shed.png` | 16 | 9 | 0 | 0 | **Jerrycan rack blocks left window pane** |
| 0 | `depot` | `int_m0_depot.png` | 26 | 14 | 0 | 0 | **Red tool chest blocks left doorway**; tire rack touches rear window |
| 0 | `wtch` | `int_m0_wtch.png` | 10 | 5 | 0 | 0 | **Binocular tripod clips open cardboard box** |
| 0 | `ruin` | `int_m0_ruin.png` | 14 | 9 | 0 | 0 | Oil drum crowds exit/spawn tile |
| 5 | `rain_cabin` | `int_m5_rain_cabin.png` | 4 | 2 | 0 | 0 | Clean (bright blue water bottle on bare floor) |
| 2 | `city_office` | `int_m2_city_office.png` | 9 | 7 | 0 | 0 | Clean |
| 2 | `city_shop` | `int_m2_city_shop.png` | 10 | 7 | 0 | 0 | Clean |
| 2 | `city_flat` | `int_m2_city_flat.png` | 7 | 5 | 0 | 0 | Steaming hot coffee cups & lit lamp in abandoned flat |
| 2 | `city_underground` | `int_m2_city_underground.png` | 31 | 29 | 0 | 0 | **Jagged cutaway wall shard**; repeating stretched texture; ladder edge tucked in seam |
| 7 | `army_command` | `int_m7_army_command.png` | 11 | 7 | 0 | 0 | Clean |
| 7 | `army_mess` | `int_m7_army_mess.png` | 9 | 5 | 0 | 0 | **Wardrobe overlaps lower left window sill** |
| 7 | `army_stores` | `int_m7_army_stores.png` | 5 | 4 | 0 | 0 | **Tall metal rack blocks right half of rear window** |
| 10 | `village_hall` | `int_m10_village_hall.png` | 18 | 10 | 0 | 0 | Clean |
| 10 | `village_gardener` | `int_m10_village_gardener.png` | 11 | 7 | 0 | 0 | Clean |
| 10 | `village_east_house` | `int_m10_village_east_house.png` | 10 | 6 | 0 | 0 | Clean (snug `EXIT 1M` between bookcase & table end) |

---

## 4. Diagnostic Coverage & Software-GL Caveats

- **Instanced / low-candidate maps:** `Embankment` (`cand=1–20`) and `Meadow` (`phys=1–2` out of `1084–1571`) put most scenery in instanced/merged geometry outside `dev_asset_diagnostics.js` physical collider checks, so those areas rely heavily on visual screenshot review.
- **Truncated diagnostic samples:** `Station` (`1192–1273`), `Meadow` (`1084–1571`), and `Deepwood` (`3500`) hit the local sample cap (`truncated=true`). Moving the player closer exposes additional local checks.
- **Software rendering:** All captures ran in headless Chrome with SwiftShader WebGL2 at `gfx=1, envTier=0, qShadows=false, qWeather=0.35, qHalos=false` and `14:00` clear-daylight time. Real GPU hardware should be checked for dynamic shadow edges, Bayer canopy dithering under full lighting, and Wet Road fog transitions.
- **Reproduce any batch:**
  ```bash
  python3 tools/full_game_audit.py --part exteriors_m4
  python3 tools/full_game_audit.py --part exteriors_m5
  python3 tools/full_game_audit.py --part exteriors_m6
  python3 tools/full_game_audit.py --part exteriors_m7
  python3 tools/full_game_audit.py --part exteriors_m8
  python3 tools/full_game_audit.py --part exteriors_m10
  python3 tools/full_game_audit.py --part interiors_m0_a
  python3 tools/full_game_audit.py --part interiors_m0_b
  python3 tools/full_game_audit.py --part interiors_m5
  python3 tools/full_game_audit.py --part interiors_m2
  python3 tools/full_game_audit.py --part interiors_m7_m10
  ```
  (Raw captures and JSON logs are written to untracked `review/full_game_audit/`.)

---

## 5. Fixes Applied & Verified

All targeted High/Medium/Low defects from `#34`–`#37` were fixed by `@collision` (`#38`), `@architecture` (`#39`, `#44`, `#48`), `@terrain` (`#40`), and `@interiors` (`#41`, `#47`), then independently re-captured and visually verified by `@qa` in `review/full_game_audit_after/` (Chrome `1280×720`, SwiftShader WebGL2, `TOD.setHour(14)`, one Chromium instance at a time). Original `review/full_game_audit/` captures remain untouched for before/after comparison.

### Automated Suite & Runtime Health
- **Full Node test suite (`tests/*.test.mjs`):** **`281 files, 1610 pass, 0 fail`** (up from `1609/1` on first pass after catching and fixing `army_mess` `cabinet_wood_sw_closed` vs `BASE_INTERIOR_ENV` leak `[-4.1, 2.4]` in `tests/base_room_rain.test.mjs`).
- **Browser QA runtime health:** **`0` console errors, `0` page errors, `0` failed/4xx+ local requests, `0` fatal errors** across all 17 re-captured views (`verify_m0_ext`, `verify_m0_int`, `verify_m1_m2`, `verify_m5_m7`, plus targeted re-captures `verify_wtch` and `verify_cave`).
- **Protected boundaries:** `fixStencilMask()`, stencil settings, `SAVE_VERSION` (`4`), Chapter 1 progression, and Map `9` were untouched.

### Before / After Diagnostics & Visual Verification

| Area | Shot (`review/full_game_audit_after/`) | Before (`overlap / oversize / pairs`) | After (`overlap / oversize / pairs`) | Visual QA Result |
| --- | --- | --- | --- | --- |
| Map 0 — `Station` yard | `ext_m0_station_yard.png` | `2 / 0 / 1` | **`0 / 0 / 0`** (`cand=1268`) | **PASS** — Checkpoint self-overlap (`bld_chk_jersey4` ↔ `bld_chk_farpost3`) eliminated via shared `overlapGroup: 'station-checkpoint'` + tightened `farpost` `rx`; gate remains sealed. |
| Map 0 — `Station` west | `ext_m0_station_west_depot.png` | `2 / 0 / 1` | **`0 / 0 / 0`** (`cand=1186`) | **PASS** — Boulders shifted to `14.5/16.6/18.8` & road rubble tightened to `14.4..19.4`; footprints clear `z=12.8` & `z=20.6` fences while keeping west barrier sealed (`west bypass: null`). |
| Map 0 — `Station` east | `ext_m0_station_east_cottage_ruin.png` | `2 / 0 / 1` | **`0 / 0 / 0`** (`cand=1208`) | **PASS** — Same fence clearance & `0` overlaps; `resolveBarrierInspection` verified for both west & east. |
| Map 0 — `relay0` | `int_m0_relay0.png` | `3 / 0 / 2` | **`0 / 0 / 0`** (`cand=35`) | **PASS** — Wedged `cabinet_wood_sw_closed` removed cleanly; breathing room restored between `desk_radio` and `stairs_up`. Original `interior_layout.js` painted furniture untouched. |
| Map 0 — `relay2` | `int_m0_relay2.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=42`) | **PASS** — `relay_milk.svg` sits cleanly on top of `briefing_table` beside the shift log and energy drink (floor interaction coords unchanged). |
| Map 0 — `booth` | `int_m0_booth.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=10`) | **PASS** — Space heater cleanly separated from phone shelf under left window; floor box cleanly separated from drawer unit. |
| Map 0 — `shed` | `int_m0_shed.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=16`) | **PASS** — Jerrycan rack scaled & shifted cleanly clear of left window pane; Bimo's pen untouched. |
| Map 0 — `depot` | `int_m0_depot.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=26`) | **PASS** — Red tool chest moved completely clear of personnel doorway; tire rack clears rear window sill and relay parts shelf; Shu's pen untouched. |
| Map 0 — `wtch` | `int_m0_wtch.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=10`) | **PASS (after QA round-2 move `#47`)** — Initial move `(-4.2, -0.35)` still sat directly behind binocular optic head in 45° isometric view; relocated to `(-1.05, -3.95)` / `(-2.05, -4.15)` under pinned map. Tripod now completely clear. |
| Map 0 — `ruin` | `int_m0_ruin.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=14`) | **PASS** — Oil drum moved cleanly clear of spawn/exit (`EXIT 1M`); dead tree through bed footboard preserved. |
| Map 1 — `Silvan` east | `ext_m1_silvan_east.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=1346`) | **PASS (partial canopy note)** — Low bushes within `1.4m` cleared cleanly; tall foreground tree crown (intentionally untouched per canon rules) still partially overlaps left letters of `OLD CROSSING ->` from this camera angle. |
| Map 2 — `City` central | `ext_m2_city_central.png` | `0 / 2 / 0` | **`0 / 0 / 0`** (`cand=423`) | **PASS** — Fence meshes renamed `city_fence_*`, clearing both `oversize` false positives (`city_p31`, `city_p38`). Note: `PLAYTEST DEBUG` HUD still shows `1 review` from a separate runtime playtest note (not `assetDiagnostics()`). |
| Map 2 — `city_underground` | `int_m2_city_underground.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=31`) | **PASS (after QA round-2 fix `#48`)** — Initial endpoint-only corner fix left a triangular fin across subdivided edge midpoints; updated `cave_terrain.js` to keep dual-corner cutaway edges flat-trimmed low, blend single corners smoothly, and skip tall `stoneForm` pillars there. Bend is now clean and smooth. |
| Map 5 — `Wet Road` south & north | `ext_m5_wetroad_south.png`, `ext_m5_wetroad_north.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=164 / 98`) | **PASS (partial horizontal band note)** — Foreground canopy dissolves smoothly (`smoothstep(9., 19., d)`), right bank offset widened (`7.4`), overhanging canopy mood preserved, and sky remains free of floating bushes. A subtle straight horizontal atmospheric band still crosses the lower asphalt near the Drifter's knees in `north` (pre-existing camera-space/fog layer, unrelated to `onRoad` lifting). |
| Map 7 — `army_mess` | `int_m7_army_mess.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=9`) | **PASS (after leak fix `#44`)** — Moved `cabinet_wood_sw_closed` to `(-4.1, 3.85)` on solid `j=2` left wall panel: clears left window by `1.64m` and clears `BASE_INTERIOR_ENV` leak `[-4.1, 2.4]` by `0.69m`. |
| Map 7 — `army_stores` | `int_m7_army_stores.png` | `0 / 0 / 0` | **`0 / 0 / 0`** (`cand=5`) | **PASS** — Metal storage rack moved onto solid back wall `(0.35, -2.5)` and drum shifted to `(2.35, -1.65)`; left window completely clear. |

### Follow-Up QA Catches Resolved During This Pass
1. **`tests/base_room_rain.test.mjs` (`#43` -> `#44`):** `army_mess` wardrobe at `(-4.1, 2.65)` blocked leak `[-4.1, 2.4]`; resolved by shifting south to `(-4.1, 3.85)`.
2. **`wtch` isometric visual clipping (`#45` -> `#47`):** First relocation `(-4.2, -0.35)` overlapped binocular head in 45° projection; resolved by moving box/binders to `(-1.05, -3.95)` / `(-2.05, -4.15)`.
3. **`city_underground` subdivided bend fin (`#46` -> `#48`):** First endpoint-only corner fix left a midpoint spire; resolved by trimming dual-corner edges flat, smoothing single-corner ramps, and skipping tall `stoneForm` pillars on cutaway corners.

### Intentionally Left Untouched (Low-Priority / Canon / Out-of-Scope)
- Map 0 `cottage` warm mugs, `ruin` dead tree through bed footboard, `relay0` original painted furniture, `relay_milk.svg`, Bimo's & Shu's pens.
- Map 1 Silvan tall foreground tree near east signpost (trees/rivers/bridges preserved per task scope).
- Map 2 City concrete tree pit, `city_flat` steaming mugs/lit lamp, and `city_underground` repeating texture scale.
- Map 3 `Overlook` plain rope post, Map 4 `Meadow` low-poly pines, Map 5 `rain_cabin` bright blue bottle & unwired T-pole, Map 6 `Embankment` conical mound & dark sign.
- Map 7 `Military Base` flat-black cabinet & smooth tents; Map 10 `Overgrown Village` planter near Root Hollow & snug `EXIT 1M` marker.
- Separate non-diagnostic `1 review` playtest entry on Map 2 (`PLAYTEST DEBUG` HUD badge) and subtle horizontal atmospheric band on `ext_m5_wetroad_north.png`.

### Reproduce Verification Batches
```bash
python3 tools/full_game_audit.py --part verify_m0_ext --out review/full_game_audit_after
python3 tools/full_game_audit.py --part verify_m0_int --out review/full_game_audit_after
python3 tools/full_game_audit.py --part verify_m1_m2 --out review/full_game_audit_after
python3 tools/full_game_audit.py --part verify_m5_m7 --out review/full_game_audit_after
```

