# A DIFFERENT SKY — CHANGELOG

Notable changes to the **A Different Sky** field build, newest first.

## Experimental integration checkpoint · January 2, 2027

- Published `experiment/map-integration` at `3557730` with the cumulative local region, presentation, gameplay and atmosphere work. Earlier protected branches were not replaced.
- Expanded the Overgrown Village and flower basin; integrated the Kraken's Paw-associated ship decks, crystal island and native Lantern Reef. Closed and reserved sections remain gated.
- Canonical solar/lunar world-light frame and shared directional irradiance integration; material, shading, wind, bloom and room coverage still require broader acceptance.
- Distinct 16-species ordinary-enemy daily routines, hearing-only Jawie attack repair, continued combat/Drifter/companion presentation improvements.
- Low Water original architecture/prop families, native shadow receivers, and two Unaccounted pose-derived pixel/depth renderers. No full boss behavior rewrite or harbour interior implementation implied.
- Integrated baseline verification **1,816/1,816 Node tests**, five staged native Low Water captures without observed browser/asset/shader errors. Full uninterrupted fresh-game and physical hardware acceptance remain open.
- Active documentation consolidated into [current handoff](PROGRESS_STATUS.md), [roadmap](IMPROVEMENTS.md), [index](docs/README.md). Historical work orders and outdated installation plans preserved under [legacy/docs](legacy/docs/README.md), not deleted.

---

## Experimental branch review · December 24, 2026

- Six independent release reviews across quest flow, controls, save compatibility, visuals, performance, combat and deployment.
- Fixed old-save shed-rope routing and stale figure guidance after loading the city encounter; no canon or progression bypass.
- Match the whole authored pier to board footsteps; prebuild native parasite variants during encounter loading, with at most five active; correct terrain penetration during attack and stagger poses.
- Ensure chart controls on narrow and hybrid touch layouts have 44px minimum targets.
- Keep development reviews out of the deployed runtime while retaining them in the repository.
- Final integrated validation: 1,437 Node tests and 4 offline launcher tests passed. [Release audit and remaining acceptance gaps](docs/RELEASE_AUDIT_2026-12-24.md). This is not a production release.

---

## Unreleased · Adaptive optional encounter, parasites and soundtrack

- Faster grounded pursuit and tighter combo links, shorter paid rolls; tap C to dodge, hold C to crouch, release to stand. V remains an alternate immediate dodge.
- Actual pool emergence and committed leap; ground-pound shockwave travels across the arena.
- Interruptible late-phase recovery at the water and staggered waves of up to five softly sculpted native parasites. Four attack patterns, five-light-hit posture break and a bounded toxin episode from confirmed bites.
- Outcome-adaptive boss tactics and internal attack stages. Distinct physical tells remain readable; no inflated boss health.
- Uploaded Throne of Black Iron continues through I/II; Last Rites of a Titan takes over in III via an audio-clock crossfade, with mixer settings and pause/resume.
- See [combat iteration](docs/BOSS_POND_AND_DODGE_REVIEW.md). The 1,431-test checkpoint passed before the subsequent release audit. Experimental branch only; no production release.

---

## Unreleased · Developer sandbox tools

- Developer-only jumps for all ordinary exteriors and interiors, with an explicitly spoiler-labelled optional test entry; actual loading and interior exits are respected.
- Dynamic and all eight weather-state overrides; choose existing native land enemies, spawn up to three per action and six at a time on legal nearby ground, or clear only test actors. Test actors clear on travel; no normal quest unlock.
- Guard against sandbox save contamination: no normal progress writes/exports, no destructive fresh game in dev mode, disabling live dev mode returns to title. See [developer sandbox](docs/DEVELOPER_SANDBOX.md). Final integrated **1,387/1,387** Node and 4/4 offline launcher tests passed; real UI rain, spawn/clear, cave jump and return-to-title save isolation passed.

---

## Unreleased · Reported issue follow-up

Continues the current local quest, rope and weather build; no level remake or branch push. Final integrated verification: **1,371/1,371 Node tests and 4/4 offline launcher tests passed**; actual shore walk and chart sampling, separate production UI and depot renderer comparisons verified. See [reported issues recheck](docs/CHAPTER1_REPORTED_ISSUES_RECHECK.md).

- Persistent firsthand survey cells and optional landmark discovery; correct indoor exterior anchors and map position. Scouting and reported locations remain distinct.
- Improved Silvan bridge collision/routing, dry secondary routes and reachable observation spots.
- Reduced cave secondary geometry, reflection recapture overhead and redundant exit route computation. Four optional ecology observations and a one-time, physically witnessed mushroom reaction.
- Routine evidence uses a restrained scene caption with explicit confirmation/defer; physical maps, documents and keepsakes retain their artwork.
- Optional encounter grounded pursuit speed and visual anticipation increased without shortening reaction or counter windows.
- Existing coastline and pier retained; sand impressions are surface-sensitive, visibly shallow, and shorter-lived at the wash. Boardwalk contact uses wood and leaves no false sand mark.
- Incremental native station terrain variation and localized weathering/creeping foliage on existing depot surfaces. No global recolor or AI-generated map. Flattened city lamp shape and clipped roll source art remain separate concerns.

---

## Unreleased · Ordinary rainfall tuning

- Ordinary drizzle and rain begin sooner through shorter dry intervals and more likely cloud-to-shower transitions. In seeded daytime simulations, the median first shower moves from roughly 7.1 to 4.3 gameplay minutes; the five-minute chance rises from roughly 36% to 57%.
- Existing gradual rain onset, shelter, accessibility toggles, weather saves and rare clear-night respite are retained. Storm and black-rain transition weights are adjusted to keep their approximate long-run prevalence rather than making severe events commonplace.
- No scripted nighttime city visit, quest logic changes or branch push in this follow-up.

---

## Unreleased · Chapter 1 quest recovery priority

**Local quest-only candidate after the prior reviewed interaction correction.** No visual, cavern, map-exploration, Silvan or encounter-tempo prototypes are included. See [quest recovery review](docs/CHAPTER1_QUEST_RECOVERY.md).

- The actual station evidence and acknowledged reports now drive Chapter 1 city encounter eligibility, rather than a stale numbered achievement. Early city visits remain recoverable; the player receives the real missing step and can return by the rope. Previously witnessed encounters and completed debriefs remain intact.
- The unknown figure's route now terminates behind the current modular city footprint, with swept path clearance and a genuine witnessed loss of visual contact. Outdoor search, optional road evidence, interior detours and returning to the last witnessed location retain actionable guidance.
- Lost persisted packet timers are reconstructed only from genuine drafts/transmissions/receipts; the chapter debrief resumes the same queued transmission. Actual map and companion discoveries unlock the relevant tools independently of obsolete numbered achievement cache.
- City objective markers use the actual collider-based cached street route, including a path around the central mast, rather than directing through buildings.
- First overlook visits in normal legacy and current saves require the actual climbing rope from the shed and explicit binding at the post. Only a genuine earlier city visit or explicit developer testing keeps a pre-existing return rope.
- Existing reviewed radio/rock/interaction fixes remain intact. **1,344/1,344** final integrated tests passed. Actual stale-cache city choice, corrected witnessed figure disappearance, premature-city return and legacy first-overlook rope visibility/interaction state verified in staged saves. Continuous fresh-save playthrough and real-device acceptance are separate. Do not push without approval.

---

## Unreleased · Chapter 1 interaction and interface correction

**Local experimental candidate; awaiting owner review.** See [the acceptance record](docs/CHAPTER1_ACCEPTANCE_REVIEW.md).

