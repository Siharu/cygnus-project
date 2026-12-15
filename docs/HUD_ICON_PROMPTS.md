# HUD icon prompts (hand-made, matching the game's style)

For an image generator that can output pixel art (Gemini, Midjourney, etc.), then clean up by hand. Each prompt = STYLE BLOCK + the icon line.

**Export:** transparent PNG, drawn at 32x32 (generate bigger, e.g. 512x512 on a 32x32 grid, then downscale with nearest-neighbour). File names as listed, into `assets/game/hud/`. Optionally a second tinted 'lit' state per dock icon (brighter, amber rim): `name_lit.png`.

**Check each icon:** (1) readable at 16 px on a dark and a bright background, (2) one clear silhouette, (3) only palette colours, (4) no anti-aliased edges, (5) same outline weight and light direction as the others. Regenerate the whole set together so the style stays consistent; fix outliers by hand.

## STYLE BLOCK (paste at the start of every prompt):
Detailed pixel-art game UI icon, drawn on a 32x32 pixel grid, viewed straight on, single object centred with 2 px padding. Hard stepped pixel edges, NO anti-aliasing, NO blur, NO gradients, NO smooth shading, NO glow. A 1 px near-black outline (#05060a) around the silhouette and between major parts. Muted, worn, weathered colours with 3 to 4 tones per material, only from this palette: outline #05060a, cream #f1e4bd, gold #d9a441, dark brown #8a6a34, slate blue #6f9fb5, moss green #7fb86a, rust red #c8604f, signal amber #e0a642, cold teal #a6d6cf. Top-left light source, one dark pixel row on the bottom and right edges for weight. Quiet, post-collapse, lived-in then left: slightly scratched, nothing shiny or cartoonish, no text, no letters. Fully transparent background (PNG with alpha). It must stay readable when shown at 16 to 24 px on a dark or bright scene.

## DOCK (bottom right, tapped constantly)

### log.png: Logbook
`log.png`

> [STYLE BLOCK] Icon: a closed field logbook, worn leather cover with a cream page edge, a frayed cloth bookmark ribbon and a small brass corner.

### bag.png: Bag
`bag.png`

> [STYLE BLOCK] Icon: a small canvas shoulder bag, buckled flap, one strap, patched stitching, a rust-red stripe.

### map.png: Chart
`map.png`

> [STYLE BLOCK] Icon: a folded paper chart, three panels, creased, a few faint route lines in teal ink and one rust-red mark.

### sneak.png: Sneak
`sneak.png`

> [STYLE BLOCK] Icon: a single boot print seen from above, stepping softly, with three short fade lines behind it showing quiet movement.

### scout.png: Scout
`scout.png`

> [STYLE BLOCK] Icon: a small dog head in profile (a companion scout), ears up, alert, a thin collar, facing right.

### compass.png: Wayfinder
`compass.png`

> [STYLE BLOCK] Icon: a round field compass, brass case, cream face, a rust-red north needle and a small teal east point, slightly dented.

## SYSTEM BUTTONS

### question.png: Help
`question.png`

> [STYLE BLOCK] Icon: a worn brass question mark carved on a small round plate, scratched.

### menu.png: Settings
`menu.png`

> [STYLE BLOCK] Icon: a rusted cog wheel with eight teeth and a dark centre hole, one tooth chipped.

### mark.png: Waypoint mark
`mark.png`

> [STYLE BLOCK] Icon: a downward-pointing amber marker (like a map pin made of folded metal), a thin dark hole in the middle, a tiny shadow below.

## SETTINGS TABS

### save.png: Saves
`save.png`

> [STYLE BLOCK] Icon: a small steel save-card or floppy-style memory plate with a notch and a label area, slightly scratched.

### audio.png: Audio
`audio.png`

> [STYLE BLOCK] Icon: a speaker cone with two curved sound waves, cream and gold, one wave broken.

### display.png: Display
`display.png`

> [STYLE BLOCK] Icon: a small old CRT monitor, a teal screen with one scanline highlight, a dark bezel.

### controls.png: Controls
`controls.png`

> [STYLE BLOCK] Icon: a worn game pad shape from above, a cross pad and two round buttons in dark brown and gold.

## SUPPLIES AND VITALS (also used in the bag)

### food.png: Food
`food.png`

> [STYLE BLOCK] Icon: a dented tin can, torn paper label in rust red, a ring-pull lid, a small cream highlight.

### drink.png: Water
`drink.png`

> [STYLE BLOCK] Icon: a plastic water bottle, slightly crushed, half full, a slate-blue cap, blue water with one cream highlight.

### kit.png: Medkit
`kit.png`

> [STYLE BLOCK] Icon: a small first-aid tin, a rust-red cross on a cream panel, a metal clasp, scuffed.

### box.png: Supply box
`box.png`

> [STYLE BLOCK] Icon: a nailed wooden supply crate with a short rope handle and a cracked plank.

### stamina.png: Stamina
`stamina.png`

> [STYLE BLOCK] Icon: a lung or breath puff: two soft cream wisps rising from a small boot, simple, no face.

## WEATHER AND TIME (top-left status, 20 px wide when shown)

### wx_clear.png: Weather: clear
`wx_clear.png`

> [STYLE BLOCK] Icon: a small sun disc with eight short rays, gold with a cream centre, one ray slightly shorter.

### wx_cloudy.png: Weather: cloudy
`wx_cloudy.png`

> [STYLE BLOCK] Icon: a flat-bottomed cloud, cream and slate-blue, a small gold sun edge peeking from behind.

### wx_mist.png: Weather: mist
`wx_mist.png`

> [STYLE BLOCK] Icon: three stacked horizontal wavy bars fading in tone from cream to teal, no outline on the faintest bar.

### wx_rain.png: Weather: drizzle and rain
`wx_rain.png`

> [STYLE BLOCK] Icon: a slate-blue cloud with four short slanted rain streaks in teal.

### wx_storm.png: Weather: storm
`wx_storm.png`

> [STYLE BLOCK] Icon: a dark slate cloud with one amber lightning bolt, two rain streaks.

### wx_black.png: Weather: black rain
`wx_black.png`

> [STYLE BLOCK] Icon: a near-black cloud with sickly dark-green rain streaks and a single rust-red drip, unsettling.

### tm_day.png: Time: day
`tm_day.png`

> [STYLE BLOCK] Icon: a half sun above a short horizon line, gold on cream.

### tm_night.png: Time: night
`tm_night.png`

> [STYLE BLOCK] Icon: a thin crescent moon with one star, cream and cold teal.

### sig.png: Signal strength
`sig.png`

> [STYLE BLOCK] Icon: four vertical signal bars rising in height, left to right, in teal; also draw a version with only one bar lit.


## Optional extras
- `obj_diamond.png`: an amber diamond marker with a dark outline (the objective label; currently CSS).
- `pin.png`: a small rust-red map pin for player waypoints.
- `autosave.png`: a tiny notebook with a spinning-arrow tick, for the autosave note.

Total: 27 icons plus 3 optional.
