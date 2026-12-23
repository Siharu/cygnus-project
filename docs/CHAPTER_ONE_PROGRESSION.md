# Chapter 1 • Field experience and the missing shift

**Spoilers.** The original historical guide follows below. The expanded local candidate is based on published `experiment/area` commit `69e26f1`; it has not been pushed. The protected development branch is unchanged.

## Expanded experimental candidate

1. Arrive or legally skip the opening. Read/confirm the cottage table and three separate tower observations in any order. Mug temperature is time-dependent. The first HQ report previews actual observations and one optional explicitly selected keepsake.
2. Follow the bark, inspect the dog's collar, let Bimo out, follow his trail and meet Shu. Care/food and companionship remain optional.
3. Inspect the pump-room ladder then the actual outdoor boot prints, and examine the binoculars. Choose a provisional ThinkThunk assessment and review the exact report before transmitting. An early recorded relay diagnostic is accepted; otherwise use the equipment racks. Read the separate station field sheet.
4. Examine the east road obstruction and use the actual path to the overlook. Chart and notes distinguish foot access from safe resettlement. A visible skyline observation is optional in obstructed weather. Find/take/secure the climbing rope, or use a coil already inspected.
5. At the city approach, optionally inspect the asphalt transition and finite district caches. Street-light evidence is conditional on a real nearby visible fixture. The scripted unknown figure offers watch, hail or defer on actual sight; cautious observation is valid. The subsequent escape records what was observed, not a guaranteed visual boundary refusal.
6. Return to the relay and review the city report. Unselected optional evidence stays private; a localized route caution does not complete the original resettlement assignment. Catch your breath or care for companions. Read the local-channel reply and perform the two actual receiver/sign-in confirmations. The final cause remains unknown.

No new mandatory map or kill, no new lore disclosure. Older saves do not need to replay completed gates. The optional final headset interaction is presently a record/line, not a moved prop. New evidence views use the existing interaction UI rather than bespoke close-up animations.

**Acceptance:** run a fresh chapter in both search orders, with late/early mug checks, early/late rope and diagnostics, optional attachment choices, watch/hail/defer, direct/cautious retreat, both lighting cases, solo and companion play, saves before/after every report and final evidence, touch and reduced effects. The screenplay's 35–50 minute target is not a measured duration. Real browser rendering was blocked during this revision.

## First meetings (historical baseline)

The tower search identifies each unfinished task by floor. The room marker resolves the live interaction point by prop name. Update the guide and the hub layout together if renaming the kitchen table, vertical ladder, binoculars or iron crowbar.

Approach the dog in the shed. Advance the conversation with E or the on-screen action. Pet him or let him out, then follow him to maintenance. Send him outside before approaching the cat. Choose **Pick up cat** to read **Shu----**. Putting her down completes the meeting and adds the record. Closing the conversation early lets you try again.

At the station, select Bimo and choose **Scout area** for a solo trip. F recalls him from the station grounds. An early recall forfeits that trip’s rewards. With Bimo following, F sends him a short distance ahead and a second press recalls him. Shu warns by turning toward movement and hissing at close threats.

## City timing and saves

The first live call keeps its position on the incoming message in `callLine` until a reply is chosen. Answered calls replay from the start. The perimeter and city exchanges advance `surveyLine` and `cityCallLine` only on acknowledgement. Escape closes the link. Reopen at the terminal to continue. Test all four questions and verify that the perimeter transcript reflects the earlier answer. Only the player hears Drifter’s reaction after disconnecting.

On return, check each companion using Interact or by selecting them. Feeding and comfort require separate actions in one conversation. Leave after either inspection or feeding, then resume at the next step. The signed photo changes Bimo’s last line and the ration bag changes Shu’s feeding line. Neither is required.

The first street observation reflects the blackout state. Footsteps and a door slam follow on the approach to the square. Loading farther along skips earlier cues. Follow the moving marker and watch for two short flashes and a long one on the stranger’s coat.

After the stranger disappears, five seconds of playable time separate the corner from the pursuit. The save stores the remaining time in `cornerTime`. Older saves convert `chaseAt` on the first active frame. The marker switches to the rope at the forest boundary. Pulling up the rope records “At the tree line” if Drifter crossed that boundary.

