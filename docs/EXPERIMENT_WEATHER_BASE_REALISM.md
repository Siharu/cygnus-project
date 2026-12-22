# Experimental weather and unmarked compound pass

**Experiment only. Never merge into main or feature/env-bundle.**

- Embankment, Silvan, Overlook and city water use shared wind/drift and rain response. Calm conditions preserve the previous appearance; rough conditions use directional chop, rain rings and small crests. The embankment retains its live reflection.
- Canopy projection is rooted at soil height instead of rejecting buried sprite feet. Map 6 and 7 use directional silhouette batches; the existing individual object shadows remain.
- Shared world-space cloud transmission follows the visible low-cloud optical model and wind. The extra experimental daylight color/contrast/fog treatment is restricted to maps 6/7 rather than the rest of the game.
- The optional compound has reorganized props and tree placements, wet ground details, atmospheric fog and three native cutaway interiors: command post, mess and sleeping hut, and stores. Entrances, exits, room state and save/restore use explicit layout data. The rooms have no active power, extra supplies or explanation of the Blank Zone.
- The old generic entrance sign is replaced by an original Blender-authored GLB with distressed enamel and a scraped-away name. Source: tools/experiment_perimeter_sign.py. No name is established in canon.

Verification: 591 Node tests passed. Four assembled water shaders compiled and linked in native GLES, with byte-identical dry/calm fixtures and changed wind/rain/storm output. Real Three.js environment module renders: clear, rain, storm, crosswind, entrance, compound overview and night; no GL errors. These controlled renders are not full chapter playthroughs.
