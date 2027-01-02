# A DIFFERENT SKY — Foundation Plan

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

> **Status note — 2026-12-17, source `0a17c45`:** Historical foundation plan. Tasks 1–2 were implemented; companion navigation and remaining performance issues need regression checks. City/overlook missing-image fallback exists in safe_img.js; automated smoke and environment checks exist. Do not merge to main without approval; use AGENTS.md and PROGRESS_STATUS.md for current work.


> **For agentic workers:** work through this task by task (`superpowers:executing-plans` or `superpowers:subagent-driven-development`). Tick each box when it is done.

**Goal:** make the existing maps stay fast and reliable before any new content.

**Order:** 1 → 2 → 3. Do each on its own branch, check the preview, then merge to `main`.

**Stack:** plain ES modules, Three.js r128 (`lib/three.min.js`), Node 22 and Playwright for checks. No build step.

**Source:** Week 1 technical audit, checked against `main` at `e526167` on 2026-11-30.

## Rules

- No new dependencies and no root `package.json`.
- No folder restructure and no movement rewrite.
- Maps: `0` station, `1` Silvan, `2` city, `3` overlook, `4` meadow, `5` wet road, `6` embankment road.
- Walk speed 4.6, run speed 7.2.

## What we are fixing

| # | Problem | Evidence |
|---|---|---|
| 1 | Cost grows with each map visited | Back at the station after Silvan and the city: sprites checked 446 → 5,500, shared lights 9 → 144, box colliders 11 → 782, sprite loop 0.20 → 1.19 ms (one run, cloud machine) |
| 2 | Being pushed out of a collider adds speed | Forced test inside station buildings reached speed 94 (walking is 4.6) |
| 3 | Shu and Bimo get stuck, get repositioned, and can overlap | Reactive steering only; no separation code found |

## Check before shipping any task

- All seven maps (`0`–`6`) load with no page errors.
- All relay tower floors and all station interiors open, and their walls still block.
- The checkpoint barrier still blocks when lowered and lets you through when raised.
- Shu and Bimo follow through every map.

---

## Task 1: Each map gets its own lists

**Status (2026-12-02):** done as a stash/restore of the shared arrays (`swapWorld` in `main.js`) rather than separate `world(m)` accessors: the arrays always hold the map you are on, so `col()`, the sprite loop and the lamp loop needed no change. Still open: a map that fails halfway keeps its PointLights in the scene; nothing disposes GPU resources of a left map (they are reused on revisit); Task 2 and 3 untouched.

**Files:** `src/station/main.js`, `src/station/lighting.js`, new `tools/check_worlds.py`

**Interfaces**
- `world(m) -> { spr: [], lt: [], sol: [], circ: [] }`, created on first use.
- `world(0)` holds the existing `SPR`, `LT`, `sol`, `circ` arrays, so station-only code stays as it is.
- `AW`: the active world, set wherever `MAP` changes.
- `__W.perf()` reports `sprites`, `lights`, `solids`, `circles` for `AW`.

- [x] Write `tools/check_worlds.py`: record `__W.perf()` at the station, travel 1 → 2 → 0, and require the four counts to match the first reading (446 / 9 / 11 / 765 at `e526167`). Run it and see it fail.
- [x] In `travel()`, pass `world(to)`'s arrays to `buildForest` and `buildCity`. Point `spr()` at the same sprite list while a map builds, and restore it in `finally`.
- [x] Read only `AW` in `col()`, in the sprite cull and tint loop, and in the lamp flicker loop in `lighting.js`.
- [x] On travel, set `visible = false` on every sprite of the map being left.
- [x] Remove the `u.city && MAP != 2` skip. Keep `u.city`, which the sea view still uses.
- [x] Run the check script until it passes, then commit. (Passes: station 452/9/11/771 before and after 1→2→0 twice and 4/3 visits; before the change it came back as 5506/144/782/2878.)

