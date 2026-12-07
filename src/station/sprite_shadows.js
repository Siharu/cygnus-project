// ===== cast shadows for the isometric maps =====
// Each nearby standing sprite throws its own silhouette across the ground, away from the moon (screen upper left).
// A fixed pool of flat quads follows the drifter, so the cost does not grow with the size of the map.
const POOL = 220, RANGE = 34;
export function createSpriteShadows(T, sc) {
  const geo = new T.PlaneGeometry(1, 1).translate(0, .5, 0).rotateX(-Math.PI / 2);   // base on the anchor, "up" lies along the ground
  const pool = Array.from({ length: POOL }, () => {
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0x010309, alphaTest: .05, transparent: true, depthWrite: false, fog: false }));
    m.rotation.y = -Math.PI / 2; m.renderOrder = 0; m.visible = false; m.frustumCulled = false; sc.add(m); return m;
  });
  let wait = 0;
  return {
    update(dt, { on, SPR, P, strength }) {
      if (!on) { for (const m of pool) m.visible = false; wait = 0; return; }
      for (const m of pool) m.material.opacity = .6 * strength;
      if ((wait -= dt) > 0) return; wait = .25;
      const near = [];
      for (const s of SPR) {
        const q = s.userData;
        if (!s.visible || !q.key || !s.material.map || q.h < .7 || /^bld_|grass|flower|rug/.test(q.key)) continue;   // buildings have their own swept shadows
        const d = (s.position.x - P.x) ** 2 + (s.position.z - P.z) ** 2;
        if (d < RANGE * RANGE) near.push([d, s]);
      }
      near.sort((a, b) => a[0] - b[0]);
      pool.forEach((m, i) => {
        const s = near[i] && near[i][1]; m.visible = !!s; if (!s) return;
        if (m.material.map !== s.material.map) { const first = !m.material.map; m.material.map = s.material.map; if (first) m.material.needsUpdate = true; }
        m.position.set(s.position.x, s.position.y + .03, s.position.z);
        m.scale.set(s.scale.x, 1, s.scale.y * .85);
      });
    },
  };
}
