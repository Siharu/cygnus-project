# Experimental weather and unmarked compound pass

**Experiment only. Never merge into main or feature/env-bundle.**

- Embankment, Silvan, Overlook and city water use shared wind/drift and rain response. Calm conditions preserve the previous appearance; rough conditions use directional chop, rain rings and small crests. The embankment retains its live reflection.
- Canopy projection is rooted at soil height instead of rejecting buried sprite feet. Map 6 and 7 use directional silhouette batches; the existing individual object shadows remain.
- Shared world-space cloud transmission follows the visible low-cloud optical model and wind. The extra experimental daylight color/contrast/fog treatment is restricted to maps 6/7 rather than the rest of the game.
- The optional compound has reorganized props and tree placements, wet ground details, atmospheric fog and three native cutaway interiors: command post, mess and sleeping hut, and stores. Entrances, exits, room state and save/restore use explicit layout data. The rooms have no active power, extra supplies or explanation of the Blank Zone.
- The old generic entrance sign is replaced by an original Blender-authored GLB with distressed enamel and a scraped-away name. Source: tools/experiment_perimeter_sign.py. No name is established in canon.

Verification: 591 Node tests passed. Four assembled water shaders compiled and linked in native GLES, with byte-identical dry/calm fixtures and changed wind/rain/storm output. Real Three.js environment module renders: clear, rain, storm, crosswind, entrance, compound overview and night; no GL errors. These controlled renders are not full chapter playthroughs.

## Rain and interior refinement

The visual probe now uses the game's actual raindrop and ground-impact meshes, rather than only a wet weather state. Maps 6/7 have a bounded minimum projected ribbon width, shorter rain streaks, muted blue-gray highlights and impact splashes as rain begins. Other maps retain their prior profile. Rain is suppressed by the existing graphics option and indoors.

Map 7 registers five physical roofs from the transformed field models, including both tents and the scaled store. A shared quarter-unit roof-height texture blocks falling rain and general ground splashes beneath shelter. 75 roof-edge emitter points feed two batched gravity-driven drip and impact passes, with localized damp ground beneath the outlets. The roof atlas deactivates on exit/entry to avoid leaking coverage into other areas. Three rooms now use the original dedicated military and camp floor/wall/window sprites and the corresponding native furniture, with deliberate clear aisles and two local roof-seam leaks per room instead of blanket interior rain. No story reveals or replenishing items are introduced.

## Interior glass runoff

The compound's native four-pane windows use sparse, seeded gravity-driven rivulets. Individual drops descend gradually, leave a tapering wet trace and end their cycle invisibly behind the frame. Eight lanes per window are fed by rain intensity; the mullions are masked, and normal alpha blending replaces additive sparkling specks. Other rooms retain their original effect. The rain setting hides both local leaks and these window droplets; dry windows produce no runoff. Automated checks cover motion direction, speed, intensity, seeded variation and dry conditions.

## Global weather consistency

All eight outdoor maps are registered in the shared moisture model. Station and city already use live planar puddle reflections; Silvan, Overlook, Meadow and Wet Road retain their established local wet shading/sky reflection treatments. The embankment now also consumes accumulated film and pond state for its gravel wheel ruts, with wind/rain-distorted surface reflection. The compound uses the same shared state: damp film, deeper soil moisture, small irregular basins at low spots and eave outlets, roof shelter, rain ripples, and actual planar reflections of native buildings/foliage/props. The existing shared reflection target is reused, with exact transform restoration. Compound runoff and standing water visually differ: rain may stop long before the pools drain. The faster-draining raised road and flatter motor yard have distinct drainage settings.

All interior window paths now use the same gravity-driven wet-glass model with stable, non-emissive beads, local refraction if the pane has an actual world view, and pane-aware tracks. Original painted frames and open/broken windows remain intact. The native base keeps its painted glass; the station's scene-backed windows continue to show the actual exterior. The rain graphics setting and low weather tier suppress the surface animation in both paths.

The bounded simulation clock keeps lightning visible even when rendering drops frames. The actual exterior lightning value is retained, while room flashes depend on windows, door state and openings. Sealed rooms receive little or no sky flash; broken roofs receive a stronger one. Working fixtures are explicit: station rooms/occupied shelters retain their practical lights, radio-only pump is dim, and unpowered compound/ruin/watchtower lamps no longer emit phantom light. Modest backup-power boost applies only to eligible station circuits. No story state or lore changes.

Verification: 617 automated tests passed; controlled production renderer captured all 14 interiors with and without a storm lightning flash, and map 6/7 moisture cycles with no WebGL errors. Live station glass and compound ground are separately tested in the production renderer. These are controlled renders, not a complete chapter playthrough.
