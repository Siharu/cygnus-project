# Environmental Storytelling and Landmark Specification — A Different Sky

> **Status note — 2026-12-17, source `0a17c45`:** Implementation note: four Silvan off-trail micro-landmarks and procedural micro-life audio were integrated at 32805f5. Preserve the enemy-free Silvan rule. Remaining proposals and visual/audio checks are not presumed complete.


> Saved 2026-12-16 from Gemini Neon world-design research.
> **Canon note (important):** The player is the anonymous **Logbook Drifter**. **Shu** is a **black female tuxedo cat** (companion, early warning) and **Bimo** is a **dark brown jolly German Shepherd** (companion, area scout). Where the raw notes below say "Shu raises a hand / steps / cups a hand", read **the Drifter** (player); Shu reacts as a cat (ears back, low crouch, tail bristle, watching the treeline).

## 1. Silvan Forest Off-Trail Micro-Landmarks (Map 1 — 0 Enemies)
| Landmark | Off-Trail Anchor | Visual Props | Examine Lines (≤20 words) | Audio / Weather Cue |
|---|---|---|---|---|
| **1. Half-Buried Relay Marker (`WNC-01B`)** | NW ridge spur, 14 m off switchback behind fallen timber | Tilted concrete stub, rusted pipe, cracked white porcelain insulator, moss decal, snapped ground wire | L1: *Stenciled 'WNC-01B' beneath wet moss. One porcelain insulator is cracked clean through.* / L2: *The grounding wire runs downhill into mud, snapped off an arm's length from the post.* | Soft 60 Hz hum + FM static swell within 6 m; rain drips off pipe rim |
| **2. Abandoned Forestry Camp** | Sheltered pine hollow east of mid-trail bend | Flat cedar stump, 2 inverted enamel tin mugs, cold ash decal, sagging canvas tarp, folded aluminum cot | L1: *Two tin mugs sit upside down on a flat stump. Cold ash has washed into the gravel.* / L2: *A canvas tarp still holds rainwater. Whoever folded the cot meant to come back.* | Radio hiss drops 3 dB in hollow; wind gusts ripple tarp |
| **3. Broken Footbridge** | Shallow creek ford off eastern spur | 4 tilted planks, mossy log wedged upstream, 2 skewed posts, bleached-yellow survey ribbon | L1: *Cedar planks sag into the creek. Fresh bark scrapes mark where high water dragged a log through.* / L2: *Yellow survey ribbon clings to the far railing, bleached nearly white by winter rain.* | Creek noise masks footsteps; faint 90.2 MHz carrier flutter on far wet bank |
| **4. Quiet Clearing & Stone Cairn** | SW dead-end old-growth pocket | Felled mossy cedar trunk, 12 stacked river stones, face-down brass pocket-compass without needle, dry ferns | L1: *Twelve pale river stones stacked beside a felled cedar. A pocket compass rests face-down without its needle.* / L2: *No wind reaches the floor here—only rain dripping off needles onto dry ferns.* | Wind ramps down to 15% inside 8 m radius; radio drops to dead silence |

## 2. Scenic Routes Atmospheric Foreshadowing (Maps 3–6 + Planned Rail-Crossing — Calm Pre-City)
- **Overlook (Map 3):** Distant crimson relay strobe (`#e83b3b` every 11 s) across valley clouds + crosswind guy-wire hum (Bimo pins ears toward valley; Shu crouches watching); secondary cooling steel weather-vane double-tick during wind lull.
- **Meadow (Map 4):** Approaching dark rain curtain swallows far treeline 15 s before droplets hit (Bimo lifts nose, falls in closer to Drifter); secondary 5-bird swallow scatter from culvert reeds.
- **Wet Road (Map 5):** Broad tarmac puddle reflects distant ruined skyline + faint 120 Hz transformer thrum; secondary swinging metal road reflector catching twilight flashes with rusty hinge squeak.
- **Embankment (Map 6):** Hollow 85–110 Hz metallic storm-drain pipe groan in rain; secondary snapped guy-wires singing Strouhal Aeolian tones (`f = 0.20 * U / D`) scaling with live wind speed.
- **Rail-Crossing (Planned):** Unmanned barrier arm shudders 8° in dusk gust with 2 dampened Risset crossing bell clangs; secondary puddle reflection between creosote ties + Bimo sniffing abandoned track-worker boot.

## 3. Diegetic Tool Placement Micro-Scenes (Zero Glowing Pickups)
1. **Collimated Lamp Lens** (Overlook concrete shelter): oiled rag + bullseye lens + empty thermos on metal desk under narrow skylight shaft; after pickup, flattened rag with clean dust circle remains.
2. **Waxed Storm Shell** (Silvan forestry shed): ajar door backlit by cool overcast sky; stiff olive-ochre waxed coat on iron peg above dripping boot-tray; after pickup, bare iron peg remains.
3. **Piton Rope** (Overlook gorge rock overhang): dry matte basalt shelf vs wet blue-sheen cliff; pale tan rope coil beside 2 hammered pitons & hammer; after pickup, pitons stay wedged in rock.
4. **Wind-Up Chime & Flares** (Ruined City transit kiosk): half-raised shutter, dim crimson emergency strip (`#e83b3b`) lighting brass chime + 3 red wax fusees in open ticket tin; after pickup, stained foam cutouts remain.
5. **Directional Radio Pre-Amp** (Ruined City broadcast annex): rain-lit window silhouettes hanging aluminum masthead pre-amp swaying on BNC coax below dark CRT rack; after pickup, unplugged coax hangs limp.

## 4. Procedural Audio & Micro-Life Checklist
- **Distant Train Bell in Wind** (Rail-Crossing, Embankment, Wet Road; wind > 4.5 m/s): 6 Risset sine partials `[0.56, 0.92, 0.923, 1.19, 2.0, 2.74]` at `f0 = 310 Hz`, distance LPF `1.2–1.8 kHz`.
- **Wet Crow Call** (Silvan, Overlook, Meadow, Rail-Crossing): FM sawtooth `600–780 Hz` modulated at `28–34 Hz`, formant bandpass `1.6 kHz`, 2–3 pulses.
- **Snapped Guy-Wire Hum** (Overlook, Embankment, City Annex): 2 detuned oscillators tracking wind via `f = 0.20 * U / 0.006`.
- **Bimo & Shu Micro-Life:** Bimo sniff-inspect near POI debris, rain-shake + droplet quads after rain, idle sit facing vistas; Shu ear-twitch & crouch toward valley/treeline.
- **Drip Resonance & Wind Micro-Particles:** Tin/puddle upward sine ping (`900 → 1450 Hz`) vs pine-needle thump (`320 → 190 Hz`); 40–60 pooled 2×2 px wind motes in 1 draw call.
