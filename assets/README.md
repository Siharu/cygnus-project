# `assets/` Inventory

> **Inventory reconciliation (2026-12-17, `0a17c45`):** Existing per-folder counts and crawl results below are the C2 snapshot, not a new runtime crawl. The current Git tree contains 1,218 files under `assets/` (including this README), 95,310,002 bytes. Preserve GLBs, Blender sources, enemy art and quarantine until Siharu approves retention decisions.


Maintained per `legacy/docs/CLEANUP_PLAN.md` (Section 1d). Runtime verification: `tools/unused_assets.py` + `tools/asset_manifest.txt`. Byte-identical duplicate audit: `docs/DEDUPE_LIST.md`.

## Rules
1. **Runtime copy wins:** active game art lives under `assets/game/**` (plus the few direct runtime paths listed below until C1 loader consolidation).
2. **Never delete GLBs or Blender sources:** `assets/companion/final/*.glb`, `assets/enemies/models_glb/**`, and `assets/enemies/blender_source/**` are always kept.
3. **Never touch `assets/enemies/` except preview renders:** `assets/enemies/spritesheets/`, `textures/`, `models_glb/`, `blender_source/`, and `manifests/` stay intact (`legacy/docs/ENEMY_PLAN.md` / Agent 9 wires in the remaining 18 sprite sets).
4. **Quarantine before delete:** confirmed-unused files (never requested in `tools/asset_manifest.txt` and never referenced in source) are moved into `_to_delete/` in one reversible commit before any permanent removal.

## Asset Folder Table (Post-C2)

| Folder | Status | Files | Size | Maps / Agent / Notes |
|---|---|---:|---:|---|
| `assets/game/` (root) | **used** | 85 | 6.20 MB | Maps 0–6: terrain tiles, foliage, rocks, buildings, grass strips, player 8D atlases (`src/station/assets.js`) |
| `assets/game/interior_hub/` | **used** | 76 | 8.64 MB | 7 hub building interiors (`cottage`, `booth`, `wtower`, `shed`, `depot`, `wtch`, `ruin`; `interiors_hub.js`) |
| `assets/game/interior/` | **used** | 38 | 6.60 MB | 3 relay tower interiors (rooms 0–2; `interior.js`) + kit `README.md` |
| `assets/game/furniture/` | **used** | 79 | 1.71 MB | Blender prop sprites across all 10 interiors + hub exteriors (`furniture.js`, `main.js`) + `manifest.json` |
| `assets/game/props/` | **used** | 17 | 0.31 MB | Collectible supplies & Field Bag icons (`story/items.js`, `story/icons.js`, `interior*.js`, `city.js`) |
| `assets/game/journal/` | **used + curated** | 8 | ~1.46 MB | Paper spreads and page flip (3 files) plus five asset-based 432×270 Polaroid vignettes (1,324,147 bytes); `story/art.js` mapping remains Lane B work. Live captures remain in story state. |
| `assets/game/critters/` | **used** | 5 | <0.01 MB | Ambient wildlife sprite strips (`critters.js`) |
| `assets/city/` | **used** | 1 | 0.02 MB | `sign_unknown.png` (`city.js`, `main.js`) |
| `assets/companion/` (`*.js`) | **used** | 8 | 0.09 MB | Shu & Bimo runtime, nav, brain, and 3D/sprite loaders |
| `assets/companion/SHU_BIMO_sprite_pack_v2/` | **used** | 346 | 0.63 MB | Default companion sprites (**SpriteV2**, loaded on `/`) |
| `assets/companion/final/` | **used (opt-in)** | 2 | 6.22 MB | `shu.glb`, `Bimo.glb` — opt-in via `?glb` / `?model3d=1`. **Keep forever.** |
| `assets/companion/SHU_BIMO_sprite_pack/` | **used (fallback)** | 346 | 5.31 MB | Legacy SpriteV1 frames (`?v1` fallback). Pending Siharu C3 Question 1 (keep `?v1` or retire). |
| `assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/` | **used** | 78 | 2.64 MB | City, cliff overlook, fence, and street lamp extracts (`city.js`, `cliff.js`, `fences.js`, `main.js`). Optional C1 move to `assets/game/poi/`. |
| `assets/HUB/03_Checkpoint_Gate/` | **used** | 2 | 3.89 MB | Raised & lowered checkpoint gate (`checkpoint.js`). Optional C1 move to `assets/game/`. |
| `assets/drifter_player_complete_animations_8d/` | **used (1 file)** | 1 | 0.30 MB | `drifter_player_roll_8d.png` (`assets.js:90`). Optional C1 move to `assets/game/player_roll.png`. |
| `assets/enemies/spritesheets/` | **used + planned** | 72 | 7.97 MB | City roster expanded since the C2 crawl; see `enemy_roster.js` and `enemy_spawns.js` for actual usage. Maps 0–1 remain enemy-free; Oldbones is deferred. Refresh runtime manifest before changing assets. |
| `assets/enemies/manifests/` | **planned** | 1 | 0.04 MB | `creatures_manifest.json` — enemy spec source for Agent 9 (`legacy/docs/ENEMY_PLAN.md`) |
| `assets/enemies/models_glb/` | **source only** | 19 | 10.02 MB | Creature GLB models for re-rendering / inspection. **Keep forever.** |
| `assets/enemies/blender_source/` | **source only** | 19 | 30.08 MB | Creature `.blend` source files. **Keep forever.** |
| `assets/enemies/textures/` | **source only** | 19 | 0.07 MB | Source textures for enemy models. **Keep.** |

