// ===== DRIFTER — THE WAY INTO THE "???" CITY (north of it) =====
// From the foot of the cliff the walk south runs: forest -> open woodland -> forest edge -> outskirts -> city.
// Nothing here loads separately: it is the top of the city map, so there is no cut between wild ground and street.
//   z -300..-262 forest · -262..-236 woodland · -236..-214 forest edge · -214..-190 outskirts
export const N0 = -300, CITY_EDGE = -190, HALF = 24;          // walkable half-width north of the city
export const trailX = z => z > -214 ? 0 : Math.sin((z + 214) * .075) * 5 * Math.min(1, (-214 - z) / 14);
export const wildness = z => Math.max(0, Math.min(1, (-200 - z) / 60));   // 1 deep forest .. 0 town

const TREES = ['fol_round_canopy_tree', 'fol_slim_canopy_tree', 'fol_wide_branching_tree', 'fol_young_tree', 'fol_banyan_tree'];
const UNDER = ['fol_dense_bush', 'fol_fern_clump', 'fol_low_wide_bush', 'fol_tall_wild_grass', 'fol_broadleaf_plant', 'fol_sapling'];

export function approach(seed = 0xA9907) {
  let a = seed;
  const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + R() * (b - a), pick = l => l[R() * l.length | 0];
  const out = { green: [], props: [], fences: [], lamps: [], buildings: [], rubble: [] };
  // trees: packed in the forest, thinning to a few by the first houses
  for (let z = N0 - 8; z < -192; z += 3.6) for (let x = -48; x <= 48; x += 4.4) {
    const px = x + rr(-1.6, 1.6), pz = z + rr(-1.4, 1.4), off = Math.abs(px - trailX(pz)), w = wildness(pz);
    if (pz < -294 || pz < -288 && Math.abs(px - 2) < 8 || off < (w > .6 ? 4.2 : 6.5) || R() > .12 + .72 * w) continue;
    // the camera looks in from +x,+z: trees on that side of the trail stay low near it, so the walker is not buried
    const cap = px > trailX(pz) ? off * .55 : off * 1.4 + 1, h = Math.min(off < 9 ? rr(5, 7.5) : rr(7.5, 12), cap);
    out.green.push(h < 4.5 ? [pick(UNDER), +px.toFixed(2), +pz.toFixed(2), +rr(1, 2.2).toFixed(2)] : [pick(TREES), +px.toFixed(2), +pz.toFixed(2), +h.toFixed(2)]);
  }
  for (let i = 0; i < 260; i++) {
    const z = rr(N0 - 4, -194), x = trailX(z) + (R() < .5 ? -1 : 1) * rr(2.6, 22);
    if (R() > .2 + .8 * wildness(z) || z < -294 || z < -289 && Math.abs(x - 2) < 5) continue;
    out.green.push([pick(UNDER), +x.toFixed(2), +z.toFixed(2), +rr(1, 2.8).toFixed(2)]);
  }
  for (const [k, x, z, s] of [['rok_43', -8, -292, .03], ['rok_41', 9, -292.5, .032], ['rok_35', -8, -258, .018], ['rok_40', 9, -244, .016]]) out.rubble.push([k, x, z, s]);
  // nobody has walked this ground: where there is room to pass it is grown over, thinning out only near the town
  for (let z = CITY_EDGE - 22; z > N0 + 6; z -= 1.15) for (let dx = -5; dx <= 5; dx += 1.25) {
    const pz = z + rr(-.55, .55), px = trailX(pz) + dx + rr(-.6, .6);
    if (R() > .15 + .75 * wildness(pz) || Math.hypot(px - 2, pz + 293.4) < 2) continue;      // the foot of the rope stays readable
    const k = R(), flat = k > .86;
    out.green.push([flat ? pick(['fol_creeping_groundcover', 'fol_fallen_leafy_branch']) : k > .55 ? pick(['fol_fern_clump', 'fol_broadleaf_plant']) : 'fol_tall_wild_grass', +px.toFixed(2), +pz.toFixed(2), +rr(.4, flat ? .8 : .95).toFixed(2)]);
  }
  // signs of people, more of them the further south
  out.fences.push(['p35', -9, -232, 'x', 1], ['p35', 5, -224, 'x', 1], ['p36', -14, -214, 'x', 2], ['p36', 7, -208, 'x', 2]);
  out.props.push(['p74', 3.5, -238], ['p71', -5.5, -219], ['p73', 7.5, -216], ['p69', -8, -204], ['p58', 8.2, -198], ['p56', -7.6, -195]);
  out.lamps.push([5.4, -218, 1], [-5.4, -206, 1], [5.4, -196, 0]);       // dead ones first, then one that still works
  out.buildings.push(['p27', -17, -212, 0], ['p25', 18, -204, 0], ['p4', -17, -198, 0]);
  return out;
}
