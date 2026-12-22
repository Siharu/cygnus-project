// ===== DRIFTER — "???" CITY: THE OUTER DISTRICTS AND THE SOUTH SHORE =====
// The hand-placed core (city_layout.js) stays as it was. This grows a street grid round it, seeded so the city
// is the same on every visit, and lays out the beach and pier along the southern (+z) edge.
import { cityBuildingFootprint } from './city_modular.js';
import { MAP_ENEMIES } from './enemy_spawns.js';
import {BUILDINGS as AUTHORED_BUILDINGS} from './city_layout.js';

export const SHORE = { prom: 112, sand: 119, water: 133, pierW: 4.2, pierEnd: 170 };
export const ROADS_X = [-104, -54, 54, 104];          // north-south streets (plus the avenue at x = 0)
export const ROADS_Z = [-150, -106, -62, 62];         // east-west streets (plus the cross street at z = 9.5)
const CELLS_X = [[-150, -110.5], [-97.5, -60.5], [-47.5, -8.5], [8.5, 47.5], [60.5, 97.5], [110.5, 150]];
const CELLS_Z = [[-190, -156.5], [-143.5, -112.5], [-99.5, -68.5], [-55.5, 3], [16, 55.5], [68.5, 110.5]];
// district of each block, north row first; '.' is the hand-built core
const PLAN = [
  'ITTLTI',
  'ITDDTR',
  'RHPQHI',
  'HS..SI',
  'RH..TL',
  'MPSMPM',
];
const KINDS = {
  H: ['p4', 'p5', 'p7', 'p12', 'p17', 'p26', 'p1', 'p3', 'p8'],          // homes
  S: ['p11', 'p13', 'p14', 'p15', 'p16', 'p9', 'p10', 'p26', 'p17'],     // shop rows
  T: ['p1', 'p2', 'p3', 'p6', 'p7', 'p8', 'p18', 'p5'],                  // tall blocks
  I: ['p18', 'p19', 'p21', 'p22', 'p24', 'p41', 'p42', 'p37', 'p20'],    // industry
  R: ['p25', 'p27', 'p25', 'p27', 'p8', 'p2'],                           // collapsed
  M: ['p54', 'p43', 'p44', 'p40', 'p54', 'p26'],                         // seafront market
};
const MIRROR = new Set(['p1', 'p3', 'p7', 'p8', 'p12', 'p14', 'p26', 'p54']);   // no lettering on these
const CLUTTER = {
  H: ['p52', 'p58', 'p56', 'p71', 'p47'], S: ['p68', 'p71', 'p66', 'p69', 'p62', 'p63'], T: ['p71', 'p69', 'p50', 'p73'],
  I: ['p46', 'p48', 'p51', 'p53', 'p64', 'p65', 'p49'], R: ['p73', 'p55', 'p60', 'p50'], M: ['p65', 'p64', 'p66', 'p69', 'p51', 'p49', 'p52'],
  P: ['p58', 'p56', 'p71'], L: ['p73', 'p65', 'p53', 'p74', 'p55'],
};
const TREES = ['fol_banyan_tree', 'fol_round_canopy_tree', 'fol_wide_branching_tree', 'fol_slim_canopy_tree', 'fol_young_tree'];
const SCRUB = ['fol_dense_bush', 'fol_thorny_shrub', 'fol_flowering_bush', 'fol_low_wide_bush', 'fol_fern_clump', 'fol_tall_wild_grass', 'fol_broadleaf_plant'];
const WEEDS = ['fol_fern_clump', 'fol_tall_wild_grass', 'fol_creeping_groundcover', 'fol_fallen_leafy_branch', 'fol_broadleaf_plant'];
const ROCKS = ['rok_35', 'rok_37', 'rok_40', 'rok_41', 'rok_42', 'rok_43', 'rok_44', 'rok_45', 'rok_47'];
const FENCE = ['p28', 'p29', 'p31', 'p35'];

export const NOTES = [
  ['Seawall', -13, 115, 'Tally marks cut into the stone, in fives. The newest group has four strokes. The scratch for the fifth has been started.'],
  ['Pier end', 0, 166.5, 'Open water to the south. No lights on it. Your radio drops 88.7 and holds a clear, empty carrier, as if the other end is listening.'],
  ['Shoreline', 38, 127, 'Footprints come up out of the water and stop above the tide line. None go back.'],
];

