# Field location library

Serve the repository root over HTTP and open [the site viewer](../tools/field_preview.html). Rotate checks the backs of buildings and the open sides of the rooms. These are candidate sites for future chapters. No new map IDs or save fields are allocated.

| Key | Exterior | Interior | Reusable pieces |
| --- | --- | --- | --- |
| army | Command post and tent | Signal barracks | Bunks, signal desk, lockers, fuel drums, sandbags, cases |
| camp | Mess hut and ridge tents | Mess hall | Camp cot, bench, fire ring, aid chest, table |
| hospital | Four-storey hospital | Intake ward | Beds, IV poles, triage carts, lockers |
| school | District school | Classroom | Desks, chairs, blackboard, bookcase |

## Authoring and placement

Rebuild with Blender 4.3 from the repository root. The optional final argument writes an editable library with the models spaced apart for inspection.

```sh
blender -b -t 2 --python-exit-code 1 -P tools/location_models.py -- /tmp/field.blend
```

The game library lives in `assets/game/locations/field.glb`. Keep object names stable. With THREE and GLTFLoader present, call `const lib = await loadLocations(THREE)` from `src/station/locations.js` once when loading the destination. Use `lib.build('hospital', false)` for the yard and `lib.build('hospital', true)` for the ward. Each returns a group and local axis-aligned collision boxes. Each box has a centre x,z and half-extents rx,rz. Offset both the group and the boxes for the destination. Shared meshes use shared materials. Dispose shared resources only after unloading all instances.

Room sizes count 2.5 m squares. Each placement lists model name, x, z, optional quarter turns and optional height. Raised props share the supporting furniture's collision. Exteriors face +Z. The interior uses two cutaway walls and an opening at the south end of the west wall. Add map bounds, door transitions, interaction points and navigation tests when connecting a room. The exterior collision represents the entire shell. Windows have open frames for destination-specific views.

## Pixel art export

Serve the project root with `python3 -m http.server 3278`. With Playwright available, run this in another terminal. Set CHROMIUM_PATH only if using a system Chromium.

```sh
node tools/bake_field.mjs http://127.0.0.1:3278
```

The loader builds a nearest-filtered atlas in `src/station/field_paint.js` from the original cottage roof, floorboards, wall trim, bedding, depot masonry and office roof. The UV projections follow each mesh through rotation. The field sprite bake uses 39 pixels per metre with a 470 pixel width cap on large buildings. Keep the source PNGs alongside the library. The raw GLB alone will lack these painted surfaces.

The bake samples colour at double resolution. It reads depth at the final sprite size to ink silhouettes, recesses and contact shadows. The viewer applies the same treatment to assembled rooms. The raw GLB contains geometry and paint colours. The weathering shader lives in the loader and the outlines are baked into the PNGs.

Use `assets/game/locations/sprites/anchors.json` for the floor origin in pixels from the top left corner of each PNG. Scale images and anchors by the same ratio of target to baked pixels per metre. The exports show the initial isometric angle. For other angles use the 3D models.

## Bag and city

The viewer exposes `renderItem(id)` for transparent 112 px PNGs at the initial angle. Save the returned data URL as a PNG under `assets/game/props` using the same ID. The closed and open views use `fieldkit` and `fieldkit_open`. Only the closed ID occupies a bag slot. City-only food definitions live in `CITY_FOOD` in `props.js`. Place each once in `city_layout.js` and register the PNG in `story/items.js`. Keep IDs stable for collected items and quick slots.

Run `node --test --test-concurrency=1 tests/*.test.mjs` after changes.
