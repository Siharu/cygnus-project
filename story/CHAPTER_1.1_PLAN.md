# Chapter 1.1 — Still Waiting

**Draft for author review · Spoilers throughout · Target playtime 45–60 minutes plus optional exploration**

The Drifter makes a home at the relay station. By morning, someone has set a place for him. By the end, he can see who’s waiting.

## Start here if you’re picking this up

- **Last checkpoint** — `feature/env-bundle` at `4f01aeb` before this document. Only planning was requested. No 1.1 scenes have been implemented or approved. The title, clues, dialogue and ending are proposals.
- **Next conversation** — Read the author's edits here first. Start with the open questions below. If asked to build, check the current branch and existing systems, then start with the first playable sequence in 1.1A. Keep later reveals editable.
- **Read in order** — [Repository guidance](../AGENTS.md), [current handoff](../PROGRESS_STATUS.md), [Chapter 1 route and tests](../docs/CHAPTER_ONE_PROGRESSION.md), then [chapter logic](../src/station/story/chapter.js), [messages](../src/station/story/content.js) and [interactions](../src/station/story/game.js). Recheck these against HEAD if the baseline has moved.

## Where the playable story ends

Four operators vanished from a supposedly deserted island. The Drifter found two warm mugs, met Bimo and Shu, discovered a powered city, fled a Husk pursuit and reported to WNCORE. He recovered a crowbar and cared for both animals. Erina, operator 44367, says the team is still waiting for him.

The receiver repeats the two knocks he used at the cottage. Four operators signed in at the same second. Nobody signed out. Erina’s transmission appears to come from an empty desk. The Drifter leaves the headset on her chair so he can listen from the doorway.

**Entry check** — At the baseline, use `traceStep(state) === 'complete'`. The earlier `chapterOne` flag alone fires too soon. The final evidence records are `local-carrier` and `local-signin`. The latter sets `signalTraced`. Preserve the existing ending for players still investigating. A completed save currently has no next waypoint.

## Proposed playable sequence

### 1.1A — The first night

**Objective — Settle in at the cottage.** Let the player choose either bedroom, put together a meal, settle Bimo and Shu, secure the entrances and check the generator and server racks. Acknowledge care already given. Keep chores optional where possible.

Give the player time to learn how the cottage sounds at rest. Then Bimo wakes and faces the door. Shu slips under a bed. Two knocks, this time on wood.

| Player response | What they learn |
| --- | --- |
| Look through the window | The porch is empty. Wet marks catch the light. |
| Open the door | Nobody is there. Wet footprints lead to the threshold, even in dry weather. |
| Stay inside | The sound stops. Leave the tracks available for inspection at dawn. |

All three choices reach morning. Let weather change how suspicious the tracks seem. Give the knocks a subtitle and visible animal reactions. If either companion is away, use the door sound and movement alone.

### 1.1B — The fifth breakfast

Morning light reaches the cottage table. There are **five mugs**. One is warm. Make the change visible in the room before offering an inspect prompt. No yellow marker over the table.

> **Drifter:** …I didn’t put that there.<br>
> **Drifter:** Bimo?<br>
> **Drifter:** Yeah. Didn’t think so.

Only record the mugs in the logbook if inspected. Keep the investigation available to players who walk straight past them.

**Objective — Reconstruct the missing shift.** Give each operator a distinct voice through handwriting, messages and personal effects. Let discoveries open specific questions on the computer or radio. Keep the forum on the computer.

| Place | Proposed evidence | Question it raises |
| --- | --- | --- |
| Cottage | Unfinished personal letter | Who expected to leave? |
| Maintenance building | Unauthorized equipment request | Who signed for it? |
| Ranger tower | Sketch of the city | How long had the crew known? |
| Water tower | Abandoned binoculars | What were they watching? |
| Server room | Unexplained local connection | Where does the link terminate? |
| Utility shed | Missing climbing equipment | Did someone descend before us? |

Suggested route forward — either the sketch or the network record points toward the substation. The other clues add context and dialogue. Decide the exact evidence requirement before scripting.

### 1.1C — The forest crossing

**Objective — Find a way back down.** Account for the rope pulled up during the escape. Let the player deliberately prepare the descent and retain a way home.

Build a readable route past an old military checkpoint, a collapsed bridge and a creek with a waterfall. A hidden maintenance trail could pass weather instruments, an overgrown supply truck and an emergency shelter. Use moss, roots, fallen trunks and changes in water sound to guide movement.

