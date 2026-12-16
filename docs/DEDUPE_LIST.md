# Byte-Identical Duplicate Audit (C1 Prep)

Prepared by Agent 7 (`feature/repo-cleanup`) on 2026-12-16. **Read-only prep — no `src/` loader paths edited in this wave.**

## Summary

- **Total byte-identical groups:** 156
- **Total redundant bytes across duplicate copies:** 25.04 MB (26,254,843 bytes)
- **Canonical rule:** `assets/game/**` wins for runtime art; otherwise the active runtime-loaded path (`Individual_PNGs/`, `SHU_BIMO_sprite_pack_v2/`, etc.) or primary archive (`01_HUB_Archives_interiors/`) wins.

| Category | Groups | Redundant Size | Loader Edits Needed in C1? |
|---|---:|---:|---|
| A. HUB Interior Runtime vs HUB Source Archives (`assets/game/interior_hub/`) | 67 | 12.01 MB | No (canonical already loaded or unused) |
| B. HUB Source Archives vs Standalone Packs (`assets/HUB/`) | 9 | 8.31 MB | No (canonical already loaded or unused) |
| C. Runtime Props vs Interactables Library (`assets/game/props/`) | 16 | 0.31 MB | No (canonical already loaded or unused) |
| D. Runtime Drifter Sheet vs 8D Source Pack (`assets/game/player_idle.png`) | 1 | 0.18 MB | No (canonical already loaded or unused) |
| E. POI Individual PNGs vs POI Subfolders (`assets/DRIFTER_POI_Asset_Library_v2/`) | 4 | 0.31 MB | No (canonical already loaded or unused) |
| F. Wind-Animated Foliage Library Internal Duplicates (`assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/`) | 20 | 2.96 MB | No (canonical already loaded or unused) |
| G. Drifter 8D Source Pack Internal Duplicates (`punch/` vs `swing/`) | 8 | 0.05 MB | No (canonical already loaded or unused) |
| H. Companion SpriteV2 Internal Duplicates (`assets/companion/SHU_BIMO_sprite_pack_v2/`) | 1 | 0.00 MB | Yes (index alias; 2 KB, skip recommended) |
| I. Companion SpriteV1 Internal Duplicates (`assets/companion/SHU_BIMO_sprite_pack/`) | 30 | 0.91 MB | Yes (index alias or drop `?v1`) |

## Runtime Loaders Pointing Outside `assets/game/**` (Optional C1 Consolidation)

These are **not** duplicates, but runtime loaders that currently fetch directly from source library folders. If Siharu chooses in C3 to archive the `DRIFTER_*`, `drifter_player_complete_animations_8d/`, or `HUB/` source libraries out of this repo, copy these few files into `assets/game/` and update these exact lines:

| Loader File & Line | Current Path | Suggested Canonical Path in `assets/game/` |
|---|---|---|
| `src/station/assets.js:90` | `../../assets/drifter_player_complete_animations_8d/drifter_player_roll_8d.png` | `../../assets/game/player_roll.png` (via `u('player_roll.png')`) |
| `src/station/checkpoint.js:17-19` | `../../assets/HUB/03_Checkpoint_Gate/Corrected_Crosswise/DRIFTER_Checkpoint_Gate_{Raised,Lowered}_Crosswise.png` | `../../assets/game/checkpoint_gate_{raised,lowered}.png` |
| `src/station/main.js:160` | `../../assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-059_MasterSheetA_Extract.png` | `../../assets/game/poi/SRC-059_MasterSheetA_Extract.png` |
| `src/station/fences.js:129-130` | `../../assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-0{28,30}_MasterSheetA_Extract.png` | `../../assets/game/poi/SRC-NNN_MasterSheetA_Extract.png` |
| `src/station/city.js:43` | `../../assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-NNN_MasterSheetA_Extract.png` | `../../assets/game/poi/SRC-NNN_MasterSheetA_Extract.png` |
| `src/station/cliff.js:40` | `../../assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-NNN_MasterSheetA_Extract.png` | `../../assets/game/poi/SRC-NNN_MasterSheetA_Extract.png` |
| `src/station/city.js:44`, `src/station/main.js:161` | `../../assets/city/sign_unknown.png` | Keep in `assets/city/` or move to `assets/game/sign_unknown.png` |

## Complete Byte-Identical Group Listing (All 156 Groups)

### A. HUB Interior Runtime vs HUB Source Archives (`assets/game/interior_hub/`)

