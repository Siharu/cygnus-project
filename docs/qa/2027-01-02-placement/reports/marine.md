# Marine placement and source registration audit — report only

**Reviewed commit:** `d1853f8`, `experiment/map-integration`, actual checked-out production source.
**Scope:** Low Water (12), locked Listening Field (13), ship exterior (14), all active interior and weather decks (15,18–23), East Siding (16), island (17), Lantern Reef (26), hidden Backrooms (27); maps 24/25 are reserved, not active. No production edits, no browser, no claim of live art/camera acceptance. Numeric probes instantiate actual source geometry and layout functions; reported physical footprint, visible plate and light support semantics are distinct. Existing working 2.0 ship displacement and hunt bugs are not repeated here.

## P1 — coastal light orientation and positioning are not owned by each fixture

**Confirmed causal chain.** `src/station/tide/native.js:58–59` and `src/station/drift/layout.js:64` define every light only as `['street_lamp',x,z]`; no intended target, orientation, head joint, lamp type or mounting metadata. `tide/scenery.js:63–68,211–215` passes the same unmirrored screen-left lamp sprite to fixed iso billboard transforms; unlike the older land placement helper `main.js:648–660`, no mirror or target handling is supplied. Ground light uses an independent fixed offset center `(x-.72,z+.72)` and a reflection strip toward positive world diagonal at `tide/banks.js:68–81,142–143,238`. Enemy receiver repeats `(x-.73,z+.73,y3.45)` at `enemy_light.js:86–91`; it performs LOS but ground lamp pool does not. The underlying original asset is 69×135, pole pivot x50.5; warm glass mask (R>140,G>100,B<.85G, alpha>128 at top 40px) centroid (14.79,18.92) from 24 pixels. Actual arm extends left. Current coastal halo X=-1.033/Y=3.35 is approximate (measured sprite offset ~-1.137/3.338m in its image plane); do not infer exact physical 3D coordinates from this billboard alone.

### Quantitative examples (actual authored coordinates, local metres)

| Area | Lamps | Aim away from nearest route centre (negative dot with fixed arm direction) | Base centres below rendered water |
|---|---:|---:|---:|
| Low Water | 12 | 8 | 0 |
| Listening Field (locked) | 12 | 6 | 0 |
| East Siding | 9 | 1 | 0 |
| Island | 0 street lights | n/a | n/a |

Nearest-path aiming is a *placement candidate*, not proof every arm must point towards the path: lamp might deliberately illuminate service apron or quay. Confirm intended receiver area per post. Two concrete high-priority Low Water examples:

- **(-16,22)**: pole visual edge=-.478 (dry); fixed bulb ground location visual edge=.435 (water threshold .407); nearest lane projected direction points almost exactly opposite fixed lamp arm (dot=-.990). Numerical integration of the exact ground radial attenuation on .25m sample grid estimated **45.3%** of this lamp's positive field weight over rendered water. This is the user's report reproduced through source. Water reflection is legitimate for a deliberate pier-facing signal, but this post is on the pedestrian bank and has no such intent encoded.
- **(-3.1,34)**: lamp base centre inside ferry office core footprint, centre(-6,35), half extents(3,3); .32×.44m authored collider overlap. Fixed bulb/ground receiver (-3.82,34.72) lies further inside the office. The nearest route points almost opposite (dot=-.998). A legal dry ground position (-2.57,34.72) outside shell can get **.5625 raw lamp factor** through the wall under existing ground pool formula. The enemy path explicitly checks `lightVisible`, but ground pools sum without geometry visibility.

Source ray stress probe: quarter-metre samples in each positive lamp field, raw amount >.03, require dry/shore-safe outside building+body clearance, intersect a tall building rectangle along source-to-receiver segment. **1,052 per-lamp samples map12; 217 map13; 0 map16**. These are sample counts, not unique world-area counts. Building cores are used, not overhang art; ground lighting shader uses baked positive pool independently of sun occlusion. Hence merely flipping PNG art cannot fix all lighting.

