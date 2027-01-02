# Independent replay #2 — mobile touch (current branch 3557730)

## Scope and method
- Exact published snapshot: experiment/map-integration, HEAD 3557730d169e63ce0618d7cea7d15cecf36a573d.
- Browser inputs must be actual touch events via Chromium CDP, not software calls into game actions. The read-only route/position and story diagnostics were used to distinguish a real action from test staging.
- Fresh browser context, no seed saves, no developer sandbox, no teleport, no synthetic story flags.
- Actual hardware performance is not measured. Chromium uses CPU-based SwiftShader in this executor.

## Early attempt
A 390×844 fresh mobile browser reached the visible title menu DOM but the title screenshot timed out after 15 seconds under simultaneous renderer contention. This does not establish a game bug. A retry at 320×568 was paused at the root's direction to free shared CPU capacity; no gameplay is claimed from that attempt.

## Source checks
40/40 focused tests passed (full transcript `mobile-source-tests.log`): touch gestures, action and NEXT snapshot stability, HUD geometry, chart exploration and exterior anchor, collision navigation.
- Real UI actions: inspect table/transmission/sign-ins/survey and press the explicit Record button; then transmit all four discoveries at the terminal. HQ requires all three questions answered and their actual replies read, followed by Understood and end transmission.
- Chart metadata includes current optional regions, but `story/ui.js` hardcodes an incomplete set of focus shortcuts. New visited areas may be drawn but lack direct focus buttons. Source-only observation.
- Tower office/folding chairs are rendered but have no explicit solid in `interior_layout.js`; may be intentional if small/movable. Actual body overlap needs replay confirmation. General interaction focus distance is <3 m and not line-of-sight-gated for all props; whether it feels wrong needs visual checks.


## Final live replay evidence (actual touch, fresh game)
Sequential retry with 320×568 portrait, 1× DPR, low-tier graphics device preference only (tier 0, shadows and halos disabled, reduced motion, muted, dev false); no preloaded save or story flags. Browser-rendered evidence is genuine, but this quality setting cannot certify directional shadows, bloom, native hardware performance or full visual fidelity.

| Stage | Observed result |
|---|---|
| Title | Fresh actual touch New Game from enabled menu. |
| Opening | Tapped authored Skip opening button; chapterOne/chapterExpanded true, handoverMinute 1101 and mugsWarm true. |
| Station arrival | Map 0 outdoor at (-6.5,13.5), four-operator objective and live THROUGH GATE route. `02-station-arrival-mobile.png`. |
| Checkpoint | Eight true CDP touch swipes followed visible route, passed raised gate; reached (1.246,6.247); marker switched to direct cottage target. `03-mobile-gate-progress.png`. |
| Cottage door | Eight more true touch swipes reached (16.596,2.076), 0.23m from actual (16.65,1.85) anchor. Door prompt actionable. No confirmed collision blockage. |
| Cottage interior | Tapped native `#pr .pr-act`, room9 at (294.1,302.1). Kitchen table focus correct and 2/2 cycle showing. `04-mobile-cottage-interior.png`. |
| Evidence | Tapped world action, observation appeared with narrative text and Record table button. Tapped actual native inspect-confirm; flags.searched.cottage=true, cottageMugsWarm=true, reportingStyle=silent. Objective advanced to Check the tower and EXIT 1m. `05-mobile-recorded-table.png`. |
| Browser errors | Zero page/console/request/HTTP errors during completed retry. |
| Saved checkpoint | `genuine-mobile-storage.json` exported untouched isolated browser storage (settings, auto, backup). Genuine auto is room9 cottage at (294.1,302.1), saved 08:51:05 UTC **before** Record table autosave; replay the actual evidence confirmation when resuming. Backup is exterior (10.36,4.36). No synthetic save or flags. |

Arrival captured ~14:46 local, cottage door ~14:50, table record/last capture ~14:52, due to CPU software rendering contention. Six minutes elapsed from arrival to recorded evidence, not the game world clock. Source simulation increments only ~0.05 s per rendered frame under stalls. This is a bounded real progression and not a finished Chapter 1 replay, nor actual mobile hardware FPS. Closed browser to release capacity for another reviewer after preserving evidence.

## Visual and usability notes
- Outdoor arrival at 18:21 is dark blue and moody. Drifter's hair/body/pixel details are hard to distinguish, low graphics shadows disabled and evening conditions; no universal lighting verdict.
- At gate progress, dense foreground tall grass obscures much of the Drifter's legs/torso (only head/upper silhouette clear). Native movement still worked, so this is a visual-readability problem, not proven collision fault.
- Marker has a yellow triangle with legible 16m text, not the earlier proposed red glitch marker. On the small screen, objective card and receiver fit without covering movement anchor.
- Cottage scene fit without clipped furniture or walls. The table/adjacent chairs look spatially coherent from this angle, but whole cutaway only occupies ~240 of 568 vertical pixels and character is very small. Furniture collision generally unverified from this particular standing/door route; no clipping conclusively observed. Native prompt wraps across two lines and remains clickable.
- Mobile rating for witnessed initial segment only: navigation 8/10, touch action/controls 8/10, story progression 8/10, readability/art 7/10. Combat, late-game and ending routes not observed; do not rate them from this session.

See `trace.jsonl` for every command/result and `errors.json`. All actions from title through evidence were actual touch inputs; coordinate diagnostic used only to guide swipes, never to set position. Full replay remains pending, requiring much longer sequential run and ideally physical hardware.