- **Groups:** 67 · **Redundant:** 12.01 MB (12,590,026 bytes)
- **Loader impact:** Canonical copy is already loaded by `src/station/interiors_hub.js:12` (`url(k, prop)`) using keys from `src/station/interiors_hub_layout.js:7-84`. **No loader edits required** to remove the `assets/HUB/01_HUB_Archives_interiors/*` and `assets/HUB/02_Standalone_Location_Packs/*` copies.

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 1 | `33f535a644` | 221.4 KB | `assets/game/interior_hub/ruin_p_dead_tree.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Props/prop_dead_tree_stump_vines_left.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/prop_dead_tree_stump_vines_left.png` |
| 2 | `6275728b4d` | 219.3 KB | `assets/game/interior_hub/ruin_p_cracked_sink.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Props/prop_cracked_sink_pipe_wall_moss.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/prop_cracked_sink_pipe_wall_moss.png` |
| 3 | `a51039d150` | 212.7 KB | `assets/game/interior_hub/ruin_p_overturned_desk.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Props/prop_overturned_desk_spilled_drawers_papers.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/prop_overturned_desk_spilled_drawers_papers.png` |
| 4 | `a599ee325b` | 206.0 KB | `assets/game/interior_hub/ruin_p_rubble_pile.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Props/prop_rubble_pile_tilted_slab.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/prop_rubble_pile_tilted_slab.png` |
| 5 | `75e8107eeb` | 178.3 KB | `assets/game/interior_hub/ruin_p_hanging_vine.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Props/prop_hanging_vine_curtain_flowers_left.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/prop_hanging_vine_curtain_flowers_left.png` |
| 6 | `db40e2fee4` | 177.7 KB | `assets/game/interior_hub/ruin_s_right_wall_wide.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Shell/shell_right_wall_wide_breach.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/shell_right_wall_wide_breach.png` |
| 7 | `89b29d5c44` | 176.6 KB | `assets/game/interior_hub/ruin_p_rusted_bed.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Props/prop_rusted_bed_frame_vine.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/prop_rusted_bed_frame_vine.png` |
| 8 | `1ab178b5c4` | 172.4 KB | `assets/game/interior_hub/booth_s_right_wall_bulletin.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Shell/shell_right_wall_bulletin_strip.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/shell_right_wall_bulletin_strip.png` |
| 9 | `23109e1a14` | 170.1 KB | `assets/game/interior_hub/booth_s_left_wall_service.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Shell/shell_left_wall_service_window.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/shell_left_wall_service_window.png` |
| 10 | `1dd191bc9d` | 163.5 KB | `assets/game/interior_hub/booth_s_right_wall_ajar.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Shell/shell_right_wall_ajar_door.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/shell_right_wall_ajar_door.png` |
| 11 | `58bd3def66` | 160.9 KB | `assets/game/interior_hub/wtch_p_pinned_map.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Props/prop_pinned_map_board.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/prop_pinned_map_board.png` |
| 12 | `23df3ed7f5` | 157.2 KB | `assets/game/interior_hub/ruin_s_left_wall_broken.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Shell/shell_left_wall_broken_top.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/shell_left_wall_broken_top.png` |
| 13 | `d018f3df0d` | 147.7 KB | `assets/game/interior_hub/ruin_s_left_wall_empty_window.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Shell/shell_left_wall_empty_window_vines.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/shell_left_wall_empty_window_vines.png` |
| 14 | `8b5edd8762` | 143.8 KB | `assets/game/interior_hub/ruin_s_left_wall_doorway.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Shell/shell_left_wall_doorway_cracked_lintel.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/shell_left_wall_doorway_cracked_lintel.png` |
| 15 | `5e7d65f684` | 128.9 KB | `assets/game/interior_hub/booth_p_guard_desk.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Props/prop_guard_desk_ledger_stamp_mug.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/prop_guard_desk_ledger_stamp_mug.png` |
| 16 | `47a5943fa3` | 127.7 KB | `assets/game/interior_hub/wtch_s_left_wall_slit.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Shell/shell_left_wall_slit.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/shell_left_wall_slit.png` |
| 17 | `2f3edfa9d6` | 127.1 KB | `assets/game/interior_hub/wtch_s_right_wall_window.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Shell/shell_right_wall_window.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/shell_right_wall_window.png` |
| 18 | `3f22790217` | 116.3 KB | `assets/game/interior_hub/booth_s_floor_panel.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Shell/shell_floor_panel.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/shell_floor_panel.png` |
| 19 | `6367da6d2c` | 115.3 KB | `assets/game/interior_hub/ruin_s_floor_collapsed.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Shell/shell_floor_collapsed_hole_rebar.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/shell_floor_collapsed_hole_rebar.png` |
| 20 | `832d08476f` | 113.0 KB | `assets/game/interior_hub/booth_p_field_telephone.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Props/prop_shelf_lamp_field_telephone.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/prop_shelf_lamp_field_telephone.png` |
| 21 | `79ae00f621` | 111.9 KB | `assets/game/interior_hub/ruin_s_floor_cracked.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Shell/shell_floor_cracked_moss.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/shell_floor_cracked_moss.png` |
| 22 | `34244e646a` | 110.1 KB | `assets/game/interior_hub/ruin_s_fallen_roof_beam.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Shell/shell_fallen_roof_beam.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/shell_fallen_roof_beam.png` |
| 23 | `0c34c66461` | 101.1 KB | `assets/game/interior_hub/wtch_p_watchers_stool.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Props/prop_watchers_stool.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/prop_watchers_stool.png` |
| 24 | `9429206b20` | 201.8 KB | `assets/game/interior_hub/wtower_s_left_wall_pipe.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Shell/02_Left_Wall_Pipe_Run.png` |
| 25 | `554579eb0d` | 191.5 KB | `assets/game/interior_hub/wtower_s_arched_hatch.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Shell/04_Arched_Hatch_Wall.png` |
| 26 | `4bfc6c89c9` | 93.1 KB | `assets/game/interior_hub/wtch_p_thermos.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Props/prop_shelf_thermos_logbook_cup.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/prop_shelf_thermos_logbook_cup.png` |
| 27 | `aeff3b7e0f` | 183.7 KB | `assets/game/interior_hub/wtower_s_right_wall_plate.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Shell/03_Right_Wall_Plate.png` |
| 28 | `6e8b7ba312` | 177.5 KB | `assets/game/interior_hub/wtower_p_pump_station.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Props/01_Pump_Station.png` |
| 29 | `0c0d9a41af` | 82.5 KB | `assets/game/interior_hub/wtch_p_searchlight.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Props/prop_searchlight.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/prop_searchlight.png` |
| 30 | `88fc71177d` | 81.5 KB | `assets/game/interior_hub/wtch_s_floor_panel.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Shell/shell_floor_panel.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/shell_floor_panel.png` |
| 31 | `4820328883` | 156.0 KB | `assets/game/interior_hub/shed_p_workbench.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Props/05_Workbench_With_Vice_Lantern_And_Thermos.png` |
| 32 | `ec582e15d0` | 76.6 KB | `assets/game/interior_hub/booth_p_key_cabinet.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Props/prop_wall_key_cabinet.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/prop_wall_key_cabinet.png` |
| 33 | `fc7b7e1082` | 75.8 KB | `assets/game/interior_hub/ruin_s_corner_column.png` | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Shell/shell_corner_column_fractured_vines.png`<br>`assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/shell_corner_column_fractured_vines.png` |
| 34 | `26c297767a` | 71.4 KB | `assets/game/interior_hub/wtch_s_ladder_hatch.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Shell/shell_floor_ladder_hatch.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/shell_floor_ladder_hatch.png` |
| 35 | `e02fc3435d` | 70.8 KB | `assets/game/interior_hub/booth_p_barrier_control.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Props/prop_barrier_control_box.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/prop_barrier_control_box.png` |
| 36 | `477239529b` | 140.1 KB | `assets/game/interior_hub/shed_p_diesel_generator.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Props/01_Diesel_Generator.png` |
| 37 | `7106ba75ed` | 125.3 KB | `assets/game/interior_hub/wtower_s_floor_grating.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Shell/01_Floor_Grating.png` |
| 38 | `46e1173401` | 122.8 KB | `assets/game/interior_hub/shed_s_door_wall.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Shell/04_Door_Wall_With_Caged_Lamp.png` |
| 39 | `66685a415b` | 122.2 KB | `assets/game/interior_hub/shed_p_jerry_can.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Props/02_Jerry_Can_Rack.png` |
| 40 | `465566b84e` | 61.0 KB | `assets/game/interior_hub/wtch_p_tripod_binoculars.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Props/prop_tripod_binoculars.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/prop_tripod_binoculars.png` |
| 41 | `75111a3f78` | 120.7 KB | `assets/game/interior_hub/wtower_p_pipe_manifold.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Props/02_Pipe_Manifold.png` |
| 42 | `f3fb6bdca0` | 60.0 KB | `assets/game/interior_hub/booth_p_electric_heater.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Props/prop_electric_heater.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/prop_electric_heater.png` |
| 43 | `db49d372e3` | 119.1 KB | `assets/game/interior_hub/shed_p_tool_board.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Props/03_Wall_Tool_Board.png` |
| 44 | `8fa8684f55` | 118.8 KB | `assets/game/interior_hub/depot_p_relay_parts.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Props/06_Relay_Parts_Shelving.png` |
| 45 | `bf303c0e19` | 117.0 KB | `assets/game/interior_hub/shed_s_left_corrugated.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Shell/02_Left_Corrugated_Wall.png` |
| 46 | `d3051f419d` | 55.5 KB | `assets/game/interior_hub/booth_p_swivel_stool.png` | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Props/prop_swivel_stool.png`<br>`assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/prop_swivel_stool.png` |
| 47 | `bb0d1cd113` | 110.0 KB | `assets/game/interior_hub/shed_s_right_corrugated.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Shell/03_Right_Corrugated_Wall.png` |
| 48 | `c4618ef268` | 107.9 KB | `assets/game/interior_hub/depot_p_frosted_cold_locker.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Props/04_Frosted_Cold_Locker_Door.png` |
| 49 | `8217028146` | 107.1 KB | `assets/game/interior_hub/depot_p_tyre_rack.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Props/03_Tyre_Rack.png` |
| 50 | `d4523379a9` | 103.1 KB | `assets/game/interior_hub/depot_p_engine_on_rolling.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Props/01_Engine_On_Rolling_Stand_With_Tools.png` |
| 51 | `53f2979274` | 103.0 KB | `assets/game/interior_hub/wtower_p_inspection_hatch.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Props/04_Tank_Inspection_Hatch.png` |
| 52 | `f8a5dd8da7` | 102.2 KB | `assets/game/interior_hub/wtower_p_electrical_panel.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Props/06_Electrical_Panel.png` |
| 53 | `8b7d92298d` | 98.2 KB | `assets/game/interior_hub/shed_p_battery_charger.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Props/04_Battery_Charger_Control_Box.png` |
| 54 | `394a070a10` | 91.2 KB | `assets/game/interior_hub/depot_s_frosted_cold_corner.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Shell/07_Frosted_Cold_Corner_Wall.png` |
| 55 | `d5060d5848` | 86.8 KB | `assets/game/interior_hub/depot_p_tool_chest.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Props/02_Rolling_Tool_Chest.png` |
| 56 | `117b384231` | 86.3 KB | `assets/game/interior_hub/depot_s_closed_roller.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Shell/05_Closed_Roller_Shutter.png` |
| 57 | `9d133cacc0` | 85.3 KB | `assets/game/interior_hub/depot_s_raised_roller.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Shell/04_Raised_Roller_Shutter.png` |
| 58 | `aec1ed50bc` | 84.2 KB | `assets/game/interior_hub/shed_s_floor_panel.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Shell/01_Floor_Panel.png` |
| 59 | `3398e3e687` | 83.5 KB | `assets/game/interior_hub/wtower_p_vertical_ladder.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Props/03_Vertical_Ladder.png` |
| 60 | `ea6deb835d` | 41.5 KB | `assets/game/interior_hub/wtch_p_alarm_bell.png` | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Props/prop_alarm_bell_pull_rope.png`<br>`assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/prop_alarm_bell_pull_rope.png` |
| 61 | `6385a86969` | 78.6 KB | `assets/game/interior_hub/depot_s_open_personnel.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Shell/06_Open_Personnel_Door.png` |
| 62 | `57d1df5e6d` | 78.4 KB | `assets/game/interior_hub/depot_s_left_wall.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Shell/02_Left_Wall.png` |
| 63 | `fdffedd4b6` | 77.3 KB | `assets/game/interior_hub/depot_p_engine_hoist.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Props/05_Engine_Hoist_With_Oil_Drum.png` |
| 64 | `300ce8756b` | 76.1 KB | `assets/game/interior_hub/shed_p_cable_drum.png` | `assets/HUB/01_HUB_Archives_interiors/Utility_Shed/Props/06_Cable_Drum.png` |
| 65 | `3b86b567d3` | 67.3 KB | `assets/game/interior_hub/depot_s_floor_panel.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Shell/01_Floor_Panel.png` |
| 66 | `4b9fe9384e` | 65.8 KB | `assets/game/interior_hub/wtower_p_bucket_and_mop.png` | `assets/HUB/01_HUB_Archives_interiors/Water_Tower_Pump_Room/Props/05_Bucket_And_Mop.png` |
| 67 | `4a40cf6e05` | 47.8 KB | `assets/game/interior_hub/depot_s_hazard_striped.png` | `assets/HUB/01_HUB_Archives_interiors/Maintenance_Depot/Shell/08_Hazard_Striped_Corner_Column.png` |

### B. HUB Source Archives vs Standalone Packs (`assets/HUB/`)

- **Groups:** 9 · **Redundant:** 8.31 MB (8,713,233 bytes)
- **Loader impact:** Neither folder is loaded at runtime (confirmed by C0 manifest). **No loader edits required.** Both folders are source-only archives (see C2 quarantine & Section 4 Question 3).

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 68 | `c26e571ca5` | 2.22 MB | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Atlases_Optional/DRIFTER_Collapsed_Building_Combined_Atlas.png` | `assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/DRIFTER_Collapsed_Building_Combined_Atlas.png` |
| 69 | `fa9eb2890d` | 1.20 MB | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Atlases_Optional/DRIFTER_Collapsed_Building_Props_Atlas_3x2.png` | `assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/DRIFTER_Collapsed_Building_Props_Atlas_3x2.png` |
| 70 | `7f65ac007f` | 1.02 MB | `assets/HUB/01_HUB_Archives_interiors/Collapsed_Building/Atlases_Optional/DRIFTER_Collapsed_Building_Shell_Atlas_4x2.png` | `assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/DRIFTER_Collapsed_Building_Shell_Atlas_4x2.png` |
| 71 | `95ad192c4b` | 993.3 KB | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Atlases_Optional/DRIFTER_Watchtower_Combined_Atlas.png` | `assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/DRIFTER_Watchtower_Combined_Atlas.png` |
| 72 | `50310f3eb6` | 988.2 KB | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Atlases_Optional/DRIFTER_Checkpoint_Combined_Atlas.png` | `assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/DRIFTER_Checkpoint_Combined_Atlas.png` |
| 73 | `9dfd344243` | 565.3 KB | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Atlases_Optional/DRIFTER_Watchtower_Props_Atlas_3x2.png` | `assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/DRIFTER_Watchtower_Props_Atlas_3x2.png` |
| 74 | `0081c075fc` | 535.4 KB | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Atlases_Optional/DRIFTER_Checkpoint_Props_Atlas_3x2.png` | `assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/DRIFTER_Checkpoint_Props_Atlas_3x2.png` |
| 75 | `c916533c6d` | 453.3 KB | `assets/HUB/01_HUB_Archives_interiors/Checkpoint_Booth/Atlases_Optional/DRIFTER_Checkpoint_Shell_Atlas_4x1.png` | `assets/HUB/02_Standalone_Location_Packs/Checkpoint_Booth/Assets/DRIFTER_Checkpoint_Shell_Atlas_4x1.png` |
| 76 | `455084d90c` | 428.4 KB | `assets/HUB/01_HUB_Archives_interiors/Watchtower/Atlases_Optional/DRIFTER_Watchtower_Shell_Atlas_4x1.png` | `assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/DRIFTER_Watchtower_Shell_Atlas_4x1.png` |

### C. Runtime Props vs Interactables Library (`assets/game/props/`)

- **Groups:** 16 · **Redundant:** 0.31 MB (327,675 bytes)
- **Loader impact:** Canonical copy is already loaded by `src/station/interior.js:15`, `src/station/interiors_hub.js:12`, `src/station/city.js:45`, and `src/station/story/icons.js:36`. **No loader edits required** to remove `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/*`.

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 77 | `edc6df4104` | 28.4 KB | `assets/game/props/sandwich.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/sandwich.png` |
| 78 | `474bea9993` | 27.0 KB | `assets/game/props/milk_carton.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/milk_carton.png` |
| 79 | `f3746eaad1` | 26.1 KB | `assets/game/props/first_aid_kit.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/first_aid_kit.png` |
| 80 | `fe12d4a5bf` | 25.0 KB | `assets/game/props/tinned_food.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/tinned_food.png` |
| 81 | `f931f51a25` | 24.3 KB | `assets/game/props/chips_packet.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/chips_packet.png` |
| 82 | `0934d72d1d` | 22.8 KB | `assets/game/props/instant_noodles.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/instant_noodles.png` |
| 83 | `a9f302bf82` | 19.0 KB | `assets/game/props/energy_drink.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/energy_drink.png` |
| 84 | `61fae0ee65` | 18.4 KB | `assets/game/props/soda_can.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/soda_can.png` |
| 85 | `ce09ce255a` | 18.3 KB | `assets/game/props/juice_carton.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/juice_carton.png` |
| 86 | `b51832977b` | 17.6 KB | `assets/game/props/medicine_bottle.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/medicine_bottle.png` |
| 87 | `4edadc3493` | 17.4 KB | `assets/game/props/flashlight.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/flashlight.png` |
| 88 | `988aaaca7d` | 17.1 KB | `assets/game/props/water_bottle.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/water_bottle.png` |
| 89 | `235b556711` | 16.6 KB | `assets/game/props/snack_bar.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/snack_bar.png` |
| 90 | `69f1a71867` | 15.7 KB | `assets/game/props/fire_extinguisher.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/fire_extinguisher.png` |
| 91 | `fc5c871cd1` | 14.6 KB | `assets/game/props/handheld_radio.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/handheld_radio.png` |
| 92 | `2f692f66da` | 11.8 KB | `assets/game/props/battery_pack.png` | `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/battery_pack.png` |

### D. Runtime Drifter Sheet vs 8D Source Pack (`assets/game/player_idle.png`)

- **Groups:** 1 · **Redundant:** 0.18 MB (192,334 bytes)
- **Loader impact:** Canonical copy is already loaded by `src/station/assets.js:87` (`player_idle`). **No loader edits required** to remove `assets/drifter_player_complete_animations_8d/drifter_player_idle_8d.png`.

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 93 | `7f4d8354f8` | 187.8 KB | `assets/game/player_idle.png` | `assets/drifter_player_complete_animations_8d/drifter_player_idle_8d.png` |

### E. POI Individual PNGs vs POI Subfolders (`assets/DRIFTER_POI_Asset_Library_v2/`)

- **Groups:** 4 · **Redundant:** 0.31 MB (325,246 bytes)
- **Loader impact:** Canonical copy (`Individual_PNGs/SRC-NNN_MasterSheetA_Extract.png`) is already loaded by `src/station/city.js:43` and `src/station/cliff.js:40`. **No loader edits required** to remove the `POI-07_Warehouse/Exterior/` and `POI-12_Factory/Exterior/` copies.

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 94 | `34d6142629` | 89.7 KB | `assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-019_MasterSheetA_Extract.png` | `assets/DRIFTER_POI_Asset_Library_v2/POI-12_Factory/Exterior/SRC-019_MasterSheetA_Extract.png` |
| 95 | `6a47763db8` | 87.5 KB | `assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-022_MasterSheetA_Extract.png` | `assets/DRIFTER_POI_Asset_Library_v2/POI-12_Factory/Exterior/SRC-022_MasterSheetA_Extract.png` |
| 96 | `1421abc2eb` | 73.7 KB | `assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-021_MasterSheetA_Extract.png` | `assets/DRIFTER_POI_Asset_Library_v2/POI-07_Warehouse/Exterior/SRC-021_MasterSheetA_Extract.png` |
| 97 | `9b59744773` | 66.8 KB | `assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-020_MasterSheetA_Extract.png` | `assets/DRIFTER_POI_Asset_Library_v2/POI-07_Warehouse/Exterior/SRC-020_MasterSheetA_Extract.png` |

### F. Wind-Animated Foliage Library Internal Duplicates (`assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/`)

- **Groups:** 20 · **Redundant:** 2.96 MB (3,101,287 bytes)
- **Loader impact:** Not loaded at runtime (the game loads static foliage from `assets/game/fol_*.png` via `src/station/assets.js:20-39` and applies shader sway via `src/station/wind.js`). **No loader edits required.**

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 98 | `cd3abaaae9` | 138.7 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Original_Foliage_Library/creeping_groundcover.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/creeping_groundcover/creeping_groundcover_frame_01.png`<br>`assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/creeping_groundcover/creeping_groundcover_frame_03.png` |
| 99 | `c8b5243463` | 123.2 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Original_Foliage_Library/flowering_bush.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/flowering_bush/flowering_bush_frame_01.png`<br>`assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/flowering_bush/flowering_bush_frame_03.png` |
| 100 | `5944d6b311` | 217.9 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/banyan_tree/banyan_tree_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/banyan_tree/banyan_tree_frame_03.png` |
| 101 | `8eba6eca96` | 203.6 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/wide_branching_tree/wide_branching_tree_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/wide_branching_tree/wide_branching_tree_frame_03.png` |
| 102 | `e19763bd0a` | 101.3 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Original_Foliage_Library/dense_bush.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/dense_bush/dense_bush_frame_01.png`<br>`assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/dense_bush/dense_bush_frame_03.png` |
| 103 | `822b50af88` | 95.0 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Original_Foliage_Library/fallen_leafy_branch.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/fallen_leafy_branch/fallen_leafy_branch_frame_01.png`<br>`assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/fallen_leafy_branch/fallen_leafy_branch_frame_03.png` |
| 104 | `1a0acb1a7b` | 179.2 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/round_canopy_tree/round_canopy_tree_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/round_canopy_tree/round_canopy_tree_frame_03.png` |
| 105 | `3106ecf844` | 155.2 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/marsh_reeds/marsh_reeds_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/marsh_reeds/marsh_reeds_frame_03.png` |
| 106 | `9d16afa11c` | 139.0 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/cattails/cattails_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/cattails/cattails_frame_03.png` |
| 107 | `8f7082ea28` | 135.9 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/slim_canopy_tree/slim_canopy_tree_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/slim_canopy_tree/slim_canopy_tree_frame_03.png` |
| 108 | `8f94f258a7` | 127.6 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/low_wide_bush/low_wide_bush_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/low_wide_bush/low_wide_bush_frame_03.png` |
| 109 | `a3bee4bc02` | 122.3 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/thorny_shrub/thorny_shrub_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/thorny_shrub/thorny_shrub_frame_03.png` |
| 110 | `43706960b9` | 122.1 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/tall_wild_grass/tall_wild_grass_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/tall_wild_grass/tall_wild_grass_frame_03.png` |
| 111 | `3b96561fd4` | 112.8 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/fern_clump/fern_clump_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/fern_clump/fern_clump_frame_03.png` |
| 112 | `62d0fba73f` | 105.9 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/young_tree/young_tree_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/young_tree/young_tree_frame_03.png` |
| 113 | `21e4f2f9b5` | 103.4 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/broadleaf_plant/broadleaf_plant_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/broadleaf_plant/broadleaf_plant_frame_03.png` |
| 114 | `7cf7cb176c` | 101.0 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/sapling/sapling_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/sapling/sapling_frame_03.png` |
| 115 | `3dff84f2d9` | 100.7 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/white_wildflower_patch/white_wildflower_patch_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/white_wildflower_patch/white_wildflower_patch_frame_03.png` |
| 116 | `e017d1ecbb` | 97.8 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/tropical_banana_plant/tropical_banana_plant_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/tropical_banana_plant/tropical_banana_plant_frame_03.png` |
| 117 | `14223c5377` | 87.4 KB | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/yellow_flower_patch/yellow_flower_patch_frame_01.png` | `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Wind_Animated_Foliage/yellow_flower_patch/yellow_flower_patch_frame_03.png` |

### G. Drifter 8D Source Pack Internal Duplicates (`punch/` vs `swing/`)

- **Groups:** 8 · **Redundant:** 0.05 MB (52,078 bytes)
- **Loader impact:** Not loaded at runtime (runtime uses `assets/game/player_swing.png` via `src/station/assets.js:88`). **No loader edits required.**

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 118 | `67d56cfeb0` | 7.1 KB | `assets/drifter_player_complete_animations_8d/punch/SE_01.png` | `assets/drifter_player_complete_animations_8d/swing/SE_01.png` |
| 119 | `7b95636916` | 6.8 KB | `assets/drifter_player_complete_animations_8d/punch/NW_01.png` | `assets/drifter_player_complete_animations_8d/swing/NW_01.png` |
| 120 | `7a5d594736` | 6.5 KB | `assets/drifter_player_complete_animations_8d/punch/SW_01.png` | `assets/drifter_player_complete_animations_8d/swing/SW_01.png` |
| 121 | `c8344c81a7` | 6.3 KB | `assets/drifter_player_complete_animations_8d/punch/NE_01.png` | `assets/drifter_player_complete_animations_8d/swing/NE_01.png` |
| 122 | `b095083be6` | 6.3 KB | `assets/drifter_player_complete_animations_8d/punch/W_01.png` | `assets/drifter_player_complete_animations_8d/swing/W_01.png` |
| 123 | `3296f11d04` | 6.2 KB | `assets/drifter_player_complete_animations_8d/punch/E_01.png` | `assets/drifter_player_complete_animations_8d/swing/E_01.png` |
| 124 | `2db9157c12` | 5.9 KB | `assets/drifter_player_complete_animations_8d/punch/S_01.png` | `assets/drifter_player_complete_animations_8d/swing/S_01.png` |
| 125 | `e6421af285` | 5.8 KB | `assets/drifter_player_complete_animations_8d/punch/N_01.png` | `assets/drifter_player_complete_animations_8d/swing/N_01.png` |

### H. Companion SpriteV2 Internal Duplicates (`assets/companion/SHU_BIMO_sprite_pack_v2/`)

- **Groups:** 1 · **Redundant:** 0.00 MB (2,078 bytes)
- **Loader impact:** **Loader edit required if deduped (only 2 KB — not recommended unless indexing changes):** `assets/companion/companion_assets.js:18,23,68-73` fetches `previous_atlas/frames/row_08/frame_01.png` through `frame_05.png` sequentially by index (`rowPath(r, i)`). Removing `frame_05.png` would require a frame-alias map in `assets/companion/companion_assets.js:23,68-73`.

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 126 | `63af4c8006` | 2.0 KB | `assets/companion/SHU_BIMO_sprite_pack_v2/shu/previous_atlas/frames/row_08/frame_01.png` | `assets/companion/SHU_BIMO_sprite_pack_v2/shu/previous_atlas/frames/row_08/frame_05.png` |

### I. Companion SpriteV1 Internal Duplicates (`assets/companion/SHU_BIMO_sprite_pack/`)

- **Groups:** 30 · **Redundant:** 0.91 MB (950,886 bytes)
- **Loader impact:** **Loader edit required if deduped while `?v1` stays supported (0.91 MB):** `assets/companion/companion_assets.js:17,22,63-73` and `assets/companion/bimo_assets.js:9,13,73-94` fetch `walk/<dir>/frame_00..07.png` and `run/<dir>/frame_00..07.png` directly by index under `?v1`. Either add a frame-alias table in `companion_assets.js:22` & `bimo_assets.js:13`, or retire the `?v1` pack entirely if Siharu answers Question 1 "no".

| # | SHA-256 | File Size | Canonical Path | Duplicate Copy Path(s) |
|---:|---|---:|---|---|
| 127 | `4032ab5f7f` | 13.0 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_right/frame_01.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_right/frame_01.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_right/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_right/frame_07.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_right/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_right/frame_07.png` |
| 128 | `92b42d85fd` | 13.0 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_right/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_right/frame_00.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_right/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_right/frame_06.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_right/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_right/frame_06.png` |
| 129 | `492fee6732` | 13.0 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_left/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_left/frame_00.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_left/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_left/frame_06.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_left/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_left/frame_06.png` |
| 130 | `df1f45fa3b` | 13.0 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_left/frame_01.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_left/frame_01.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_left/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_left/frame_07.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_left/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_left/frame_07.png` |
| 131 | `c195508ad1` | 11.4 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down/frame_01.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down/frame_01.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down/frame_07.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down/frame_07.png` |
| 132 | `c973b7a9ee` | 11.4 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_left/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_left/frame_00.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_left/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_left/frame_06.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_left/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_left/frame_06.png` |
| 133 | `f06cd20aca` | 11.4 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_left/frame_01.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_left/frame_01.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_left/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_left/frame_07.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_left/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_left/frame_07.png` |
| 134 | `184780f60f` | 11.3 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_right/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_right/frame_00.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_right/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_right/frame_06.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_right/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_right/frame_06.png` |
| 135 | `a5af8e8e4b` | 11.3 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_right/frame_01.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_right/frame_01.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_right/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_right/frame_07.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_right/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_right/frame_07.png` |
| 136 | `9fc0bf9b81` | 9.8 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up/frame_01.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up/frame_01.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up/frame_07.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up/frame_03.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up/frame_07.png` |
| 137 | `fc5319c840` | 9.8 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up/frame_00.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/up/frame_06.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up/frame_06.png` |
| 138 | `afdf60e412` | 23.8 KB | `assets/companion/SHU_BIMO_sprite_pack/shu/walk/down_right/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/shu/run/down_right/frame_00.png` |
| 139 | `dc7e405681` | 22.9 KB | `assets/companion/SHU_BIMO_sprite_pack/shu/walk/down_left/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/shu/run/down_left/frame_00.png` |
| 140 | `6589766d44` | 22.2 KB | `assets/companion/SHU_BIMO_sprite_pack/shu/walk/up_left/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/shu/run/up_left/frame_00.png` |
| 141 | `581ee6e2d0` | 21.2 KB | `assets/companion/SHU_BIMO_sprite_pack/shu/walk/down/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/shu/run/down/frame_00.png` |
| 142 | `ab7e59c33d` | 19.8 KB | `assets/companion/SHU_BIMO_sprite_pack/shu/walk/up_right/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/shu/run/up_right/frame_00.png` |
| 143 | `6ce0517da3` | 8.4 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down/frame_06.png` |
| 144 | `6a89a96e05` | 16.5 KB | `assets/companion/SHU_BIMO_sprite_pack/shu/walk/up/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/shu/run/up/frame_00.png` |
| 145 | `d076c33dc8` | 7.6 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down/frame_00.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down/frame_04.png`<br>`assets/companion/SHU_BIMO_sprite_pack/bimo/run/down/frame_06.png` |
| 146 | `cf82c1c9cb` | 13.2 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_right/frame_02.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_right/frame_02.png` |
| 147 | `0e8ce4cef2` | 13.1 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_left/frame_02.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_left/frame_02.png` |
| 148 | `4f2114d897` | 12.7 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_right/frame_05.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_right/frame_05.png` |
| 149 | `3fa30bd42f` | 12.7 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down_left/frame_05.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down_left/frame_05.png` |
| 150 | `003fa3ac46` | 11.5 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_left/frame_02.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_left/frame_02.png` |
| 151 | `61939781a1` | 11.5 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_right/frame_02.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_right/frame_02.png` |
| 152 | `29f4e6f840` | 11.1 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/down/frame_05.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/down/frame_05.png` |
| 153 | `507584e9ac` | 11.1 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_left/frame_05.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_left/frame_05.png` |
| 154 | `76f6e4b92c` | 11.1 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up_right/frame_05.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up_right/frame_05.png` |
| 155 | `2b7c4babcd` | 9.9 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up/frame_02.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up/frame_02.png` |
| 156 | `1114d76da1` | 9.6 KB | `assets/companion/SHU_BIMO_sprite_pack/bimo/walk/up/frame_05.png` | `assets/companion/SHU_BIMO_sprite_pack/bimo/run/up/frame_05.png` |