**Watch for**
- A map left behind must not stay visible.
- A map that fails to load must leave the current map working, and a second try must not add duplicates.
- Interiors and the checkpoint add and remove colliders in the station list; they must keep doing so.
- Forest and city lamps must still light and flicker on their own maps.
- Revisiting a map must reuse its lists.

## Task 2: Collision never adds speed

**Files:** `src/station/main.js` (`upd`), new `tools/check_collision.py`

- [x] Write the check: place a standing player inside each station building collider and require speed ≤ 0.1; walk and run into walls and require speed ≤ 7.2. Run it and see it fail.
- [x] Take the speed before moving (`v0 = Math.hypot(P.vx, P.vz)`). After velocity is recalculated from displacement, scale it down to `v0` if it is larger.
- [x] Run the check until it passes, then commit.

**Watch for**
- Sliding along a wall must still work.
- Releasing Shift must still ease from 7.2 to 4.6, so do not cap at the walk speed.

## Task 3: Shared companion pathfinding

**Files:** new `assets/companion/nav.js` and `tests/nav.test.mjs`; modify `companion.js`, `bimo.js`, `src/station/main.js`

**Interfaces**
- `lineClear(from, to, opts) -> boolean`
- `findPath(from, to, opts) -> [{x, z}] | null`: A* on a grid, ending at `to`.
- `opts = { col, clamp, radius, cell: 0.5, range: 22, maxNodes: 4000 }`. A point is blocked if `col` or `clamp` moves it more than 0.05.
- `separate(self, others, min = 0.9, dt) -> {x, z}`: the nudge to apply.
- `ctx.others`: positions of the other visible companions, passed from `main.js`.

- [x] Write the tests (`node --test tests/nav.test.mjs`; load `nav.js` through a `data:` URL because the repo has no `package.json`): open ground returns `[to]`; a wall between returns a path whose every segment is clear; a sealed target returns `null`; hitting `maxNodes` returns `null`; two overlapping companions are pushed apart.
- [x] Write `nav.js` until the tests pass. Commit.
- [x] In both controllers, when the straight line to the target is blocked, follow the path and replan every 0.4 s. (Wired via `brain_driver.js` behind `?brain`; `chooseDetour` kept in legacy path until Siharu approves removing old random tables.)
- [x] Keep `place()` as the last resort (off-screen only in `?brain` mode after stuck timeout or >22 units away).
- [x] Apply `separate`, then run the result through `col` and `clamp`.
- [x] Test in the browser around the depot, station fences, Silvan bridges and inside rooms (`?brain&debug` + `check_worlds.py`). Commit.

**Watch for**
- No path must fall back to the current behaviour, not freeze the companion.
- Companions must keep their own personalities; only the route changes.
- Planning must not cause frame spikes on a phone.

---

## Story plan

**Act One, Part 1 is the current release.** It ends when the field report is received and the south trail is pointed out. Part 2 waits for a new area inside the Silvan forest, which is not built yet: Silvan is currently a large forest with little to do in it.

Planned, not built:

- **The four operators:** footprints near the meadow, giving the impression that they went that way.
- **The other mysteries:** held for later parts. Do not raise or answer them now. This includes opening "The Unknown Man" in the Logbook (his record is already filed under it).
- **Silvan:** a new area with its own character.

The operator forum thread that mentions Incident Zero stays as written (author's decision).

## On hold

| Item | Why |
|---|---|
| Smoothing the player's facing turns | The planned Blender 2.5D character models would change how turning works |
| Changing how companion frames load | Those 346 frames may be replaced |

**Blender models:** the Drifter, Shu and Bimo art is planned to be wrapped into 2.5D models. Suggested route: render them back to 8-direction PNG frames so the sprite system stays. Test Bimo's walk first.

## Later, not scheduled

- Gameplay consequences for low food and water.
- One complete gameplay sequence before another new map.
- Split `main.js` gradually, one system at a time.
- Hub floor tiles show notches and gaps.
- The image fallback covers only `main.js` images; a missing map image still stops that map loading.
