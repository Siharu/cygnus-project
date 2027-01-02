# Current handoff — experiment/area

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

## Overall experimental release review — December 24, 2026

Six independent reviewers examined the cumulative game candidate. The audit corrected two recovery-guidance bugs (legacy rope retrieval and loading during a watched figure encounter), aligned shore contact to the actual pier deck, moved parasite construction out of combat frames into the arena's loading stage, corrected clipping in their attack poses, and repaired compact chart hit targets for touch/desktop hybrids. Developer-only review files are excluded from deployment, not version control. Final validation: **1,437/1,437 Node tests and 4/4 offline launcher tests passed**, with targeted real-browser checks and no observed live page/request errors. See [release audit and acceptance boundaries](../../docs/RELEASE_AUDIT_2026-12-24.md). This is the owner-approved experimental iteration for branch-only publication; no production integration or Nexus Engine changes.


## Adaptive optional encounter, parasites and soundtrack — December 24, 2026

Continues the developer-sandbox local build. Shorter dodge, press/hold C control, faster grounded pursuit, locked pool emergence leap, travelling ground-pound wave, bounded recovery, organic four-move parasite swarms, posture and toxin, adaptive boss outcomes, and two owner-supplied phase tracks. All 1,431 integrated Node tests passed; actual keyboard, real encounter trigger and audio checks passed for their targeted behaviors. [Review and acceptance limits](../../docs/BOSS_POND_AND_DODGE_REVIEW.md). No branch push or Nexus integration.

## Developer sandbox tools — December 24, 2026

Continues the 1,371-test local candidate, restored from the verified cumulative archive. Added guarded dev-only area/room jumps, runtime weather overrides and native combat spawn/clear controls, with isolated test progress and no overwrite of real save slots. See [developer sandbox](../../docs/DEVELOPER_SANDBOX.md). All 1,387 Node and 4/4 offline tests passed; real browser test verified weather, two native enemies, clear, new cave interior jump and ending sandbox with the original save unchanged. No push or Nexus integration.

## Reported issues follow-up — December 24, 2026

The owner asked to resume the paused screenshot corrections on the current local build, not start over. The new integrated candidate keeps the quest and weather baseline, adds genuine chart exploration, Silvan navigation, cave optimization and optional observations, simple evidence caption UI, faster grounded encounter pursuit, shoreline foot contacts, localized native ground material variation and depot finish. See [reported issues and acceptance limits](../../docs/CHAPTER1_REPORTED_ISSUES_RECHECK.md). The integrated suite passed **1,371/1,371** Node tests and 4/4 offline launcher tests. Actual keyboard shore movement produced three impressions and advanced real chart coverage; no page errors. Remaining actual gameplay/device acceptance, flattened city lamp shape, foreground building detail, and source roll frame crop remain explicit. No push and no Nexus Engine integration.

## Ordinary rainfall tuning — December 24, 2026

The reviewed quest candidate now also has a targeted dynamic weather adjustment. Ordinary showers occur more often, without changing quest triggers or forcing the city visit to night. Dry weather, rare storms and black rain, starry-night clearing, reduced-effects settings and existing saved weather remain supported. Seeded gameplay-clock simulations estimate 57% see rain within five minutes (previously 36%); actual onset, load and forced-weather behavior are tested. No branch push.

## Chapter 1 quest recovery priority — December 24, 2026

Owner explicitly paused further aesthetic/encounter/cavern/chart/Silvan changes until quest progression is reliable. A separate quest-only candidate fixes the semantic city encounter readiness, the previously non-occluded figure route ending, out-of-order returns and lost packet timers, and safe city objective routing. The prior reviewed Chapter 1 interaction/UI/rock build is preserved; pending prototypes remain isolated. All **1,344/1,344** final integrated tests passed. Staged live city choice, corrected figure disappearance and early-city return passed via normal input; actual legacy first-overlook runtime has no rope mesh or climb action until collection and binding. Full fresh-save chapter and device acceptance remain separate. See [quest recovery review](../../docs/CHAPTER1_QUEST_RECOVERY.md). No branch push.