**Fix acceptance:** create one fixture descriptor per lamp with stable object identity, surveyed pole/base/collider, intended receiver/aim, art transform/pivot, exact bulb socket from model or approved directional baked asset; emitter location, cone/omni classification, enabled/time state, ground/actor/water receiver and cast/visibility share the same world transform. For flat iso use approved mirrored art only on appropriate axis; use native 5/8-view pole or geometry for arbitrary directions. Correct (-3.1,34) position to dry lane clearance *outside* office and target (-16,22) toward approach. Maintain genuine harbor light exceptions, not blanket global flip. Test both day/night, bulb visibly attached under head, ground/actor shadows emanate from same source, no occluded pool behind buildings, water reflection only for intended visibility / actual wet receiver. Add data validator enforcing base/collision containment, dry support or explicit aquatic mount, target role and non-overlap with solids.

## P1 — East Siding west siding rail floats across part of channel

`src/station/drift/build.js:12–34`: independent horizontal tracks at y≈-.007/-.016, three ranges declared without grade/bridge support or terrain sampling. `tide/banks.js:60–61` lowers actual terrain to max(-1.6,-edge*.81). Source sample every .10m on each rail centreline (±.82m from track centre).

| Track | Samples | Over rendered water | >.10m clearance above actual terrain | Maximum gap |
|---|---:|---:|---:|---:|
| main x=-75…74, z=0 | 2,980 | 0 | 0 | .027m |
| west x=-58…-8, z=-5.9 | 1,000 | 65 | 93 | **1.264m** |
| east x=15…49, z=-5.9 | 680 | 0 | 0 | .027m |

Example west rail x=-20.3,z=-6.72: visual edge=.497, rail gap .396m. More extreme unsupported points recorded in `marine-ground-summary.json (full output reproduced by script)`. Real rails and sleepers need one surveyed grade or bridge/trestle supporting them. Do not bend railway tracks into wave surface; preserve rail direction and grade, add pilings/bridge or reshape bed only if ship/shore routes remain valid. Recompute both rail and collision/terrain support; add support tolerance <=.05m when not explicit bridge, and actual screenshot from 2 angles across water.

## P1 — physical deck props can be walked through despite raised geometry

- `src/station/drift/vessel.js:198–199` adds two 12×8.5m hydraulic folding cargo hatches, height .70m, without `block=true` (`fitBox` default false at line 43, only true pushes solid line 53). `ship.js:132` reports all deck height as zero. In production outer deck vessel geometry, hatch-centre points (-14,0) and (13,0) are both legal; sample .25m grid inset .30m and actual player clearance .40 found **1,353/1,472** west and **1,165/1,472** east points legal *inside* elevated visual mesh, excluding other existing blockers. These visually read as closed raised lids, not declared flat floor. Make them physical blockers with reliable perimeter gangway, or explicitly climbable surface with actual support height, entry/exit and shadows. Preserve ship transitions.
- `drift/deck_geometry.js:58–61` physical radar mast at roof(-30,-1.1), height 8.9m, 0.28m post and scanner. No collider; map20 vessel generated only two fan collision boxes. Exact mast centre legal at radius .4. Must block actual mast base, not scanner overhang. Height, shadows, body and camera should agree.
- Map14 “open personnel hatch” at(-21.4,1.95) is deliberately nonblocking to permit travel. Do not automatically solidify the entire opening. Add collider only to lip/raised walls and keep intentional interaction access. Confirm door threshold triggers from its approach. Exterior stair treads are decorative and separate travel marker, not physical height traversal: `vessel.js:174–176`; existing main exterior crew door at(-26,5.4). No claim of current stair softlock.
- Positive check: 12 authored deck-transition stair footprint rectangles (0.5×0.6 half extents, centres offset by +.52,+.24 per `deck_geometry.js:21–29`) all contained in deck bounds, zero intersections >.015m each axis with current generated solids. Existing previously reported movement-solver jumps remain separate algorithm defect; no unnecessary rearrangement of working stairs.

## P2 — deck emitter and light-blocker registration disagrees with geometry

