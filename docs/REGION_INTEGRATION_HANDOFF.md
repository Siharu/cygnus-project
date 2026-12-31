# Region integration candidate (2026-12-31)

This is a review branch based on Codex's experiment/area tip
`cb83de649cfd2fbfa4194f90be6055d6b67711aa` plus the audited
experiment/overgrown-village patch at `1786fa90b0b4c4746be7b511656c11a53a37c913`.
Neither upstream branch is changed.

| Area | Section ID | World origin | Entry |
|---|---:|---:|---|
| Overgrown Village | 10 | (9000,9000) | Wet Road north lane |
| Low Water | 12 | (11000,11000) | Embankment slipway, following city report |
| Listening Field | 13 | (12000,12000) | Low Water cable path |

11 is retired to avoid accidentally interpreting old experimental saves.
The optional secret encounter remains 9. Codex's creature rig/audio binaries
are unchanged. Listening Field's final arena stays closed in Chapter 1
(`FINAL_AREA_OPEN=false`); no boss or story unlock was added.

Map environment definitions, travel and return points, camera routing,
combat selection, sky/audio selection, journal/chart, developer catalog,
and checkpoint restore have been made consistent with the new slots.
Also retain Gemini's audited placement fixes and correct the Silvan foliage
hide flag, milk carton pickup focus (preserving old collected key),
and village logbook/field chart recording.

## Save compatibility
The two old v4 branches both used map 10 and origin 9000: an old outdoor
checkpoint with no survey evidence cannot reliably identify its original
area. The migration uses recorded old Low Water survey bounds or the known
village interior ID. Old map 11 is unambiguously the Listening Field.
Coordinates and survey bounds for identified old tide maps shift by +2000
on both axes. Truly ambiguous old outdoor checkpoints return to a safe
station position with their existing progress and an explicit notice.
New saves are v5 so older builds cannot misinterpret Village as Low Water.
Before playing this branch, export or duplicate v4 saves and use a separate
test origin; rolling back to the old build will not read v5 saves.

This integration contains the audited original Gemini village; the separate
unapproved V15 expanded flower-meadow art/lighting candidate is not included.
Do not conflate the two. Before deployment, rebase on any later Codex work,
verify the full browser route and real hardware/mobile performance, and retain
the original branches and pre-integration saves.
