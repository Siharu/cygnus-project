# January 2 integrated regression review

**Reviewed code:** `3557730d169e63ce0618d7cea7d15cecf36a573d`, experiment/map-integration. Six independent reviewer assignments: three fresh native-input campaigns (desktop, mobile, alternate desktop), one world/environment specialist, one collision/art/combat specialist, one documentation specialist. This review does not introduce gameplay changes. Evidence classes are deliberately separated.

## Priorities

| Priority | Confirmed finding | Reproduction / next step |
| --- | --- | --- |
| P1 | Ordinary sprint input on ship deck 18 can teleport the player ~6.23m to spawn; deck 19/21 reproduce larger jumps | Replace endpoint depenetration/restore fallback with bounded swept ship movement; preserve all furniture and gate layouts. |
| P1 | Low Water kind 7 moves through solid boatworks and beyond dry bank | Pass physical movement/occlusion query into native hunt; test lunge, warning, landing and damage paths. |
| P1 | Field chart lists newer maps but omits current building, water/metal geography and connector paths | Native stable cartography metadata from area layout, surveyed visibility, deck plans and new route anchors. |
| P1 | World source state unified, but some consumers diverge | Shared event power/color and military-base light; normal-aware generic grass, caster/receiver coverage, source-aligned actor/ship/window light. |
| P1 | Bimo manual distraction ignores walls and pet A* can end in a blocked destination | Share actual clear-contact eligibility and validated endpoint/scene adapter. |
| P2 | Approved Drifter B8 route replaces legacy wind deformation and idle has one frame | Add weather-aware hair/scarf/face motion without reverting accepted body or palette. |
| P2 | Indoor ship tint can change entire material batch as player crosses cover; LDR brightness-based bloom | Surface-local material/portal lights + explicit emissive mask, no blanket darkening. |
| P2 | Eight furniture boundary fixtures warrant native visual check; tower chairs lack solids | Check actual rendered contact and deliberate wall mount/movable intent before changing colliders. |

## Independent source evidence

- Environment: [detailed report](ENVIRONMENT_REGRESSION_2027-01-02.md), 55/55 targeted tests including 57,600 celestial combinations. Source architecture scores: shared state 8.5/10, material/visibility 5.5/10, overall 6.5/10. Actual high-quality whole-world rendering is not certified.
- Placement/combat: [detailed report](PLACEMENT_COMBAT_REGRESSION_2027-01-02.md), 147/147 targeted tests; 1,233,024 ship movement probes (11 >1m jumps, max 10.683m, 1,328 additional overshoots). 21 ordinary rooms, 141 fixtures and six partitions, zero measured unintended pair overlaps under the report's tolerance and all spawns legal. Kind7 three building penetrations and 34 off-bank positions across 898 sampled stationary-player scenarios; no such observed kind8 violations across 921. Source-only standard enemy architecture 7/10, Low Water combat-world integration 5/10. Not a live combat feel rating.
- Chart: [current map audit](FIELD_CHART_CURRENT_AUDIT.md), 22/22 focused tests. All 23 public IDs agree. Native building footprints, water/rock/metal, route coverage and focus shortcuts remain incomplete.
- Companions: [focused specialist audit](COMPANION_REGRESSION_2027-01-02.md), 65/65 targeted tests; reproducible manual distraction through walls and illegal A* endpoint, defensive rebind issue, local actor lighting/weather and behavior gaps.
- Mobile: 40/40 focused touch/HUD/chart/nav checks. [Source transcript](qa/2027-01-02/mobile-source-tests.log).
- Repository-wide Node suite: 1,815 passed and 1 test failed due to shallow checkout missing historical baseline `cb83de649`, not a runtime assertion failure. Retrieved that commit and reran the village suite: all eight passed, including the prior failed check. Thus all 1,816 checks individually passed across these runs; not a single uninterrupted 1,816/1,816 rerun. Offline launcher 4/4.
- [Collision diagnostic diagram](qa/2027-01-02/collision-repros.png) and [8-direction Drifter source art](qa/2027-01-02/drifter-idle-source.png) are not gameplay screenshots.

## Native replay status

All three independent fresh-game sessions reached actual playable Station. **0/3 full chapter/ending runs completed.** CPU-only SwiftShader severely throttled simulation, extending the first few actions to minutes. No full-run acceptance or real-hardware FPS claim.

| Run | Observed natural progress | Limits / evidence |
| --- | --- | --- |
| Desktop 1 | New Game, actual opening skip, checkpoint crossing, cottage entry, recorded table (1/4 operator clues); objective Check the tower. | No observed page/local HTTP errors. [Detailed report and screenshots](qa/2027-01-02/run1/REPORT.md). Normal autosave after evidence preserved separately. |
| Mobile 2 | New Game, actual touch opening skip, 16 real swipes, gate crossing, cottage entry and Record table; objective Check the tower. | Zero browser/HTTP errors; [dedicated report](qa/2027-01-02/run2/REVIEW.md). Genuine autosave before table confirmation preserved; must record again after restore. Foreground grass occludes Drifter. |
| Alternate desktop 3 | New Game, opening skip, walked to booth, correct authored story refusal before tower/cottage, cycled to barrier, lowered and raised by actual E; objective route recalculated appropriately. | [Dedicated report and screenshots](qa/2027-01-02/run3/REVIEW.md). No combat or later room progression; genuine arrival autosave preserved separately. |

Actual native captures use low device settings (shadow/halo disabled) for input verification, **not** high-quality directional-light proof. The cottage furniture looks coherent from the observed angle but broad native collision/contact acceptance across all rooms is still needed. At dusk, outdoor Drifter is hard to see; mobile long foreground grass obscures his torso/legs. Objective marker still gold. No native natural encounter reached during these three runs. Full three complete journeys remain open; genuine isolated test storage preserved for resumed normal play.

## Separate native staged combat observation

After natural browsers closed, a specialist restored a deliberately staged Low Water checkpoint next to Boatworks. The live renderer displayed Kind7 wind/strike, a visible native pixel rig and telegraph; 415 read-only samples across 120 wall seconds showed WIND → STRIKE → RECOVER → PURSUIT → second WIND as the creature moved toward stationary Drifter, zero browser errors. [Actual staged screenshot](qa/2027-01-02/lowwater-kind7-staged.png) · [trace](qa/2027-01-02/lowwater-native-trace.json). This short observation did not reproduce the building-centre collision in sampled frames or test a natural player fight, so the source probe is the reproduction for A02; no live full combat quality score.

## Next repair queue

[working 2.0](working%202.0.md) contains exact production paths, priorities, repair requirements and acceptance tests.

## Documentation cleanup

Nine obsolete planning/patch documents moved to `legacy/docs/`. Dated status and roadmap snapshots preserved (11 total archived content bodies). Current README, change history, progress status, active roadmap, documentation index and relevant links refreshed. No runtime/story/config/asset changes. Archived bodies preserved, moved references repaired, reviewed Markdown links and offline packaging check passed. [Legacy index](../legacy/docs/README.md) explains retention. Never reapply older patch ZIPs to the current branch.
