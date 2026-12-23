# Chapter 1 assignments and tracking

Drifter 010's **original commission is the island survey** for the Logbook
Drifters: observe geography, routes, hazards and present-day conditions to
determine whether survivors could be relocated safely. No relocation is
committed and Chapter 1 does not establish the island's suitability.

The four WNCORE technicians were expected to hand him over into the field.
Their absence interrupts the commission with a station search. The relay
diagnostic request, local channel investigation and regional report are separate
duties or stages. Completing a search/report describes the work performed,
not the resolution of a mystery.

## Player-visible behavior

- The assignments index is available from Chapter 1 arrival independently of
  the existing later field-record unlock (OP-04).
- The “Follow the story” tracking entry follows the chronological quest guide.
  The original commission remains active after Chapter 1. Its independent
  marker becomes selectable only once there is a meaningful, known survey
  destination: the mapped south trail or the previously observed vista. When
  there is no specific accessible field target it is status-only.
- Optional station records, the known cottage and mapped route barriers can be
  selected as their knowledge/access is earned. Their actual world target
  replaces the normal guide marker, not the mandatory quest gates.
- The ordinary chronological lead has one tracking choice; other active
  story-dependent assignment rows describe their own status and next action
  without pretending to offer an independent marker.
- Prior stages remain as concise historical summaries with verified observations. Completion is derived
  from existing chapter flags; the game never marks a mystery as solved simply
  because a report was filed.
- The island's apparent scale discrepancy appears only after the actual vista
  observation, not mere entry into Deepwood. The selected lead points back to
  the known vista, and remains a question rather than an explanation.
- Save data stores only the chosen assignment ID in `flags.assignmentFocus`.
  An unknown/retired/completed ID effectively tracks the current mandatory
  step; old saves without the flag behave normally. Pursuit and the required
  return to HQ and local-channel contact/tracing temporarily prioritize the mandatory route. No assignment
  selection can unlock travel, file reports, advance time or grant progress.

## Code boundary

`guide.js` provides `currentGuide(S,where)` for canonical progression/save
labels, `assignmentEntries(S,where)` for the Logbook, `selectAssignment(S,id,where)`
for explicit tracking selection, and `guide(S,where)` for the visible tracked
marker. The assignment model derives display state from real flags and notes
in `assignments.js`. It does not invent another quest-completion state machine.

Focused automated coverage: `node --test tests/assignment_tracking.test.mjs tests/chapter_guide.test.mjs`.

## Playtest corrections — ridge access and companionship

- At the first overlook, 010 recognizes the unlisted city and its visible
  power. A stellar blackout does not imply powered lights that cannot be seen.
- Examining the cliff starts an equipment search. If he did not inspect the
  coil earlier, 010 only knows to check the station. The utility shed contains
  a physical climbing rope; collecting and tying it to the cliff anchor are
  distinct steps. Climbing is unavailable until tied. Quest access is not
  dependent on a free survival-bag slot. Older city saves retain their route.
- A city visit takes priority over incomplete legacy station flags, and the
  stranger is not targeted until actually sighted. Escape and mandatory
  reporting still take priority over optional assignments.
- After discovering both Bimo and Shu, 010 briefly reminds himself to feed
  them. Each has a separate, finite initial reserved ration; feeding does not
  use Drifter's own food or force a story detour. The optional assignment
  tracks the next available companion. The post-city care beat remains.
- The journal overview shows short summaries and immediate next actions; the
  full evidence and transmission records remain available in their tabs.

The original briefing and assignment index are shortened to skimmable
summaries. The first journal and chart openings teach tracking, pins, pan,
zoom and the difference between a mapped location and a tracked objective.
Later openings keep the chart guide available but collapsed. The atmospheric overhead map shows the known terrain and environment.
Locations remain approximate beyond the verified field observations; unrevealed
ground is not an island boundary.

### Atmospheric overhead map and accessibility

The author's latest visual direction is an environmental overhead map, not
aged paper. Native game ground, roofs, canopy artwork and placement data create
a textured aerial view with local lighting and atmospheric haze. Blank/unrevealed
map areas are unsurveyed, not the island edge. No new generated image art is
used and the map remains data-driven.

Display settings start with readability and accessibility. World zoom
(100–150%) magnifies the isometric world and tracks the Drifter more closely;
it does not scale the HUD, text, the separate chart zoom, or perspective and
authored cinematic camera shots. The default remains 100%. The value persists
with device preferences and saves. Keyboard settings traversal, slider preview,
and focus restoration work without the Logbook shortcut consuming Tab.
