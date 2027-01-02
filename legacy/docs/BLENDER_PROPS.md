# Blender prop brief: A Different Sky

> **Archived reference (2027-01-02):** Historical planning or checkpoint evidence only. Do not run the old installer/branch instructions against the current build. Use [current handoff](../../PROGRESS_STATUS.md), [roadmap](../../IMPROVEMENTS.md), and [archive index](README.md).

> **Status note — 2026-12-17, source `0a17c45`:** Historical art work order, not a current instruction to branch from main. Furniture is placed in ten rooms; overlap/visibility polish landed at 7354466. Preserve existing art and verify remaining room issues before modeling replacements.


A work order for a Claude session that has Blender. It makes the interior props this game is missing.
Read all of Part 1 before modelling anything. Then run the prompts in Part 3 one at a time.

## Part 1. The project

### Where it is
- Repository: https://github.com/Siharu/cygnus-project
- Branch: `main`
- Clone: `git clone --branch main https://github.com/Siharu/cygnus-project.git`
- Live build (still on the old address): https://drifter-tale.vercel.app
- The game was called "Drifter's Tale" and is now **A Different Sky**. Old names remain in some files.

### What it is
An isometric HD-2D exploration game set at WNCORE Station 01, a remote mountain relay station, part of the
Cygnus Signal Series. Three.js r128, plain ES modules, no build step. Quiet, post-collapse, lived-in and then
left. Rooms are cutaways: two far walls, a floor, and props drawn as flat sprites that always face the camera.

### Look at these before anything else
In `assets/game/interior/`: `office_chair.png`, `folding_chair.png`, `briefing_table.png`, `desk_radio.png`,
`workbench.png`, `filing_cabinet.png`, `lantern.png`.
In `assets/game/interior_hub/`: `cottage_p_table.png`, `cottage_p_armchair.png`, `cottage_p_stove.png`,
`cottage_p_wardrobe.png`, `booth_p_guard_desk.png`, `wtch_p_watchers_stool.png`, `shed_p_jerry_can.png`.
Also read `src/station/interior_layout.js`, `src/station/interiors_hub_layout.js` and the `mkSprite`
function in `src/station/interiors_hub.js`.

### Art style
- **Detailed pixel art**, not smooth 3D and not soft painting. Crisp, stepped edges.
- A **dark outline** around the silhouette and between major parts.
- Muted, dark, slightly desaturated colours: dark walnut, worn brown wood, blue-grey and olive painted
  metal, rust, faded red upholstery, brass, off-white paper.
- **Wear everywhere:** chipped paint, scratches, rust spots, grime in corners, plank grain, rivets, bolts.
- Hard-edged highlights along top edges and corners. Top faces are the lightest faces.
- Warm amber for lit lamps and fires; small cyan or green only for electronic screens and LEDs.
- Objects look used by people: a coat on a chair, a mug left on a desk. Never new, never clean, never glossy.

If your render looks like a clean 3D model, it is wrong. Fix the texture and post-process before going on.

### Camera and render
- Orthographic, true isometric: yaw 45 degrees, pitch 35.264 degrees downward.
  (The game camera sits at an equal offset on x, y and z.)
- In Blender: camera rotation X = 54.736, Y = 0, Z = 45 degrees.
- 1 Blender unit = 1 game unit. Render at **100 pixels per game unit**.
- For scale: indoors the player is about 3 units tall, wall panels are about 4 units wide, and the existing
  office chair sprite is 1.8 units wide.
- Transparent background. No ground plane, no cast shadow, no glow or bloom baked outside the object
  (the game adds light glows itself).
- No smooth anti-aliased fringe: alpha should be almost entirely 0 or 255, because the game discards
  pixels below 40% alpha.
- Suggested route to the pixel look: flat or stepped (toon) shading, nearest-neighbour textures, render at
  half size, reduce the palette, add a 1 px dark outline, then scale up 2x with nearest-neighbour.
  Compare against the reference sprites and adjust until the pixel size matches.
- Same lights for every asset. Set them up once, matching the references, and save them in a template file.

### Naming views
Name a view by the direction the **front of the object faces on screen**:
`_se` (lower right), `_sw` (lower left), `_ne` (upper right, we see its back), `_nw` (upper left, we see its back).

### What to deliver
- PNGs in `assets/game/interior_common/`, lowercase with underscores, cropped tight (2 px margin).
- `assets/game/interior_common/manifest.json`, one entry per PNG, in the shape the layouts already use:

```json
{ "chair_wood_se": { "w": 150, "h": 240, "ax": 0.5, "c": 0.15, "W": 1.5 } }
```

  `w`, `h` = image size in pixels. `W` = on-screen width in game units (`w / 100`).
  `ax` = anchor from the **left**, 0 to 1. `c` = anchor from the **bottom**, 0 to 1.
  The anchor is the point on the floor under the centre of the object. For wall items it is the bottom
  centre of the item. (Numbers above are only an example.)
- The `.blend` files in `art_source/blender/`.
- A contact sheet on a mid-grey background, with the new sprites beside two existing ones at the same scale.

### Rules
- Make **one chair first** (Prompt 1) and stop for the owner's approval before anything else.
- After each prompt, show the contact sheet and wait.
- Work on a new branch, `art/blender-props`. Do not push to `main`. Commit or push only when the owner asks.
- Do not change game code or existing art.
- Do not add readable text, logos, real brands or story clues to any prop. Papers and screens show
  illegible marks only. Story content is the owner's.

