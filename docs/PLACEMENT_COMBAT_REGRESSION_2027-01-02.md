# Independent placement, silhouette and combat regression audit — 2027-01-02

**Target:** `Siharu/cygnus-project`, `experiment/map-integration` at `3557730`.
**Scope:** Read-only specialist audit of source and native geometry builders; no production modifications. Natural Chapter 1 playthroughs are separate agent work. This specialist's staged browser process was cancelled at parent request while shared software GL was contended; no new in-game screenshot or native combat feel rating is claimed here. Diagnostic PNGs are explicitly source-level.

## Executive review

**Do not accept all placement/collision as finished.** The old ordinary interior collision fixes still test well, and the widened village/Low Water layouts have much stronger placement contracts, but ship movement can teleport a player six to ten metres on an ordinary diagonal contact. Low Water's kind 7 monster independently moves through a new building footprint and leaves the dry bank. These are genuine game-logic conflicts not exposed by the existing visual integration tests. The character's rear silhouette is no longer leg-heavy in the approved idle art, but the current baked route suppresses actual wind/idle animation. Also ship material intensity still changes according to whether the *player* is indoors, rather than according to each surface.

### Source-only engineering score (not a live gameplay rating)

| Area | Score | Rationale |
|---|---:|---|
| Ordinary interior collider layout | 8/10 | 21 rooms, 141 authored furniture boxes/6 partitions, no independent footprint overlap >.03m on both axes; all spawns legal. 8 wall-adjacent placements extend beyond the movement envelope and require image review. |
| Ship movement/placement | 5/10 | Room/gate reachability is strong; 11 actual source-reproduced discontinuous position jumps, physical geometry vs endpoint solver mismatch. |
| Low Water combat-world integration | 5/10 | Authored individual telegraphs/attack phases, but hunt bypasses world collision. |
| Standard enemy behavior architecture | 7/10 | Distinct daily schedules, perception, routing, pack/equity logic, timed dodge and melee; live horde challenge/animations not verified anew. |
| Drifter art continuity | 7/10 | Tapered rear legs, readable 8 directions, common pixel grid; upper shoulders still narrow, static idle pose, environmental wind visual bypass. |
| Ship/world lighting coherence | 6/10 | New geometric caster tags and window aperture path exist, but painted static shade and whole-batch player-cover tint remain. |

## Regression tests

Command: `node --test --test-concurrency=2 tests/{reviewer_collision_regression,collision_navigation,station_collision,city_placement,painted_furniture,base_swept_collision,village_expansion_layout,village_v2_buildings,village_v2_props,ship_fitted,ship_shaped_props,tide,low_water_pixel_shells,enemy_pixel_lighting,enemy_daily,enemy_ecosystem,enemy_contact,defensive_melee,crouch_dodge,drifter_b8,drifter_motion,drifter_v41,combat_lamp,strayed_ai_runtime}.test.mjs`.

Result **147/147 passed, 0 failed**, 21.57 seconds. Exact [test log](qa/2027-01-02/target-tests.log). This comprises independent unit/production-module geometrical and logic fixtures, not whole native game play. It is possible for these tests to pass and the new evidence underneath to fail. The ship layout's existing room-reachability tests only check points left unchanged by `col`, so a short bad endpoint that warps the player is skipped rather than flagged. A good destination is not a proof of correct motion.

## P1 — Ship collision can teleport the player to the deck spawn

- `src/station/drift/ship.js:69–83`: eight iterations of endpoint depenetration, then an unconditional reset to spawn when still overlapping or outside bounds.
- `src/station/main.js:2156–2167`: Station, ordinary interiors, base and village use bounded swept movement, but coast/ship path first moves the player and resolves with `col` for substeps at most 0.24m. No previous legal position is passed.
- `src/station/main.js:2177–2182`: capping actual velocity after collision does not undo the incorrect position jump.
- Exact reproduction: deck 18 local `(-29.52,-5.22)`, legal at player radius .4; input northwest at steady sprint 9.4m/s. Production `playerMotorSlices` and exact main subdivisions at 60fps request 0.1566667m and instead move to spawn `(-29.25,1)`: **6.22586m**. Same starting point fails at 30 and 20fps.
- Independent grid audit walked through the actual legal unchanged points at .20m spacing from deck spawn, tested 16 directions per point with .24m intended endpoint movement and production `col` twice. This is a deterministic stress probe, not a frequency estimate from players in the field.

