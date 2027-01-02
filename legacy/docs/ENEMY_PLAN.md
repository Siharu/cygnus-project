# ENEMY PLAN — use all the creature art, more threats, enemies that don't give up (2026-12-16)

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

> **Historical plan; superseded placement rules (2026-12-17, `0a17c45`):** Maps 0 and 1 are permanently enemy-free, including after visiting the city. Non-city threats require the city visit flag; maps 3–6 currently have empty spawn lists. City roster, memory/senses, Oldbones deferred, Ghuul presence and Aquatic seafront sighting remain as implemented. Gating assertions exist in tests/enemies.test.mjs. Combat contact timing, hit-stop, camera shake, recoil and hit feedback are implemented; playtest and audio review remain. Do not follow older map-0 outskirts or Silvan spawn proposals below. Use `AGENTS.md` and `PROGRESS_STATUS.md` for current assignments. Original design context is retained, not a request to restart the old branch.

> **Author clarification (2026-12-23):** The Infected are as intelligent as humans and behave like humans. Do not treat the human-looking Infected (Think, Talk, Trick, Build, See, Glitch) as mindless creatures or use animal-pack instincts as their default. Their ordinary actions should be deliberate and recognizably human, individual, and context-aware; knowledge, perception, plans, speech and deception should be grounded in what each actually knows. This clarification is distinct from the creature-specific biology of Husk variants. Keep existing fairness and narrative mystery rules; do not expose new lore without author approval.
> **Implementation audit:** Current Infected still share a proximity-to-hostility countdown instead of human activities or dialogue. A future dedicated Infected behavior layer should support ordinary routines (working, talking, observing), individual assessment, grounded knowledge and social behavior, and context-dependent withdrawal or hostility. Keep existing readable tells, counterplay and story/map gates. No behavior change is implied by this note.


Agent 9. Branch `feature/env-enemies` from `integration/wave2-merge`. Siharu's feedback: map 0 has too few enemies, they give up too fast, and extra enemy sprites should be used, not left sitting in the repo.
Design source of truth: `A_DIFFERENT_SKY_STORY_v0.3.md` section 17 (enemy table, senses, fairness, memory) and `assets/enemies/manifests/creatures_manifest.json`. Do not invent lore (the Ghuul "first one" truth stays undefined).

## 1. Findings (code read 2026-12-16)
**Where enemies exist.** `main.js` passes `here: outd && MAP==2 && !view && !!CITY` to `ENEMIES.update`, and `enemies.js` hard-codes 7 actors around the city origin. Maps 0, 1, 3-6 have **zero** enemies.

**Sprites in use vs available.** `SHEETS` in `enemies.js` loads 4 creatures: skoth, glowbub, noire, bloater. `assets/enemies/spritesheets/` holds 22 sets (8.2 MB). Never loaded:
- husks: `jawie` (3 attacks), `white`, `oldbones`, `aquatic`, `disabled_blind`, `disabled_deaf`, `disabled_crippled`
- infected (human-looking): `the_think`, `the_talk`, `the_trick`, `the_build`, `the_see`, `glitch`
- ghuul: `specimen_b` and the Obsedia variant (hair turns brown in black rain)
Textures and GLBs for all of them are also in `assets/enemies/`. **Keep them all and wire them in**; none are cleanup candidates (see `CLEANUP_PLAN.md` update).

**Why they give up too fast (root causes).**
1. The chase has no memory. Skoth chases only while `d < detectR && leash < 18` is true each frame (`detectR` 9.2 walking, 13.5 sprinting, 5.2 sneaking). The frame you step outside, it falls back to patrol/idle. The design doc says "searches the last known spot for 8 s, then goes home"; that is not implemented.
2. Chase speed 2.75 is slower than the player's walk speed (4.6, run up to 9.4), so even inside the radius it cannot close or hold the gap.
3. Hearing: `hearR` returns 0 whenever the player stands still, and rain cuts it by 40% (doc says rain halves it). So stop moving and it loses you instantly.
4. A 18 m leash around the home point cancels aggro even mid-chase.
5. Noire `hunt` gives up when `d > 18` or after 1.2 s lit. That one is by design (light is the counterplay), so keep it.

