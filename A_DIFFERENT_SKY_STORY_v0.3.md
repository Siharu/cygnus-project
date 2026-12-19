# A DIFFERENT SKY — STORY DRAFT (v0.3)

**Current playable route** · See [Chapter 1 and the missing shift](docs/CHAPTER_ONE_PROGRESSION.md) for the implemented order, playable ending and outstanding author review. Preserve this earlier draft for comparison.

**Built from your answers on 2026-12-09, corrected the same evening. v0.3 (2026-12-10) adds sections 17–19.** Companion to `CYGNUS_STORY_PROGRESSION.md` and `CYGNUS_ENEMIES_SYSTEM.md`.
**Audience:** the author first, then Claude Opus 5.5 once approved.

| Tag | Meaning |
|---|---|
| `[author]` | You decided this. Canon for this draft. |
| `[code]` | Read in the repo (`3f8823c`). |
| `[bible]` | Stated in the series bible. |
| `[proposal]` | Mine. Change anything. |
| `[open]` | Needs your decision. I did not invent an answer. |

## What changed from v0.1

| v0.1 said | You corrected it to |
|---|---|
| 9 regions | **4 regions and 9+ maps.** The "9" was maps |
| Silvan, Meadow, Overlook and Rain Road are maps or regions | They are **intersections** |
| The station was a separate place | The relay station is a **hub area inside the first map**, which is the map the game is on now |
| The world was unplaced | The whole place is **one giant island somewhere in the sea** |

## What changed from v0.2

| Added | Where |
|---|---|
| Enemy game behaviours | Section 17 |
| Blender prompts for Gemini 4 Neon | Section 18 |
| Day cycle and dev tools notes | Section 19 |

---

## 1. What you decided

| Topic | Decision |
|---|---|
| World | One giant island somewhere in the sea `[author]` |
| Structure | 4 regions, 9+ maps, connected by intersections; the relay station is the hub inside the first map `[author]` |
| Movement | Hub and spoke; the sky escalates as you go `[author]` |
| Length | About 20–30 hours, played differently for different endings `[author]` |
| Ending | A choice, a change in the Drifter, and arriving at a place `[author]` |
| Final places | A place on no map, the sea beyond the city, the north `[author]` |
| What decides the ending | Who you trust, how you handled threats, what you reported, your companion `[author]` |
| Hidden ending | Collect hidden easter eggs → a 5th ending → face to face with Incident Zero → credits `[author]` |
| The change | The Drifter stays a Drifter. Standing changes, they lose something, they see more of the world that caused everything to change `[author]` |
| Turning points (not answers) | The Unknown Man, the Counter-Drifter book, the city, and "what is happening to the world", never fully answered `[author]` |
| Counter-Drifter book | Several copies found across the island `[author]` |
| WNCORE | Slowly doubted by the player `[author]` |
| Shu and Bimo rift | You are not sure whether to answer it `[open]` |

---

## 2. The end goal

**What the game is about:** *Who do you believe, and what do you write down?* `[proposal]`

The Logbook is testimony. WNCORE is a source that slowly loses your trust. The Counter-Drifter copies are a rival source. Reports decide what others know. The companion decides who you protect. The endings are four answers to one question.

**The end goal** is the last Logbook entry, written at the last place:
1. You arrive somewhere the map cannot describe.
2. You make one choice: what you write, and who gets it.
3. You come out still a Drifter, with a different standing, a loss, and a wider view of the world.

**No question is answered.** The game ends on a choice. The novel does the answering. `[author]`

---

## 3. The world

### 3.1 Terms (use these exactly)

| Term | Meaning | Example |
|---|---|---|
| **Island** | The whole game world | One giant island in the sea `[author]` |
| **Region** | A group of maps with one theme, one sky band and one gate | 4 of them `[author]` |
| **Map** | A full explorable place with its own props, creatures, Logbook set and turn | 9 or more `[author]` |
| **Intersection** | A connective place between maps: traversal, atmosphere, a landmark, one small beat. Not a story set piece | Silvan, Meadow, Overlook, Rain Road `[author]` |
| **Hub** | The relay station area, inside Map 1 | `[author]` |