- **Cargo hold wrong pallet shadow:** actual solid/visual cargo pallet at `(27,-4)` (`drift/deck_geometry.js:71–73`), practical field prop at `(27,+4)` (`drift/ship_interior_light.js:25–28`). Correcting just sign in a read-only copy of actual plan changed 291 quarter-metre light samples by >.005. Maximum level delta .161 at (25.75,-3.25), existing .504 vs actual corrected .344; symmetric ghost at (25.75,+3.25) existing .344 vs corrected .504. Derive light blocker from exact same prop records as visual/collision.
- Cargo hold practical sources at wall z±7.0, y3.75, vs visible fixtures z±7.28 and y3.7…3.88 (`deck_geometry.js:74`, `ship_interior_light.js:26`): small fixed offset may be intentional light projection, should use a physically meaningful socket rather than independent coordinates. Ordinary room lamp emitter z+.32/y2.4 vs actual mesh z+.14/y2.35; .08m projection beyond its face is plausible.
- **Invisible emitter candidates:** `ship_interior_light.js:28–33` creates 8 overhead catwalk pools, 4 corridor machinery pools, 1 bridge-corridor pool in addition to 24 room lamps and ten cargo lamps. No matching physical fixtures in catwalk geometry lines 76–99; corridor lamps not generated by same room descriptor (render only room lights, staircase marks). Add actual fixtures wherever decorative pools needed or remove phantom source, preserve local lighting readability. Exterior visible lamps in `vessel.js:168,173,194,259` and similar are baked lamp material channel; deck14 passes undefined interior plan, `ship.js:46`; no corresponding local deck practical field. Navigation mast light may be emissive-only by design but deck entrances/pier boarding should illuminate actual nearby surfaces.
- **Hidden hatch material/occlusion:** practical field created and bound before additional hidden maintenance enclosure is added (`ship.js:46–53`); `backrooms_entrance.js:22–37` creates independent solid walls and yellow seam glow but never registers these in prop/light plan, which still treats hold as unobstructed. Secret panel can remain eerie; source emitter for seam leakage must be constrained to real compartment surfaces, not bleed through opaque wall. Keep secret and no-save constraints.
- Acceptance: same fixture/prop descriptors for render/geometry, collision, light positions, blocked receiver segment. Unit tests read actual geometry/collider records; parity across all deck levels (no phantom emitters, no wrong-side shadow). Actual night and noon bridge/crew/hold/catwalk captures from two viewpoints and crossing each doorway. Existing player-dependent whole-batch tint issue already in 2.0, not a new finding.

## P2 — render bank and collision map need explicit agreement

`tide/layout.js:38–46,59–75` clamps against signed route/zone distance, `drift/layout.js:44–60,155–169` same for island/siding. `tide/banks.js:25–28` changes visual edge with shoreline offset, foundation terrace and grain; water rendered at -.33. In source sampled .5m grid, distinguish visual dry (edge≤.4074) vs logical permitted shore distance≤-.4, before checking solid objects. Body-radius buffer and intentional foundations/locked paths are included; not all differences are errors.

| Area | Visible dry but shore-denied m² (approx.) | More than +1m outside logical shore | Logical-clear but visually under water |
|---|---:|---:|---:|
| 12 | 684 | 17.5m² | 0 |
| 13 locked | 2,729.5 | 2,047.25m² | 0 |
| 16 | 1,053.25 | 147.5m² | 0 |
| 17 | 3,519.5 | 89.5m² | 0 |

Map13 is deliberately chapter-locked, but rendered 5.4m+ wider land and foundation extension with invisible boundary may confuse; sample (-40,-38.5) has shore7.603, visual edge.375, thus dry apparent support. Preserve gate lock; show inaccessible terrain with slope/fence/deep marsh/signed boundary. For active maps reconcile one logical/visual shore mask with explicit cosmetic shore margin, clear shoreline support and ground slope. No blanket expansion of collision onto sea.

Low Water six principal shell sampled core footprints are fully inside logical dry land; no authored props base centre under rendered water. Map13 three crate footprints overlap old buildings: crate(-3.9,35.5) / utility shed .47×.94m; crate stack(23,8)/depot .56×.76m; crate stack(-3.9,-12.4)/checkpoint .36×.16m. These are data footprint overlap candidates independent of visible sprites; adjust only after confirming intentionally tucked wall-side storage vs actual penetration. East Siding no authored prop-core overlaps. No overlap among shell centres claimed.

