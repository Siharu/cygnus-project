// ===== REALISTIC DYNAMIC CAST SHADOWS FOR ISOMETRIC SPRITES =====
// Each nearby standing sprite (trees, bushes, rocks, street lamps, fences) throws its own
// silhouette across the ground:
//   - Follows the live moon azimuth (ang) & stretches/sharpens during lightning flashes
//   - Sways across the ground in real time with wind gusts (in sync with wind.js foliage sway!)
//   - Dark indigo-violet contact base fading softly toward the penumbra tip (never harsh black cutouts)

const POOL = 220, RANGE = 35;

export function createSpriteShadows(T, sc) {
  const geo = new T.PlaneGeometry(1, 1, 1, 4).translate(0, .5, 0).rotateX(-Math.PI / 2);
  const uTime = { value: 0 }, uWind = { value: 1 }, uWDir = { value: new T.Vector2(.82, -.57) };

  const pool = Array.from({ length: POOL }, () => {
    const mat = new T.MeshBasicMaterial({ color: 0x040712, alphaTest: .08, transparent: true, depthWrite: false, fog: true });
    const swayAmt = { value: 0 };
    mat.onBeforeCompile = sh => {
      sh.uniforms.uShT = uTime; sh.uniforms.uShW = uWind; sh.uniforms.uShWD = uWDir; sh.uniforms.uShB = swayAmt;
      sh.vertexShader = 'uniform float uShT,uShW,uShB;uniform vec2 uShWD;varying float vShH;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vShH = uv.y;
  if (uShB > 0.0001) {
    vec2 wp = modelMatrix[3].xz;
    float gust = .52 + .48 * sin(dot(wp, uShWD) * .11 - uShT * 1.45 + sin(wp.x * .08 - wp.y * .06) * 1.4);
    float osc = sin(uShT * (1.15 + .5 * fract(wp.x * .37)) + wp.x * .9 + wp.y * 1.3) + .38 * sin(uShT * 2.85 + wp.y * 2.1);
    float bend = vShH * vShH;
    transformed.x += osc * (.55 + .55 * gust) * uShW * uShB * bend * 1.35;
  }`);
      sh.fragmentShader = 'varying float vShH;\n' +
        sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
  // Realistic distance falloff: dark grounded contact at base (vShH=0), soft penumbra fade toward tip (vShH=1)
  diffuseColor.a *= mix(1.0, 0.22, smoothstep(0.08, 0.98, vShH));`);
    };
    mat.customProgramCacheKey = () => 'spr_shadow_v2';
    const m = new T.Mesh(geo, mat);
    m.userData.swayAmt = swayAmt;
    m.rotation.y = -Math.PI / 2; m.renderOrder = 0; m.visible = false; m.frustumCulled = false; sc.add(m);
    return m;
  });

  let wait = 0;
  return {
    pool,
    hideAll() { for (const m of pool) if (m.visible) { m.userData._wasVis = true; m.visible = false; } else m.userData._wasVis = false; },
    restoreAll() { for (const m of pool) if (m.userData._wasVis) m.visible = true; },
    update(dt, { on, SPR, P, strength, ang = -Math.PI / 2, t = 0, wind = 1, wdx = .82, wdz = -.57 }) {
      if (!on) { for (const m of pool) m.visible = false; wait = 0; return; }
      uTime.value = t; uWind.value = Math.min(2.6, wind); uWDir.value.set(wdx, wdz);
      const op = Math.min(.78, .66 * strength);
      for (const m of pool) {
        m.material.opacity = op;
        m.rotation.y = ang - Math.PI / 2;
      }
      if ((wait -= dt) > 0) return; wait = .22;
      const near = [];
      for (const s of SPR) {
        const q = s.userData;
        if (!s.visible || !q.key || !s.material.map || q.h < .65 || /^bld_|grass|flower|rug/.test(q.key)) continue;
        const d = (s.position.x - P.x) ** 2 + (s.position.z - P.z) ** 2;
        if (d < RANGE * RANGE) near.push([d, s]);
      }
      near.sort((a, b) => a[0] - b[0]);
      pool.forEach((m, i) => {
        const s = near[i] && near[i][1]; m.visible = !!s; if (!s) return;
        const q = s.userData, k = q.key || '';
        if (m.material.map !== s.material.map) { const first = !m.material.map; m.material.map = s.material.map; if (first) m.material.needsUpdate = true; }
        m.userData.swayAmt.value = /^fol_/.test(k) ? (/tree|sapling/.test(k) ? .012 : /bush|shrub|banana/.test(k) ? .022 : /creeping|fallen/.test(k) ? 0 : .036) : 0;
        m.position.set(s.position.x, s.position.y + .03, s.position.z);
        m.scale.set(s.scale.x, 1, Math.abs(s.scale.y) * .92);
      });
    },
  };
}
