# Deepwood ecology (experimental only)

Author clarification, 2026-12-23: Drifter works for the Logbook Drifters faction; their emblem is an owl fighting a raven. The white owl in Deepwood is a quiet callback to that emblem, not proof of faction activity on the island. Its first clear sighting triggers the author's line: “Oh look, our mascot. Hah…” Once seen, the saved flag prevents repeated dialogue.

- Single white owl rests on a physical low bough of an old-growth tree. It watches a nearby player, flees if approached too closely, and shelters during heavy rain/black rain and storms. Darkness alone does not force the owl to roost; a daylight sighting remains possible.
- Ravens, woodpeckers, goldfinches and blue-and-gold macaws join the existing woodland birds. The raven and macaw artwork follows the author's real-bird reference photographs. Macaws have real elevated perches in separate canopy habitats. Each has a distinct native-style sprite set and weather-aware local behaviour.
- Does and stags have separately scaled silhouettes, directional anatomy and gait, a brief stare, and terrain-aware flight into forest cover. They are not catchable or combat targets.
- Fruit and berries use the existing finite, save-aware gathering system; no public regrowth timer is shown.

Keep all Deepwood changes on the experimental branch until the author explicitly calls for promotion.
- Smaller trees retain the original native painted foliage but have actual ascending wood forks emerging below the crown, with subordinate leaf groups physically supported by the fork tips. Apple trees retain a single harvest site with an asymmetric integrated fruiting crown. Old-growth trees vary across naturally exposed living limbs and broken snags above walking head clearance. Dedicated bird perches remain attached to real branch triangles.

## Reference birds, forest anatomy and lighting pass

- Raven, snowy owl and blue-and-gold macaw strips use six 96×96 poses from the author's photograph references; black raven feather variation and its heavier bill, snowy owl's yellow eyes and folded feathers, and macaw's teal/gold body and pale cheek remain species-specific. All six poses retain the two-texel transparent margin and one continuous silhouette. The game uses native nearest sampling, not anti-aliased sticker art.
- Wildlife continues using its painted feathers/skin. Per-sprite color and subtle directional shading use local canopy visibility, ambient sky, directional sun/moon, and lightning. It does not apply a new global color filter. Each grounded animal has a terrain-following contact shadow; each perched bird's contact lands on the ray-tested branch. The directional cast uses the current sprite's alpha mask. Dense shade, rain, altitude and shadow settings attenuate or suppress its cast naturally.
- Non-perch wood uses real closed tapered meshes, asymmetrical rising branches with physical length-scaled bark UVs, and true branching geometry beneath native leaf clusters. Lower old-growth limbs vary by direction; living ones favor nearby light gaps, and old snags remain sparse. All static branch vertices/normals/UVs are preserved when batching by material/tile.
- Each apple tree is still one physical tree and one harvest site. Its four unequal, fork-supported native atlas parts use the same material and change ripe/bare state together. No extra harvest or collider is created.

Visual acceptance is based on live renderer screenshots and actual game state, not standalone asset previews. Software rendering call counts are diagnostic, not a real-device frame-rate promise. The chapter-specific continuity audit is separate and does not modify the narrative.

### Local validation

- The integrated ecology pass rendered seven genuine gameplay views (trail, owl grove, lake, macaw, raven, raven with shadows disabled, and moonlit owl); no WebGL/page errors were reported. All 34 local birds sheltered in the storm check. Disabling shadows removed both local contact and directional cast meshes; daylight and moonlight produced distinct local natural irradiance.
- The final tree-only refinement was independently reviewed in all three actual game camera locations. Renderer draw calls for the staged scenes: tunnel 1,557; owl grove 1,418; lake 687. These are capture diagnostics, not FPS measurements. The geometry/texture test confirmed the dedicated perch geometry remained unchanged.
- The initial three-part crown passed harvesting but was visually rejected as too upright. The revised orchard-specific four-part crown was retested (see below).
- 98 focused Deepwood tests passed on the three-part revision; the complete repository suite passed 900/900 before the orchard-specific and Chapter 1 follow-up changes.


### Spreading wild apple correction (author feedback)

The preceding compact upright fruit crown was rejected because it resembled a shrub on a pole. Real apple trees commonly have shorter, gnarled branching trunks and spreading/open crowns ([Ohio State Malus morphology](https://u.osu.edu/plants/malus-sp/), [Iowa State apple tree description](https://naturalresources.extension.iastate.edu/forestry/iowa_trees/trees/apple.html)). The dedicated orchard plan now has a short crooked bole with low asymmetric curved scaffolds; existing root positions, collision radii and interaction points are preserved. Four distinct native painted leaf-only atlas regions retain open branch gaps while fruit clusters are sparse; all twelve oriented faces per apple use one material and share one resource record. No generic woodland tree or bird perch geometry was changed.

The independent reference checker verified all twelve actual orchard branch limbs clear the terrain/corridor. All 692 ordinary tree plans and their sampled/perch geometry remained byte-identical. Two actual same-game-camera captures confirmed the new broad silhouette and correct branch support; there were no rendering errors. A real E-key action updated all twelve faces together from the ripe map to the bare map, saved the day flag, and added exactly one apple. The orchard-specific/tree/fruit suite passed 23/23.
