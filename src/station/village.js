// Secluded Overgrown Village (Map 10) zone builder.
// Reuses existing shared ENV, MAP_ENV, MAP_LOOK, LIGHT, STORM, contact shadows,
// canopy shadow field, roof height atlas, and swept station collision solver.
import { createDayContactField } from './wet.js';
import { createCanopyShadowField } from './day_canopy_shadow.js';
import { bakeRoofs, showRoofs } from '../env/roof_height.js';
import {
  VILLAGE_ORIGIN,
  VILLAGE_BOUNDS,
  VILLAGE_SPAWN,
  VILLAGE_EXIT,
} from './village_layout.js';
import { buildVillageArchitecture } from './village_architecture.js';
import { buildVillageTerrain, villageSurfaceAt } from './village_terrain.js';
import { moveVillagePlayer } from './village_collision.js';
import { villageDoorObjects } from './village_interiors.js';
import { VILLAGE_EXTERIOR_NOTES } from './village_story.js';

const O = VILLAGE_ORIGIN;

export async function buildVillage({ T, sc, IM, PUD, ren }, progress = () => {}) {
  progress(0.08, 'Following the overgrown lane…');

  const group = new T.Group();
  group.position.set(O, 0, O);
  group.visible = false;

  const solids = [];
  const shadowCasters = [];
  const environmentObjects = [];

  const contact = createDayContactField(T, {
    x0: -68,
    z0: -68,
    x1: 68,
    z1: 68,
    width: 384,
    height: 384,
  });
  const canopy = createCanopyShadowField(T, {
    x0: -68,
    z0: -68,
    x1: 68,
    z1: 68,
    width: 768,
    height: 768,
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
  const terrain = buildVillageTerrain({
    T,
    IM,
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
  const roofs = bakeRoofs(T, group, VILLAGE_BOUNDS, 512, 512, T.RedFormat);

  sc.add(group);
  progress(1, 'The village lies quiet.');

  const objects = [
    { ...VILLAGE_EXIT, n: 'Back to the wet road', t: 'f', to: 5 },
    ...villageDoorObjects(O),
    ...VILLAGE_EXTERIOR_NOTES(O),
  ];

  // Authoritative world-space colliders shared by gameplay and diagnostics.
  const worldSolids = solids.map(b => ({ ...b, x: O + b.x, z: O + b.z }));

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
    rootedGrassCount:terrain.rootedGrassCount,
    surfaceAt: villageSurfaceAt,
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
      terrain.update(t, W, tod, lighting);
    },
  };
}
