# HUD notes (branch feature/hud-redesign)

> **Status note — 2026-12-17, source `0a17c45`:** Historical text-only wave-2 HUD notes. Current hud.css has a translucent compact weather/status card, exposure indicators and a responsive collapsible menu; the no-panel description below no longer reflects the active branch. Gemini Antigravity is actively iterating the HUD; final visual approval and fresh viewport checks remain pending.


Files: `src/station/story/hud.css` (all HUD styling, tokens at the top), HUD parts of `story/ui.js` (`hudUpdate`, `#h-*`),
one-line hooks in `main.js` (toast key label, signal class) and `compass.js` (overlap list).

## Tokens (`:root` in hud.css)
`--hud-ink #ece1c4` text, `--hud-dim #aaa28b` secondary, `--hud-amber #e0a642` objective and key hints, `--hud-teal #86bdb6` signal,
`--hud-ok`, `--hud-bad`, `--hud-line` / `--hud-line2` hairlines, `--hud-glass` / `--hud-glass2` panel backing, `--hud-brk` corner brackets,
`--hud-fs` body size (13px phone to 16px large desktop), `--hud-label` label size (11 to 13px), `--hud-edge` / `--hud-top` safe-area margins, `--hud-shadow` text-shadow stack.
Other screens can adopt these later.

## Elements
- `#h-status` (top-left): one block of text, no box. `#st` signal (bars stutter when the signal is weak or gone), `#wx` time, phase and weather, `#h-vit` food and water bars. The vitals row shows only when food or water is under 35% (amber under 35%, red under 20%).
- `#nav-hud` compass (top-centre; on phones it sits under the top panels so it never covers the objective).
- `#h-right` objective: words only, with an amber diamond. The detail line and counter fold away after 7 s without input (`body.hud-idle`), and come back on any input or when the objective changes (the card pulses once).
- `#msg` subtitles and toasts: plain text with a strong shadow, no band. `#pr` prompt. `#ttl` place name.
- `#h-dock` and `#help-btn`: unchanged on purpose (bare round icons, no panel behind them).
- `#h-mark` objective marker and `#wp-mark` waypoint: bigger glyph, distance text, edge-clamped arrow; the objective marker dims within 8 m. The marker now also avoids the place name.
- Sneak hint in toasts: `(C)` is replaced with the real binding (or "sneak button" on touch).

## Checks
`node tools/hud_check.mjs` (needs Playwright, like smoke): at 390x780, 844x390 and 1280x720 with every tool unlocked and food low, it hit-tests every HUD button at its centre, keeps buttons out of the top-right logbook gesture zone, confirms text panels let touches through, and checks that the HUD groups stay on screen and do not overlap.

## Screenshots
`docs/hud/`: `before_*` (old HUD, dusk, tools locked) and `after_dusk_*` / `after_day_*` (new HUD, every tool unlocked, food low, sample subtitle and place name shown), PC 1280x720 and phone 390x780, maps 0, 3 and 6.

## Not done / rough
- The arrival intro subtitles were already plain text with a shadow; only the label size went up to 11px.
- No item/hotbar affordance: the game's quick item already shows in `#h-quick`.
- The "Top right = logbook" touch gesture still works under the objective panel (the panel does not take touches).
- 1920 and 2560 wide, and the compass on screen, were not screenshotted; sizes use clamp().
- The dock's "above the logbook" gesture zone is unchanged.

## Handoff for agent C (sky lighting)
- My edits in `main.js` are two one-liners: `toast()` swaps "(C)" for the real sneak key, and the `setH('st', ...)` line adds a `b<bars>` class to `.net`. No lighting or shadow code was touched. If a rebase conflicts on either line, keep both changes.
- `ui.js` moves `#st` and `#wx` into a `#h-status` container. Any HUD overlap logic should use `h-status`, not `st` (already changed in `compass.js` and the marker code in `ui.js`).
- HUD text has no backing, only a strong text shadow, tuned at noon and dusk. If the lighting pass changes scene brightness a lot, re-check legibility.
- Do not edit `hud.css`, `ui.js` or `story.css`. Run `node tools/hud_check.mjs` alongside smoke. `SAVE_VERSION` was not touched. Use `?hour=10` for a stable daylight shot. Reference shots are in `docs/hud/`.