`[code]` **Warning:** the repo's `S.player.map` ids are *scenes*, not design "maps". They happen to include what you now call intersections.

| Code scene id | Design term (as I understand it) |
|---|---|
| 0 Station | **Map 1** (the hub area is part of it) |
| 1 Silvan | **Intersection** |
| 2 City | **A map** `[open: you did not say]` |
| 3 Overlook | **Intersection** |
| 4 Meadow | **Intersection** |
| 5 Wet road ("Rain Road") | **Intersection** |
| 6 Embankment | `[open]` A scenic walk, open from the start `[code]` |

The two earlier specs use "map" for the code scene ids. They need a terminology pass once you confirm this table (offered at the end).

### 3.2 The island `[proposal]`

You said it is one giant island in the sea. I have not placed it on a real map and have not named the sea. Everything below is sketch, taken from what the repo and your notes already say.

```
                         NORTH
                  ┌───────────────┐
                  │  The North    │  where animals and insects head [bible]
                  └───────┬───────┘
                          │  The Pass            (new intersection)
        West      ┌───────┴───────┐      East
      (Valley) ───┤ MAP 1 STATION ├─── Rain Road ─── Region B maps
                  │   (HUB)       │
                  └───┬───────┬───┘
                  Meadow     unmarked road
                      │          │
                   Silvan     Overlook ─ rope ─┐
                      │                        │
               Silvan Depths             ┌─────┴─────┐
                                         │   CITY    │
                                         └─────┬─────┘
                                          Coast Road
                                         ┌─────┴─────┐
                                         │   SHORE   │   the sea beyond the city
                                         └───────────┘
                         SOUTH
```
*The east/west placement of the Valley and the position of the north are mine. Silvan being south of the station, the overlook above the city, the city on the south coast with the sea beyond it, and the wet road at Silvan's east end are in the repo or your notes.*

### 3.3 What "island" buys the story `[proposal]`

| Fact | Consequence |
|---|---|
| It is an island | The helicopter drop in Part 1 is the only way in. The Drifter did not walk here |
| A finite place | The map showing forest where a city stands is a stronger mystery: you cannot hide a city on an island |
| A coast on every side | "The sea beyond the city" is a real edge. "The north" is a real direction |
| Nowhere to evacuate to | A WNCORE relay here is not a stop on a route; it is the reason anyone calls |
| An edge | A place on no map can be on the island, or past it `[open]` |

**Not decided, do not assume:** where the island is, which sea, whether other lands exist in the game, whether the island can be left, how the Counter-Drifters came to be here.

---

## 4. The four regions `[proposal]`

You said four. I have not been told how you group them, so this is a first pass. Rename and regroup freely.

| Region | Maps | Sky band | Gate to the next | Act | Reached via |
|---|---|---|---|---|---|
| **A — The Mountain** | M1 Station (hub), M2 Silvan Depths | 1–2 | Report the trail | 1 | Meadow → Silvan |
| **B — The Valley** | M3 The Town Below, M4 The Signal House | 3–4 | The first message that does not match what you saw | 1→2 | Rain Road |
| **C — The City** | M5 The City, M6 The Camps | 5–6 | The relay shows a signal it did not show before | 2 | Overlook (and an exit from the city) |
| **D — The Edge** | M7 The Shore, M8 The North, M9 The Place on No Map | 7–9 | One road, no return | 3 | Coast Road, The Pass |

**Flow:** you start in Region A and return to the hub between regions. Within a region the maps can be done in either order (except M1 first). Each region gate also changes the hub. Region D is the last road: once you take it, the hub is closed behind you.

---

## 5. The nine maps `[proposal]`

Settings are mine, names are placeholders. Nothing here answers a mystery. "Sky" is the bible's 9-stage scale: 1 sunny · 2 blue/off · 3 grey · 4 rainy · 5 static · 6 unknown · 7 stormy · 8 a different sky · 9 Another Sky `[bible]`.