## 2. Targets
- **Chase difficulty is per creature, not one global setting** (Siharu): each kind has its own behaviour profile (section E1b).
- Every threat keeps the doc's fairness rules: tell >= 1.5 s before it can hurt, avoidable without a fight, never a cheap kill.
- A chase should feel dangerous but escapable: break line of sight, sneak, a lamp, a door, a decoy, climb, a companion distraction.
- Each map has a believable population with a reason to be there. New maps get theirs from a descriptor, not code.

## 3. Work
### E1. Shared senses and memory (`src/station/enemy_senses.js`, tested)
- Alert ladder: `idle -> notice (tell, >=1.5 s) -> chase -> search -> return`.
- Hysteresis: enter chase at radius R, leave only at 1.6 R, and only after losing sight for a timer (no flicker at the edge).
- **Last known position**: when sight/hearing is lost, go to the last place the player was, look around, search ~8 s with a widening arc, then walk home (doc rule).
- Senses: sight cone (shorter in fog/night/rain, uses `ENV.wx`), hearing (walk 5 m, run 10 m, sneak 2 m; rain halves; wind and thunder mask footsteps; **standing still is quiet but not invisible inside the sight cone**). Lamps and the player's lamp make you visible.
- Speeds tuned per creature around the player's 4.6 walk / 9.4 run: Skoth pursuit ~4.2 (catches a walker, loses a runner), Jawies fast in short bursts, Whites hold light edges, Bloater slow and loud.
- Soft leash: pursuit can drag past the home point, then the search + return happens.
- Unit tests: lose-sight timer, last-known-position search, hysteresis, rain/wind modifiers, speed ordering.

### E1b. Per-creature chase profiles (`ENEMY_PROFILES` in `enemy_roster.js`)
Each kind declares: senses, pursuit speed, give-up rule, what it is attached to, what stops it. Decided so far:
- **Glowbub: light-bound.** Always drawn to and fixated on the biggest nearby light source (lamps, beacons). If it notices you it chases, but if the chase pulls it into a place with **no usable light source** it stays stuck to you: it loses its anchor, cannot return to the lamp and keeps following you through the dark. Counterplay: lead it back to a big light (it re-anchors and lets go), keep your own lamp fed, never run into the dark with it behind you. Needs a "light source" query (`LT` lamps by intensity and radius, and `ENV` night) and a re-anchor check.
- **Noire: shadow-bound.** Gives up when lit (existing rule) or in daylight. Keep.
- **Skoth: stalker.** Freezes when faced, follows by sound/sight, searches the last known spot ~8 s then goes home.
- **Jawie: sound hunter.** Ignores sight, follows noise, small groups, decoy lures them.
- **White: edge-of-light.** Waits at the light's edge, advances when the light fails.
- **Disabled blind: hears only. Deaf: sees only. Crippled: slow, tireless.**
- **Bloater: loud, slow, calls others** (existing).
- New creatures add a profile; the shared senses/memory code (E1) is what they are built from.

### E2. Roster -> maps (matches the story doc; `src/station/enemy_roster.js`)
| Creature(s) | Role | Where (story map) | Notes |
|---|---|---|---|
| Skoth | stalker, stops when faced | Silvan (M2) and station perimeter at night | keep existing AI, add memory |
| Infected (think/talk/trick/build/see/glitch) | look friendly; tells = eyeshine, whisper, scar; turn only if crowded | Town below (M3), survivors at camps; a few as non-hostile NPC-like sightings elsewhere | 6 variants = 6 tell combinations; `glitch` for Obsedia/static events |
| Glowbub | lamp-fixated, drifts to dark if the lamp dips | Signal House (M4) and city (exists) | |
| White | stands at light edges, advances in darkness | M4 + night map 0 outskirts | `run` sheet exists |
| Jawie | hunts by sound in small groups | City (M5) | 3 attack anims; decoy counterplay |
| Noire | follows indoors, never in daylight | City + night approaches | exists |
| Bloater | scream calls others | City (exists) | |
| Oldbones | rare heavy, slow, huge reach | **a different (future) map, decided by Siharu**. Keep the sprite set and profile ready, do not spawn it on maps 0-6 now | needs a tell and an escape; not a health-bar fight |
| Disabled blind / deaf / crippled | each trivially defeats one sense: blind hunts by sound only, deaf by sight only, crippled slow runner | teaches stealth rules; map 0 outskirts, Silvan | great for tutorialising hearing vs sight |
| Aquatic | **sighting only**: near the ocean the player sees it slide under the water. It never attacks. The player reports it to WNCORE, who reply that another drifter reported the same | **the city seafront (map 2 low sea view): the only sea scene in the game today**; story M7 The Shore later | scripted event: ripple, a glimpse, it submerges; logbook sighting + a WNCORE radio reply line (coordinate with story agent/`story/content.js`) |
| Ghuul specimen B (+Obsedia) | **scripted sighting or presence only, no chase, no health bar** | camps (M6), north (M8), black rain | idle only; static + companion freeze; never a roaming enemy |

