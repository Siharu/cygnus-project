# Cleanup plan and retention history

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

Ver. 0.0.1 moved two superseded setup files to [legacy](../README.md). Existing asset quarantine and Blender sources remain in place. The original integration notes below are historical.

> **Status note — 2026-12-17, source `0a17c45`:** C0/C1-prep/C2 were completed and integrated: 868 unused files quarantined, not deleted (historical crawl). C1/C4 and retention decisions remain on hold pending Siharu's approval. The newer city creature roster is integrated; keep enemy art, GLBs and Blender sources. Re-run manifest before any further asset change.


Branch: `integration/wave2-merge`. Nothing here is deleted without Siharu's yes. Nothing here touches `main`. GLB companions (`assets/companion/final/shu.glb`, `Bimo.glb`) and their code are KEPT (opt-in `?glb`).

Goal: find folders and files that sit around doing nothing or duplicate other files, so the repo is smaller and the atmosphere work starts on a clean base.

## 0. Method (read before trusting any number below)
The survey in section 1 matches asset file names against source text. It misses frames built from patterns (`walk_${i}`), so it overcounts "unused". Before any removal:
1. Run the game with a network log (Playwright, same as `tools/smoke.mjs`) over every map, `?glb`, `?sprites`, `?v1`, with story flags set (OP-02, OP-05, OP-06) so gated content loads. Save every requested asset URL to `tools/asset_manifest.txt`.
2. Any file not in that manifest AND not named in source = confirmed unused.
3. Move confirmed-unused files into `_to_delete/` in one commit (reversible), review, then delete in a second commit.

Add `tools/unused_assets.py` that does steps 1-2 so this can be re-run.

## 1. Survey results (heuristic, 2026-12-16)
Repo: 2246 tracked files, `assets/` 212 MB, `.git` 163 MB.

### 1a. Byte-identical duplicates: 240 pairs, about 26 MB redundant
Same file stored in two or more places. Examples:
- `assets/HUB/02_Standalone_Location_Packs/Watchtower/Assets/*` == `assets/HUB/01_HUB_Archives_interiors/Watchtower/Props/*` == `assets/game/interior_hub/wtch_*`
- `assets/DRIFTER_Isometric_Interactables_v2/Individual_PNGs/*` == `assets/game/props/*`
- `assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Original_Foliage_Library/*` == frame 01 of `Wind_Animated_Foliage/*`
- Foliage animation frames repeated inside one animation (frame 01 == 03).
Rule: `assets/game/**` is the runtime copy. The `HUB`, `DRIFTER_*` folders are source libraries. Keep one source, one runtime copy, nothing else.

### 1b. Candidate unused or low-value folders (name-unreferenced, needs step 0)
| Folder | Size | Note |
|---|---|---|
| `assets/DRIFTER_Terrain_Asset_Library_Animated_Grass_v2/Original_Terrain_Library` | 17.6 MB unref | originals; runtime uses `assets/game` |
| `assets/DRIFTER_POI_Asset_Library_v2` | 8.5 MB unref (4 files) | check whether anything loads it |
| `assets/game/interior_hub` | 8.4 MB unref of 9.2 | mostly dup of `assets/HUB`; interior not enterable yet |
| `assets/HUB/01_HUB_Archives_interiors` | 6.3 MB unref | source art for the same interiors |
| `assets/enemies/previews` + `preview` | 6 MB unref | preview renders only: the one enemy folder allowed in `_to_delete/` (after Siharu OK) |
| `assets/enemies/spritesheets/*`, `textures`, `models_glb`, `blender_source` | 8 + 31 + 11 MB | **KEEP, do not touch.** 18 of 22 sprite sets are not used yet; Siharu wants them used. `ENEMY_PLAN.md` (agent 9) wires them in. GLBs and Blender sources stay as the source for re-rendering |
| `assets/game/interior` | 5.4 MB unref | same question as `interior_hub` |
| `assets/companion/SHU_BIMO_sprite_pack` (v1) | 10.1 MB | only loaded with `?v1`; keep if v1 fallback stays supported, else archive |
| `assets/game/furniture` | 1.4 MB unref | |
| `assets/drifter_player_complete_animations_8d` (run, walk, roll, punch, swing, dodge, idle) | 2.3 MB | DRIFTER game assets, not used by this game; confirm then archive |
| `assets/DRIFTER_Building/Rock/Interactables` libraries | 9 MB | source libraries, runtime copies exist in `assets/game` |
| `tools/blender_creatures` | 368 KB, 0 refs | |
| `legacy/cloud-shadows-and-shafts.patch` | archived | Superseded by the integrated environment pass. |
| `legacy/install_dusk.py` | archived | Retired one-time installer. |
| `docs/screenshots`, `docs/lighting`, `docs/hud` | 7 MB | keep a small set; move the rest to a release |