**Active total in `assets/` (excluding this README):** 1,217 files, 90.89 MB (down from 2,085 files, 206.85 MB before C2).

## Quarantined in `_to_delete/` (C2 — Reversible)

868 confirmed-unused files (115.96 MB) were moved to `_to_delete/assets/...` preserving relative paths in one standalone commit (revertible with `git revert`). None were requested during the 5-mode runtime crawl (`maps`, `interiors`, `?glb`, `?sprites`, `?v1` with `OP-01`..`OP-08` flags) or referenced in source:

- `assets/HUB/01_HUB_Archives_interiors`, `02_Standalone_Location_Packs`, `05_Operator_Cottage`, root HUB files (144 files, 32.73 MB) — duplicate/unloaded source archives of `assets/game/interior_hub/`
- `assets/DRIFTER_Terrain_Asset_Library_Animated_Grass_v2/` (74 files, 26.38 MB) — source library; runtime uses `assets/game/tile_*.jpg` & `grass_*.png`
- `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/` (125 files, 17.53 MB) — source library; runtime uses `assets/game/fol_*.png` + shader sway
- `assets/DRIFTER_POI_Asset_Library_v2/` combined atlases, previews, and duplicate `POI-07`/`POI-12` copies (12 files, 11.12 MB; all 78 `Individual_PNGs/` kept)
- `assets/enemies/previews/` + `assets/enemies/preview/` (23 files, 7.35 MB) — preview sheets & standalone HTML viewer only
- `assets/drifter_player_complete_animations_8d/` unused frames & sheets (392 files, 7.10 MB; `drifter_player_roll_8d.png` kept)
- `assets/DRIFTER_Building_Asset_Library/` (16 files, 4.99 MB) — source library; runtime uses `assets/game/bld_*.png`
- `assets/companion/SHU_BIMO_sprite_pack/` preview/contact sheets, source atlases & manifests (13 files, 4.34 MB; all 346 `?v1` frames kept)
- `assets/DRIFTER_Rock_Stone_Asset_Library/` (49 files, 3.69 MB) — source library; runtime uses `assets/game/rok_*.png`
- `assets/DRIFTER_Isometric_Interactables_v2/` (19 files, 0.63 MB) — duplicate source of `assets/game/props/`
- `assets/game/interior_hub/ruin_s_fallen_roof_beam.png` (1 file, 0.11 MB) — unplaced prop not in `interiors_hub_layout.js`
