# A Different Sky: Non-RPG Progression and Creature AI Design Specification

**Implementation status** · [Chapter 1 progression](CHAPTER_ONE_PROGRESSION.md) describes the current four tracks, recovery limits and evidence rules. The AI and advancement proposals below remain design references. Companion trust is separate from the Drifter’s ID. Each companion earns trust from care and safe returns. Bimo’s short searches sample his actual path. Solo trips use station waypoints and a timed search, with unverified chart credit only on successful return. Shu faces threats before her close warning.

> **Status note — 2026-12-17, source `0a17c45`:** Implementation note: city creature roster, memory/senses, city-visit gating, defensive contact feedback and field intel have code/tests; maps 0–1 remain enemy-free, maps 3–6 currently empty of enemy spawns. Full design acceptance, balancing and playtest remain open. See PROGRESS_STATUS.md.


> Saved 2026-12-16 from Gemini Neon design research. Reference architecture for Lane B (Progression, Enemy AI, Combat Feel, Companion Trust, Logbook & Chart Hooks).

This design specification defines a non-RPG progression architecture and a deterministic creature AI and counterplay framework for *A Different Sky*, structured for a solo developer working in vanilla JavaScript and Three.js r128 without a build step. Because the Drifter is a quiet observer rather than a combatant, progression replaces XP bars and weapon scaling with four interlocking axes—field knowledge, survival tooling, milestone-gated world escalation, and companion trust—so observation and preparation directly widen escape margins. Every active threat among the 18 sprited creature types (16 roaming or ambush variants plus Ghuul Specimen B and Aquatic as scripted/sighting-only presences) enforces a readable `≥1.5 s` pre-harm telegraph and supports non-violent avoidance, while crowbar strikes serve strictly to interrupt wind-ups and buy space to flee.

External design mechanisms are adapted selectively from genre benchmarks to keep runtime complexity low. *Outer Wilds* contributes persistent knowledge tracking and clue-linked maps, *Subnautica* and *Dredge* inform non-lethal tooling and light-vs-visibility trade-offs, *Signalis* anchors diegetic radio frequency counterplay, *Rain World* supplies sensory asymmetry, and *Darkwood* models stamina-committed defensive swings.

---

## 1. Non-RPG Progression System

The player moves from zero-enemy onboarding in WNCORE Station 01 and Silvan Forest, into the first Ruined City expedition, and onward into deeper outer routes through accumulated understanding and specialized field gear rather than character stats. Knowledge persists across failed expeditions so every aborted trip still permanently maps blind spots, safe light pools, and radio discrepancies.

### 1.1 Four Interlocking Progression Axes

| Progression Axis | Tracked State | Concrete Gameplay Unlock | Narrative & Tone Safeguard |
| :--- | :--- | :--- | :--- |
| Field Knowledge & WNCORE Clearance | Logbook progression (`unknown` -> `reported` -> `scouted` -> `visited` -> `verified`) | `verified` creature cards render sensory cones, weak-sense badges, and interrupt rules on `M` chart cards; `verified` landmarks unlock WNCORE radio sub-bands | Radio telemetry mismatches surface organically through field verification without resolving held mysteries |
| Gear & Survival Tools | Static world hardware and repairable field kits (no RNG loot drops) | Unlocks fog-piercing High Beam, acoustic decoys, wet/cold storm endurance, cliff shortcuts, and early resonance detection | Zero lethal firearms or damage-tier upgrades; tools modify visibility, noise, exposure, and route access |
| Milestone World Escalation | `cityVisited` flag + 16-day Moon Cycle + live weather state | Keeps Station 01 and Silvan permanently enemy-free (`0` spawns) while gating night/storm outer-road patrols behind first City arrival | Guarantees calm pre-City exploration and predictable moon/weather risk windows post-City |
| Companion Bond & Trust | `tripsSurvived` + shared shelter rests (`Trust 0` to `Trust 3`) | Extends Shu's threat lead (`2.0 s` -> `3.2 s`) with type/bearing cues; expands Bimo's scout radius (`12 m` -> `30 m`), auto-charting, and chirp decoy | Companions remain sensory/scouting partners rather than combat pets |