## What the player should learn

Drifter 314-010 has three months in the field. He can defend himself and look after a camp. A pack of Husks is still a reason to run. Let players discover that through what he does. Keep earlier assignments, kills and encounters out of the starting Logbook.

The chapter poses one question. Why is an operator answering from a station the player has searched? The last two interactions give the player evidence and leave the cause open. The optional city blackout can change an observation, but weather never gates the story.

## Route and implementation checks

| Beat | Playable action and consequence | Check before release |
| --- | --- | --- |
| Arrival | The 62-second helicopter opening can be skipped with `>>` or Escape. Both paths leave the Drifter at the checkpoint. Search the cottage table and the control room, equipment room and briefing office in either order. The warm mugs and matching sign-ins belong to the same missing shift. | Attempt a locked building before and after the cottage. Return from each floor with one clue missing. |
| First report | Use the WNCORE terminal and choose a question. Read the reply and go outside for the barking cue. The forum is at the monitor desk. | Try all four questions. Reload once during transmission. Check the barking cue fires once. |
| Bimo and Shu | Follow the bark, release Bimo, follow his scent trail and send him outside before approaching Shu. | Leave the shed and depot mid-interaction. Check the animal and marker agree on re-entry. |
| Station survey | Check the ladder and binoculars. Report to HQ, run diagnostics and study the briefing map. | Reverse the two tower visits and resume a closed HQ call. Keep solo travel available. |
| Overlook | Seeing the skyline gives a reported city location. Descending earns the visit. Keep prior scouting and verified sources. | Compare normal and blackout nights. The observation should describe what was visible at the time. |
| City | Follow the stranger before the pursuit. Flee to the trees and climb. Write the boundary observation after escape. | Confirm the exit cue stays readable, no early enemy contact and no required kill. Reload at the tree line. |
| Return | File the city report; catch your breath at the station or make an optional first companion inspection. Remaining care and crowbar are optional. | Report the lighting seen on arrival even if power has returned. Try both care orders, with Bimo away and with no prepared meal. |
| Local channel | Read Erina’s reply. Listen at the same radio that held the unfinished transmission. Copy 44367. Compare the upstairs sign-in history and file the discrepancy. | Dismiss each prompt, save, reload, and finish. Expect two new evidence records, a completed chapter label and no waypoint. |

## Progression rules

The ID reads `profile(state)` in `src/station/progression.js`. The same profile initializes recovery and ranks on a slot change. Keep internal thresholds out of player-facing copy. There is no global XP balance, weapon upgrade tree or forced combat tutorial.

| Track | Evidence | Effect and limits |
| --- | --- | --- |
| Weapon familiarity | Successful melee hits | Modest melee recovery. Picking up the crowbar and swinging at air earn nothing. |
| Survival | Exposed movement in rain plus seven one-time routines | Sprint recovery. Claiming a bed, cooking, storing water, servicing gear, starting backup power and checking each animal contribute ten practice units each. Three can reach Familiar on a dry run. Raw rain time stays separate. |
| Exploration | Distinct visited or verified places | Chart and ID progress. A report or scout estimate alone earns nothing. Verification of a visited site cannot double count. |
| Enemy knowledge | Distinct Husk note IDs | The pursuit note records a boundary observation. It grants no kill or species identification. Existing species intel still depends on its own evidence. |

Basic recovery starts at +1% for melee and +1.5% for sprint. Both cap at +10%. Recovery never increases weapon damage. The ID shows completed routines alongside the combined Survival bar. The current dry routines alone cannot reach the second promotion. Revisit that balance after observing a complete run.

## Save and interaction contract

- Keep the numbered objectives for older saves. For Chapter 1, use `guide()` and `saveObjective()` beyond OP-12. Filing the city report does not finish the chapter.
- `traceStep()` requires Chapter 1, the completed HQ call, a read `erina_where`, and the one-time private reaction (or an existing trace flag for old saves). It reuses `op-control` and `op-equipment`. No server or forum changes are required.
- Confirming the first prompt writes `local-carrier` and sets `receiverChecked`. The second writes `local-signin` and sets `signalTraced`. Closing either prompt leaves its action available. Repeated confirmation is ignored. Free exploration remains open.
- Existing routines contribute from saved flags. A previous city visit stays credited. Old saves with `treeLine` and `escaped` gain the missing observation once. Retain the same save format.
- Weather owns the rare clearing. Its 20% roll happens when rain, drizzle or storm ends below the night threshold. Travel and save restoration must never roll again.

