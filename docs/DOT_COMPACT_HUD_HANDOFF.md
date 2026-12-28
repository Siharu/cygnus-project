# Compact Cygnus mobile HUD candidate
Base: experiment/area, ee2fc9382f90c77f989968120e5d98e69e6c7791. No active source, ref, or deployment changed. Existing local baseline files checked against remote blob SHA for ui.js, hud.css, style.css, field_help.js and main.js.

## Integrate only these files/hunks
- src/station/story/ui.js — real renderer-fed status, objective, autosave, and one-at-a-time teaching presentation; responsive measurements.
- src/station/story/hud.css — final compact overrides; no new parallel HUD and no game map changes.
- src/station/story/hud_presentation.js (new) — small deterministic presentation clocks.
- src/station/story/field_help.js — short mobile-first menu guidance and receiver explanations; does not discover or advance anything.
- src/station/world_prompt.js — short cycling glyph on touch; accessible action/cycle labels, event handlers, focus snapshots unchanged.
- src/station/main.js — ONLY one-line hunk giving existing touch-dodge button an ID; cherry-pick that hunk into any concurrent opening work. Do not replace the whole main.js if another candidate changed it.
- tests/micro-hud.test.mjs — regression/model checks.
- HUD_CANDIDATE.patch is a plain unified patch with a/b paths and can be applied from repository root (first dry-run). Keep package.json, style.css and overlay_coordinator.js from target game repo; local copies only make candidate tests standalone.

## Behavior
One narrow weather/time/signal strip at top left (existing live receiver; taps still expand actual survival detail). Objective shows a brief auto-reading window and can be reopened/collapsed on demand. The task label remains available. A teaching tip follows only after objective details settle; safety warnings retain priority and appear in the receiver. Assignment/logbook menu discovery uses one short tip rather than a persistent top-right text overlay. No new unseen item names or story locations. Original game's guide and world marker decisions are not changed; previously reported source-level discovery spoilers still require separately authorized story fixes.

The touch interaction is a slim contextual action+cycle rail pinned above native safe inset; dodge is its own 54×48 control and the action/cycle/menu/close targets remain 44px minimum. Native roll/dodge/hold/crouch, touch movement, swipe, pointer snapshots and drag cancellation are untouched. Measured action and contextual note height lift subtitles; marker placement avoids dodge/debugger. Debugger no longer pins directly over the menu toggle. Save indicator is one quiet, sub-second notification maximum per 12 seconds; actual save cadence and checkpoint writes are untouched.

New receiver body shell and character handling animation deliberately NOT included. Existing compact receiver entry's click handler is the future physical-device integration point: src/station/story/ui.js, #wx-toggle; preserve actual time/weather/signal values and warning states even when connecting that controller. This patch should not advertise reading/drawing/stowing animation.

## Evidence
`node --test tests/micro-hud.test.mjs` 12/12 passed, including actual world_prompt.js handlers using an event-capable fake DOM (pointer-down target snapshot retained after focus change; drag/cancel do not act; cycle and assistive activation preserved), objective presentation clocks, save cadence, safety guide priority, and CSS constraint geometry models at 320×568, 393×720/max HUD with safe insets, 768×1024/max HUD, 667×375 landscape, and 844×390 landscape/max HUD with insets. Real browser layout/text widths, touch OS behavior, actual rendered gameplay and screenshot appearance not verified. chromium executable points to absent /opt/codex/browsers/chromium on current cloud image; do not claim browser tests or completion.

Before promoting: on WebGL browser/mobile hardware test opening → checkpoint → cottage → tower transitions; screenshot early objective/tip, settled HUD, multiple interaction targets, long translated title and max HUD/text, severe exposure/vitals/stamina, receiver expanded, dock opened, debugger opened, portrait rotation, landscape, all menus, and combat/cancel. Verify developer sandbox warning remains visible, debug toggle and Menu independent, no obsolete unknown POI hint. Test save/reload and discovery flags independently.