## Chapter 1 interaction and UI correction — December 24, 2026

A local candidate addresses the ten-reviewer acceptance failures: sequential operator inquiry and confirmation, restrained HUD notifications and inspection overlays, custom styled semantic controls, target-aware native anatomical poses and paired companion handling, and reachable east/west rock inspections. The rock anchors use the actual obstacle collision layout and maintain separate notes plus the east ridge evidence gate. See [requirement-level review and evidence](../../docs/CHAPTER1_ACCEPTANCE_REVIEW.md). Do not treat a targeted regression pass as full chapter acceptance; no push before owner review.

## Local combat and player-control remake — December 24, 2026

Private experimental candidate only; previous archived tree is unchanged. See [current remake validation](../../docs/UNSAINTED_REMAKE_STATUS.md) for the separate implementation gate. The larger organism, three-phase moving contacts, learned-cue difficulty, simpler HUD, body shadows and actual soil response are local. Drifter's motor integrates exact movement/roll intervals and derives native gait from realized motion. Hidden universal stamina is one reserve across maps. The complete automated suite is **1,292/1,292**; ordinary-input field stamina and transition continuity were observed in Chromium. Human combat/continuous Chapter 1 play, real phone performance, native roll asset clipping and environmental art feedback remain open. Do not push without John’s approval.

## Local experimental content candidate — based on d28ddbd

Optional discovery content is intentionally not described here. It is isolated from Chapter 1 progression and Nexus Engine. Keep the experimental work local pending review and never merge into protected branches. Initial twenty-agent review followed by independent action-combat, camera, arena, reward and native-art review: 1,230 Node tests, 4 offline launcher tests, and headless native-scene encounter lifecycle and difficulty checks passed. Actual Three.js WebGL2 offscreen shader captures covered scenic, combat, portrait and weather states. Full browser-input playthrough, physical device performance and mixed audio listening remain pending.

## Published Chapter 1 expanded checkpoint — d28ddbd