| Deck | Legal sampled cells | Movement probes | >1m jumps | Other over-intent moves | Maximum realized distance |
|---|---:|---:|---:|---:|---:|
| 14 exterior | 39,443 | 631,088 | 0 | 500 | .526m |
| 15 crew | 3,540 | 56,640 | 0 | 213 | .373m |
| 18 officers | 3,493 | 55,888 | 4 | 240 | 6.203m |
| 19 bridge | 1,767 | 28,272 | 3 | 128 | 7.489m |
| 20 radar | 2,851 | 45,616 | 0 | 36 | .334m |
| 21 machinery | 4,306 | 68,896 | 4 | 100 | 10.683m |
| 22 holds | 19,255 | 308,080 | 0 | 111 | .384m |
| 23 catwalk | 2,409 | 38,544 | 0 | 0 | .24m |
| **Total** | **77,064** | **1,233,024** | **11** | **1,328** | **10.683m** |

All declared exits/clues had reachable sampled positions within .12m. Thus do **not** delete furniture or move doorways merely to fix an algorithm. Distinguish furniture clearance from resolver correctness. `probe_ship.mjs`, `ship-grid.jsonl`, `collision-repros.png` left as reproducible evidence. Replace ordinary ship movement with bounded swept solver that respects hull beam shape/irregular envelopes and never moves farther than intended. Keep ship restore-only recovery separate. Regression test known coordinates at 20/30/60fps, all eight decks and arrival/door/gate paths. Old saves remain valid or migrate by explicit safe restore.

## P1 — Low Water hunt ignores real buildings and bank

- `src/station/tide/hunt.js:24–27,72,78,94` directly steps `s.e.x/y` toward target without an obstruction query. `encounter.js:88–105` passes only P/evading into hunt simulation; it does not pass `L.col` nor test a segment against the new shell footprints. Attack hazards and melee `cut` also use distance/shape/facing but no wall occlusion.
- `src/station/tide/layout.js:50–58` declares physical shells and supports; the player obeys these. Enemy does not.
- Systematic native *logic* fixture: choose stationary test player positions at .50m intervals within 8.7m of the creature's home, require current production player `L.col` to leave each unchanged at radius .4. For each, run actual `createHunt.step` for 20s at 60fps. Hurt returns nonlethal to continue the test. Check enemy centre vs physical building footprint (excluding .05m edge tolerance) and bank signed distance.
- Kind 7: **3/898** player sample scenarios caused enemy centre to enter actual boatworks/depot collision box. Example player local `(-21.5,7.5)`; tick 534/60, strike phase, enemy centre `(-22.17855,6.85915)`, shell centre `(-28,10)` with half extents (6,3.2). **34/898** scenarios had creature centre >.45m outside dry terrain.
- Kind 8: 0/921 building centre or bank violations in the sampled scenarios. This does not prove all poses/limbs clear.
- Other movement features may intentionally be supernatural, but invisible traversal through solid new architecture by an enemy with grounded body and meaningful collision shadows is not an explicit design in code, and visually conflicting telegraphs need validation. If phasing is desired, implement an intentional phase with coherent occlusion and visual tells rather than accidental intersection.
- `probe_tide.mjs`, `tide-collision.txt`, `visual-data.json`, diagnostic figure `collision-repros.png`. Use a shared obstacle/terrain query for pursuit, lunge, landing, recover and hit ray; allow explicit authored exceptions. Regenerate attack preview after collision path is decided so real trajectory and hazards match. Existing shape/timing tests should stay green.
- Player Low Water grid stress audit: `probe_tide_player.mjs` used .4m BFS and eight .24m endpoint substeps over 17,432 legal sampled points; 139,456 probes; no >1m jump, 93 over-intent displacements, maximum .345m. Better than ship but still endpoint depenetration, not a universal swept solver.