Island: 1256 decor records; two logical wet-centre records and one rendered-water base: legacy crystal `turq` at (11,-3), h10, visual edge1.403 -> actual seabed y≈-1.136, raw island elevation=0, generic burial only .14 (`scenery.js:29–31`, `env/environment_grounding.js:16–19`). Root anchor potentially ~1m above floor with visual root/ground mismatch; could be deliberately emergent rock but no explicit submerged footing. Align art/footing/collider at actual surface height or mark intentional deep rock. New expansion's authored clear placement test uses dry/legacy/walkway footprint checks and reserved approach clearances (`drift/layout.js:113–143`), so preserve those instead of inventing new map routes. Map17 no street lamps, original signal at landing is distinct.

## P2/P3 — Lantern Reef underwater visual/physical anchors and local light

- Positive: source 390 generated colony centres clear collider at root height, 0 colony tops above water, all five note sites and both defined link arrivals physically clear at specified depth. The island landing is active only; gallery 25 remains sealed/reserved, do not open by audit. 171 wide-card pair spacing candidates using conservative `distance<.4*(heightA+heightB)`; not proof of intersection (organic colonies overlap by design). Avoid bulk removal.
- `reef_native.js:167–174` forcibly sets **w=h=max(w,h)** for all hero plates. E.g. wreck declared place(16,13) becomes 16×16 card, physical collision in `reef_layout.js:43–54` is fixed rotated 13×3.2m with height2.75. Source plate art includes transparent padding and cannot be inferred directly as solid full card. Need measure actual alpha ground anchor/source-model dimensions per face; visually compare near hull and overlying swimmer at seabed and upper water. Reef spurs native geometry uses rock scale(r,.60h,.85r), rotated, centred floor+.38h; collider circular radius r and height h. Conservative collider may extend beyond actual visible rock in channels: sample art vs model bounds/raycast and maintain safe swimmer clearance, not perfect mesh collision.
- Underwater local pier/vent glows in `reef_native.js:120–124` actor fragment fixed coords(-1.8,41.2) and(-18,10); pier matches hero plate offset from active link and vent nominal observation site, but actual vent plate is placed at (x-.7,z-.7) lines182–183. Light should attach to actual vent aperture with water absorption and local obstruction. Only actor shader features those local terms; environment shares diving haze/day but not same luminaire descriptors. Use actual vent/pier art sockets for physical emission, apply same light to seabed/coral/body, distinguish natural caustic vs local glowing thing.
- Test geometry remains native and card roots sampled reef floor, not ground walking. Existing source tests explicitly require all notes/arrivals accessible and swimmer path clear from reefs. Don't call coral foliage visual overlap a collision bug.

## P2 — Backrooms fluorescent source leaks across solid procedural partitions

`src/station/backrooms.js:34–43` computes baked room pool as weighted average of 3×3 neighboring room tones without checking actual walls/door openings. Same deterministic room hash drives lit/dead fixture art and two orientations at lines103–107; floor/wall AO uses wall edges separately (45–57) but no light LOS. `update:128` modulates only lit texture material; baked floor/wall pool unchanged. A deliberately dead fixture remains dimmer, but actual neighboring bright light can leak through walls.

Source exact formula sampled over 41×41 cells (1,681): 164 dead and 1,517 lit, mean pool at dead centre .800 and lit 1.156. Found 107 closed lit/dead adjacent fully walled edges; probes ±.15m on each side often differ by only .031 (e.g cell(-15,-1) dark/right neighbor bright .890/.921). Those values are lampPool before wall-contact AO: demonstrate field doesn't own partition topology, not measured visual darkness. Need shared generated fixture position, active/dead state, directed downward emission, doorway/partition visibility (room-local field with portal contribution, not global brightness), flicker also modulates local receiver gently, not all rooms in sync. Preserve finite streaming and infinite deterministic connectivity. Backroom rooms intentionally have no furniture and no save/escape; wall geometry and collision already share deterministic edge generator; no demand to add furniture or exits here.

## Delivery and reproduction

- `marine-probe.mjs` / `marine-probe.json`: authoritative lamp transforms, sampled ground attenuation, ship fixtures and cargo correction, reef source placements, backroom field.
- `marine-ground-probe.mjs` / `marine-ground-summary.json (full output reproduced by script)`: shore mismatch, railway rail support, weather deck hatch and mast collision.
- `marine-occlusion-probe.mjs` / `marine-occlusion.json`: source light segments and structure/prop overlap probes.
- All run under Node with real current imports and production metadata. **No production changes or live acceptance.**