The six implementation areas have been implemented and reviewed by four independent reviewers. The expanded story is playable in source: evidence-confirmation actions, report previews, practical route inspections, cautious/direct figure choice, and honest observation gates. It is not a measured 35–50 minute playthrough or final release. Final integrated automated checks: 1,122/1,122 Node and 4/4 offline launcher tests. A subsequent narrow input guard was rechecked with its three focused tests. The reviewed checkpoint was published to experiment/area. See [the candidate review](../../docs/CHAPTER_ONE_PROGRESSION.md#expanded-experimental-candidate).

Remaining: real browser/visual comparison (local Chromium and cloud preview failed), continuous chapter play, physical device testing and listening, larger optional dialogue bank/recorded voices, finer animations and remaining prop art. Nexus and Chapter 1.1 are not included.


## Published shared-shadow/contact checkpoint — 23 December 2026

**Published gameplay checkpoint `69e26f1` on `experiment/area`.** This historical section records the previous review, not the newer completion candidate. Nothing below implies a release or modification to main / feature/env-bundle. Nexus Engine remains standalone and excluded.

| Workstream | Local state | Acceptance still needed |
| --- | --- | --- |
| Renderer and native materials | Bounded depth focus, local practical-light occlusion and contact-shadow refinement; richer station surface detail and higher material sampling; eight native-material prop variants. | Author review of actual views, remaining Blender props and real GPU/device motion. City contact and directional shadows, physical lamp proxies and a shared caster/receiver contract implemented; cross-map and night readability remain acceptance work. |
| Chapter 1 story | Four-critic debate and expanded screenplay delivered for separate author review; original route already exists in published code. Expanded screenplay is not yet implemented. | Normal-speed fresh player run(s), save interruption/reload, all optional paths, final investigation; author approval and eventual implementation of expanded screenplay. |
| Ambient city encounters | Revised dialogue bank and optional encounter templates exist; prior defensive-behavior prototype superseded by new author direction. Initial real-time doorway/ordinary contact slice implemented. Actual staged browser play verified optional dialogue, refusal, attack warning and strike, and nonviolent withdrawal. | Larger encounter bank, actual reload, varied group encounters, visual approval and full hardware acceptance remain. |
| Contact reflection | Private Contacts and safe manual ThinkThunk implemented. Actual staged browser entry and private Save thought verified, keeping WNCORE unchanged; progression/evidence gates unit-tested. | Real varied encounter progression, repeated loads, device accessibility and narrative pacing remain acceptance work. |

### Candidate-specific validation

- Visual-only snapshot **1,002 / 1,002 Node** checks; staged actual station/checkpoint, Silvan, rainy city, and depot views; no missing assets or browser errors. Earlier HD-2D captures were matched in scene position/time/weather but were not complete movement or hardware tests.
- Old creature + visual snapshot **1,023 / 1,023 Node** checks; old prototype used staged actual actor-to-actor contact. It is superseded, so this is not a claim about current integrated behavior.
- Four-critic chapter review spent 40+ wall-clock minutes, including two fresh-save browser attempts. The later run reached four initial station clues and terminal return but did not reach the first HQ call or finale. Subsequent story beats were source-reviewed only.
- Current integrated snapshot **1,073 / 1,073 Node** checks and **4 / 4 Python** offline launcher checks; staged live contact/shelter test, city shadows/lamp captures. No complete chapter or hardware performance claim.
- Each changed candidate must be retested; track measured results separately. No final Chapter 1, phone/PC FPS, narrative completion or full environment-matrix claim.

### Documentation assets
The README's five JPEGs under `docs/screenshots/chapter1-*.jpg` are actual reviewed game-renderer captures from the 23 December checkpoint review, restored from the earlier documentation package. They are not source sprite previews, AI images or the latest local build's verified timeline. Internal story and enemy-design drafts are not included in the public gameplay README.

---

## Latest reviewed gameplay checkpoint — 8904dca (2026-12-23)

**Experimental only.** GitHub branch experiment/area currently contains the approved 70-file game update. Never transfer this work to main or feature/env-bundle. The new standalone Nexus Engine is excluded and is not part of this game runtime.

**Chapter 1 implementation:** the complete authored progression exists from the helicopter arrival through the final local-channel receiver/sign-in investigation. This is a playable experimental build, not final release acceptance. The island survey is intentionally ongoing, the operators' fate remains unexplained, and Chapter 1.1 remains a proposal.

### Implemented in this checkpoint

| System | Current behavior |
| --- | --- |
| Narrative/commission | 010 is a trained field surveyor sent by the Logbook Drifters to assess whether survivors could be relocated. WNCORE's technicians and the missing shift are separate from the original commission. |
| ThinkThunk | Station-perimeter and city-return phases; evidence, private recollections and tentative outgoing assessment separated; save-safe drafts and explicit submission. |
| WNCORE/guide | Knowledge limited to transmitted and read evidence, live return calls, city marker corrections, final receiver/sign-in gate. |
| Logbook/assignment | Concise skimmable summaries and independent trackable known assignments; required story lead overrides during pursuit and return. |
| Access and companions | Find rope in utility shed and secure cliff anchor; preserved legacy city access. Optional meal prompts for Bimo and Shu. |
| Presentation | Frameless keepsake inspection, floating handwritten ThinkThunk, first-use tutorials, keyboard traversal and 100–150% isometric world zoom. |
| Chart | Native overhead environmental render, approximate region spacing, extended cliff face, transparent controls, cloud veil; speculative road overlays removed. |
| Atmosphere/city | Shared daytime exposure/lighting refinement, coast wave direction, valley mist, rain onset and shelter warning, city visual clearance and tin-size correction. |

### Verification

- Fresh full Node suite: **972 passed / 0 failed / 0 skipped**. Offline launcher Python suite: **4 passed**. Git diff check clean. Verified published content has the same tree as the reviewed local game files.
- Actual browser/system checks were staged in multiple individual views and interactions. Do not represent these as a continuous normal-speed end-to-end run or a hardware FPS benchmark.
- Current hardware/browser-matrix tools require JavaScript Playwright and Chromium; the last full matrix was not rerun on this published tree.

### Next acceptance steps (in order)

1. Complete a fresh-save, uninterrupted Chapter 1 playthrough at normal speed; separately exercise interruption/reload and older saves. Record actual dialogue/scene timing, marker clarity, optional decisions, backtracking and blockers.
2. Review story, environmental evidence and player agency with the author. Keep the missing-operator, map-size, city and local-channel mysteries unresolved; do not implement Chapter 1.1 yet.
3. Approve sprite art direction and visual consistency; test small trees, birds/shadows, actual city props, water/mist/rain and indoor/outdoor lighting. No generated map imagery.
4. Test PC and Android touch devices, sustained performance and repeated travel/memory, controls, reduced motion, saves and audio mix.
5. Update experimental build and verification documentation on the approved release candidate. Do not promise a finished game merely because automated tests pass.

See [changelog](../../CHANGELOG.md), [Chapter 1 progression](../../docs/CHAPTER_ONE_PROGRESSION.md), [assignments](../../docs/ASSIGNMENT_TRACKING.md), [ThinkThunk](../../docs/THINKTHUNK_NARRATIVE.md), [field chart](../../docs/CHART_ATLAS_ART.md) and [offline launch](../../docs/EXPERIMENT_OFFLINE.md). The sections below are earlier checkpoints, not the latest work list.

---

## Experimental renderer migration to locally vendored Three.js r187

This checkpoint is for experimentation only; never transfer changes to main or feature/env-bundle. The active browser entry now loads the matching r187 WebGL runtime and glTF loader from `lib/three-r187/`, with a pinned import map and no runtime engine CDN. WebGL2 is required. The numerical RGB and artistic light falloff are intentionally retained while testing the engine change. See [migration notes](../../docs/EXPERIMENT_THREE_R187.md). Chapter 1 gameplay, story cues, and save format are unchanged.

## Historical feature/env-bundle handoff

## Local Chapter 1 review after 79ec9e1

Live WNCORE follow-ups, room markers, Bimo’s trail and companion care are under review. See [the chapter guide](../../docs/CHAPTER_ONE_PROGRESSION.md). No save format bump. Keep Chapter 1.1 in planning.

All 427 tests passed with `node --test --test-concurrency=1 tests/*.test.mjs`. Chromium checks covered the receiver on desktop and a narrow viewport, interruptions, and both care sequences using E after entering through New Game. Those checks used staged progress and accelerated time. The full fresh run, physical touch input, reduced-motion framing and long-session timing still need review. Earlier counts below describe earlier builds.

## Ver. 0.0.1 • Chapter 1

The first meetings use `story/animal_lines.js` and the field dialogue in `main.js`. Test the shed, maintenance with Bimo present, then the cat alone. Escape before putting her down should leave the introduction available. Her photograph and Logbook entry follow the collar reading.

Solo scouting uses station trailheads and a simulated trip beyond them. The stored leg and recall state live in `bimoExp`. Test a mid-trip reload, an early F recall, a full bag and a return while Drifter is inside. Supplies are delivered outside at the station. F scouting with a follower is a separate local search.

The default sprite renderer applies garment masks in `drifter_wind.js` and caps arm reach in `drifter_poses.js`. Check the eight facings during a storm. For water, compare the relay wall contact line and the mast at midday and dusk. The shared sky calculation approximates clouds without an additional scene capture.

Retired one-time setup files are in [legacy](../README.md). Historical reviews below describe their own builds.

The build number lives in `index.html` at `#build-version`. Bump it for a distributed build independently of chapter numbering and save format. Chapter 1.1 remains in planning.

All 419 tests passed with `node --test --test-concurrency=1 tests/*.test.mjs`. Staged Chromium checks covered the meadow round trip, collar reveal and wet station. The automated route used accelerated simulation and seeded story flags. Still needed before the next chapter are a continuous fresh run, a long-session performance check and a physical touch-device pass.

## Earlier work through 989ce01

- Chapter 1 now spaces out the animal introductions, tracks the moving stranger and directs the escape through the trees to the rope. Run `node --test tests/chapter_pacing.test.mjs` for the two search orders, save checkpoints, city cues and sprint limits.

- Added a [Blender location library](../../docs/LOCATION_LIBRARY.md) and a rotating preview for four future sites. The rooms remain outside the story route.
- Replaced the field kit icon and detail view. Added four city provisions, supply counts and a shortcut once the logbook unlocks.
- The unkillable Ghuul crosses the north avenue junction and temporarily cuts nearby street lamps and the field lamp. Calm mode or disabled glitch effects suppress the sprite distortion. The existing pursuit and close-range disappearance rules still apply.

Gameplay commit **5148b92** includes the [Chapter 1 route and progression](../../docs/CHAPTER_ONE_PROGRESSION.md), [compact HUD](../../docs/HUD_NOTES.md), helicopter arrival and overlook changes. See the [changelog](../../CHANGELOG.md) for earlier releases.

## Chapter 1 morning shift (local review)

The cottage stove and the three relay floors each have one optional inspection. See `src/station/story/morning.js` for the observations and `src/station/morning_art.js` for their sprites. They share one Evidence entry and never satisfy a room search. The first WNCORE call remembers the log if found, otherwise the latest discovery at first contact. The four replies remain available.

Run `node --test tests/morning_shift.test.mjs`. For a manual check, inspect the photo, open the first call, close it early, read Erina’s log and reload a new save. Reopening the call should still mention the photo.

## Chapter 1 enemy behavior (local review)

In `src/station/enemy_contact.js`, melee in both directions checks world collision footprints. Enemies using shared senses can hear running through cover but lose sight. Attacks commit to their starting direction and a miss gives a shorter recovery than a hit. The scripted pack in `pursuit.js` and `enemies.js` spreads across clear lanes, staggers swings and keeps the sprint speed advantage with the player.

Run `node --test tests/enemy_contact.test.mjs tests/city_pursuit.test.mjs`. For a manual check, break sight at a city corner, dodge across a swing, then check that the pack stops at the trees. The browser checks used staged encounter and boundary positions. Verify the full escape on foot with stamina enabled.

## Husk patrol animation (local review)

`src/station/husk_motion.js` sequences the existing directional idle poses. Timing comes from the actor ID, independent of the world random stream. Turns change the sight cone. The patrol pause yields immediately to detection, combat and the city pursuit. Walking and running frames follow displacement. Noire, Glowbub, the infected disguises and scripted sightings keep their own animation logic.

Run `node --test tests/husk_motion.test.mjs`. In the city after the escape, watch the west Skoth from cover and check the Jawies along the east avenue. Test walking into sight mid-pause. The browser comparison used three staged patrols and confirmed a 1.6-second Skoth warning.

## Husk traits (local review)

The Bloater now bursts after its scream. A heavy hit interrupts the charge. Cover blocks projectiles. Chapter 1 treats zero HP as exhaustion, so a shard that downs the Drifter prevents regrowth. Otherwise the pieces gather after 4.6 seconds and reassemble at 6.4 seconds. The second form sends out 20 shorter-range shards instead of 14. See `bone_burst.js` and `husk_details.js`.

Jawie locks direction and extends four head lengths. Chewable city furniture becomes scrap and loses its collision. Buildings, utility poles, lit fixtures and boundaries remain intact. The Skoth uses frayed coat details across its directional sprites. These enemy and street changes are session state, like other live enemy behavior.

Run `node --test tests/husk_traits.test.mjs`. Check a heavy interruption at the west crossing, the second burst, and a Jawie bite through furniture along the east avenue during a normal city revisit.

## Combat feedback (local review)

`src/station/impact.js` holds the rendered world at contact and advances the lens effect independently. Quick, heavy and bare strikes use their melee timings. A damaging incoming hit holds for 72 ms. The Bloater explosion distorts the scene without stopping the simulation. The existing sway, glitch, flash and calm settings control the new screen effects. `combat_fx.js` pools up to 48 sprites for Skoth slashes, Jawie snaps, bone bursts and impacts.

Run `node --test tests/impact.test.mjs`. A staged city heavy strike held the world clock while the post effect decayed. Compare a missed swing, a heavy stagger, and Jawie contact at gameplay zoom on target hardware. Review the effects with calm enabled too.

## Husk appearance and movement (local review)

Husks share the Drifter’s sprite edge cleanup and use a muted palette in `husk_details.js`. Patrol speeds and stride lengths are tuned separately from the escape speed cap. Direction filtering affects adjacent walking rows only. Combat, facing checks and scripted timings stay immediate.

Damaging crowbar strikes and Bloater bursts use `husk_blood.js`. Ground stains last 18 seconds and clear on travel. Reduced motion keeps the stains and skips the spray. Ordinary zero-HP encounters still trigger retreat. The scripted chase requires no kills.

## What to check next

- Play from a clean slot through the final radio and sign-in investigation. Try an older save separately. Confirm both Erina interactions remain available after closing their prompts.
- Watch the opening continuously with headphones and on a touch device. Browser captures used staged timestamps. Check the cabin shadow, searchlight and audio handoff at normal speed.
- Travel from the station to the overlook for the ledge view. Coming from the city starts on the rope. Compare clear midnight and cloudy sunset on hardware. The far water must keep depth writes disabled.
- Check the compact weather control in rain and verify that urgent needs remain legible during travel.

## Implementation notes

- Relay equipment floor — Rebuild the bench and tool shelving with `blender -b -t 2 -P tools/relay_workshop.py`. The exporter writes `src/station/workshop_parts.js` for the existing atlas batcher. Test geometry, the open rack door, the drink surface and clue access with `node --test tests/relay_*.test.mjs`.
- Drifter — Sneak uses the existing progression unlock. Table pickups trigger a reach, floor pickups a low bend. Pet and chapter care use the player's normal collision path before kneeling. Movement interrupts the gesture. Check both animals near furniture and in open space.


The opening lasts 62 seconds. The first 21 seconds use a dedicated sunset landscape in `src/station/story/approach.js`. A low-resolution camera pass shades the airframe. The portrait uses the supplied artwork with cabin shadows. The descent uses the live station. Skipping and finishing restore the same controls and first objective.

The overlook camera reaches beyond all three mountain ranges. The water extends to 3,300 world units north of the origin. Ground-level cloud sampling and weather timing are unchanged. The lowest graphics tier skips the extra cloud tower samples.

## Verification

All 360 Node tests and 336 environment checks across seven maps passed. Staged Chromium checks covered the skip button, weather expansion and collapse, relay and cottage approaches, sunset and midnight at the overlook. The compact card measured 68 CSS pixels across at 40% opacity in an 800 × 450 viewport.

## References

- [Living world and map coverage](ENVIRONMENT_2.0.md)
- [Earlier field checkpoints and capture commands](../../docs/archive/FIELD_CHECKPOINTS.md)
- [Original acceptance criteria](../../docs/archive/MASTER_BUNDLE.md)