### 1.2 Gear & Survival Tools (Fixed Diegetic Placements)

| Tool / Upgrade | Discovery Location | Resource / Cost | New Routes & Counterplay Opened |
| :--- | :--- | :--- | :--- |
| Collimated Lamp Lens + Spare Oil Flask | Scenic Overlook watchpost (pre-City) and City Substation | High Beam consumes lamp oil at `1.6x` rate; refilled at Station 01 and fuel drums | High Beam extends fog sight range by `+45%` and pushes Noire back `3.0 m`; Low/Off mode lets the Drifter slip past White and Stalker Infected |
| Wind-Up Chime & Flare Bundle | Ruined City Transit Kiosk (workbench repair) | Chime is reusable (`15 s` rewind); Flares carry 3 charges per trip | Chime emits a `22 m` acoustic impulse to pull Jawie packs and Blind Disabled off choke points; Flares anchor a `5.5 m` temporary light pool that blocks Noire and detaches latched Glowbubs |
| Waxed Storm Shell & Thermal Liner | Silvan Timber Shed (Shell) and Mountain Relay Bunker (Liner) | Zero ongoing fuel; trades a small pack slot | Cuts rain wetness accumulation by `55%` and cold exposure drift by `40%` |
| Piton Rope & Pry-Brace | Station 01 Workshop (Crowbar) + Overlook Gorge (Rope) | Stamina per pry/climb; anchors at permanent cliff bolts | Crowbar pries sealed supply crates (`15.0 m` noise); Piton Rope opens vertical cliff bypasses around Bloater or Oldbones blockades |
| Directional Radio Pre-Amp | Ruined City Broadcast Annex | Passive toggle; minimal battery draw | Directional signal-strength arc for beacons, flags Bloater wheezes `12 m` earlier through walls, boosts Bimo scout radius `+35%` |

### 1.3 Milestone World Escalation & 16-Day Moon Cycle

| Moon Phase Window | Ambient Visibility | Post-City Threat & World Shift | Optimal Expedition Strategy |
| :--- | :--- | :--- | :--- |
| Days 1–4 (New / Dark Moon) | Darkest nights; fog lamp penetration `-20%` | Noire & White patrol buffers tighten `3.0 m` closer to roads; Jawie packs roam wider after dusk | Cross outer roads in daylight; carry Flares for City alleys |
| Days 5–8 (Waxing) | Balanced twilight; silhouettes read `14–18 m` out | Baseline City spawns; Infected follow predictable patrol loops | Ideal window for M-chart surveying and noisy crate prying |
| Days 9–12 (Full Moon) | High natural moonlight (`+35%` ambient); crisp shadows | Skoth freeze at longer sightlines; Noire retreats indoors; White stays in deep overhangs | Travel outer approaches with lamp Off to avoid attracting White and Deaf Disabled |
| Days 13–16 (Waning / Storm Peak) | Heavy rain, high wind, lightning flashes | Rain dampens footstep noise (`0.50x–0.60x`); lightning briefly stuns Noire (`0.9 s`) | Exploit storm noise to sneak past Jawie & Blind Disabled while managing warmth/wetness |

### 1.4 Companion Bond & Trust Progression

| Companion | Trust 0 (Start) | Trust 1 (2 Survived Trips) | Trust 2 (4 Survived Trips) | Trust 3 (6 Survived Trips) |
| :--- | :--- | :--- | :--- | :--- |
| **Shu** | `2.0 s` warning chime | `2.4 s` lead; low vs high chirp separates sound vs sight hunters | `2.8 s` lead; edge-of-screen bearing tick for off-screen threat | `3.2 s` lead; resting beside Shu slows cold/panic drift by `25%` |
| **Bimo** | `12 m` scout pulse | `18 m` pulse; auto-upgrades nearby `reported` nodes to `scouted` | `24 m` pulse; marks hidden Crippled Disabled & Sleeper Infected | `30 m` pulse; active `10 m` mimic-chirp decoy (`45 s` cooldown) |

