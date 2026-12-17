// ===== A DIFFERENT SKY — SILVAN OFF-TRAIL MICRO-LANDMARKS (Map 1) =====
// Four quiet, lived-in-then-left off-trail vignettes per docs/ENV_STORYTELLING_SPEC.md:
//   1. Half-Buried Relay Marker (WNC-01B) — NW ridge spur, 14 m off trail
//   2. Abandoned Forestry Camp            — sheltered pine hollow off mid-trail bend
//   3. Broken Footbridge                  — shallow creek ford off eastern spur
//   4. Quiet Clearing & Stone Cairn       — SW dead-end old-growth pocket
// Pure data definitions are exported for unit tests without Three.js.

export const SILVAN_MICRO_LANDMARKS = [
  {
    id: 'silvan_wnc01b',
    n: 'Relay marker WNC-01B',
    anchorX: -76,
    side: -1,
    offset: 13.5,
    note: "Stenciled 'WNC-01B' beneath wet moss. One porcelain insulator is cracked clean through. The grounding wire runs downhill into mud, snapped off an arm's length from the post.",
    acoustic: { kind: 'relay_hum', radius: 7.5 },
  },
  {
    id: 'silvan_camp',
    n: 'Abandoned forestry camp',
    anchorX: -12,
    side: 1,
    offset: 11.0,
    note: 'Two tin mugs sit upside down on a flat stump. Cold ash has washed into the gravel. A canvas tarp still holds rainwater. Whoever folded the cot meant to come back.',
    acoustic: { kind: 'hollow', radius: 8.0 },
  },
  {
    id: 'silvan_footbridge',
    n: 'Broken footbridge',
    anchorX: 50,
    side: 1,
    offset: 4.5,
    note: 'Cedar planks sag into the creek. Fresh bark scrapes mark where high water dragged a log through. Yellow survey ribbon clings to the far railing, bleached nearly white by winter rain.',
    acoustic: { kind: 'creek', radius: 7.0 },
  },
  {
    id: 'silvan_cairn',
    n: 'Quiet clearing & stone cairn',
    anchorX: -46,
    side: -1,
    offset: 14.0,
    note: 'Twelve pale river stones stacked beside a felled cedar. A pocket compass rests face-down without its needle. No wind reaches the floor here—only rain dripping off needles onto dry ferns.',
    acoustic: { kind: 'quiet_clearing', radius: 9.0 },
  },
];

/**
 * Clamp and nudge a candidate local Silvan coordinate so it stays safely inside
 * player walk bounds and clear of the river channel.
 */
export function resolveSafeLandmarkPos(candX, candZ, { px = 112, pz = 36, riverD, side = 1 } = {}) {
  const x = Math.max(-px, Math.min(px, candX));
  let z = Math.max(-pz, Math.min(pz, candZ));
  if (typeof riverD === 'function') {
    for (let i = 0; i < 12 && riverD(x, z) < 2.8; i++) {
      z = Math.max(-pz, Math.min(pz, z + (side || 1) * 1.4));
    }
    if (riverD(x, z) < 2.8) {
      for (let i = 0; i < 16 && riverD(x, z) < 2.8; i++) {
        z = Math.max(-pz, Math.min(pz, z - (side || 1) * 1.4));
      }
    }
  }
  return [x, z];
}

/**
 * Resolve all 4 Silvan off-trail landmark local coordinates upfront so forest.js
 * can reserve open canopy clearings BEFORE scattering trees.
 */
export function resolveAllSilvanLandmarkSpots({ px = 112, pz = 36, trailAtX, riverD } = {}) {
  return SILVAN_MICRO_LANDMARKS.map(def => {
    const base = trailAtX(def.anchorX);
    const [lx, lz] = resolveSafeLandmarkPos(base[0], base[1] + def.side * def.offset, {
      px,
      pz,
      riverD,
      side: def.side,
    });
    return { def, lx, lz };
  });
}

/**
 * Build the 4 Silvan off-trail micro-landmarks into the forest scene group.
 * Returns { zones, update(t) } so forest.js can animate wind-fluttering tarp/ribbon
 * and expose acoustic proximity zones without touching any Lane A files.
 */