## Review order

1. **Continuity.** Run a fresh slot from helicopter to empty chair without developer jumps. Repeat tower-first, then cottage-first. Record any missing marker, wrong floor, duplicate note or required waiting. Resolve blockers before retuning rewards.
2. **Balance.** Compare a dry solo run, wet run and companion run. Capture the ID at the station report, rope return and ending. Check that a player can finish without attacking, grinding weather or repeating chores. Review whether scouting or shelter decisions deserve further credit.
3. **Presentation.** Read the final radio exchange on keyboard and touch. Verify the ID at narrow widths and reduced motion. Check that static, notes and rank messages leave directions legible. Review the two knocks and the sign-in discrepancy with the author before expanding the mystery.
4. **Regression.** Run `node --test --test-concurrency=1 tests/*.test.mjs`. Focus on progression, chapter_guide, story, relay_routes, companion_meeting, city_pursuit and after_rain. Recheck an older export and two alternating slots.

The staged browser check exercises the two physical actions. A continuous fresh-save playthrough and physical touch review remain outstanding. Wildlife, weapon upgrades, a replacement relay system and Chapter 2 are outside this pass.

## Experimental pacing and consistency pass

This section applies only to `experiment/area`. Do not move it or its implementation onto the active development branches. Chapter 1.1 remains a proposal.

The chapter's playable arc is **arrival and missing shift → first HQ contact → companion discovery → perimeter evidence → relay/map preparation → city sighting → pursuit → report and recuperation → local signal**. Give the player a clear immediate objective at each change of scene, not an explanation of the underlying mystery.

- The unmarked road is the main investigation route. Meadow, Silvan, Rain Road, the embankment and the abandoned military base are optional detours rather than new chapter gates. Provisions, rest, cooking, scouting and companion selection can help on the trip; none is a required survival grind. A solo route remains valid.
- HQ's last contact is measured relative to the scheduled arrival, not the time at which the player chooses to report. The supply exchange describes a recent delivery and the actual food and water locations, not a guaranteed month's inventory. Companion care uses their reserved pet-food portions rather than the Drifter's finite meals.
- WNCORE knows the island's wartime history and the relay station it repurposed, but its latest information shows neither the ruined city nor the abandoned military base. The four operators previously explored the island and never found the base; do not infer what they knew about the city. HQ is genuinely surprised and has incomplete information, not knowingly concealing these two locations. An optional base visit records the Drifter's own observation and is acknowledged in the city debrief only if included in the transmitted report. The report describes a pack rather than claiming a precise count during a pursuit. The Drifter's reactions indicate field experience without making a mandatory kill or adding unexplained knowledge. The stranger cannot trigger the pursuit off-screen while the player is far from the corner; follow the encounter before the five-second warning starts.
- Reloading a save is not a new expedition or discovery. A pending city debrief allows every physical return route to the station but prevents outbound detours. Return from Rain Road near the eastern Silvan trail, and from the embankment at its station-side road.
- Two knocks and 44367 lead to the equipment-room sign-in discrepancy. Chapter 1 completes only after that discrepancy is filed. The local channel remains open and the world remains explorable without a repeated out-of-story message. After Erina’s reply is fully read and the link is closed, the Drifter says only “Huh…” once. A 4.2-second restrained drone and ambience dip accompany an eased 18% camera push (disabled for reduced motion); the objective waits until the beat ends and movement remains available. No additional scares, lore answers or Chapter 1.1 beats are included.

Verification: run the chapter continuity, guide, pacing, travel and companion tests, then the full suite. The tests replay both tower orders, interrupted calls, the pursuit timer, optional travel, companion-care interruptions and the final trace across saves. A full continuous walking run remains the human pacing acceptance check; do not equate staged state-machine tests with a measured player playtime.

### Chapter 1 sound and atmosphere

