# Drifter wardrobe (experimental)

This is isolated to experiment/area. The original painted 64 × 96 cells remain the default and were not repainted. The source atlases retain their existing row order, timings, pivots, dimensions and silhouettes.

## Art source and slots

assets/game/drifter_wardrobe has six sets: idle (6 × 8), walk (8 × 8), run (8 × 8), swing (6 × 8), roll (8 × 8) and climb/slide (8 × 2). Each contains individual transparent registered PNGs for skin, hair, detail, jacket, scarf, trousers, boots and backpack; a compact visible-surface mask; and a modest dark thermal-cloth underlayer. The manifest contains approximate per-frame head, neck, shoulder, hip, axis and contact anchors. These are derived from the original painted silhouette, not a skeleton from Blender. The layer extraction is conservative color/region segmentation; an artist should refine occlusion masks and underlayer for actual clothing removal, especially the roll cycle and backpack. No anatomy or original unseen body is implied; the base remains clothed.

tools/extract_drifter_wardrobe.py regenerates all registered assets using Pillow; it never writes original atlases. Run it again after intentional changes to source sprite frames.

## Using a seasonal outfit

The existing createPlayerSprites service accepts an optional outfit descriptor and exposes setOutfit(). It composites the selected atlas at build/switch time into the same one textured quad used by the player, not one mesh per garment. It preserves default source pixels, nearest filtering, existing outlined silhouette, sprite aspect, foot position, walk/run timing, dialogue and other state. Default uses the original source image to avoid a second browser alpha conversion.

The built-in winter-test is a mild slate/charcoal palette proof and not a fully redesigned snow coat. The runtime supports garment palette RGB gains and offset, hide (revealing the simple covered body underneath), or per-animation transparent replacement PNG image objects in layers. Example:

```js
PSPR.setOutfit('winter-test');
PSPR.setOutfit('default');
PSPR.setOutfit({
  id:'snow-coat',
  palette:{trousers:[.8,.9,1.1,2]},
  layers:{jacket:{idle:coatIdle,walk:coatWalk,run:coatRun,swing:coatSwing,roll:coatRoll,climb:coatClimb}}
});
```

All replacement images must be full registered source atlases of the same dimensions; transparent outside painted fabric. Author every frame for consistent coat shape/occlusion. Base artwork and visible face/hair stay protected. Current procedural interaction gestures borrow the composited idle head and torso and match the palette for generated sleeves and legs. A wholly new garment silhouette may still need bespoke action overlays/gesture geometry, roll coverage, and weather mask refinement. The experimental preview URL parameter ?outfit=winter-test enables the palette proof without changing the default or saved games. The demo isn't equipped by the story, intentionally: future map/outfit logic can pick the descriptor once wardrobe selection and persistence are designed. No stats or temperature mechanic was added.

Tests: node --test tests/drifter_wardrobe.test.mjs tests/drifter_poses.test.mjs