In daylight the creek offers a quiet rest. At night Bimo occasionally stops to watch the trees. Leave the player enough silence to wonder what he heard. Keep a route usable without him.

### 1.1D — Back to the city

**Objective — Find evidence the operators entered the city.** The player returns by choice. Refrigerators hum, traffic lights cycle and laundry hangs outside an apartment. Nobody answers.

Prioritize one furnished interior and the electrical substation. Candidate side locations include a convenience store, pharmacy, apartment lobby, restaurant and police outpost. Give each a trace of a specific routine.

Stage one isolated indoor Husk. Telegraph it through sound before the player commits. Support sneaking, throwing a distraction, blocking a door, fighting with the crowbar or retreating. Keep an exit accessible. A kill should never be required. Award proficiency only for real actions under the existing progression rules.

### 1.1E — Still waiting

At the substation, the player selects a surveillance feed labelled **Relay Station**. The cottage lights are on. Four people sit around the table. Bimo sleeps at their feet.

If Bimo came along, hold the shot long enough for the player to see him beside the Drifter too. If he stayed home, let the four seated figures and the clock carry the scene. The timestamp matches the current game time. A message arrives.

> **Erina · 44367**<br>
> 010?<br>
> How much longer are you going to take?<br>
> Your coffee’s getting cold.

End here. Leave the feed’s authenticity, the operators’ fate and WNCORE’s knowledge unresolved.

## Systems and presentation

Audit what already works before scheduling changes. Extend the existing save, companion, weather, logbook and proficiency systems.

| Priority | Work | Player-facing result |
| --- | --- | --- |
| First | Sleep, fatigue, room choice, station power and persistent objects | A night passes, lights respond to local outages and the chosen room stays theirs. |
| First | Companion resting, investigation and shelter navigation | Animals react independently and can recover from blocked paths. |
| First | Evidence-dependent dialogue and logbook entries | Players can follow different leads without receiving knowledge they missed. |
| Before the city | Husk hearing, awareness, distractions and escape routes | One enemy supports several approaches. |
| Later if scope allows | Simple meals, wet clothing, minor injuries, temporary barricades and trust | Show consequences through behavior, animation and sound. Keep the HUD quiet. |

Keep the gritty pixel art. Add practical lamps, moving shadows, light through doorways, rain dripping after storms, distant machinery and electrical buzz. Prioritize sitting, sleeping, inspecting and crowbar poses. Track helicopter cockpit geometry, glass and mechanical detail as separate opening polish.

The Drifter has three months of field experience. He can defend himself and recognizes some Husks. Keep his history implicit. Avoid weapon upgrades, skill spending, sprawling crafting menus, endless fights and combat commands for the animals.

## Author decisions still open

1. Keep the fifth mug and duplicate Bimo, or save one reveal for later? How strange should the story feel this early?
2. Who are the other three operators? Which one knew about the city first?
3. Which clues unlock the descent? How does the Drifter secure the rope again?
4. Can the player stay awake all night or leave the station early? What carries the story forward in those cases?
5. Should the surveillance message end the chapter immediately or leave time to return home?

## Implementation handoff

**First playable sequence once approved** — Load a completed Chapter 1 save, choose a bed, hear the knocks, respond, reach morning and inspect the table. Build this end to end before expanding the forest. Save the chosen room, night phase, response and discovered evidence separately. Never infer an inspected clue from elapsed time.

- [ ] **A** Verify fresh completion and older saves, both rooms, absent companions, dry and rainy nights, all responses and reloading during the interruption.
- [ ] **B** Inspect or skip breakfast, collect clues in either order, dismiss and reopen prompts. Verify dialogue and one logbook entry per discovery.
- [ ] **C** Walk both directions with and without companions. Check bridge collisions, descent, return route and saves across map changes.
- [ ] **D** Complete the encounter without fighting. Test retreat and re-entry, interior collisions, enemy hearing and blocked exits.
- [ ] **E** Verify the clock, companion variants, subtitles, keyboard and touch controls, and reload after the final message.

**Update this section after each work session.** Record author decisions, changed files and commit, last playable step, tests actually run, known issues and the next concrete task. Keep unchecked work visible.

| Session | Decisions and work | Verification | Next step |
| --- | --- | --- | --- |
| Initial draft | Proposal captured. Gameplay unchanged. | Checked Chapter 1 completion logic and evidence IDs at 4f01aeb. | Author reviews the proposed story and scope. |