## P2 — Furniture/architecture placement: ordinary rooms are substantially healthier

`probe_room.mjs` examines production `HUB.ROOMS`, extra `FURN`, `interiorItemColliders` and `interiorPartitionCollider` on all 21 rooms:
- 141 fixture boxes and 6 internal partition boxes; all room spawns legal with the actual radius .4.
- Zero independent positive footprint overlaps of >.03m on each axis after respecting common owners, intentional overlap groups and wall/decal exclusion; zero partition intersections by same threshold.
- Eight wall-adjacent collision boxes extend beyond the room's movement envelope by >.03m: army-command filing cabinet; army-mess cabinet; army-stores relay parts; city-flat wardrobe; city-office archive shelf; village gardener cracked sink; village-east class board; cottage wardrobe. These are **visual-check candidates** only. Movement envelope is not necessarily the painted wall plane, and wall-mounted cabinetry can sit partially outside it without mesh penetration.
- Existing reviewer tests verify cottage table/chair footprint measured contacts, depot cart/spare stack repaired, and intentional stock wrapping excluded. Existing Village expansion tests verify approach reachability, real grounded trees, separate props collision, declared 22 building/landmark approaches and orchard; native art mesh tests validate exact footprint and rotated shell geometry.
- Ship fitted props have 28×5 view families, real under-table void and a collision footprint, 13 shaped families. Geometry test shots are not same as production camera. Some decorative stairs/treads are intentionally nonblocking interaction triggers (`drift/deck_geometry.js:21–29,143`), so avoid marking as bug unless stepping visibly intersects or clips into the stair.
- Latest Low Water shell assets are native 3D surfaces and authored nearest sampled pixel atlases, not a reused building billboard; six declared shell footprints and placements are validated by `tests/low_water_pixel_shells.test.mjs`.
- Current production read-only developer `dev_asset_diagnostics.js` is not exhaustive: excludes wall/component layers and caps candidates/checks, intentionally treats sprite silhouette separately from physical ground contact. A zero warning count alone is insufficient proof.

## P2 — Drifter rear silhouette fixed relative to old leg-heavy concern; idle/wind is not fixed

Source atlas `assets/game/drifter_b8/manifest-signature-v4.json` references `signature-idle.webp`, 512×100, 8 64×100 cells. Direction order back, rear-right, right, front-right, front, front-left, left, rear-left. `drifter-idle-source.png` is a nearest-neighbor source-art contact sheet, not native gameplay.

Findings:
- Rear sprite at alpha≥128 has 90px overall opaque height. At y39,44 shoulder/upper-back coverage is 22–23px; y49–59 arms/hips span 29–33px; lower legs y69–89 cover 15–19px. Legs are no longer larger than shoulder cross-section. Shoulder area is narrow under visible backpack; preserve the narrower silhouette rather than artificially broadening boots.
- Front/side silhouette has distinct scarf, hoodless head and readable face; palette muted. Slightly lumpy upper arms and relatively large hair remain an artistic judgment. Atlas anchors 94 across dirs; side views reach y95 (1px below anchor), check near ground at runtime.
- Most important unresolved animation issue: manifest idle has **one frame in every direction**, and `drifter_b8.js:99` picks `sample=()=>0`. `main.js:2423` computes `PSPR.windFrame`, but `:2445` then overwrites `dtex` with raw authored B8 runtime frame (except special unsupported states); B8 input at `:2436–2441` does not receive world wind vector. Thus normal approved idle/walk/run route does not apply legacy wind-deformation and idle cannot blink/hair flutter/scarf sway as user previously requested.
- B8 manifest supplies 16 run frames, 28 walk, 20 roll, 30 gather; frame selector aligns gameplay phase, stamina, socket timing and authored poses, and has fallback. Do not revert to legacy body artwork just to regain wind; add sparse timed face/hair/scarf animation layers or per-frame displacement masks to the B8 route, preserving crisp nearest alignment and actual world wind direction/shelter. Test all directions in calm, wind and rain. Keep face and current body personality.

## P2 — Ship geometry shadows and material light are not fully unified