- The opening HQ call supports three independent questions in any order, returning to the remaining inquiries after each reply. Understood becomes available only after all three receipts are read; the next chapter beat waits for the final acknowledged reply. In-progress and legacy saves retain their appropriate state.
- The radio inquiry menu, field dialogue, shared notification queue, chart controls, and native-semantic range controls have been restyled for the game. World prompts avoid actor, target and HUD rectangles; the compact mystery notice no longer competes with field speech. Item inspection remains frameless.
- Drifter's native pixel art is articulated at both arms and legs for target-aware interaction poses; observations stay look-only where there is no actual object to hold. Shu's pickup, supported hold and lowering synchronize paired native artwork with contact sockets, and companion petting uses grounded head contact.
- East and west road-blockade inspection points are resolved on collision-safe, reachable asphalt instead of inside the rock obstruction. The story/objective guide and inspection focus share the resolved point; the two observations are recorded separately. The east inspection still earns the actual ridge-approach evidence, not a map shortcut.
- Verification: full prior run 1,332/1,332; exact final run 1,331/1,332 plus successful isolated rerun of the pre-existing interior-lighting microbenchmark; 4/4 offline launcher tests. Actual east/west road observations and complete staged Shu pickup/release passed. No final chapter-release or real-device performance claim; preserve all experimental branch restrictions.

---

## Unreleased · Combat, motion and accessibility development checkpoint

**Local development candidate only; based on d28ddbd. No branch push or production release.** Encounter details intentionally withheld.

- Player locomotion uses frame-rate-independent velocity integration, exact roll-end displacement, distance-driven eight-direction native animation and footsteps, and visual-only directional hysteresis. Real input remains authoritative; committed actions retain their timing.
- A shared hidden stamina reserve now governs sprinting, climbing, rolls and melee, recovers without exertion, responds to survival condition, survives normal travel and saves, and has an optional universal visible readout. No separate map refill.
- Optional encounter rebuilt with a larger articulated organism, moving physical contacts across its phases, readable bodily preparation instead of default forecast overlays, persistent ground fracture and motion tracks, and native-material stepped shading and directional shadow. Readability and accessibility settings, HUD and responsive framing revised.
- Integrated Node suite: **1,292/1,292 passed**. Separate observed-cue controller simulations demonstrate demanding but mechanically learnable combat; they do not establish human difficulty or enjoyment. Fresh browser tests verified ordinary sprint, recovery, reserve continuity on map transfer and roll cost. Human full-fight and actual-device performance, native roll-art re-export, and broader world art review remain open.

---

## Unreleased · Additional experimental content

**Base:** `d28ddbd`, experiment/area only. New optional exploration content and encounter systems; details deliberately omitted to preserve discovery. No Nexus Engine integration or production changes.

- Initial twenty-agent implementation followed by dedicated combat, camera, reward and native artwork redesign. The arena now uses original painted terrain and foliage, grounded geometry, shared native environmental lighting and water, and separate scenic and combat framing. Integrated verification: 1,230 Node tests and 4 offline launcher tests passed. Actual Three.js WebGL2 offscreen shader rendering and native encounter simulations were checked, including a simulated active attack and legal player roll. Full browser-input playthrough, physical device performance and mixed audio listening remain unverified.

---

## 2026-12-23 · Chapter 1 expanded experimental checkpoint

**Published checkpoint:** `d28ddbd` on experiment/area. Not a final release.

- Earn initial handover clues through physical inspections and explicit evidence confirmation; delayed mugs no longer imply persistent warmth. The first HQ report previews actual facts and an optional keepsake. Early genuine relay diagnostics count without repeating the inspection.
- Record the two outdoor boot trails separately from the ladder. Verify the east road obstruction, use the ridge path and optionally inspect the city's road edge. Route notes describe local foot access, not verified relocation safety. Save-compatible guide routes through the real checkpoint.
- Gate skyline and street-light observations on visible geometry, weather and actual rendering output. Provide an explicit hail/watch/defer choice for the existing city figure, and distinguish loss of contact from a witnessed event. Keep report attachments private until selected and preserve the final two-check local-channel investigation.
- Optional finite city cache inspections, more contextual human-shaped contacts, companion collar and feeding interactions, rain animation before dialogue, deferred rank/cold notices. No automatic attack on accepting dialogue; no compulsory animal care.
- Native-textured dimensional street lamps and roof details, reduced near-camera defocus, no baked city-wide dark tint. Existing collision anchors and shared shadow paths preserved.
- Location-sensitive surf, creek and machinery beds; sheltered sound suppression, nonverbal hostility cues and deliberate quiet at the local-channel reaction. No recorded enemy voice acting.
- Nonblocking contextual lessons, keyboard-readable field status, separate reserves/signal and exposure indicators, independent HUD/text scale and compact landscape layout while preserving world zoom.
- Six implementation lanes and four independent reviewers; final integrated Node suite 1,122/1,122 and offline launcher checks 4/4 passed. Fresh full-game browser, visual approval, continuous pacing, actual mobile/PC performance and mixed audio listening remain acceptance work. Actual browser launch was blocked by the execution environment; no new gameplay screenshot or playtime claim.

---

## 2026-12-23 · Experimental shared shadows and city contacts

