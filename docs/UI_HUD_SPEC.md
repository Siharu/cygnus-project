# UI and HUD Art-Direction and CSS Implementation Plan — A Different Sky

> **Status note — 2026-12-17, source `0a17c45`:** Design reference, not a claim of implementation. Gemini Antigravity owns the active HUD iteration; current status and remaining checks are in AGENTS.md and PROGRESS_STATUS.md.


> Saved 2026-12-16 from Gemini Neon UI/UX research. Reference spec for Lane B HUD & UI makeover (`src/station/story/hud.css`, `story.css`, `ui.js`).

## Dual-Surface Material System
- **Surface Class A (WNCORE Anodized Hardware & Cathode Tube):**
  - `--bg-void: #08080a`, `--bg-recess: #0a0b0d`, `--bg-plate: #121316`, `--bg-plate-elevated: #1b1d22`
  - `--border-hairline: #2d3038`, `--border-bevel-hi: rgba(243,241,236,0.10)`, `--border-bevel-lo: rgba(0,0,0,0.72)`
  - `--ink-bone: #f3f1ec` (16.46:1), `--ink-silkscreen: #a8a49b` (7.47:1), `--ink-dim: #706d67`
  - `--signal-amber: #e2a44b` (9.04:1), `--signal-cyan: #72b5a8` (8.34:1), `--signal-crimson: #e83b3b` (borders/LEDs/≥18px), `--signal-alert: #f25757` (5.55:1 small warning copy)
  - Powder-coat grain via inline SVG `feTurbulence` (`numOctaves='2'`, `mix-blend-mode: soft-light`) + `3px` CRT scanlines on `.cathode-well::after`.
- **Surface Class B (Aged Field Vellum & Dispatch):**
  - `--paper-vellum: #e5dcc8`, `--paper-fold: #d6cbb3`, `--paper-ink: #1e1a16` (12.68:1), `--paper-muted: #5e5548` (5.37:1), `--paper-stamp: #9e2424` (5.64:1)
  - Used for Field Logbook and folded dispatch charts (`≤65ch` prose measure).

## Key Rules
1. Keep HTML/CSS HUD strictly outside Three.js `EffectComposer` post-processing so fog/bloom never smears typography.
2. Snap 3D-projected world prompts with `Math.round()` + `translate3d(x, y, 0)`.
3. Use `font-variant-numeric: tabular-nums slashed-zero` on all numeric telemetry (clock, frequency, coordinates).
4. Never rely on red alone for warnings (always pair color with shape/border/text).
5. Mechanical `steps()` animations + `45ms` `translateY(1px)` tactile switch depress; disable flicker/pulse under `prefers-reduced-motion: reduce` and `body.calm-ui`.
6. Perimeter hardware chrome during traversal; dense vellum/console workspaces only when modal overlays open.
