# Development documentation index

The current experimental baseline is summarized in [PROGRESS_STATUS](../PROGRESS_STATUS.md), with an active [roadmap](../IMPROVEMENTS.md) and [changelog](../CHANGELOG.md). Individual docs below record their **specific original checkpoints**; local-only wording means local to that historical review, not that the implementation must be reapplied to the current branch. Compare against the source tree before relying on a patch or old result.

## Canon and player-facing systems
- [Narrative source](../A_DIFFERENT_SKY_STORY_v0.3.md), [Chapter 1.1 plan](../story/CHAPTER_1.1_PLAN.md), [Chapter 1 progression](CHAPTER_ONE_PROGRESSION.md), [assignments](ASSIGNMENT_TRACKING.md), [ThinkThunk](THINKTHUNK_NARRATIVE.md), [Scattered Pages](SCATTERED_PAGES_INTEGRATION.md).
- [Field chart and discovery art](CHART_ATLAS_ART.md), [current chart implementation audit](FIELD_CHART_CURRENT_AUDIT.md), [HUD design](UI_HUD_SPEC.md), [compact HUD handoff](DOT_COMPACT_HUD_HANDOFF.md), [playtest debugger](PLAYTEST_DEBUGGER.md), [developer sandbox](DEVELOPER_SANDBOX.md).
- [Chapter 1 fix ledger](CHAPTER1_PLAYTEST_FIX_LEDGER.md), [quest recovery](CHAPTER1_QUEST_RECOVERY.md), [reported issues](CHAPTER1_REPORTED_ISSUES_RECHECK.md), [acceptance review](CHAPTER1_ACCEPTANCE_REVIEW.md), [third-round review evidence](DOT_CHAPTER1_ROUND3_FINAL.md). Additional checkpoint-specific reports remain beside these.

## World / areas / assets
- [Whole-world placement and orientation audit](WORLD_PLACEMENT_AUDIT_2027-01-02.md) — lamp roots, all active region/source coverage, fixtures and collision.
- [Map integration handoff](REGION_INTEGRATION_HANDOFF.md), [new map conventions](NEW_MAP.md), [location library](LOCATION_LIBRARY.md), [village collision review](VILLAGE_COLLISION_AND_QA_REPORT.md), [Low Water architecture/enemy pixels](LOW_WATER_PIXEL_INTEGRATION.md).
- [Ship decks](SHIP_DECK_EXPANSION.md), [five-view ship art](SHIP_FIVE_VIEW_REVIEW.md), [offshore merge](CODEX_OFFSHORE_MERGE.md), [expanded island](CRYSTAL_ISLAND_EXPANSION.md), [Lantern Reef](LANTERN_REEF_NATIVE.md), [Meadow foundation](CODEX_MEADOW_FOUNDATION_INTEGRATION.md).
- [Asset placement handoff](PAINTED_BUILDING_ASSET_HANDOFF.md), [approved asset integration QA](DOT_APPROVED_ASSET_INTEGRATION_QA.md), [Drifter B8](DOT_DRIFTER_B8_INTEGRATION.md), [wardrobe](DRIFTER_WARDROBE.md), [signature and review repairs](DOT_SIGNATURE_DRIFTER_AND_REVIEW_REPAIRS.md).

## Environment and combat
- [January 2 environment regression](ENVIRONMENT_REGRESSION_2027-01-02.md), [placement, character and combat regression](PLACEMENT_COMBAT_REGRESSION_2027-01-02.md).
- [ENV contract](ENV_CONTRACT.md), [canonical world-light consolidation](WORLD_LIGHTING_DEPENDENCY_AUDIT.md), [receivers](ENVIRONMENT_RECEIVERS.md), [shadow system](SHADOW_SYSTEM.md), [universal environment rendering](UNIVERSAL_ENVIRONMENT_RENDERING.md), [direct-light reference](DIRECT_LIGHT_REFERENCE.md), [shore relief](SHORE_RELIEF_LIGHTING.md), [Meadow directional audit](MEADOW_DIRECTIONAL_LIGHT_AUDIT.md), [native grass motion](NATIVE_GRASS_MOTION.md).
- [AI design](PROGRESSION_AND_AI_SPEC.md), [daily-life implementation](ENEMY_DAILY_LIFE_LOCAL.md), [optional encounter review](BOSS_POND_AND_DODGE_REVIEW.md), [Unsainted remake checkpoint](UNSAINTED_REMAKE_STATUS.md).

## Verification, setup and history
- [January 2 integrated regression review](REGRESSION_REVIEW_2027-01-02.md) — latest review and actual replay scope. [Working 2.0 repair queue](working%202.0.md), [companion audit](COMPANION_REGRESSION_2027-01-02.md).
- [Offline launcher](EXPERIMENT_OFFLINE.md), [locally vendored Three.js r187 migration](EXPERIMENT_THREE_R187.md), [December 24 release audit](RELEASE_AUDIT_2026-12-24.md), [prior full game audit](FULL_GAME_AUDIT_REPORT.md). Use the current handoff for validation scope.
- [Legacy documentation index](../legacy/docs/README.md) (retired plans/old patch setup and status snapshots), [existing historical archive](archive/), [agent instructions](../AGENTS.md). Runtime source and canonical narrative remain in their original locations.