- `drift/ship.js:15–19` correctly tags only actual opaque rigid hull/deck geometry, not sea; bridge uses 6 physical pane meshes and aperture light, local room/practical field binds after existing wall shader.
- However `drift/vessel.js:31–32,70–75` still computes baked cosine glow for inside vertices, and `:46–50` hardcodes fixed front/back/left/right/top face shade multipliers. That stylization isn't the same as physical current sun-facing normals.
- `drift/ship.js:137–143` picks current `cover=shelteredAt(P.x,P.z)`, then sets whole `paint/artPaint/marinePaint` batch color to sea uniform outdoors or warm indoor color when player is covered. On bridge/officer decks the entire batch changes because the player's position crossed a portal, not because every face suddenly changed light. A static wall should not change color when player steps across it. Use per-fragment/local room/practical aperture and world shadow receiver coverage rather than global player-dependent tint.
- `main.js:2454–2462` covered actor gets approximate practical and aperture sampling; `:2469` exterior actor world-irradiance path applies except explicitly excluded special scenes. This is useful incremental work, not universal per-material unification. Keep one source for actual sun/moon direction and weather, separate ambient/projection/emission, and use per-material receiver ownership.

## Combat (logic coverage only)

- Strengths: `combat_melee.js:7–52` has explicit quick/heavy timeline, stamina costs, recovery, distance, hitstop; `:55–66` tighter boss config for maps9/12/13. Defensive rolls are not entire-frame invincibility; `enemy_contact.js:30–35,39–65` contacts at a defined clock crossing, facing/range check and obstacle segment, i-frame window .08–.38s; tests include coarse replay timing.
- Regular land AI: all 16 species have documented four-period roles and per-ID temperament/energy/social timers in `enemy_daily.js:11–41`. Local collision pathfinding `:59–85` and actual safe zones/weather shelter; Jawie blind hearing and pack slots verified in targeted tests. This is more than uniform stand/chase logic. Species daily actions are still limited state behaviors, not richly authored daily-life animations or feeding/prey ecosystem.
- Native AI source `enemies.js:512–536` uses endpoint movement/ctx.col, while routed pursuit and search use segment/navigation constraints; important to unify actual movement validation, not just target path.
- Actual quality of enemy pressure, telegraph readability, animation timing, player responsiveness, alternate story/fight options and full combat performance cannot be scored from source tests alone. Parent's native replay reports must be adjudicated separately. Previous staged screenshots at last release are not fresh independent evidence.

## Proposed fix order

1. P1 ship coast collision solver and reproducible motor checks; re-run ship room/gate reachability; add native keyboard run against the three identified corners.
2. P1 Low Water hunt movement, terrain, combat LOS/hazard semantics; source replay exact trap and visible camera fight on either side of boatworks.
3. Extend existing geometry/visibility/placement QA to a current native screenshot sweep of the eight boundary fixtures, village walls/approaches, city props, ship stairs/interiors and Low Water props. Keep intentional pallet stacks and wall mounts.
4. B8 actual environmental hair/scarf and facial idle animation, preserving accepted silhouette.
5. Ship material local lighting ownership with actual bridge promenade/inside paired screenshots at fixed hour, then day/night. Do not replace with global darkness/exposure adjustments.

**No production edits.** Reproducible source evidence and diagnostic images: [QA artifacts](qa/2027-01-02/).

## Staged native follow-up (same baseline)

After the natural gameplay browsers closed: actual map12 Continue from a deliberately staged Boatworks checkpoint, 640×360 tier0 with shadow setting on (not high-tier universal acceptance). [Native screenshot](qa/2027-01-02/lowwater-kind7-staged.png), [read-only trace](qa/2027-01-02/lowwater-native-trace.json). 415 samples over 120 wall seconds; real WIND → STRIKE → RECOVER → PURSUIT → second WIND, zero observed page/console/HTTP errors. Kind7 used 20 actual articulated meshes, 262×164 pixel grid, 105×195 projected cast mask; six new shells present. Warning rings and native building shadow were readable; roof speckle harsh, Drifter dark/small near building. The exact source-reproduced building-centre crossing was not observed in this bounded native sample. No natural campaign fight, win or live combat quality rating claimed.
