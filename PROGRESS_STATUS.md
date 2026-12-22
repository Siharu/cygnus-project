# Current handoff — experiment/area

## Experimental renderer migration to locally vendored Three.js r187

This checkpoint is for experimentation only; never transfer changes to main or feature/env-bundle. The active browser entry now loads the matching r187 WebGL runtime and glTF loader from `lib/three-r187/`, with a pinned import map and no runtime engine CDN. WebGL2 is required. The numerical RGB and artistic light falloff are intentionally retained while testing the engine change. See [migration notes](docs/EXPERIMENT_THREE_R187.md). Chapter 1 gameplay, story cues, and save format are unchanged.

## Historical feature/env-bundle handoff

## Local Chapter 1 review after 79ec9e1

Live WNCORE follow-ups, room markers, Bimo’s trail and companion care are under review. See [the chapter guide](docs/CHAPTER_ONE_PROGRESSION.md). No save format bump. Keep Chapter 1.1 in planning.

All 427 tests passed with `node --test --test-concurrency=1 tests/*.test.mjs`. Chromium checks covered the receiver on desktop and a narrow viewport, interruptions, and both care sequences using E after entering through New Game. Those checks used staged progress and accelerated time. The full fresh run, physical touch input, reduced-motion framing and long-session timing still need review. Earlier counts below describe earlier builds.

## Ver. 0.0.1 • Chapter 1

The first meetings use `story/animal_lines.js` and the field dialogue in `main.js`. Test the shed, maintenance with Bimo present, then the cat alone. Escape before putting her down should leave the introduction available. Her photograph and Logbook entry follow the collar reading.

Solo scouting uses station trailheads and a simulated trip beyond them. The stored leg and recall state live in `bimoExp`. Test a mid-trip reload, an early F recall, a full bag and a return while Drifter is inside. Supplies are delivered outside at the station. F scouting with a follower is a separate local search.

The default sprite renderer applies garment masks in `drifter_wind.js` and caps arm reach in `drifter_poses.js`. Check the eight facings during a storm. For water, compare the relay wall contact line and the mast at midday and dusk. The shared sky calculation approximates clouds without an additional scene capture.

Retired one-time setup files are in [legacy](legacy/README.md). Historical reviews below describe their own builds.

The build number lives in `index.html` at `#build-version`. Bump it for a distributed build independently of chapter numbering and save format. Chapter 1.1 remains in planning.

All 419 tests passed with `node --test --test-concurrency=1 tests/*.test.mjs`. Staged Chromium checks covered the meadow round trip, collar reveal and wet station. The automated route used accelerated simulation and seeded story flags. Still needed before the next chapter are a continuous fresh run, a long-session performance check and a physical touch-device pass.

## Earlier work through 989ce01

- Chapter 1 now spaces out the animal introductions, tracks the moving stranger and directs the escape through the trees to the rope. Run `node --test tests/chapter_pacing.test.mjs` for the two search orders, save checkpoints, city cues and sprint limits.

- Added a [Blender location library](docs/LOCATION_LIBRARY.md) and a rotating preview for four future sites. The rooms remain outside the story route.
- Replaced the field kit icon and detail view. Added four city provisions, supply counts and a shortcut once the logbook unlocks.
- The unkillable Ghuul crosses the north avenue junction and temporarily cuts nearby street lamps and the field lamp. Calm mode or disabled glitch effects suppress the sprite distortion. The existing pursuit and close-range disappearance rules still apply.

Gameplay commit **5148b92** includes the [Chapter 1 route and progression](docs/CHAPTER_ONE_PROGRESSION.md), [compact HUD](docs/HUD_NOTES.md), helicopter arrival and overlook changes. See the [changelog](CHANGELOG.md) for earlier releases.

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
- [Earlier field checkpoints and capture commands](docs/archive/FIELD_CHECKPOINTS.md)
- [Original acceptance criteria](docs/archive/MASTER_BUNDLE.md)