**Published checkpoint:** [69e26f1](https://github.com/Siharu/cygnus-project/commit/69e26f19eb6679905e56a3a1b52370abee37c3eb), `experiment/area` only. The following describes that earlier checkpoint; full-chapter, art and device acceptance remained open.

### Visuals — reviewed checkpoint
- Added player-centered, bounded depth focus and local practical-light footprint/occlusion handling. The existing native art remains intact; no AI map imagery or global screen pixelation. Accessibility and Low graphics retain appropriate bypasses.
- Reworked relay-station soil/grass/gravel presentation to restore fine native pixels, distinct materials, localized leaf/gravel deposits and wear. Raised outdoor native material sampling density; preserved actual walking geometry, narrative tracks, paving joints and original assets. This supersedes the rejected, overly soft station candidate.
- Reworked material rendering of eight selected Blender-origin props using native wood/metal/fabric reference samples without changing source PNGs, alpha, anchors, dimensions or collisions. Remaining props and full artist approval are still pending.
- Refined contact shadow rendering and clear-weather mist. Replaced fixed-direction city footprint casts with actual moving sun/moon silhouettes and baked contact aprons. A shared caster/receiver contract handles real meshes, art cards and compact physical pole proxies; raised surfaces can receive projected shadows. Low-tier and map-specific terrain fallbacks remain intact.

### Story and encounters — controlled implementation
- Four-critic Chapter 1 review, exact dialogue/beat audit and expanded four-act screenplay delivered for author review. The expanded script is not implemented. The full normal-speed Chapter 1 route remains acceptance work.
- Revised human-shaped city contact behavior and local creature interactions. Added an optional, real-time encounter at an existing corner shop doorway and nearby contact variations; dialogue uses actual local sight/hearing, remains skippable, and cannot cause automatic story progression or damage. Actor identity is unverified. The larger dialogue and encounter bank remains author-review material.
- Added neutral private Logbook Contacts and manually invoked ThinkThunk in a safe shelter. Record actually heard/witnessed observations; experienced fieldwork can condense repeated practical cautions without inferring identity or removing player choices. No automatic transmission and unchanged mandatory WNCORE report flow.

### Verification provenance
- Visual-only review candidate: 1,002 Node tests passed, with staged actual renderer views of the station, Silvan, rainy city and depot. A separate combined snapshot including an older behavior prototype passed 1,023 tests before that prototype was superseded. These are historical candidate-specific totals. Integrated candidate suite: 1,073 Node checks and four offline launcher tests passed; exact local visual and contact captures are staged diagnostic scenarios.
- Actual local encounters were tested via normal keyboard and dialogue input after staged prerequisite unlocks. Refusal, warning/strike, withdrawal and private shelter review were observed. Full fresh Chapter 1, all possible encounters, complete save-reload and real hardware acceptance remain open. Earlier five-view comparison and two fresh-save partial story reviews were genuine browser work, not an uninterrupted Chapter 1 completion or a mobile/desktop hardware benchmark.
- Updated README to show only actual gameplay, not asset contact sheets. No changes to Nexus Engine, protected branches or public release.

---

## 2026-12-23 · Chapter 1 experimental playtest

Gameplay checkpoint: [8904dca](https://github.com/Siharu/cygnus-project/commit/8904dca61a2d640b0ffd6757247fa01e4aeef98f), on **experiment/area** only. The prior checkpoint **cce6c95** already included Deepwood ecology and the Chapter 1 call-and-return revision. This is a review build, not the finished Chapter 1 release; title version remains 0.0.1.

### Narrative, WNCORE and fieldwork
- Introduce 010's original Logbook Drifters commission: survey the island for possible safe survivor relocation. Separate the commission from WNCORE's relay duties and missing-shift investigation. Completion of a report does not certify safety or resolve an anomaly.
- Add two evidence-gated **ThinkThunk** scenes (station perimeter and city return). The player recalls observations and consciously selects a tentative interpretation; saved drafts can be resumed. Outgoing reports distinguish observations, attachments and assessments.
- The relay handover and return calls preserve prior transmitted evidence, skyline-only sightings, optional discoveries and the one-time quiet reaction to Erina's reply. The final receiver/sign-in investigation remains the chapter completion gate. Chapter 1.1 is not implemented.
- Add a selectable Logbook assignment tracker with compact summaries and distinct progress state. Urgent pursuit and return-report leads take priority; tracking itself grants no access or evidence.
- The cliff descent requires finding rope in the utility shed and tying it to the anchor. Earlier city saves retain their established access. Correct the ridge objective/marker after the city has been reached.
- Add an optional initial meal reminder and separate reserved rations for Bimo and Shu. Keep the later companion-care beat and the independent survival inventory.

### Presentation and navigation
- Replace large keepsake and inspection frames with a simpler object and handwritten detail presentation.
- ThinkThunk uses floating handwritten thoughts and a focused live scene, avoiding large opaque top/bottom bars; teach thought selection and conclusion choice once.
- The environmental field chart uses native game artwork and placement data, not AI-created map imagery. It has a wider schematic southbound route, larger cliff escarpment, transparent controls and seamless cloud concealment of unsurveyed terrain. Synthetic road extensions were removed; the original observed road remains.
- Add isometric world zoom (100–150%) under Display settings, persist the preference and retain independent chart zoom, HUD and perspective framing. Improve settings keyboard traversal and first-use guide hints.
- Keep the original authored game art direction. Adjust city building/prop clearances and tin scale; do not expose undiscovered locations.

### Atmosphere and environment
- Balance shared daytime lighting so clear-weather ground and sprites do not inherit an unwanted dark filter; preserve indoor and nighttime differentiation.
- Correct coastal water movement relative to the shoreline, refine valley mist, and add a staged light-rain onset with Drifter's look-up/shelter warning.
- The existing experimental Deepwood ecology includes native foliage, branching trees, spreading apple crowns, birds and local shadows; visual approval of newer sprite art still awaits the author's art brief.

### Verification and remaining review
- **972/972** game Node tests and **4/4** offline launcher tests passed at the published gameplay checkpoint. The committed game tree contains 70 reviewed gameplay, test and documentation files.
- Actual renderer test captures and staged gameplay checks cover individual systems. Full normal-speed Chapter 1 and older-save runs, sustained physical desktop/mobile performance, final art/audio review and the full environment matrix are still acceptance work.
- The separately developed Nexus Engine is intentionally excluded from this game checkpoint, and is not wired into Cygnus. Neither main nor feature/env-bundle was changed.

---

## Unreleased • Chapter 1 continuity

- The station survey and city report now use the same live receiver as the first WNCORE call. Resume interrupted calls at the terminal. Interact advances a single line and leaves multiple replies for the player to choose.
- HQ remembers the first question during the survey. The city exchange acknowledges the forest boundary if Drifter saw the pursuit stop there. His private reaction comes after disconnecting.
- Tower objectives name the remaining evidence. Indoor markers locate the kitchen table, ladder, binoculars and crowbar.
- Bimo waits for Drifter on the way to maintenance. A timeout no longer ends the trail early.
- Animal conversations frame the pair and hide competing prompts. Reduced motion keeps the regular view. Inspection, feeding and comfort now flow together, with lines that recall the optional photo and ration bag.

---
## Ver. 0.0.1 • Chapter 1 field build

- Bimo leaves through the checkpoint on a solo scout. Choose **Scout area** at the station and press F outside to recall him. He brings supplies back in person on completed runs. Early recalls give no loot or chart credit.
- The shed and depot conversations play over the room. Send Bimo outside, pick up the cat and read the scratched collar before naming her.
- Shortened Drifter’s reach and bent his elbow on inspections. Wind moves jacket folds, trousers and scarf independently. Wet fabric hangs heavier and darkens.
- Puddles pick up sky light and moving cloud cover. The relay reflection follows the two wall bases and keeps the mast straight. Lamp streaks follow the camera.
- Moved the obsolete dusk installer and cloud patch to `legacy/`.

- Added a small build label beside the studio name on the title screen.
- Drifter knocks twice on his first cottage visit. The local receiver repeats the rhythm at the end of Chapter 1.
- Press F again to recall Bimo. His findings stay in the Logbook without pausing movement. The first city encounter takes priority over scouting, and the chase hides pickup prompts.
- Safe trips now build trust separately for each companion. Older saves keep their previous trip count as the starting point for both.
- The bag offers Eat and Drink. Using a supply plays a short gesture and reports the actual gain. Drifter keeps the item if it would restore nothing.

### Companion roles and relay interiors

- Bimo samples the ground he visits on F scouts. He can find nearby supplies, passages, fresh combat blood and the stranger’s scent. A low growl warns of danger behind Drifter. Press F during a nearby Husk wind-up to distract it briefly. The distraction has a 30-second cooldown and is disabled during the scripted escape.
- Shu faces nearby threats and hisses at close range. Watch her before the lights go out at the junction. Feeding, petting and safe trips contribute to field range.
- Expanded the desktop WNCORE feed. Laid the signed photo flat on the console and removed both glass overlays from the pump room.

## Unreleased • Chapter 1 pacing

- Let the bark play before Drifter responds. Saved the animal greetings for direct interactions and delayed the empty station observation until the inspection closes.
- Added traces of the missing shift and a sequence of street sounds before the stranger disappears. Opening a menu pauses the warning before the chase.
- The escape marker now leads to the trees first, then the rope. Pursuing Husks stay below Drifter’s available sprint speed even when cold or injured. Walking still lets them close in.

## Unreleased • Field kit, city provisions and Ghuul

- Added a [Blender location library](docs/LOCATION_LIBRARY.md) and a rotating preview for four future sites. The rooms remain outside the story route.
- Replaced the field kit icon and detail view. Added four city provisions, supply counts and a shortcut once the logbook unlocks.
- The unkillable Ghuul crosses the north avenue junction and temporarily cuts nearby street lamps and the field lamp. Calm mode or disabled glitch effects suppress the sprite distortion. The existing pursuit and close-range disappearance rules still apply.

## 5148b92 • Chapter 1 and the relay approach

- Added a skippable helicopter opening. The flight camera follows the aircraft to the cabin, then cuts to the station for the rope descent. The landing light sweeps the road and the cabin casts a shadow across the Drifter.
- Added a compact borderless weather display. Select it to read conditions at full opacity.
- Extended the ocean behind the overlook ranges. The slopes catch sunlight and moonlight according to their orientation. Broken cloud banks can develop silver or amber edges.
- Extended the courtyard paving under the relay and blended soil and contact shadows around the other foundations. Door and collision coordinates are unchanged.
- Added a radio and sign-in investigation after Erina’s reply, with persistent evidence and a free exploration ending.
- Added one-time Survival credit for care and upkeep. Separated skyline reports from city visits and delayed the pursuit note until escape.
- Matched city observations and the HQ report to the blackout. See the [review plan](docs/CHAPTER_ONE_PROGRESSION.md).

## On feature/env-bundle

- `137877d` • Occasional clear nights following rain reveal a star belt. City lights fade together in the streets and at the overlook.
- `270be3e` • Revised station interiors, live window cameras and rain, companion encounters, pursuit routing and physical desk interactions.

## Earlier field build (through `0a17c45`, 2026-12-17)
- Environment 2.0: map profile/site resolver, seeded scene benchmark, session-local surface film and saturation with shelter and recovery.
- Shared sky and atmosphere across camera types; improved high/low sun contrast, moving cloud shade and WebGL2 depth-writing cloud receivers (ground-plane fallback preserved); subtler restored indoor grading.
- Shared instanced leaf litter (`2b60d61`): gust shedding, wet sticking, footsteps, obstacle catches, Silvan river drift and transient canopy thinning.
- Silvan off-trail micro-landmarks and procedural micro-life audio; furniture placement/visibility polish.
- Enemy gates: no enemies on maps 0–1; non-city threat eligibility requires visiting map 2. Expanded city roster, memory/senses and progression intel; combat contact feedback with hit-stop, shake and recoil.
- HUD: compact translucent status card, weather/status display and menu, viewport-responsive sizing (`e1ec989`). UI iteration ongoing.
- Logbook: live Polaroid/graphite filter pipeline (`4ea5bd0`), optional eye-level render path (`9cb4a66`), curated PNG priority and automatic capture limited to perspective maps 3–6 (`0a17c45`). Curated mapping currently empty; procedural fallback remains. 216×135 JPEG, 24-entry cap; end-to-end persistence and sketch triggering not yet verified.
- Added `tools/pixelize_asset.py`; retained cleanup quarantine and protected source assets. Added environment, enemy, progression and photo tests/tools. Save version remains 4.
- Rebuilt the five curated 432×270 journal PNGs after visual feedback: actual game sprites, rectified painted city/rack faces, shared atmosphere and the game Polaroid filter replace the low-poly stand-ins. Standalone renderer retained; browser validation passed (Actions `49969852781`). FILES wiring remains with Lane B.
- Documentation sync did not rerun gameplay tests; see `PROGRESS_STATUS.md` for recorded evidence and open checks.
- Connected lighting, moving storm fronts, room weather, sound, the field chart and creature senses to the same environment state. Added atmosphere quality in Display settings.
- Added wetness, warmth, shelter and recovery. Save format 4 migrates older saves.
- Added creature memory, patrols outside the safe station boundary, and a non-attacking seafront sighting.

## [2026-12-16] — Wave 2 fixes: moonlight shafts, companion assets (`integration/wave2-merge`)
- **FIX, moonlight shafts did not point at the moon.** On maps 3-6 every shaft got one shared lean (`tilt`, from the camera's right vector and the light's *ground* direction only), so they all leaned the same ~4 degrees whatever the moon did on screen; measured 25-53 degrees off the moon. Each shaft now gets its own screen angle from `shaftAim()` (`atmos_fx.js`): the foot and the light direction are projected through the live camera matrix, so parallel rays meet at the light's own vanishing point. Shafts also respawn if they end up behind the camera, fade out as the light leaves the view, and stop at the light instead of running past it. After the fix every shaft axis passes within 0.4 px of the moon's rendered position, at several hours and camera angles.
- **FIX, moonlight rays under a clear sky.** At night the shafts now only show where cloud or mist scatters the moonlight (`WX.cloud`), so none on a clear night.
- **FIX, ring of ghost discs around the moon.** The post shader's lamp halation copied every bright pixel at 8 angles x 2 radii; a bright cool moon became a flower of 16 faint discs. The taps are now weighted by warmth, so lamps keep their halation and the moon does not. The two extra moon-glow sprites on the field and cliff maps are removed too; the sky shader already draws the moon's glow.
- **FIX, Shu and Bimo loaded the GLBs again.** `USE_3D` in `model3d.js` defaulted to on (since 2026-12-12), so `createCompanion` / `createBimo` took the GLB branch before the SpriteV2 loaders. It is now opt-in: `?glb` (or `?model3d`) draws the GLBs, `?sprites` / `?v1` always keep the sprites. The GLB files, `model3d.js` and the rig code are kept for experiments. Default load: 346 SpriteV2 frames, 0 GLB requests.
- Tests: `tests/shaft_aim.test.mjs`, `tests/companion_assets_default.test.mjs`. 135 unit tests pass.

---
## [2026-12-15] — Cloud shadows on the perspective maps (`feat/cloud-shadows-persp`, branched from `integration/wave2-merge`)
- **Cloud shadows on maps 3-6 and the city seafront view** (post shader, `pu.ck`): a per-pixel ray from the perspective camera is intersected with the ground plane (`uPer`, `uIV`, `uCP`), then sampled with the same noise, scale, drift and strength as the iso maps. Sky and far haze (grazing rays, beyond ~170 units) get none. Known limit: the effect is ground-mapped, so it also tints trees and props that stand in front of the patch (lit pixels are protected as before). Not yet tuned by eye on a real GPU.
- **FIX, shafts on maps 3-6 hung mid-sky.** The beam texture fades out at its own top and the sprites were only 22-30 units tall, so on the low cameras the top sat inside the frame. Each shaft is now stretched per frame (foot fixed, width scaled by the square root) so its lit part runs off the top edge; iso maps restore the original size.

---
## [2026-12-15] — Wave 2 integration: HUD redesign + sky lighting (`integration/wave2-merge`, not merged to `main`)
Merged into the integration branch: WNCORE steps 3-6 (agent A), HUD redesign (agent B, `feature/hud-redesign`), sky lighting (agent C, `feature/sky-lighting-pass`). Agent D (horizontal lines) skipped by decision. Tests 125/125, smoke 18/18, `tools/hud_check.mjs` clean at 390x780, 844x390, 1280x720.
- **FIX, shadows: stencil mask.** Sprite shadows were rejected on every map. Shadow materials set `stencilWriteMask=0`; three.js only resets the mask when a material writes stencil, so the next `clear()` filled the stencil buffer with 1s and `NotEqual ref 1` failed. `fixStencilMask()` runs at loop start and before the reflection clear.
- **Sun arc** (`day_night.js`): azimuth now sweeps (bias .72, amp 1.05). Dawn sun sits behind-right of the scenic cameras; golden hour and sunset stay in frame. Test changed on purpose: the "sunrise azimuth inside FOV" assertion now expects golden hour/sunset inside, sunrise outside.
- **Shadows on maps 3 and 6**: per-map caster lists (`shadowCasters`) in `cliff.js`, `embankment.js`, fed to `SSH.update` via `extra`.
- **Sun-side / far-side lighting**: screen-space falloff in the post shader (`uSun`): warm and brighter toward the sun, cooler away; scaled by shadow strength, cloud, twilight.
- **Visible sun shafts**: stronger on the iso maps; on maps 3-6 a ring of respawning shafts in front of the camera.
- **After-sunset gap closed**: sun shadows keep a faint long tail to sunY -0.03, the moon takes over at zero strength on both sides (no direction swing).
- **Shadow tuning**: opacity cap .7, length multiplier cap 1.3 (higher values made a black blob at golden hour).
- **HUD** (see `docs/HUD_NOTES.md`): words-only status cluster, objective with amber diamond that folds when idle, vitals strip only when food/water < .35, real sneak key in toasts, no fills or boxes behind text. Dock and help button keep the original bare round icons.
- Details and limits: `docs/LIGHTING_AUDIT.md`. Screenshots: `docs/lighting/`, `docs/hud/`.
- **FIX, deploy: live 3D Shu and Bimo were missing on Vercel.** `.vercelignore` excluded `assets/companion/final/`, so `shu.glb` and `Bimo.glb` returned 404 on every deploy (including `main`) and the game fell back to sprites. The folder is no longer ignored (6.5 MB).
- Not done: companion shadows on maps 3-6 and ground-shadow rebake need a real-save check; `city_sea.js` not rechecked against the new sun arc; no per-prop shading; cloud shadows still iso-only (maps 0-2).

---
## [2026-12-14] — Sky lighting pass, first part (`feature/sky-lighting-pass`, not merged)
- **Opening clock**: the 24h clock no longer runs through the title screen or the arrival cinematic. The game now starts at 18:21 when you get control, so the first ~50 s of sun shadow are played, not burnt. Day length is unchanged.
- **Drifter shadow in the arrival cinematic**: shows once the drifter is on the ground.
- **Companion cast shadows on the low-camera maps (3-6)**: the `view>0` gate is gone. NOT yet confirmed on screen (a companion did not appear in the test).
- **Ground shadow layer**: always re-bakes when the sun strength reaches 0 or 1, so the last slice of sun shadow clears.
- Not included: shadows for foliage and rocks on the overlook and embankment (see the notes file; blocked on a stencil issue).

---
## [2026-12-14] — WNCORE steps 3–6: Husk report, forum alive, factions, reporting flags (`feature/wncore-steps-3-6`, not merged)
- WNCORE spec section 10 text integrated verbatim (10.1 to 10.7, 10.8D, 10.8F): Mara's Husk opener and follow-ups, city answers and the Sen chain, silence (no link / same spot with signal / empty ground), busy lines, past-life talk, relay-check close-out. Existing hq_three / hq_ask / hq_region bodies are unchanged and still differ from the spec (see SPEC_DIFFERS). Husk field labels and 12 forum threads remain DRAFT (SPEC_TEXT_NEEDED).

- **Save v3** (v1 and v2 saves still load, nothing dropped): last Husk sighting, terminal visit count, held messages, silence watch, forum unlocks, report keys, named-thread states.
- **Husk report** at the terminal (same form pattern as the field report): how many, where, what it did, seen or heard, how I got away, how sure. Opens with "Husk report, go." Mara asks ONE follow-up, first match of heard only / more than one / far from the last sighting / otherwise (a missing last sighting skips "far"). Every exchange ends Thread closed, Task or Waiting. Queues offline. Night desk answers with one neutral line (open question).
- **Held messages**: the general bulletin now arrives on the next terminal visit, never with the ground check. Silence (no link / same spot for a long stretch) is asked at the next visit, never as a call. Thresholds are named constants marked OPEN at the top of `core.js`.
- **City report**: Ilyas will not file one with no record attached ("Waiting"); with a record, the "physically there" line gets his answer.
- **Fix**: a repeating exchange (a second note reply, a second Husk report) was swallowed by the one-message-per-key rule; repeats now get their own message id.
- **Forum**: 13 new draft threads, 9 new posters, timer kind `post`, unlock by play time, flag/objective or report key, shown after the next terminal visit. `wNcoRe_boss32` is always online and never posts. Operators talk about the Drifter only after a weird report. Online list on the board. The scanline overlay respects the calm setting.
- **Known factions** tab. "white node" is NOT merged with Pale Node (open question).
- **Named threads**: `reportingStyle(S)` returns open / selective / silent per named thread (m3 first). Flags only; no ending text.
- Every line the spec text should supply is a placeholder listed in `SPEC_TEXT_NEEDED` (the spec file was not available).

---
## [2026-12-12] — Live 3D Shu and Bimo (`feature/improvements-wave2`, not merged)

- Shu and Bimo now load `assets/companion/final/shu.glb` and `Bimo.glb` (rigged, 6 clips each) and animate live. The behaviour code is unchanged; `assets/companion/model3d.js` draws the state it produces.
- **Lighting**: Lambert materials; each frame the drifter material's colour and emissive tint are copied in, so night, rooms and lamps grade them like the drifter. Coat colours come from the vertex colours.
- **Shadows**: soft ground blob kept; the cast shadow is the animated body flattened along the drifter's shadow angle, same opacity and stencil rule, off indoors; puddle reflections still mirror the body.
- `?sprites` (or `?v1`) restores the Blender sprite frames; if a GLB fails to load, sprites are used automatically.
- Added `lib/GLTFLoader.js` (three r128 examples build, no new dependency).

## [2026-12-11] — Wave 2 part 1 + Wave 3 code items (`feature/improvements-wave2`, not merged)

### Enemies
- **Noire** pack (east outer crossing, night only): stillness, wrong-way shadow tell, pack hunt, refuses lamplight.
- **Bloater** (west outer crossing): long hearing, swell tell, scream calls nearby Husks; two outer-street Skoth added for it to call.
- Skoth answer a scream by walking to the call point, looking around, then giving up.
- `litAt()` / `hearR()` helpers; hearing now depends on moving, sneaking, running and rain for the new kinds.

### Survival
- Food/water penalties ramp in below 12%; slower stamina recovery; desaturated screen edges.

### Audio
- Footstep surface table (wood, board, concrete, metal, asphalt, paving, earth, grass, gravel, rock, wet); creaks, room echo.
- Indoor room tone; leak drips in hard rooms after rain.

### Wave 3 (code items)
- `tools/smoke.mjs`: maps 0–6 + all 10 interiors, fails on page/console/WebGL errors and missing local assets; `--block` simulates missing files.
- `safe_img.js`: missing city/overlook art falls back to a blank instead of stopping the map.
- `sfx.js`: sound effects split out of `main.js` (main.js 1230 → 1180 lines).
- `__W.room` and `__W.busy` exposed for tooling.

### Checks
- `node --test`: 56 pass. `node tools/smoke.mjs`: 18/18 stops clean, and 18/18 with `--block 'SRC-01*'`.

---
## [2026-12-10] — Day/night sky, Blender enemy library, world polish, Crowbar & Wave 1 (`feature/improvements-wave1`)

### Branch map (handoff note)
- `main` (`3c27f11`): `feature/drifter-sprites` + full 24h atmospheric `day-sky`.
- `cleanup/deploy` (`176c25d`): `.vercelignore` deploy slimming, obsolete WIP asset removal, and complete 5-batch Blender enemy library (18 `.blend` rigs, 19 `.glb` models, 75 8D sprite sheets, `tools/enemy_preview.html`).
- `feature/world-polish` (`e7e564b`): merges `cleanup/deploy` + world polish (4× shadows, daytime glass windows, outer forest border, realistic boulder verge fences, anti-shimmer fences, integrated particle drift, glitchy signal cursor, softer layered ground fog, PSX top-left notebook autosave sign, faster run, dusk start, HD-2D helicopter).
- `feature/improvements-wave1` (**newest, pushed**): builds on `feature/world-polish` with everything below.

### Added
- **Iron Crowbar (`crowbar`)**: pixel-art sprite (`assets/game/props/crowbar.png`) resting near the workbench in the **Utility Shed**. Picks up into Field Bag (`Equipment`), pries open nailed supply crates in the Utility Shed & Maintenance Depot (`E` or `Space`, swapping to `crate_wood_open` and dropping supplies), and upgrades `Space` swing with a steel crescent arc, metallic SFX, and enemy knockback/stagger.
- **Live 8D Ruined City Husks (`src/station/enemies.js`)**: wired our Blender-rendered 8D sprites for **Glowbub** (fixated under the east cross-street streetlamp) and **Skoth** (staggering along the west cross street, reacting to running footsteps vs sneaking, feeding Shu's scent alert, and staggering on crowbar hits).
- **WNCORE notices & Logbook entries**: added WNCORE Archive field advisories (`a-skoth`, `a-glowbub`), WNCORE radio broadcasts (`BTXT`), and automatic field-verified Logbook sightings when encountering Skoth or Glowbub.
- **`IMPROVEMENTS.md`**: living prioritized roadmap for Waves 1–3 and the future dark-anime atmospheric grade experiment.
- **PSX-style top-left notebook autosave indicator** (`#autosave-ind`) and **glitchy pixel WNCORE cursor** (`src/station/pen_cursor.js`).

### Changed & Fixed
- **Shu & Bimo Blender v2 + A* utility brain now ON by default**: flipped `companion_assets.js` (176 Shu v2 frames) and `bimo_assets.js` (170 Bimo v2 frames) to default v2 (`?v1` fallback), enabled `brainOn` by default (`?nobrain` fallback), and added `{ willReadFrequently: true }` to 2D canvas readbacks to fix a major loading stall.
- **Rain/night lamp glare & geometric light shapes fixed (`src/station/lighting.js`, `main.js`)**: replaced the hard trapezoid `coneTex` polygon with an ultra-soft radial-elliptical air haze and toned down stacked additive halo/pool/GL opacities so lamp posts stay visible in heavy rain with no triangular/rectangular blowout.
- **Interior polish (`furniture.js`, `interiors_hub.js`)**: moved Checkpoint Booth drawer flush to the left wall (clearing the exit doorway), moved Pump Room wall fixtures onto unobstructed wall spans, preloaded `crate_wood_open` to prevent swap blink, and sealed hub `flatFloor` seams/notches with quad overlap + sub-floor backing.
- **World polish**: realistic single straight boulder-verge fences (no cross-road or boulder-slicing panels), POT mipmapped/anisotropic anti-shimmer fences, `dt`-integrated particle/firefly drift (no gust whipping), softer layered ground fog, daytime reflective window glass, outer perimeter forest border, 4× practical-light Drifter shadows, faster run (`9.4`), dusk start (`18.35h`), HD-2D opening helicopter, and stronger daylight HUD text outlines (`#st`, `#wx`).

### Known rough edges / Next up (see `IMPROVEMENTS.md`)
- `drifter_player_roll_8d.png` still clips on a few roll frames (needs wider ortho re-render from PC `.blend`); `player_climb.png` is still the older art.
- Wave 2 next: new Silvan scenic landmark / rail crossing, 1–2 enterable city interiors, richer surface footsteps, and optional dark-anime atmospheric grade experiment.

---
## [2026-12-06d] — Interior contact shadows

### Added
- Soft contact shadows under floor-standing furniture in all interiors, so pieces sit on the floor.

### Limits
- Outdoor areas still use their own separate shadow handling.

---
## [2026-12-06c] — New name

### Changed
- The game is now called **A Different Sky** (formerly Drifter's Tale). Older entries and the live address keep the old name.

---
## [2026-12-06b] — Clearer skies

### Changed
- Clear weather now takes about 20% of play time (was about 11%), so the moon shows more often. Rain and drizzle stay a large part of the weather.

---
## [2026-12-06] — Forum login, repository clean-up

### Added
- An operator login panel on the forum. It refuses for now; nothing is locked behind it yet.

### Removed
- Redundant `.zip` asset packs that are already unpacked in the repository.
- The old single-file build `src/WNCORE_Station_01.html` and the script that split it.
- The one-time Shu and Bimo extraction script and workflow, and the stray `lib/u`.

### Notes
- Git history still holds the removed files. Some notes and manifests under `assets/` still name the removed archives.

---
## [2026-12-05] — Weather, the walk into the city, interiors, forum computer

### Changed
- Black rain, lightning, wet ground and puddles overhauled. The operators' cottage can be entered; Shu and Bimo start shut inside station buildings.
- The rope from the overlook now lands at the foot of a cliff at the north end of the city. The way in runs through overgrown forest and outskirts, toward the sea.
- The stranger answers the question by walking away, and disappears only once a building hides him. His old charge is removed.
- Interiors: flat floors in five rooms, walls no longer cut furniture, fixtures sit below the wall tops, some furniture moved.
- The operator forum is shown on the station computer's screen, from the Drifter's point of view.

### Notes
- This build is Act One, Part 1. See `legacy/docs/PLAN.md` for what comes next.

---
## [2026-12-02e] — Arrival cinematic, WNCORE receiver, field discussion board

### Changed
- **Arrival** is staged in the live station: a helicopter flies in, hovers, the drifter slides down the line (existing rope frames), the pilot speaks in radio subtitles, and the helicopter leaves into the fog. A local rotor wash bends foliage and grass, throws dust and pushes the mist. Skip: click, tap, Esc, Enter, Space. `?nointro` unchanged.
- **WNCORE messages** open on a degraded television receiver (`story/radio.js`). `hq_three`, `hq_region` and `hq_city` call in by themselves; all incoming messages can be replayed at the station terminal. Reports and replies show an outgoing view driven by their real state.
- **Operator forum** is now an old-style board (`story/forum.js`) with boards, post numbers, quoting and a dark skin. Thread text and the archive are unchanged.

### Limits
- No voice recordings; radio and rotor sounds are synthesised.
- The helicopter is built from simple geometry.

## [2026-12-02d] — Item icons, pickup feed, bag and settings (branch `chart-port`)

### Added
- **Item icons**: the world's own prop art (`assets/game/props/*.png`) is cropped once and reused for the pickup feed, bag slots, bag detail card and quick-item readout (`story/icons.js`, `itemIcon`). Items with no art (the issue field kit) use a category pixel icon: food, drink, equipment, other. Unknown ids log one `[icons]` warning and fall back, never break the screen.
- **Pickup feed** (`#h-pick`, left edge, clear of prompt, message, objective and marker): icon, name, kind and quantity. Identical pickups merge into one row (`×2`), at most three rows, each fades after ~3.4 s. Plain fade in reduced-effects mode. Replaces the name-only "Packed: …" line. Food and drink pickups use the existing `rustle` / `splash` sounds, quietly.
- **Bag**: icon slots with quantity and quick-item mark, kind tabs (only kinds actually held), detail card with a larger icon and what the item restores (from its own food/water values), empty-bag state.
- **Settings** (`O`): tabs Saves / Audio / Display / Controls. Audio: master volume slider (live) and mute. Display: fullscreen (hidden where the browser cannot), render sharpness 1× / 1.5× / 2× (live), text size, HUD size, reduced screen effects, reset. Controls: reference built from the same list as the help panel (`story/controls.js`).
- `story/items.js`: kinds, effect text, art ids and the pickup feed. Pure, covered by node tests.

### Changed
- Volume, mute, sizes, reduced effects and render sharpness are now device preferences (`localStorage` key `drifter.settings`), applied at startup and over any loaded save. Starting a new game or loading an old slot no longer resets them. They are still copied into saves.
- `M` now goes through the same setting as the Settings screen.
- Old saves without the new settings load with defaults; bag stacks are clamped to valid quantities; an item with no definition shows its id instead of throwing.

### Fixed
- "Leave behind" asked for confirmation only once per item: after the first removal the next press removed another unit with no prompt. It now asks every time.
- Changing the quick item did not trigger an autosave.

### Not done / limits
- No separate music, ambience or effects volumes: there is no music, and wind, river, rain, hum and effects share one master gain.
- No key rebinding: keys are read by code in `main.js`. The Controls tab is an accurate reference.
- No shadow or particle quality options: no such quality tiers exist in the renderer.
- Six prop sprites (battery pack, fire extinguisher, first aid kit, flashlight, handheld radio, medicine bottle) have art but nothing in the game collects them yet. They are registered for icons so they work the moment they are added.
- Not run in a real browser here (no browser available): see the verification notes in the hand-off.

---
## [2026-12-02c] — Minimal HUD, boundary audit (branch `chart-port`)

### Changed
- HUD restyled (`src/station/story/hud.css`): no panel backgrounds; radio ID top-left, compass strip top-centre with waypoint diamond, text-only objective top-right, weather and time bottom-left (real data), fading location name bottom-centre, 44px icon buttons bottom-right with key hints on hover/focus only, text-only contextual prompt. Fades 150-300 ms; HUD dims after 7 s idle. Mobile and short-height layouts have their own rules.
- Debug: `__W.bounds(map)`.

### Boundary audit (no code change needed)
Walked to all 4 sides and corners of Station, Forest, City, Overlook and Meadow in clear weather (City also at night): no black void or hard rectangular edge seen; each ends in canopy, tree line, sea/horizon or sky with haze.

### Not verified
Rain/storm/zoom variants of every edge, frame time on real hardware, a physical phone, audio.

---
## [2026-12-02b] — Fence flicker (branch `chart-port`)

### Changed
- Relay station fences: alpha cut-off lowered (.4 to .15) so thin steel posts stop dropping out and returning as you move; the beacon's red tint on nearby sprites now eases in and out instead of switching.
- Checked, no change needed: HUD at 390×844, 844×390 and 640×320 (emulated): objective box, status text, buttons and prompt do not overlap or clip.

### Verified / not verified
In a still capture the posts did not change between frames, and the fence flicker is not caused by the weather or sway changes (a build without them behaves the same). The remaining cause I could see is thin-post shimmer while moving; the lower cut-off looked steadier in a short moving capture, but I could not see the original symptom on a real display, so treat this as a likely fix, not a confirmed one.

---
## [2026-12-02] — Part 3: prompt, path, map lists (branch `chart-port`)

### Fixed
- The interaction prompt moves above the Drifter's head (or below his feet) when its usual spot would cover him, and goes back when there is room. Checked in an emulated 844×390 phone-landscape viewport only.
- Wet Overlook path: dirt keeps its warm colour and a little light in rain, and damp ground greys out less. This applies to every ground using the wet effect, mostly visible on the path.
- Moon road on the water and the moon halos fade with cloud cover, not just rain.
- Cloudy is a bit darker and cloudier so it reads differently from Clear.
- Meadow grass flattens a little more around the Drifter.

### Changed
- Each map now owns its sprites, lights and colliders (`swapWorld` in `main.js`, legacy/docs/PLAN.md Task 1). Leaving a map stashes them; revisiting restores them. Station and Meadow work no longer scans the forest's and city's thousands of entries. `tools/check_worlds.py` checks the counts.
- `__W.perf()` also reports lights, solids and circles.

### Not done
Terrain transitions, ambient audio, shadows, HUD layout audit, performance measurements on real hardware, README changes (nothing in setup or controls changed).

---
## [2026-12-02] — Weather-driven sky and weather saves (branch `chart-port`)

### Fixed
- The night sky could stay clear while it rained. Sky clouds, moon, stars and haze now follow one `cloud` value from the weather controller (Meadow, Overlook, city seafront).

### Added
- Separate `overcast` state (`cloudy` is now labelled CLOUDY). Each state has a cloud level (clear .1, cloudy .5, overcast .97, mist .55, drizzle .8, rain .92, storm 1).
- Weather is saved with the game (state, time left, wetness) and restored on load, ignoring a `?weather=` override. Saves without weather keep random weather.

### Not done yet
Drifter visibility and prompt placement, Overlook path when wet, per-map sprite/collider ownership (legacy/docs/PLAN.md Task 1), terrain transitions, new ambient sounds, shadows, HUD layout, performance work. Cloud strength in transitions is only checked in a slow software renderer.

---
## [2026-12-01] — World refinement, first pass: one weather on every map (branch `chart-port`)

### Fixed
- Rain and ground splashes disappeared in the Meadow, on the Overlook, on the rope and at the city seafront. Rain was switched off for every low perspective camera while the HUD and sound still reported it. The same weather system now draws it for both cameras.
- The station's drifting mist puffs and moonbeams no longer appear in the low perspective shots, where they showed as hazy sheets across the foreground.
- Touch devices are no longer told to click or press keys at the title, intro, interaction prompt, companion hints and detection warning.

### Changed
- Meadow and Overlook ground darkens when wet; water pools in low places and ripples while it rains. Foliage there takes the weather's light, while the distant town and woods keep theirs.
- Overlook foliage sways with the wind. Mist in both maps follows the weather, and Meadow haze closes in a little.
- Foliage on the station and Silvan maps sways gently (`src/station/wind.js`).
- Rain falls lighter under the Silvan canopy. Rain and wind sound shift between street, meadow, forest and cliff. Insects go quiet in rain and indoors.
- On every low shot the drifter uses the same material, dimming slightly with the weather. More meadow grass lies flat between the drifter and the camera.

---
## [2026-12-01] — Guided opening, progressive unlocks, pixel HUD and paper Logbook (branch `feat/story-act1`)

### Added
- A current-step objective card from the moment of the drop, with a marker that leads through doors, stairs and roads.
- Tools unlock as the story reaches them: compass, Logbook, bag, chart, sneak and scout.
- Questions appear in the Logbook only once something raises them; the other three stay hidden in act one.
- The Logbook is a tattered paper journal with pictures drawn in code (`story/art.js`). Painted files can replace them through `FILES`, from `assets/game/journal/`.

### Changed
- Slimmer pixel HUD (Silkscreen and Pixelify Sans, self-hosted under the OFL) replacing the bottom button bar.
- Work areas must be examined to count as searched; walking onto a floor no longer does it.
- Terminal and field report screens show less at once.

### Fixed
- Sneaking had no effect on walking speed, and the world did not treat story screens as open.

---
## [2026-11-30] — Act one: the story (branch `feat/story-act1`)

### Added
- Helicopter arrival (placeholder art), the objective chain OP-00 to OP-12 and four optional objectives.
- Logbook with source, time, location and status on records, five mystery pages and cited hypotheses.
- Field bag, station terminal, field reports with queued transmission, read-only operator forum and archive.
- 3D field chart with a station-sheet layer, a field-notes layer and pins.
- One companion per expedition, Bimo's scouting (F) and Shu's scent warning.
- First disguised-Infected encounter in the ??? city, sneaking (C) and defence (Space). Placeholder figure art.
- Autosave with a backup and three manual slots at the station terminal.
- Huge boulders at both road ends.

### Changed
- Supplies go into the bag; food and water meters moved from the HUD to the bag screen.
- The discovery counter is replaced by the current objective.
- Leaving the base needs a chosen companion and a checked station map.
- The ??? city is not listed in the compass until something is known about it.

---
## [2026-11-30] — Steadier movement and local play

### Changed
- Three.js now loads from `lib/three.min.js`, so the game can run from a local server (`npx serve .`).
- Walking and running frames follow the distance actually travelled.
- Collision is resolved twice per step and velocity comes from real movement, so pushing straight into a wall no longer plays the walk animation.
- Shu and Bimo load one after the other.
- The HUD is rewritten only when its text changes, and city sprites are skipped on other maps.
- A non-essential image that fails to load is retried once, then replaced by a blank instead of stopping startup. Player and ground images are still required.

## [2026-11-30] — City streets and interiors

### Changed
- City street lamps stand upright and face their roads.
- East-side city frontages meet the pavement.

### Fixed
- Wall art, desks and other interior props sit closer to the isometric camera angle.
- Wall panels no longer cut through the boards, maps and other items hung on them.
- Interior walls in the shed, booth, depot, pump room, watchtower and relay tower floors now meet at one height.

## [2026-11-29] — The meadow

### Added
- The Meadow, a new open grassland between WNCORE Station and the Silvan trail, seen from behind the drifter (`src/station/field.js`). The station trail now leads south across it into Silvan.
- On the rope, an extra treeline fills the skyline above the cliff lip.

### Changed
- Climbing back up from the city starts you at the foot of the rope.

## [2026-11-29] — Rope poses, cliff edge and rooftop birds

### Added
- The drifter uses climbing and sliding poses on the overlook rope.
- A ragged rock rim with boulders, overgrowth and roots along the cliff lip.
- Birds perch on station roofs.

### Changed
- Station tree and bush colliders are sized from their art.

## [2026-11-29] — The overlook

### Fixed
- The drifter no longer looks faded and see-through on the overlook.
- The two box lamp posts at the trailhead and the "???" sign now use the street lamp art.

### Added
- The unmarked road now ends on a cliff above the forest, with the "???" city lit in the distance under the night sky.
- Hold Shift while climbing down to slide faster; the rope and drifter swing, then settle.
- A rope down the rock face: press E to take hold, then S to climb down into the city or W to climb back up. On touch, drag down or up.
- Moonlit sea with a shimmering reflection, layered mountain ranges, islands with a turning lamp, pine slopes, drifting mist, city smoke, birds and fireflies.
- Dense tree crowns below the lip, forest closing in on both sides of the ledge, thick undergrowth and boughs hanging overhead.

## [2026-11-29] — Cleaner front screen

### Changed
- Removed the control instructions from the title screen and the in-game HUD.
- Added an animated "?" button (bottom right, or press H) that opens a How to Play panel with keyboard or touch controls.

## [2026-11-28] — Companions at the base

### Changed
- Shu and Bimo now start at WNCORE Station and stay there until recruited.
- Click or tap a companion for its menu: Pet, Come with me, or Stay at the base. The walk-up pet prompts are gone, so they no longer cover other prompts.

## [2026-11-28] — Shoreline

### Changed
- The camera no longer swings round to the sea: it dips to black and cuts, so the building art is never seen against rotated streets.
- The sea now fades into the sand over an uneven waterline with moving wash, foam, damp sand and a tide line of shells and pebbles.
- Dune grass and drifted sand break up the edge between the promenade and the beach.

## [2026-11-28] — The ??? city, ten times over, and the sea

### Added
- The ??? city grows from 92 x 104 to 300 x 323 walkable units (about ten times the area): 32 new blocks of homes, shop rows, tall blocks, industry, collapsed streets, a park, vehicle yards and a seafront market round the original core (`src/station/city_expand.js`).
- A southern shore: promenade, beach and a pier.
- An ocean and night sky with moon, stars, drifting cloud and surf (`src/station/city_sea.js`). Near the water the camera comes round to face south and shows the horizon.
- Three examine points: the seawall, the shoreline and the pier end.

### Changed
- The city ground is painted in chunks as you approach, and city sprites only test the lights that can reach them.
- The old sealed road ends and the backdrop round the core are gone; the ruined backdrop now rings the larger city.
- Rain streaks are hidden while the camera faces the sea (they are built for the isometric angle).

---
## [2026-11-28] — Shu, the companion

### Added
- **Shu**, a black-and-white tuxedo cat, now follows the Drifter through the station, Silvan, the ??? city and every interior (`assets/companion/companion.js`, `assets/companion/companion_assets.js`).
- She uses the 8-direction walk and run cycles, sitting poses, grooming, stretching, crouch-and-pounce, sleeping, and startled animation rows.
- She runs when the player runs or when she falls behind, sidesteps scenery, and rejoins the player after map or interior changes.
- The full 359-file pack is extracted under `assets/companion/SHU_BIMO_sprite_pack/`, preserving both `shu/` and `bimo/`, previous atlases, previews, manifests, and README. Shu loads loose PNG frames directly; no runtime ZIP download or JSZip CDN is needed.

---


## [2026-11-28] — Station fences

### Added
- One chain-link perimeter round the whole WNCORE station, every building included. The checkpoint is the only way in.
- Fences along both verges of the checkpoint approach road, each fitted to the angle of the road (`src/station/fences.js`).

### Fixed
- The ??? city's gate-bar fence no longer repeats a stray second post in every piece.

---

## [2026-11-27] — The ??? city

### Fixed
- Fences and buildings now sit square to the streets. The art is drawn at about 24 degrees and the streets run at 30, so each sprite is corrected when the city loads (`city_catalog.py` measures the correction).
- Fences join post to post, turn corners, and are mirrored to follow either street direction.
- Buildings share frontages along their streets, turn their fronts to them, and stand on paved slabs.
- Removed the six building-library sprites from the city: they are drawn at about 10 degrees and cannot be corrected without badly distorting them.

### Added
- **Section 03, "???"**: a city with no name, built from the POI sprite library, the station's foliage, rocks and terrain tiles, and the supply props. Built the first time you visit.
- An unmarked road south of the east end of the station road, with a repainted "???" sign and a violet lamp.
- Ten examine points, six supplies, street lamps that dim as you approach, lit windows, birds, moths and eyes, and a second mast that blinks half a beat late.
- City landmarks in the field compass; the discovery total now counts the city's notes.
- **Art retouching** (`city_shade.js`): shadow patches over gibberish lettering and malformed geometry, hardened sprite outlines, loose specks removed, and flickering lights near the worst spots. Source PNGs are unchanged.

### Changed
- Cleared thirteen plants from the station's south-east corner to open the road.

---

## [2026-11-26] — World, grass, checkpoint & deployment

### Added
- **City asset pipeline groundwork**
  - Added `city_sizes.json` with real-world dimension references for buildings, vehicles, and props.
  - Added `process_city_assets.py` to key flat magenta backgrounds, trim transparent margins, normalize sprites against the isometric camera scale, and write an asset manifest with pivot and source-size information.
  - Added warnings for missing building / vehicle facings, unrecognized names, upscaled source art, and proportion mismatches.
  - The processor is groundwork for the city pipeline; its output is not yet wired into the live game renderer.
- **Wind-animated grassland**
  - Added four grass species as instanced meshes, forming a meadow south of the station road with scattered tufts elsewhere.
  - Added player-proximity flattening so grass does not obscure the character.
  - Added per-instance animation phase, speed, and horizontal flipping.

### Changed
- **Grass motion:** slowed the four-frame animation to a more relaxed pace and added layered gust-driven sway across the field.
- **Checkpoint scale and placement:** reduced the checkpoint art scale, adjusted its colliders and lighting, and repositioned it so the apron meets the main road.
- **Checkpoint rendering:** separated the barrier-arm masks from the raised / lowered gate renders to prevent stray arm pixels from appearing in the ground layer.

### Fixed
- **Checkpoint booth prop placement:** tucked the stool closer to the guard desk, reduced and lowered the wall-mounted telephone shelf and key cabinet, moved the heater inward, and resized the barrier control for better doorway clearance.
- **Interior generator:** added per-prop scale multipliers so these booth refinements remain intact when the layout is regenerated.
- **Site entry point:** moved the playable page to the repository root at `/`; the former `/src/station` paths now redirect to the root.

## [2026-11-25] — Checkpoint and building interiors

### Added
- **Interactive checkpoint scene**
  - Added a dedicated checkpoint module built from the raised and lowered gate artwork.
  - Split the scene into ground apron, upright booth / posts / sign, and barrier-arm layers.
  - Added gate state handling and checkpoint interaction points.
- **Additional walk-in interiors**
  - Added interior layouts for the utility shed, maintenance depot, water tower, watchtower, checkpoint booth, and collapsed building.
  - Added individual room sprites, props, lighting, interaction points, and collision data.
  - Added lazy room construction and texture preloading for the additional interiors.
- **HUB asset collections**
  - Added the remaining Drifter building and interior asset files under `assets/HUB`, including individual transparent sprites, reference atlases, and manifests.

### Fixed
- **Checkpoint booth placement (second pass):** raised the telephone shelf and key cabinet, restored their original scale, tucked the heater closer to the left wall, moved the stool clear of the desk, and shifted the barrier control left while restoring its height.
- **Repository documentation:** replaced the placeholder README with project information and removed the unused tower-interior drop-in archive.

## [2026-11-24] — Field build foundation

### Added
- **Silvan forest region**
  - Added a separate, lazily loaded forest section behind a loading screen.
  - Built a long river with animated shader flow and foam, three wooden bridges, a connecting trail, and eight examinable landmarks.
  - Added lanterns, sunlight shafts, and river ambience.
  - Added a forest trailhead south of the station road and a return point at the cairn.
- **Relay tower interiors**
  - Added three cutaway rooms — Control, Equipment, and Briefing — using the isometric sprite kit.
  - Moved room placements, collision, glows, and interaction points into dedicated layout data.
- **Supplies and vitals**
  - Added ten one-use food and drink supplies to the relay tower rooms.
  - Added FOOD and WATER meters that drain over time and warn when low.
- **Mobile camera support**
  - Added portrait-screen camera zoom so the player remains readable.

### Changed
- **Visual grading:** adjusted the player sprite so it no longer receives the scene fog tint, using a neutral base colour and warm-neutral emissive lighting while retaining the intended night atmosphere.
- **Repository / hosting:** established the Vercel static-site deployment and added deployment ignore rules for ZIP archives, Git metadata, and legacy deployment material.

### Known limitations
- Low FOOD / WATER levels currently display warnings but do not yet cause gameplay penalties.
- Medical items, battery, flashlight, handheld radio, and extinguisher are not yet implemented as usable supplies.
- The Silvan section does not yet contain its own supply pickups.

---

## Version notes

This repository is an actively developed field build. Features and locations may change as the Cygnus Signal Series expands.
