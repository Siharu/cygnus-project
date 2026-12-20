# Current handoff — feature/env-bundle

Gameplay commit **5148b92** includes the [Chapter 1 route and progression](docs/CHAPTER_ONE_PROGRESSION.md), [compact HUD](docs/HUD_NOTES.md), helicopter arrival and overlook changes. See the [changelog](CHANGELOG.md) for earlier releases.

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