---

## 2. Enemy AI Behaviour, Attack Patterns and Counterplay

Every hostile creature shares one deterministic perception pipeline (`distSq` -> precomputed `dot >= halfAngleCos` -> conditional occlusion) and a strict three-phase attack loop (`WINDUP >= 1.5 s -> ACTIVE -> RECOVERY`). **Ghuul Specimen B** and **Aquatic** remain scripted/sighting-only presences.

### 2.1 Shared Acoustic Bus & Menace Pacing Valve
- Acoustic radii: crouch `2.5 m`, walk `7.0 m` (or `5 m`), crate pry `15.0 m`, sprint / Wind-Up Chime `22.0 m`. Wall occlusion `0.50x`, rain sound-masking `0.50x–0.60x`.
- **Menace Pacing Valve (anti-camping):** Track `lingerNoLosTimer` whenever a hunting/searching creature stays within `12 m` of a hidden player without visual confirmation. At `10.0 s`, force `RETREAT_PATROL` toward a point `>= 25 m` away to prevent doorway stalemates.
- **Skoth Freeze:** `dot(playerLook, dir) >= 0.788` (`±38°`) + clear LOS (widened to `±52°` with High Beam).

### 2.2 Crowbar Melee Feel, Frame Timing & Escape Economy

| Crowbar Action | Windup | Active | Recovery | Stamina Cost | Hit-Stop | Mechanical Role & Cancel Window |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Quick Repel (Tap)** | `220 ms` | `140 ms` | `340 ms` | `15%` | `55 ms` | Interrupts light windups (Glowbub, Crippled, Carrier, Stalker); `1.8 m` knockback + `1.0 s` stagger; Roll cancels final 40% recovery |
| **Heavy Stagger (Hold ≥350 ms)** | `380 ms` | `180 ms` | `520 ms` | `35%` | `95 ms` | Interrupts Bloater swell & mid-tier lunges; `2.8 m` knockback + `2.4 s` stagger; Roll cancels final 30% recovery |
| **Crate Pry (Hold E)** | `1800 ms` | `200 ms` | `300 ms` | `25%` | `70 ms` | Broadcasts `15.0 m` metallic crack noise |

Guardrails:
1. Per-swing `hitSet = new Set()` prevents double-hitting an entity during active frames.
2. Forward-facing cone check (`dot >= 0.50`, `±60°`) prevents hitting enemies behind the Drifter.
3. `120 ms` roll input buffer ensures hit-stop never eats a defensive roll.
4. Zero visible HP bars; landing **2 Heavy Staggers within 15 s** forces non-Oldbones hunters into `TERRITORIAL_RETREAT` (`25 m` flee).

---

## 3. Top 5 Highest-Impact, Lowest-Code-Cost Upgrades (Implementation Roadmap)

1. **Data-Driven Creature Spec Table + Shared 3-Phase Attack Runner** (`enemy_roster.js` / `enemies.js`) — ~110 lines.
2. **3-Stage Perception Pipeline (`distSq -> dot -> ray`) + Rain/Lamp Modifiers** (`enemy_senses.js`) — ~75 lines.
3. **Menace Pacing Valve (`10 s` anti-camp retreat) + Shu Lead-Time Callback** (`enemy_senses.js` / `enemies.js`) — ~45 lines.
4. **Dot-Product `±38°` Skoth Freeze & White Rim Anchor** (`enemy_senses.js` / `enemies.js`) — ~40 lines.
5. **Logbook Verification Hooks (`0–4` state) & M-Chart Rumor Flags** (`story/core.js` / `chart_model.js`) — ~65 lines.