export function expand(seed = 0x5EA17) {
  let a = seed;
  const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + R() * (b - a), pick = l => l[R() * l.length | 0];
  const out = { buildings: [], props: [], fences: [], lamps: [], green: [], rubble: [], backdrop: [], paving: [], yards: [], blocks: [] };
  const taken = [];                                   // footprints, so nothing is dropped inside anything else
  const free = (x, z, rx, rz = rx) => !taken.some(t => Math.abs(x - t.x) < t.rx + rx && Math.abs(z - t.z) < t.rz + rz);
  const claim = (x, z, rx, rz = rx) => taken.push({ x, z, rx, rz });
  for (const [, x, z] of NOTES) claim(x, z, 1.4);
  for (const e of MAP_ENEMIES[2].entries) for (const [x,z] of [[e.x,e.z], ...(e.patrol||[])]) claim(x,z,1.0);
  const foot = cityBuildingFootprint;
  const reserves=[[-63.9,4.75,2.5],[-77.19,30.72,2.5],[14.67,81.54,2.5],[125,47,2.5],[-32,-114.6,1.8],[-17.1,-114.6,1.8],[16.6,-114.6,1.8]];
  for(const [x,z,pad] of reserves)claim(x,z,pad);
  for(const x of[-32,-17.1,16.6])claim(x,-110.5,1.15,4.5);
  claim(-110,28.5,8,2.1);
  for(const e of MAP_ENEMIES[2].entries){const pts=e.patrol||[];for(let i=1;i<pts.length;i++){const [a,b]=pts[i-1],[c,d]=pts[i];const n=Math.ceil(Math.hypot(c-a,d-b)/1.4);for(let j=0;j<=n;j++)claim(a+(c-a)*j/Math.max(1,n),b+(d-b)*j/Math.max(1,n),1,1);}}
  for(const [k,X,Z,f] of AUTHORED_BUILDINGS){const q=foot(k,!!f),x=typeof X==='string'?+X.slice(1)+(X[0]==='e'?-q.a/2:q.a/2):X,z=typeof Z==='string'?+Z.slice(1)+(Z[0]==='s'?-q.b/2:q.b/2):Z;claim(x,z,q.a/2,q.b/2);}


  function scatter(list, x0, z0, x1, z1, n, add, pad = .8) {
    for (let i = 0, got = 0; i < n * 8 && got < n; i++) {
      const x = +rr(x0, x1).toFixed(2), z = +rr(z0, z1).toFixed(2);
      if (!free(x, z, pad)) continue;
      add(pick(list), x, z); claim(x, z, pad); got++;
    }
  }
  const prop = (k, x, z) => out.props.push([k, x, z]);
  const green = (k, x, z, h) => { out.green.push([k, x, z, +h.toFixed(2)]); };

  // A row is filled from the west and stops wherever the next building would not fit. Share out what is left over so
  // that its last building meets the east pavement too, and both sides of a north-south street have a straight front.
  function square(line, edge) {
    const n = line.length; if (n < 2) return;
    const end = line[n - 1].t, extra = edge - (end.x + end.rx);
    if (extra < .2 || extra > 9) return;                      // a big hole is a hole: leave it
    const dx = i => extra * i / (n - 1);
    const rowTaken = new Set(line.map(({t}) => t));
    if (line.some(({t},i) => taken.some(q => !rowTaken.has(q) && Math.abs(q.x-t.x-dx(i)) < q.rx+t.rx+.1 && Math.abs(q.z-t.z) < q.rz+t.rz+.1))) return;
    line.forEach(({ b, t }, i) => { b[1] = +(b[1] + dx(i)).toFixed(2); t.x = b[1]; });
  }

  // ---------- blocks ----------
  CELLS_Z.forEach(([z0, z1], j) => CELLS_X.forEach(([x0, x1], i) => {
    const kind = PLAN[j][i]; if (kind === '.') return;
    out.blocks.push({ x0, z0, x1, z1, kind });
    if(kind==='D'||kind==='Q'){
      // Deliberate groups in courtyards/plaza; clear pedestrian approaches.
      const points=kind==='D'?(i===2?[['p58',-27,-127],['p56',-20,-127],['p56',-43,-128]]:[['p58',25,-127],['p56',19,-127],['p56',41,-127]]):[['p58',31,-96],['p56',31,-92],['p58',13,-73],['p56',16,-75]];
      for(const[k,x,z]of points)if(free(x,z,1.2)){prop(k,x,z);claim(x,z,1.2);}
      if(kind==='Q')for(const[x,z]of[[12,-95],[12,-80],[31,-97],[32,-72]])if(free(x,z,2)){green('fol_round_canopy_tree',x,z,7.4);claim(x,z,2);}
      return;
    }
    if (kind === 'P') {                               // park: a cross of paths, trees, benches
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      out.paving.push([x0, mz - 2, x1, mz + 2], [mx - 2, z0, mx + 2, z1]);
      claim(mx, mz, (x1 - x0) / 2, 2.4); claim(mx, mz, 2.4, (z1 - z0) / 2);
      scatter(TREES, x0 + 3, z0 + 3, x1 - 3, z1 - 3, 9, (k, x, z) => green(k, x, z, rr(7, 12)), 2.8);
      scatter(SCRUB, x0 + 1, z0 + 1, x1 - 1, z1 - 1, 12, (k, x, z) => green(k, x, z, rr(1.8, 3.4)), 1.25);
      scatter(CLUTTER.P, x0 + 2, mz - 4.5, x1 - 2, mz + 4.5, 3, prop, 1.2);
      return;
    }
    if (kind === 'L') {                               // fenced vehicle yard, gate gaps in the south run
      out.yards.push([x0 + 1, z0 + 1, x1 - 1, z1 - 1]);
      for (let x = x0 + 2; x + 8 < x1 - 2; x += 11) out.fences.push([pick(FENCE), x, z1 - 1.5, 'x', 2]);
      for (let z = z0 + 2; z + 8 < z1 - 4; z += 9) { out.fences.push(['p34', x0 + 1.5, z, 'z', 2]); out.fences.push(['p34', x1 - 1.5, z, 'z', 2]); }
      scatter(CLUTTER.L, x0 + 4, z0 + 4, x1 - 4, z1 - 4, 9, prop, 1.6);
      scatter(['p20', 'p41'], x0 + 8, z0 + 8, x1 - 8, z0 + 14, 1, (k, x, z) => { out.buildings.push([k, x, z, 0]); const f = foot(k); claim(x, z, f.a / 2, f.b / 2); }, 5);
      return;
    }
    // rows of buildings, each row sharing a south frontage, filled from the south edge of the block northwards
    let zs = z1 - 2.1, last = '';
    for (let row = 0; row < 5; row++) {
      let x = x0 + 1.4 + rr(0, 1.2), depth = 0; const line = [];
      for (let tries = 0; tries < 24; tries++) {
        let k = pick(KINDS[kind]); if (k === last) k = pick(KINDS[kind]);
        const f = foot(k);
        if (x + f.a > x1 - .6 || zs - f.b < z0 + .4) continue;
        const flip = MIRROR.has(k) && R() < .45, fa = flip ? f.b : f.a, fb = flip ? f.a : f.b;
        if (x + fa > x1 - .6 || zs - fb < z0 + .4) continue;
        const cx = +(x + fa / 2).toFixed(2), cz = +(zs - fb / 2).toFixed(2);
        if (!free(cx, cz, fa/2+.1, fb/2+.1)) { x += 2; continue; }
        const lit = R() < .07 ? [[+rr(.28, .72).toFixed(2), +rr(.45, .68).toFixed(2)]] : null;
        out.buildings.push([k, cx, cz, flip ? 1 : 0, lit]); claim(cx, cz, fa / 2, fb / 2); last = k;
        line.push({ b: out.buildings[out.buildings.length - 1], t: taken[taken.length - 1] });
        x += fa + (kind === 'R' ? rr(3.4, 6.5) : rr(1.65, 3.2)); depth = Math.max(depth, fb);
      }
      if (!depth) { zs -= 2; if (zs < z0 + 5) break; continue; }
      square(line, x1 - 1.4);
      zs -= depth + (kind === 'R' ? rr(5.2, 7.2) : rr(5.0, 6.6));      // back lanes wide enough to be seen in
    }
    scatter(CLUTTER[kind], x0, z0, x1, z1, kind === 'R' ? 6 : 3, prop, 1.3);
    scatter(WEEDS, x0, z0, x1, z1, 4, (k, x, z) => green(k, x, z, rr(.9, 1.9)), 1.05);
    if (kind === 'R') scatter(ROCKS, x0 + 1, z0 + 1, x1 - 1, z1 - 1, 6, (k, x, z) => out.rubble.push([k, x, z, +rr(.014, .024).toFixed(3)]), 1.3);
    if (kind === 'H') scatter(TREES, x0, z0, x1, z1, 2, (k, x, z) => green(k, x, z, rr(6, 9)), 2.0);
  }));

  // ---------- street lamps along every new street, alternating kerbs ----------
  const inCore = (x, z) => Math.abs(x) < 47.5 && z > -55.5 && z < 55.5;
  const nearZ = z => [...ROADS_Z, 9.5].some(r => Math.abs(z - r) < 9), nearX = x => [...ROADS_X, 0].some(r => Math.abs(x - r) < 10);
  const lamp = (x, z, i) => { if (inCore(x, z) || !free(x, z, .6)) return; out.lamps.push([x, z, R() < .4 ? 1 : 0]); claim(x, z, .6); };
  for (const rx of [...ROADS_X, 0]) for (let z = -184, i = 0; z < 108; z += 17, i++) if (!nearZ(z)) lamp(rx + (i % 2 ? 5.2 : -5.2) * (rx ? 1 : 1.42), z, i);
  for (const rz of [...ROADS_Z, 9.5]) for (let x = -143, i = 0; x < 148; x += 21, i++) if (!nearX(x)) lamp(x, rz + (i % 2 ? 5.2 : -5.2), i);

  // Keep the junction circuit live without changing the seeded scatter sequence.
  for (const lamp of out.lamps) if (Math.hypot(lamp[0],lamp[1]+150)<20 || Math.hypot(lamp[0],lamp[1]+106)<22) lamp[2]=0;

  // ---------- abandoned things on the pavements ----------
  for (const rz of ROADS_Z) scatter(['p74', 'p71', 'p69', 'p73', 'p55'], -148, rz + 4.2, 148, rz + 6, 3, (k, x, z) => { if (!inCore(x, z) && !nearX(x)) prop(k, x, z); });

  // ---------- the south shore ----------
  for (let x = -146; x < 148; x += 19) lamp(x + (Math.abs(x) < 12 ? 14 : 0), 113.4, 0);
  for (let x = -148; x < 140; x += rr(13, 22)) if (Math.abs(x + 4) > 14) out.fences.push([pick(['p35', 'p36', 'p75']), +x.toFixed(1), 119.4, 'x', 1 + (R() * 3 | 0)]);
  claim(0, 126, SHORE.pierW + 2, 10);
  scatter(ROCKS, -150, 122, 150, 131.5, 46, (k, x, z) => out.rubble.push([k, x, z, +rr(.009, .019).toFixed(3)]), 1.4);
  scatter(['fol_fallen_leafy_branch', 'fol_creeping_groundcover'], -150, 120, 150, 129, 26, (k, x, z) => green(k, x, z, rr(.8, 1.6)), .9);
  scatter(['fol_tall_wild_grass', 'fol_tall_wild_grass', 'fol_fern_clump'], -150, 119.6, 150, 123.5, 120, (k, x, z) => green(k, x, z, rr(.7, 1.7)), .5);
  scatter(['fol_tall_wild_grass'], -150, 123.5, 150, 127.5, 30, (k, x, z) => green(k, x, z, rr(.5, 1)), .5);
  scatter(['p73', 'p65', 'p64', 'p52', 'p60'], -146, 121, 146, 130, 18, prop, 1.5);
  scatter(['p58', 'p71', 'p68'], -145, 113, 145, 117, 14, prop, 1.2);

  // ---------- ruined blocks beyond the walk limits (north, west, east) ----------
  const tall = ['p1', 'p6', 'p8', 'p2', 'p3', 'p7', 'p18'], low = ['p25', 'p27', 'p39', 'p32'];
  for (let x = -164, i = 0; x < 168; x += 11.5, i++) if (Math.abs(x) > 34) out.backdrop.push([tall[i % 7], x, -199 - (i % 3), i % 2]); // open where the trail comes in
  for (let z = -188, i = 0; z < 108; z += 11.5, i++) { out.backdrop.push([tall[(i + 3) % 7], -160 - (i % 2) * 2, z, i % 2]); out.backdrop.push([low[i % 2], 160 + (i % 2) * 3, z]); }
  return out;
}
