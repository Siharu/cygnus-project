# A Different Sky — experimental playtest update

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

**Experimental only. Never apply to main or feature/env-bundle.** Baseline: `experiment/area` at `acd150bdf65b240dd0b18fa327642d0f12f55a83`. The cumulative overlay includes the local Deepwood work, native fruit/wildlife/lighting, and the Chapter 1 call-and-return revision; it does not require applying the earlier incremental archive series first.

## Install and play locally

1. Work in a separate copy of the experimental branch. Verify its baseline and keep a backup of any existing uncommitted personal work.
2. Extract **both** update ZIPs into that worktree's repository root. Their relative paths are intentionally complementary; no files are deleted. This is not a merge or a push to a shared branch.
3. Start the local game using the existing `PlayOffline.bat` on Windows, or run `python -m http.server 8080` from the repo root and open `http://localhost:8080`.
4. For pacing review, use a fresh save slot; keep older saves for compatibility/replay testing.

## Author's Chapter 1 playthrough checklist

- Initial station investigation: does the shorter WNCORE handover still convey the missing shift clearly and let HQ sound honestly surprised?
- Overlook: try returning and sending only a skyline sighting. HQ should treat it as distant, unconfirmed evidence, then remember that earlier report when Drifter later returns from the city itself.
- Optional Deepwood revisit before the city: Drifter may acknowledge the Pacific island and skyline when actually seen, but must not anticipate the later operator transmissions, Husks or HQ findings.
- Return from the city: after finishing the report, check on Bimo or Shu if desired, or simply spend about 22 active, free seconds at the station. No mandatory crowbar, feeding or checklist is needed for Erina's local signal.
- Erina: read the reply and close the call. Preserve the quiet one-time “Huh…” and the 4.2-second camera/audio beat; then trace the receiver and equipment-room evidence. Do not expose the answer to the mystery.
- Open the Logbook's central mystery after reading the HQ and Erina messages. The related evidence should now be present; unread transmissions must not prematurely become theory citations.
- Deepwood: the dedicated apple trees now have low spreading limbs and distinct native foliage parts; each apple still gives one resource. Check wildlife illumination in daylight, canopy shade and moonlight; the forest remains explorable without extra narrative gates.

The implementation and independent writer review preserve the author's established canon. The new optional exploration, call ordering, save/resume and evidence state are covered by automated tests. A normal-speed uninterrupted human playthrough is still the pacing acceptance test.
