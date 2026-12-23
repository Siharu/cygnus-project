# ThinkThunk — Chapter One narrative direction

## Original assignment (author-confirmed)

Logbook Drifters dispatched 314-010 to survey the island: gather field information about the actual conditions and geography, establish routes and hazards, and provide survey reports to evaluate whether survivors might eventually be moved there safely. The survey covers the island, not only the relay. 010 has practical field experience. The WNCORE operators have been stationed there for months and are relay technicians, not field-survey/report specialists. WNCORE is responsible for the relay and is a reporting/contact channel. The disappearance interrupts the survey without replacing the original independent assignment.

Suggested brief arrival dialogue (not a new plot reveal): “Logbook sent you to survey the island. See if survivors can be moved here safely.”

A second ongoing mystery is scale: the island seems substantially larger on the ground than from the sky or map. Drifter's exact existing Deepwood vista line stays intact. Sightings and inconsistent map coverage raise the question of survey reliability; neither proves the island's dimensions. Only an earned Deepwood vista observation permits the specific aerial/ground size comparison. No explanation, measurement, or safe-settlement conclusion is implied. This is an optional thought within the city return when witnessed, not a third compulsory scene; later visitors can retain the vista as independent Logbook evidence. The separate geographic extent mystery must not overwrite the existing Unknown Man thread (m3).

The missing-crew investigation and maintaining the relay are related, but distinguish them from the original resettlement survey. Keep suitability provisional. The player must not receive a safety guarantee or an instruction to move survivors.

## Thought scenes

**Station perimeter:** after inspecting the water tower and binoculars, before the survey transmission/relay diagnostic. Staff absence, warm mugs, unfinished call, simultaneous sign-ins, optional Bimo/Shu and keepsakes, tracks and binoculars, and the HQ account if read. Assess whether someone headed toward the ridge, the routine shift was interrupted, records need verification, or no conclusion is possible. Observe animals without claiming they know what happened. The dog/cat clue is a humanizing trace of ordinary life rather than an automatic supernatural signal.

**City return:** after encounter/pursuit and return to station, before the city call or local-channel revelation. Compare actually visited city against the chart, distinguish skyline sightings from visits, record first-street lighting if witnessed, and preserve the man’s unidentified status. If witnessed, remember the pursuit and tree-line stop, but do not infer the reason. An optional compound note is visible only if already found and included in the report context. The player may prioritize the man as a possible lead, map verification, route risk, or explicitly keep conclusions separate.

Both are bounded pauses, not interrogation quizzes. Use Drifter’s short first-person voice for the observations and a clearly marked tentative assessment for the outgoing conclusion. Evidence is not rewritten by choosing an interpretation. No answer reveals the Blank Zone, the stranger’s identity, the cause of the disappearance, or the later relay anomaly. WNCORE's knowledge remains limited to what was actually reported and received.

## Content API and gating

`buildThoughtScene(key, state, context)` returns `key,title,intro,thoughts,conclusions,mystery`. Supported keys are `survey` and `cityCall`. Unknown keys return null. Each thought comprises a short floating phrase, a concise observation, its source, and existing note citations; a real note ID is exposed as `evidenceId` when available. Conclusions have stable IDs, concise interior reasoning, explicitly tentative outgoing reports and citations limited to visible thoughts. Normal Chapter One routes provide four choices (three plausible assessments and uncertainty). Sparse older/incomplete states show only supported candidates; uncertainty is always available. Optional messages require a read flag; optional city base and tree-line observations can be suppressed by the saved report context. No future dialogue or evidence is needed.

## Playtest presentation

Thoughts are irregular, floating handwritten fragments around the actual
Drifter sprite. Only the live world distorts; decorative screen-wide bars and
opaque menu framing are removed. The first station scene teaches selecting a
thought and then choosing a tentative explanation. Each hint retires after
the corresponding action and does not repeat during later scenes or reviews.
The report is still explicit and deliberate, with no selection made for the
player.