### E3. Population by descriptor (`src/station/enemy_spawns.js`)
`MAP_ENEMIES[mapId] = [ { kind, count, zones:[...], patrol, timeOfDay:'night'|'any', weather:[...], minDist, packs, tell } ]`, same idea as `MAP_ENV`. A new map gets enemies by adding entries.
- Replace the hard-coded city list with the descriptor; keep the 7 existing actors exactly (regression test: same ids and positions).
- Lazy-load sheets per map and per kind (today all 4 load on city entry). Max active actors ~12 per map, others sleep out of range.
- Gating by `ENV`: night spawns more, rain and black rain spawn more and mask footsteps, daytime keeps only day-safe creatures (Noire never in daylight), no spawns inside rooms except the doc's "follows indoors".
- **Map 0 (station)**: **the base is a safe zone with no enemies** (Siharu: it sits high in the mountains). Hard rule: no spawn, patrol, chase or search path may enter the compound boundary; encode as a `safeZones` polygon in `MAP_ENEMIES[0]` and test it (nothing spawns inside, chases stop at the edge). Outside the boundary, populate the surroundings with mountain-appropriate threats and keep the count modest: the checkpoint road, tree line and the approaches to the ruined building and depot. Suggested: 2 Skoth patrols, 1-2 disabled wanderers (crippled/blind, teaching the hearing rule), a White at the far lamps' light edge at night, rare Infected survivor sighting near the road at night; daytime stays calm, dusk/night/rain heavier. Companions react 2 s early (existing brain hooks). Ask Siharu if the outskirts feel too crowded after a playtest.
- Silvan/other maps: populate per the roster table, number kept low, atmosphere over action.

### E4. Atmosphere hooks (uses the ENV system)
- Weather/wind/rain feed senses and footstep masking; thunder flash reveals silhouettes for a frame; lamp-dip events for Glowbubs; Obsedia black rain changes Ghuul hair variant and Skoth behaviour.
- Audio: each creature gets a tell sound (rustle for Skoth, clicks for Jawie, static for Ghuul); coordinate with agent 4's audio bus.

## 4. Gates
- `tests/enemies.test.mjs` extended (memory, hysteresis, speeds, roster, spawn descriptor); unit suite and `tools/smoke.mjs` pass; enemy sheet load log shows only the kinds a map needs.
- Playtest script: `?enemies=...` debug-free URL param is not allowed in shipped code; instead add a `tools/enemy_probe.mjs` like the companion probe that spawns, chases and records state transitions.
- Screenshots: each new creature on its map in game lighting, a chase sequence frame, and the search pose.
- Report: which creatures are now used (target: all 22 sets except Ghuul as scripted sighting), and counts per map.

## 5. Decisions (Siharu, 2026-12-16)
1. Map 0: **the base stays safe, no enemies in it** (mountain base). Threats only outside the compound (assumption: outskirts allowed, few; confirm after playtest).
2. Chase difficulty depends on the creature. Glowbub sticks to big light sources; lure it into a place with no light and it stays stuck to you.
3. Oldbones is for a different map later.
4. Aquatic: seen only submerging near the ocean; reported to WNCORE, who answer that another drifter said the same.

## 6. Still open
- Which future map gets Oldbones, and which sea view hosts the Aquatic sighting (story doc says M7 The Shore; the current seafront/overlook may stand in).
- Exact outskirts count on map 0 after first playtest.