## Part 2. What is missing
Already in the game, so do **not** remake: office, folding and arm chairs, stools, tables and desks, beds,
wardrobe, filing cabinet, racks and shelves, stove, heater, radios, phones, generator, jerry cans, cable
drum, tool chest, tool board, pipes, pump, maps, whiteboard, clock, lantern, food, drink and field supplies.

Left out on purpose (no room needs them yet): toilet, washbasin, exam bed, medical cabinet, fridge, kitchen
counter, vending machine, keys.

## Part 3. The prompts
Sizes are width x depth x height in game units. They are starting points: check them beside the references.
Each prompt assumes Part 1.

### Prompt 1. Wooden chair (the style test)

```
Model one worn wooden chair, 1.2 x 1.2 x 2.2: four square legs, plank seat, two back slats, stretchers
between the legs. Dark walnut, edges rubbed pale, scratches, one slat slightly crooked. Match the chairs
drawn in cottage_p_table.png.
Render all four views: chair_wood_se, _sw, _ne, _nw.
Show chair_wood_se beside office_chair.png first. Stop until the owner approves the style.
```

### Prompt 2. Back views for desk chairs

```
Rebuild the office chair and folding chair so they match office_chair.png and folding_chair.png
(keep the coat on the folding chair). Their purpose is to let a chair face a desk, so the back views matter
most. Render office_chair_ne, office_chair_nw, folding_chair_ne, folding_chair_nw.
Match the existing sprites' on-screen size exactly: office chair 1.8 units wide, folding chair 1.5.
```

### Prompt 3. Bench

```
A plank bench without a back, 3.0 x 0.9 x 1.1, with iron brackets and worn patches where people sit.
Render bench_wood_se and bench_wood_sw.
```

### Prompt 4. Crate, box and barrel

```
crate_wood (1.4 x 1.4 x 1.3): nailed planks, corner braces, rope handle; versions closed and open
  (lid leaning against it, straw inside).
box_card (1.1 x 0.9 x 0.8): soft, taped, water-stained; versions closed and open.
barrel_metal (1.2 x 1.2 x 1.8): ribbed drum, dented, rust rings. Variants rust-red and olive.
pallet (2.2 x 1.8 x 0.3): broken slat.
Also one stacked group: two crates and a box, crate_stack.
```

### Prompt 5. Table clutter

```
Small objects that sit on table tops. Keep silhouettes bold so they read at small size.
mug_metal (0.3 wide, like the mugs in cottage_p_table.png), cup_tin, bowl, plate, plate_stack,
kettle (0.7, like the one on cottage_p_stove.png, without steam), pot_lidded (0.8), water_jug (0.6),
cutlery_loose. One view each, plus a tight group called crockery_set.
Anchor = bottom centre, so they can be placed on a surface at a given height.
```

### Prompt 6. Lamps

```
lamp_desk (0.7 x 0.7 x 1.2): jointed arm, as drawn on workbench.png. Views se and sw.
lamp_wall: caged bulkhead lamp, 0.6 wide, flat to a wall.
lamp_hanging: enamel shade on a short cord, 0.9 wide.
Every lamp needs _on and _off. The two versions must have identical size and anchor. "On" changes only the
bulb and the surfaces it lights; no halo outside the object.
```

### Prompt 7. Switches and power

```
Wall items: switch_wall (0.35 wide, _on and _off), outlet_wall (0.35), junction_box (0.6),
fuse_box (1.0 wide, 1.4 tall, _closed and _open with rows of ceramic fuses), conduit_straight (2.0 long).
Floor item: extension_cord_coil (1.0).
Render every wall item twice: _back (hangs on the wall along the screen's upper right) and _left (upper
left), skewed correctly for each wall. Compare with wall_map and the walls in assets/game/interior/.
```

### Prompt 8. Drawers and cabinets that open

```
drawer_unit (1.4 x 1.0 x 1.8): three drawers. cabinet_wood (1.8 x 0.9 x 2.8): two doors.
locker_metal (1.0 x 0.9 x 3.2): dented, vent slots.
Each needs _closed and _open with identical canvas size and anchor, so the game can swap them in place.
Views se and sw. Open versions show a few anonymous contents.
```

### Prompt 9. Tools and workshop clutter

```
wrench, hammer, screwdriver, pliers (table top, 0.4 to 0.7), toolbox_open (0.9),
hose_coil (1.0), valve_wheel (0.6, wall item, _back and _left), spare_parts_pile (1.4: gears, pipe ends,
bolts), gear_single.
```

### Prompt 10. Papers and office clutter

```
papers_loose (flat), clipboard, binder_stack, books_stack, book_open, pen_and_pencil_cup,
stapler, ledger. All table-top scale, one view each. No readable writing.
```

## Part 4. Check each batch before handing it over
- Same camera, lights and pixel size as the earlier batches.
- Looks like it belongs beside the reference sprites on the contact sheet.
- Clean transparent edges, no shadow or ground, nothing cut off.
- Every PNG has a manifest entry, and its anchor sits on the floor point.
- State pairs (on/off, open/closed) do not jump when swapped.
- Say plainly what you could not match.