export function buildSilvanLandmarks(ctx) {
  const { T, grp, OX, OZ, PX, PZ, trailAtX, riverD, FOB, put, rock, addPlaced, spots } = ctx;
  const animated = [];
  const zones = [];

  const mkMat = (hex, extra = {}) => new T.MeshLambertMaterial(Object.assign({ color: hex }, extra));
  const mConcrete = mkMat(0x7c807b);
  const mRust = mkMat(0x6b4532);
  const mPorcelain = mkMat(0xe8e5dc);
  const mWire = mkMat(0x1b1d20);
  const mWood = mkMat(0x5e4733);
  const mWoodWet = mkMat(0x46372a);
  const mAsh = new T.MeshBasicMaterial({ color: 0x1d1e1f, transparent: true, opacity: 0.72, depthWrite: false });
  const mMug = mkMat(0xb6c0c2);
  const mTarp = mkMat(0x576950, { side: T.DoubleSide });
  const mAlum = mkMat(0xa8afb4);
  const mRibbon = mkMat(0xe5d46e, { side: T.DoubleSide });
  const mStone = mkMat(0xb6bbb4);
  const mBrass = mkMat(0xc4a14a);

  const list = spots || resolveAllSilvanLandmarkSpots({ px: PX - 5, pz: PZ - 4, trailAtX, riverD });
  for (const { def, lx, lz } of list) {
    const wx = OX + lx, wz = OZ + lz;
    addPlaced(lx, lz, 4.2);

    const g = new T.Group();
    g.position.set(wx, 0, wz);
    g.scale.setScalar(1.35);
    grp.add(g);

    if (def.id === 'silvan_wnc01b') {
      // Tilted concrete stub + rusted steel pipe + cracked porcelain insulator + snapped wire
      const stub = new T.Mesh(new T.BoxGeometry(0.42, 0.55, 0.42), mConcrete);
      stub.position.set(0, 0.22, 0);
      stub.rotation.set(0.14, 0.35, -0.18);
      g.add(stub);

      const pipe = new T.Mesh(new T.CylinderGeometry(0.055, 0.06, 1.45, 7), mRust);
      pipe.position.set(0.05, 0.85, 0.02);
      pipe.rotation.set(0.12, 0, -0.16);
      g.add(pipe);

      const ins = new T.Mesh(new T.CylinderGeometry(0.09, 0.075, 0.16, 8), mPorcelain);
      ins.position.set(0.16, 1.52, 0.08);
      ins.rotation.set(0.12, 0, -0.16);
      g.add(ins);

      const wire = new T.Mesh(new T.BoxGeometry(1.15, 0.025, 0.03), mWire);
      wire.position.set(-0.55, 0.04, 0.25);
      wire.rotation.y = 0.42;
      g.add(wire);

      put('fol_fallen_leafy_branch', lx - 1.3, lz + 0.9, 1.5, { sp: 0.6 });
    } else if (def.id === 'silvan_camp') {
      // Flat cedar stump + 2 inverted enamel mugs + ash ring + sagging tarp + folded cot
      const stump = new T.Mesh(new T.CylinderGeometry(0.46, 0.54, 0.44, 10), mWood);
      stump.position.set(0, 0.22, 0);
      g.add(stump);

      const mug1 = new T.Mesh(new T.CylinderGeometry(0.065, 0.07, 0.12, 8), mMug);
      mug1.position.set(-0.14, 0.49, 0.08);
      const mug2 = new T.Mesh(new T.CylinderGeometry(0.065, 0.07, 0.12, 8), mMug);
      mug2.position.set(0.11, 0.49, -0.09);
      g.add(mug1, mug2);

      const ash = new T.Mesh(new T.CircleGeometry(0.68, 12), mAsh);
      ash.rotation.x = -Math.PI / 2;
      ash.position.set(1.1, 0.025, 0.55);
      g.add(ash);

      const pole1 = new T.Mesh(new T.CylinderGeometry(0.04, 0.045, 1.35, 6), mWoodWet);
      pole1.position.set(-1.35, 0.65, -0.75);
      const pole2 = new T.Mesh(new T.CylinderGeometry(0.04, 0.045, 1.15, 6), mWoodWet);
      pole2.position.set(0.15, 0.55, -1.55);
      const tarp = new T.Mesh(new T.PlaneGeometry(1.85, 1.35, 4, 3), mTarp);
      tarp.position.set(-0.62, 0.82, -1.15);
      tarp.rotation.set(-1.18, 0.32, 0.22);
      g.add(pole1, pole2, tarp);
      animated.push({ mesh: tarp, kind: 'tarp', baseY: tarp.position.y, baseRotZ: tarp.rotation.z });

      const cot = new T.Mesh(new T.BoxGeometry(0.95, 0.1, 0.42), mAlum);
      cot.position.set(-1.0, 0.07, 0.75);
      cot.rotation.y = 0.5;
      g.add(cot);

      rock('rok_08', lx - 2.1, lz - 0.6, 0.022, { sh: 0.2 });
      rock('rok_09', lx + 1.9, lz - 0.9, 0.02, { sh: 0.2 });
    } else if (def.id === 'silvan_footbridge') {
      // 4 sagging cedar planks + mossy log + 2 skewed railing posts + fluttering survey ribbon
      for (let i = 0; i < 4; i++) {
        const plank = new T.Mesh(new T.BoxGeometry(1.75, 0.08, 0.34), i % 2 ? mWood : mWoodWet);
        plank.position.set((i - 1.5) * 0.42, 0.12 - Math.abs(i - 1.5) * 0.03, (i - 1.5) * 0.28);
        plank.rotation.set(0.08 * (i - 1.5), 0.28, -0.09);
        g.add(plank);
      }
      const log = new T.Mesh(new T.CylinderGeometry(0.24, 0.28, 2.3, 8), mWoodWet);
      log.position.set(-0.95, 0.18, -0.7);
      log.rotation.set(0, 0.4, Math.PI / 2 - 0.08);
      g.add(log);

      const postA = new T.Mesh(new T.BoxGeometry(0.11, 1.05, 0.11), mWood);
      postA.position.set(-0.75, 0.5, 0.65);
      postA.rotation.z = 0.18;
      const postB = new T.Mesh(new T.BoxGeometry(0.11, 0.95, 0.11), mWood);
      postB.position.set(0.85, 0.45, -0.55);
      postB.rotation.z = -0.22;
      g.add(postA, postB);

      const ribbon = new T.Mesh(new T.PlaneGeometry(0.55, 0.09), mRibbon);
      ribbon.position.set(1.12, 0.78, -0.55);
      ribbon.rotation.y = 0.25;
      g.add(ribbon);
      animated.push({ mesh: ribbon, kind: 'ribbon', baseRotY: ribbon.rotation.y, baseRotZ: 0 });
    } else if (def.id === 'silvan_cairn') {
      // Felled mossy cedar trunk + 12 stacked pale river stones + face-down brass compass + dry ferns
      const trunk = new T.Mesh(new T.CylinderGeometry(0.32, 0.38, 3.2, 9), mWoodWet);
      trunk.position.set(-1.1, 0.24, -0.65);
      trunk.rotation.set(0, 0.45, Math.PI / 2);
      g.add(trunk);

      const stoneG = new T.SphereGeometry(0.16, 7, 5);
      for (let i = 0; i < 12; i++) {
        const st = new T.Mesh(stoneG, mStone);
        const tier = i < 6 ? 0 : i < 10 ? 1 : 2;
        const ang = (i * 2.1) % (Math.PI * 2);
        const rad = tier === 0 ? 0.22 : tier === 1 ? 0.11 : 0.03;
        const scS = 1.0 - tier * 0.2;
        st.scale.set(scS * 1.1, scS * 0.52, scS);
        st.position.set(Math.cos(ang) * rad, 0.07 + tier * 0.13 + (i % 2) * 0.02, Math.sin(ang) * rad);
        g.add(st);
      }

      const compass = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.035, 10), mBrass);
      compass.position.set(0.55, 0.03, 0.38);
      g.add(compass);

      put('fol_fern_clump', lx - 1.6, lz + 1.1, 2.0, { sp: 0.7 });
      put('fol_fern_clump', lx + 1.5, lz + 0.9, 1.9, { sp: 0.7 });
      put('fol_fern_clump', lx + 1.2, lz - 1.4, 2.1, { sp: 0.7 });
    }

    FOB.push({
      id: def.id,
      x: wx,
      z: wz,
      n: def.n,
      note: def.note,
    });
    zones.push({
      id: def.id,
      x: wx,
      z: wz,
      kind: def.acoustic.kind,
      radius: def.acoustic.radius,
    });
  }

  function update(t, windStrength = 0.35) {
    const w = 0.35 + Math.min(1.4, Math.max(0, windStrength));
    for (const a of animated) {
      if (a.kind === 'tarp') {
        a.mesh.position.y = a.baseY + Math.sin(t * 2.2) * 0.015 * w;
        a.mesh.rotation.z = a.baseRotZ + Math.sin(t * 1.7 + 0.8) * 0.03 * w;
      } else if (a.kind === 'ribbon') {
        a.mesh.rotation.y = a.baseRotY + Math.sin(t * 4.6) * 0.24 * w;
        a.mesh.rotation.z = Math.sin(t * 3.1 + 1.2) * 0.14 * w;
      }
    }
  }

  return { zones, update };
}