Silence and environmental sound remain the default. The experimental score uses a recurring original D–F–E–B-flat phrase, varied at the first view of the city and the empty-chair ending; the stranger’s turn uses a quiet environmental withdrawal instead of music. A low uneven pulse follows the active city pursuit and stops scheduling on pause, escape, or the tree line. None of these cues is a plot clue or a gameplay gate. The Erina reaction retains its brief drone and controlled ambience dip. All other score cues leave the existing ambience mix intact, and the new **Story music** slider is separate from Ambience, Radio and Effects. The effects pass replaces missing distant footsteps and generic impacts with concrete steps, a layered remote steel door, coat/hardware detail, paper rustle and relay contacts. No perpetual location soundtrack or audio asset replaces the weather, river, wildlife, or station hum.

### Experimental Chapter One evidence and return revision (2026-12-23)

This is confined to the experimental branch. The author reviewed the narrative audit and asked for a playable revision. The existing plot, the WNCORE survey's genuine omissions, and the final unanswered mystery remain unchanged. Chapter 1.1 is not implemented.

- New live handovers and the city debrief use seven core dialogue turns instead of repeated acknowledgements. Optional keepsake detail remains; all four initial questions still have distinct answers, and the perimeter report acknowledges both the chosen follow-up and the two unverified tracks. New handover plans and city conversations are saved per outgoing/incoming message; old in-progress cursors keep their original turn count and already acknowledged historical wording.
- The field report's attachments determine whether the city is only a skyline sighting, unverified, or observed on foot. HQ only knows previously transmitted evidence, and the prior-state snapshot is frozen at the actual cityCall transmission. Drafts and queued notes are not received evidence; repeat reports acknowledge earlier information. The base is named only if its evidence is attached. Base and forest records may be reported as optional known locations without adding them to the old survey chart. A city sighting from Overlook receives a provisional response, not a claim that Drifter stood there.
- The Journal links the current, read HQ/Erina messages and completed survey/city conversations to the relevant questions. Unread mirrored transmissions are excluded from related evidence/citations and report attachment lists. Existing saves retain their records and gain appropriate read-aware links.
- Visiting Overlook, entering city, escaping the pursuit, filing the debrief, and hearing the local operator are independent knowledge gates. Deepwood's vista commentary only includes earned clauses, starting with the author's Pacific-island/vacation reflection; later visits write independent timestamped addenda. Earlier evidence and player memos survive. The voice clause cannot appear before the private local reaction. The owl's existing one-time visible-sighting callback remains unchanged in substance.
- Drifter can take the crowbar when found and examine the briefing map on the initial visit, while the departure gate still requires the station investigation and rack check. No weapon or optional supply or pet-feed actions are required for the return signal.
- After the city debrief, 22 seconds of **free station play** (no modal or off-map advancement) or the first meaningful optional companion inspection makes the local Erina message available at a safe station frame. The timer survives save/reload. Players can walk, rest, check animals, or prepare; additional feeding and comfort are still available independently, and an absent scouting companion never causes a wait gate. The guide offers a breather without a mandatory pet waypoint. Local automatic calls wait until the station; an unanswered local call cannot be transmitted from another map; queued unrelated calls do not interrupt the pursuit.
- Once Erina's reply has been read and closed, preserve the exact private reaction “Huh…” once, with the existing 4.2-second camera/audio/ambience beat. The final receiver action cannot preempt it; optional vista/auto calls wait during the beat, and reduced-motion behavior is unchanged. Old completed traces are not replayed. Movement remains available. The two knocks, source comparison and empty chair are still the two mandatory final evidence actions.

Acceptance: run `node --test --test-concurrency=1 tests/chapter_evidence_return.test.mjs tests/chapter_continuity.test.mjs tests/chapter_guide.test.mjs tests/chapter_pacing.test.mjs tests/story.test.mjs tests/report.test.mjs tests/deepwood.test.mjs tests/deepwood_ecosystem.test.mjs`, followed by the full combined suite. An uninterrupted real-device fresh-save route remains the author's pacing acceptance check. Arrival clock, mug warmth explanation and classification/fate of the Unknown Man remain author decisions, not changes in this revision.
