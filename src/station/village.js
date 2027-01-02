import {loadImage} from './safe_img.js';
// Secluded Overgrown Village (Map 10) zone builder.
// Reuses existing shared ENV, MAP_ENV, MAP_LOOK, LIGHT, STORM, contact shadows,
// canopy shadow field, roof height atlas, and swept station collision solver.
import { createDayContactField } from './wet.js';
import { createCanopyShadowField } from './day_canopy_shadow.js';
import { bakeRoofs, showRoofs } from '../env/roof_height.js';
import {
  VILLAGE_ORIGIN,
  VILLAGE_BOUNDS,
  VILLAGE_LOCAL_FIELD,
  VILLAGE_SPAWN,
  VILLAGE_EXIT,
  villageElevationAt,
} from './village_layout.js';
import { buildVillageArchitecture } from './village_architecture.js';
import { buildVillageTerrain, villageSurfaceAt } from './village_terrain.js';
import { moveVillagePlayer } from './village_collision.js';
import { villageDoorObjects } from './village_interiors.js';
import { loadVillageRoses } from './village_rose_assets.js';
import { VILLAGE_EXTERIOR_NOTES } from './village_story.js';

const O = VILLAGE_ORIGIN;

export async function buildVillage({ T, sc, IM, PUD, ren, surfaceShadowUniforms }, progress = () => {}) {
  progress(0.08, 'Following the overgrown lane…');

  const group = new T.Group();
  group.position.set(O, 0, O);
  group.visible = false;

  const solids = [];
  const shadowCasters = [];
  const environmentObjects = [];

  const contact = createDayContactField(T, {
    ...VILLAGE_LOCAL_FIELD,
    // Maintain ~0.35m texels over the enlarged village.
    width: 752,
    height: 640,
  });
  const canopy = createCanopyShadowField(T, {
    ...VILLAGE_LOCAL_FIELD,
    // Same canopy silhouette sampling density, not a stretched old atlas.
    width: 1500,
    height: 1280,
  });

  progress(0.24, 'Raising the cottages and stone walls…');
  await buildVillageArchitecture({
    T,
    group,
    contact,
    shadowCasters,
    environmentObjects,
    solids,
  });

  progress(0.58, 'Clearing the moss and hedgerows…');
  const roseImages = await loadVillageRoses();
  for(const v of ['a','b']){
    const key='fol_pine_'+v+'_tree';
    roseImages[key]=await loadImage(new URL('../../assets/game/village_architecture/woodland/pine_'+v+'.png',import.meta.url).href,{label:key,w:80,h:138,required:true});
  }
  for(const n of ['pasture','path_atlas','grass_lush','grass_fine','grass_broad']){
    roseImages['meadow_'+n]=await loadImage(new URL('../../assets/game/village_architecture/meadow_ground/'+n+'.png',import.meta.url).href,{label:'meadow_'+n,w:n==='pasture'?1254:n.endsWith('atlas')?512:416,h:n==='pasture'?1254:n.endsWith('atlas')?512:80,required:true});
  }
  const terrain = buildVillageTerrain({
    T, surfaceShadowUniforms,
    IM: { ...IM, ...roseImages },
    ren,
    group,
    contact,
    canopy,
    solids,
    shadowCasters,
    environmentObjects,
  });
  if (terrain.ready) await terrain.ready;

  contact.finish();

  progress(0.86, 'Mapping rain shelter under the eaves…');
  const roofs = bakeRoofs(T, group, VILLAGE_BOUNDS, 1280, 1024, T.RedFormat);

  sc.add(group);
  progress(1, 'The village lies quiet.');

  const objects = [
    { ...VILLAGE_EXIT, n: 'Back to the wet road', t: 'f', to: 5 },
    ...villageDoorObjects(O),
    ...VILLAGE_EXTERIOR_NOTES(O),
  ];

  // Authoritative world-space colliders shared by gameplay and diagnostics.
  const worldSolids = solids.map(b => ({ ...b, x: O + b.x, z: O + b.z }));

  let meadowCameraPhase='peaceful';
  return {
    objects,
    spawn: { x: VILLAGE_SPAWN.x, z: VILLAGE_SPAWN.z },
    bounds: VILLAGE_BOUNDS,
    amb: [0.84, 0.90, 0.86],
    fog: 0x5c6e68,
    fogD: 0.0115,
    skyYaw: 0,
    shadowCasters,
    environmentObjects,
    ground:terrain.ground,
    rootedGrassCount:terrain.rootedGrassCount,
    surfaceAt: villageSurfaceAt,
    elev: villageElevationAt,
    setFlowerBlight: terrain.setFlowerBlight,
    getFlowerBlight: terrain.getFlowerBlight,
    setMeadowBlood: terrain.setMeadowBlood,
    setMeadowBloom: terrain.setMeadowBloom,
    getMeadowState: terrain.getMeadowState,
    get meadowNightGlow(){return terrain.getMeadowNightGlow();},
    // Visual phase only; a future authoritative encounter driver owns these calls.
    get meadowCameraPhase(){return meadowCameraPhase;},
    setMeadowCameraPhase(phase){if(['peaceful','reveal','combat','recovery'].includes(phase))meadowCameraPhase=phase;},
    diagnosticColliders() {
      return worldSolids.map(b => ({ ...b }));
    },
    movePlayer(o, dx, dz, r = 0.4, extraBoxes = [], circles = []) {
      moveVillagePlayer(o, dx, dz, r, worldSolids, extraBoxes, circles);
    },
    col(o, r = 0.4) {
      moveVillagePlayer(o, 0, 0, r, worldSolids);
    },
    setVisible(v) {
      group.visible = v;
      showRoofs(roofs, v);
      for (const caster of shadowCasters) caster.visible = v;
    },
    update(t, cam, W, tod, fog = null, lighting = null) {
      terrain.update(t, W, tod, lighting, fog);
    },
  };
}