| # | Map | In repo? | Sky | New threat (one per map) | Turn | WNCORE doubt | Counter copy |
|---|---|---|---|---|---|---|---|
| **M1** | **The Station** (hub inside it; checkpoint road, base, tower, cottage, depot) | Yes: scene 0 `[code]` | 1 Familiar | None (safe base) | The four posts are empty | The calm "that cannot be right" reply `[code]` | — |
| **M2** | **Silvan Depths** (the new area inside the forest) | No. This is the Part 2 blocker `[plan]` | 2 Off | Signs, Skoth | m1 gets a **direction** | A calm, plausible reply | — |
| **M3** | **The Town Below** (rooftops, a broadcast site) | No | 3 Grey | First verification test (Infected tells) | A rival voice on the radio | The rival contradicts WNCORE on a small fact | **Copy 1** |
| **M4** | **The Signal House** (a scientists' broadcast hide) | No; bible's Pale Node pattern | 4 Rainy | Glowbubs, Whites | **World:** three theories, each half-supported | WNCORE stops answering one question | **Copy 2** |
| **M5** | **The City** (interiors, streets, market) | Exteriors only: scene 2 `[code]` | 5 Static | Jawies, Noire | **m2:** two official sheets disagree, neither marked wrong | WNCORE asks you to leave one record out | **Copy 3** |
| **M6** | **The Camps** (wrecked survivor camps) | No | 6 Unknown | Ghuul aftermath and a distant sighting | **m3:** the Unknown Man appears where he should not | A registry number with no basis | **Copy 4** |
| **M7** | **The Shore** (south coast, pier, boats offshore) | No (the city's south edge is planned `[author-memory]`) | 7 Stormy | Aquatic report only `[open]` | **World:** the tide and the animals disagree | Conflicting instructions | **Copy 5** |
| **M8** | **The North** (the migration) | No | 8 A different sky | Ghuul presence event | **World:** where everything is heading | WNCORE and the Counter side reach out together | **Copy 6** |
| **M9** | **The Place on No Map** | No | 9 Another Sky | None; the world is quiet | **The choice** | Silent | — |

**The city is visited twice.** Part 1 shows it from outside (exteriors only `[code]`); M5 is the deep return. The same map is *the same place* with a higher wrongness layer, so the player sees the island change. `[proposal]`
**Sky stage is a layer on top of weather,** not a replacement. The weather module already runs clear to storm and black rain `[code]`. M1 starts with no wrongness layer, so its sky looks ordinary even in rain; M9 carries the full wine-red/violet sky (never mustard). `[author: sky palette]`

### Map beats (a few scenes each, not an essay)

**M1 The Station (live).** Everything from Part 1: drop, search, report, animals, Logbook, companion, map, and the first look at the city. After the Part 1 field report the hub gains: the **comparison desk**, a table where Logbook pages and Counter copies can be pinned side by side (reusing the field chart's pins `[code: S.pins]`). At every region gate the hub changes: a new message, an altered room, a different sound.

**M2 Silvan Depths.** The footprints near the meadow `[author]` lead past the Silvan intersection into a new area. A camp left in good order. Evidence stays ambiguous. First supplies, vitals, creature signs, first Skoth. **Does not find the operators.**

**M3 The Town Below.** A rooftop broadcast that is calm and helpful. The Drifter can verify its people (eyeshine, whisper, scar). `[open]` Whether they are the bible's Rooftop Seers (peaceful, secretly infected) `[bible]`. **Copy 1:** a printed page that looks exactly like the issued Logbook but disagrees on one creature entry.

**M4 The Signal House.** Tapes, theories, an unfinished lab. The bible's lost scientist (prion theory, then disappeared, never found) is a trace, not a character. Three theories lie on the table; each is half-supported by something the player saw. The hypothesis feature (`text + cited notes` `[code]`) is the centre. **No theory is confirmed.** A Glowbubs set piece (a lamp that must not go out) and the first Whites.

**M5 The City.** Interiors, the market, a clinic. WNCORE sends two older sector sheets. Both are official. They disagree on the date and on what stands here. Neither is marked wrong. `[code: hq_city already says this]`. WNCORE asks you to leave one record out of your next report. **Copy 3** is in the clinic.

**M6 The Camps.** Wrecked camps. Aftermath, not a chase. First Ghuul **sighting**: a silhouette for 2–3 seconds. The Unknown Man appears in the margin of **Copy 4**: a dark figure walking away, with no source. Not explained, not linked to the Ghuul.

**M7 The Shore.** The south edge of the island: storm, hail, pier, boats offshore with stranded people. Animals are leaving. **Copy 5** is on a boat; someone read it and wrote over it.

**M8 The North.** The migration: insects, birds, animals, all heading the same way `[bible]`. A Ghuul **presence** event: static, silence, the companion freezes. No chase. With **Copy 6** the six copies can be laid out and show the outline of one whole book with no author's name. The outline is the turning point, not an answer.

**M9 The Place on No Map.** The chart goes blank. The compass fails. WNCORE is silent. The last Logbook entry (section 9).

---

## 6. Intersections `[proposal]`

Intersections are where exploration and atmosphere live. Each has one landmark, one small beat, and at most one hidden Mark. They carry no turn and no new creature.

| Intersection | Connects | Beat | In repo |
|---|---|---|---|
| **Meadow** | Station ↔ Silvan | Footprints that suggest the operators went this way `[author]`; soft ground that quiets steps | Yes |
| **Silvan** | Meadow ↔ Silvan Depths ↔ Rain Road | The huge forest with its 8 landmarks and 3 bridges; needs flavour `[plan]` | Yes |
| **Overlook** | Station (unmarked road) ↔ The City | The cliff view, the rope down `[code]` | Yes |
| **Rain Road** | Silvan (east end) ↔ Region B | Road under the canopy, a lit hut, rain; first real black-rain role | Yes |
| **Coast Road** | The City ↔ The Shore | The island's south edge seen for the first time | New |
| **The Pass** | Station ↔ The North | A high crossing; first view of the migration | New |

**Rule:** intersections may hint at what the next map holds (a track, a sound, a sign), but never introduce it.

---

## 7. Turning points, scheduled (never answered)

| Mystery | Part 1 | Turn | Where | What the player holds |
|---|---|---|---|---|
| **A city? How?** | City exists, sheet says forest | Two official sheets disagree, neither marked wrong | M5 | Competing sources, no explanation |
| **The Unknown Man** | Walked away, vanished | Appears in a Counter copy, source unknown | M6 | A second trace, no name |
| **Counter-Drifter book** | — | Copies 1–6, each contradicting the Logbook once | M3–M8 | The outline of one unauthored book |
| **What is happening to the world** | Rumors, black rain | Three theories (M4), the sea and animals (M7), the migration (M8) | M4, M7, M8 | A direction (north), not a cause |
| **Where are they?** | Empty posts | `[open]` Not chosen | — | See open question 1 |

**Rule:** one contradiction per map, never five.

---

## 8. WNCORE: slowly doubted

Small, deniable mismatches, never a villain reveal. `[author]` Each line must be defensible as a bad line, a delay, or something else.

| Map | Beat |
|---|---|
| M2 | Calm, plausible reply to the footprints |
| M3 | A rival broadcast disagrees on one small fact |
| M4 | Stops answering one specific question |
| M5 | Asks you to leave one record out |
| M6 | A registry number with no basis |
| M7 | Conflicting instructions |
| M8 | Reaches out at the same moment the Counter side does |
| M9 | Silent |

---

## 9. The final choice and the endings

### 9.1 The four ledgers (invisible to the player) `[proposal]`

| Ledger | Scored by | Pushes toward |
|---|---|---|
| **Trust** (Logbook, Own eyes, Counter) | What you cite in hypotheses; which source you act on when they disagree; whether you compare the copies | Which ending |
| **Method** (avoid ↔ fight) | Stealth vs swings and kills | The epilogue's tone and how M7–M9 treat you |
| **Candor** (reported ↔ withheld) | What you attach to field reports and what you omit | What WNCORE says at the end |
| **Bond** (companion) | Same companion throughout, care actions, never leaving them hurt | Whether ending 4 opens |

Every score comes from something the player *did*, not a dialogue prompt asking them to pick a side.

### 9.2 The final choice (M9)

The Drifter writes one last entry. The player decides **what it says and who it goes to**:

| Choice | Result |
|---|---|
| Send it to WNCORE | Standing with WNCORE |
| Keep it (unsent) | Standing with no one |
| Leave it for the Counter side | Standing with the Counter-Drifters |
| Turn back | Leave it unwritten; walk back with your companion |

The game never says whether you chose well.

### 9.3 The endings `[proposal]`

All share: **you stay a Drifter**, **you see more of the world** (the Logbook gains a page type, "What I see now", with no explanation), **you lose something**.

| # | Ending | Needs | Standing | Loss |
|---|---|---|---|---|
| 1 | **Logged** | Trust leans Logbook; send to WNCORE | WNCORE and the Logbook Drifters count you as theirs | Whatever you doubted: sources you set aside are gone |
| 2 | **Unsigned** | Trust leans Own eyes (or is split); keep it | Listed by no one | The hub: you cannot go back to the station |
| 3 | **Counter** | Trust leans Counter; leave it for them | The Counter side counts you in; WNCORE shuts you out | Your issued Logbook |
| 4 | **Kept** | Bond high; turn back | Nobody's | The other companion, or the road forward `[open]` |
| 5 | **Hidden** | All nine Marks (section 10) | — | — |

Method and Candor never choose an ending; they colour it.

---

## 10. The hidden 5th ending `[author]` + `[proposal]`

**You said:** hidden easter eggs lead to a 5th ending that ends face to face with Incident Zero, then credits.
**Incident Zero** is the novel's first known Ghuul: publicly believed to be the first ever, 200+ killed in a week, designated by the Logbook Drifters `[bible]`.

**Collecting:** nine hidden **Marks**, one per map. `[proposal]` Each is the Logbook Drifters' logo, an owl holding a lizard `[bible]`. Intersections may hold *clues* but not the marks. Each is hidden behind an action (stand in black rain at a spot, listen at 88.7 FM at a particular time, examine something in a way nothing else asks for), not a pixel hunt. Together the nine marks draw a **route on the field chart** that ends in M9.
`[open]` Your ARG has a "Node 09" and an 88.7 FM continuity `[wncore-radio]`. Nine marks and Node 09 line up. The hidden ending can optionally need one code from the website.

**The scene** `[proposal]`
1. At the end of the route, in M9: a roofed place, black rain outside. Under a roof the rain does not blind you `[code: "Get under a roof"]`.
2. She stands at the edge of the rain. Her hair is brown, since Ghuuls' hair turns brown in black rain `[bible]`. She is calm.
3. Face to face. No fight, no chase, no dialogue.
4. The credits roll **before the rain stops**.

**Rules** (these supersede the enemies spec's guardrail 7 where they conflict)
1. The game **never names her.** Players who read the novel know. `[open]` Agree?
2. **No event shown.** Not the transformation, not the killings. Only the meeting.
3. **No recognition.** She does not look at the Drifter as someone she knows. The Drifter is not Som.
4. **No explanation.** The Logbook gets one line: the registry designation.
5. **No "first Ghuul" truth.** The bible's "actual first Ghuul is an ancient being" stays out of the game entirely `[bible]`.

---

## 11. Companions

**Shu and Bimo's rift** (Part 1: "She will not stand near the dog. Whatever it is between them, I do not know it." `[code]`)
You are not sure whether to answer it. My recommendation, **not a decision**: keep the *cause* unanswered, make the *effect* matter through the Bond ledger, and give one hint per region, never a reveal. `[open]`

---

## 12. Time budget (an estimate)

| Block | Hours |
|---|---|
| M1 Station incl. Part 1 and hub visits | ~4.5 (`[open]` I could not measure Part 1) |
| M2–M4 | ~7.5 |
| M5–M6 | ~6 |
| M7–M9 | ~7 |
| Intersections | ~1.5 |
| **Total** | **~26** |

**Scope warning:** 9 maps at 2–3 hours each is a large build for one developer. Each needs terrain, props, creatures, tells, audio, a Logbook set, a turn, a WNCORE beat and a copy of the book. Recommended: ship **by region**, ship the ledgers and the endings screen early with stub maps so every release is a complete game, and let each map add depth rather than length. Intersections are the cheapest way to add exploration.

---

## 13. How this fits the systems already specced

| This draft | Where it plugs in |
|---|---|
| Regions = Acts | `PARTS` in the progression spec: Act 1 = Part 1 + Regions A and part of B; Act 2 = B end + C; Act 3 = D |
| Maps and intersections | One `MAPS` table with `kind: 'map' \| 'intersection'`; code `map` ids stay as technical scene ids |
| Ledgers | New pure module `ledgers.js`, node-tested like `core.js`; saved in `S` with a version bump |
| Trust | Hypotheses and note `source`/`status`, plus the `conflictsWith` marker from the mystery ledger |
| Counter copies | Notes with `source: 'Printed logbook'`; `m4` opens at Copy 1 |
| Comparison desk | The field chart's pins `[code: S.pins]` |
| Creatures | One new per map, per the enemies spec |
| Marks | Flags per map; the route is drawn by the field chart `[code: map3d.js]` |
| Hub changes | Region gates set flags that the station reads |

---

## 14. Guardrail check

| Risk | Status |
|---|---|
| Answers a mystery | None. Turns only |
| `m1` (the operators) | **Open.** Not chosen for a turn, but it is the opening hook |
| `m5` ("Who am I?") | Untouched. The Drifter gets "sees more", not an identity |
| The Unknown Man | In a Counter copy only. Not linked to the Ghuul or the Drifter |
| Incident Zero | One approved scene. Not named, no event, no recognition |
| What the creatures see | Never stated |
| Forbidden truth | Not touched |
| World-1 / The Beyonders | Not touched |
| The island | A setting, never an explanation |
| Counter-Drifter forgeries | Start at Copy 1; earlier pages are honest but fallible |

---

## 15. Open questions

1. **Where are the four operators?** How does the story close, or deliberately not close, its opening hook?
2. Is **the City** a map?
3. Do the four regions group as I proposed, and what are they called?
4. Is the **Meadow** an intersection between the station and Silvan, as I placed it?
5. Can the island be left, and is the place on no map **on** the island or past it?
6. Where did the **Counter-Drifters** come from, if the island is closed?
7. Name Incident Zero in the hidden ending, or leave it for novel readers?
8. Shu and Bimo: answer the rift or leave it?
9. Do the nine marks tie to the website's Node 09?
10. Should ending 4 take the other companion or the road forward?
11. Do you want a New Game+?
12. Is the **Embankment** an intersection, part of a map, or neither?

---

## 16. What this draft did not verify

For the v0.2 story sections I did not read `main.js`, `ui.js`, `map3d.js`, `radio.js` or `tests/`. I do not know the current length of Part 1, where the island sits geographically, or which of the repo's scenes you consider part of Map 1 beyond the station. All regions, maps, intersections beyond the four you named, ledger rules, endings and the time budget are proposals.

---

## 17. Enemy game behaviours `[proposal]`
I did not have `CYGNUS_ENEMIES_SYSTEM.md`. Check these against it; where they differ, the spec wins.

**Shared state machine:** `idle → notice → investigate → threaten → act → lose → return`
- **Senses:** sight cone (shorter in fog and night), hearing radius (run 10 m, walk 5 m, sneak 2 m; rain halves it).
- **Fairness:** every threat gives a tell at least 1.5 s before it can hurt. Every one can be avoided without a fight.
- **Memory:** it searches the last known spot for 8 s, then goes home.
- **Companion:** reacts 2 s before the player could know.

| Enemy | Map | Tell | Behaviour | Counterplay | Logbook unlock |
|---|---|---|---|---|---|
| Signs | M2 | Marks, broken brush | No AI; shows a patrol route | Read and reroute | 3 signs examined |
| Skoth | M2 | Rustle, then stillness | Stalks when unwatched, stops when faced | Keep facing it, back away | Watch it for 5 s |
| Infected | M3 | Eyeshine, whisper, scar | Acts friendly; turns only if crowded | Verify from distance, leave | All 3 tells seen |
| Glowbubs | M4 | Soft pulse | Drift toward dark when the lamp fails | Keep the lamp fed | Survive one lamp dip |
| Whites | M4 | Silence | Stand at light edges, advance in darkness | Stay lit, do not run | Observe 2 positions |
| Jawies | M5 | Clicking | Hunt by sound in small groups | Sneak, throw a decoy | Lure one away |
| Noire | M5 | A shadow with the wrong direction | Follows indoors, never in open daylight | Go to windows and doors | Note the shadow |
| Ghuul | M6, M8 | Radio static, companion freezes | Scripted sighting or presence only. No chase, no health bar | Hold still or leave | One cautious line |

**On failure:** wake at the last safe spot, lose supplies, keep Logbook pages. Kills raise the Method ledger toward "fight".
**Dev mode:** later add a creature spawner and sense-cone overlay.

## 18. Blender prompts for Gemini 4 Neon

**Paste this style block before each prompt:**
> Write a Blender Python script that builds one game creature for a 2D HD isometric pixel game. Low-poly (under 1,500 triangles), chunky readable silhouette, hand-painted pixel textures at 64×64 with Closest filtering, no smooth shading. Muted cold palette with one small accent. Orthographic camera, rotation X 54.736°, Z 45°. Render 8 directions to transparent PNG at 128×128, feet on a fixed pivot, no baked ground shadow. One moon-blue rim light and one soft key. Name objects clearly. No gore. Animations: idle (4 frames), move (8), notice (4).

The looks below are placeholders unless your enemies spec says otherwise.

1. **Skoth:** a lean, low four-legged stalker, long forelimbs, matte bark-brown hide, head held below the shoulders. Add a "freeze" pose.
2. **Infected:** an ordinary survivor in layered rain clothes. Wrongness is only a faint eyeshine and a small scar. Give a normal and a tell variant.
3. **Glowbubs:** a cluster of 3–5 translucent bulbs, pale teal emission, slow bob, no face.
4. **Whites:** a tall, thin, pale figure with no facial detail, arms still. Idle barely moves.
5. **Jawies:** small hunched runners, oversized hinged jaw, dull ochre accent. Add a 2-frame jaw click.
6. **Noire:** a flat, dark, soft-edged silhouette with slight depth, edges breaking into pixels.
7. **Ghuul (sighting only):** a distant human-shaped silhouette, long hair, completely still, readable at 48 px. Idle only, no attack animation.
8. **Signs (props):** claw-scored trunk, flattened grass patch, snapped branch. Static, 1 view each.

## 19. Day cycle and dev tools (patch for `feature/drifter-sprites`, base `b63d53f`)
- The 24 h clock and the on-screen time already existed. Dawn and dusk now run at 0.4× speed (full day about 17 min).
- Shadows are set to fall away from the sun and moon. Dawn and dusk shadows are longer. Check this by eye.
- "Moody atmosphere" is on by default (Display settings).
- Dev mode sits behind the small pen in the in-game Display settings. It skips travel locks, adds place buttons and pauses autosave. Turn it off and reload your save before normal play.
- The pointer is a pixel pen; text fields keep the typing cursor.