### 1c. Doc and plan clutter
`PLAN.md`, `docs/archive/NEXT_PLAN.md`, `IMPROVEMENTS.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/LIGHTING_AUDIT.md`, `docs/LIGHTING_HANDOVER.md`, `A_DIFFERENT_SKY_STORY_v0.3.md`, `BLENDER_PROPS.md`.
- Merge `docs/archive/NEXT_PLAN.md` into this plan set (sections 1-3 become `ATMOSPHERE_PLAN.md`), leave a one-line pointer.
- `AGENTS.md` still says "Shu and Bimo GLB": update to SpriteV2 default.
- Keep story and Blender docs; move them to `docs/`.

## 1d. What to do with duplicates and extras (rules)
1. **Duplicate = same bytes in two paths.** Keep one canonical copy: runtime art in `assets/game/**`, source libraries in their own folder. Repoint code, delete the other copy (via `_to_delete/` first).
2. **Unused but wanted** (enemy sprites, companion GLBs, story assets for later maps) is not clutter: keep and plan to use. Mark it in a small `assets/README.md` table: `used / planned (which map or agent) / source only`.
3. **Unused and unwanted** (preview renders, superseded packs, stale patches): quarantine in `_to_delete/`, review, then delete in a separate commit.
4. **Never** delete GLBs, Blender sources, or anything the manifest shows as requested; never rewrite git history without a separate explicit yes.

## 2. Phases
| # | Task | Output | Risk |
|---|---|---|---|
| C0 | Write `tools/unused_assets.py` with runtime network log across all maps and modes | `tools/asset_manifest.txt`, list of confirmed unused | none, read-only |
| C1 | Dedupe byte-identical copies: pick canonical path, point code at it, remove copies | -26 MB, tests and smoke pass | medium: path edits, so grep every loader |
| C2 | Move confirmed-unused to `_to_delete/`, run smoke on all maps, 24 h review | one reversible commit | low |
| C3 | Siharu decides on: v1 companion pack, enemy sources, DRIFTER libraries, interiors | decision list | none |
| C4 | Delete, then root tidy (patch, scripts, docs moves) | clean root | low |
| C5 | Optional: shrink git history (assets only) with a fresh clone, never on a shared branch without approval | -100 MB `.git` | HIGH, needs explicit yes |

## 3. Gates
- Unit tests pass (currently 135/135) and `node tools/smoke.mjs` boots every map with no new 404s (baseline: 17/18, the 1 miss is the `favicon.ico` 404 that already existed).
- Companion check: default load requests 0 GLB and the v2 frames; `?glb` loads only the 2 GLBs.
- No GLB file is deleted. No file is deleted without a recorded manifest entry proving it was never requested.

## 4. Questions for Siharu (answer before C3)
1. Is the v1 companion pack still needed as `?v1` fallback?
2. Are the DRIFTER player animations and DRIFTER libraries meant to stay in this repo, or live in the DRIFTER repo?
3. Do the interiors (`interior`, `interior_hub`, `HUB`) stay for the planned enterable city, or go to a separate assets repo?
