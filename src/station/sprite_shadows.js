// ===== REALISTIC STENCIL-MASKED SILHOUETTE CAST SHADOWS (BUILDINGS, TREES, FENCES & PROPS) =====
// Projects each nearby standing sprite's actual alpha silhouette (including open-lattice watchtower legs,
// relay tower steel trusses, pitched roofs, trees, and fences) onto the ground from its exact anchor (ax, c):
//   - Hardware stencil-masked (stencil != 1, ZPass = Replace): shadows NEVER bleed onto standing building
//     facades or characters, and overlapping shadows NEVER double-darken!
//   - Follows live moon azimuth (ang) and sways in sync with wind-blown foliage.
//   - Crisp grounded contact base fading smoothly toward the far penumbra tip.

const POOL = 240, RANGE = 44;
const MIN_OPACITY = .008;
const EMPTY = [];

function validCaster(s) {
  return s?.visible && s.material?.map && s.userData && !s.userData.hide &&
    Number.isFinite(s.scale?.x) && Number.isFinite(s.scale?.y);
}

export function createSpriteShadows(T, sc) {
  // Centered unit quad [-0.5..0.5] in X and Z (after rotateX(-PI/2): uv.y=0 is local z=0, uv.y=1 is local z=-1;
  // shifting by uAnchor pins uv=(ax,c) directly at the sprite's ground anchor!)
  const geo = new T.PlaneGeometry(1, 1, 1, 6);
  const uSunShade={value:0};
  const uTime = { value: 0 }, uWind = { value: 1 }, uWDir = { value: new T.Vector2(.82, -.57) };

  const pool = Array.from({ length: POOL }, () => {
    const mat = new T.MeshBasicMaterial({ color: 0x040712, alphaTest: .12, transparent: true, depthWrite: false, fog: true, side: T.DoubleSide, forceSinglePass: true });
    mat.stencilWrite = true;
    mat.stencilRef = 1;
    mat.stencilFunc = T.NotEqualStencilFunc;
    mat.stencilZPass = T.ReplaceStencilOp;
    const swayAmt = { value: 0 }, anchor = { value: new T.Vector2(.5, .03) };
    mat.onBeforeCompile = sh => {
      sh.uniforms.uSunShade=uSunShade; sh.uniforms.uShT = uTime; sh.uniforms.uShW = uWind; sh.uniforms.uShWD = uWDir;
      sh.uniforms.uShB = swayAmt; sh.uniforms.uAnc = anchor;
      sh.vertexShader = 'uniform float uShT,uShW,uShB;uniform vec2 uShWD,uAnc;varying float vShH;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  // Pin uv = uAnc at local (0, 0, 0), lay flat along +Z on the ground plane
  float lx = uv.x - uAnc.x;
  float lz = uv.y - uAnc.y;
  vShH = clamp(lz / max(0.15, 1.0 - uAnc.y), 0.0, 1.0);
  if (uShB > 0.0001 && lz > 0.0) {
    vec2 wp = modelMatrix[3].xz;
    float gust = .52 + .48 * sin(dot(wp, uShWD) * .11 - uShT * 1.45 + sin(wp.x * .08 - wp.y * .06) * 1.4);
    float osc = sin(uShT * (1.15 + .5 * fract(wp.x * .37)) + wp.x * .9 + wp.y * 1.3) + .38 * sin(uShT * 2.85 + wp.y * 2.1);
    lx += osc * (.55 + .55 * gust) * uShW * uShB * vShH * vShH * 1.35;
  }
  transformed = vec3(lx, 0.0, -lz);`);
      sh.fragmentShader = 'uniform float uSunShade;varying float vShH;\n' +
        sh.fragmentShader.replace('#include <alphatest_fragment>', `// Reject the source silhouette, NOT the final blended shadow opacity.
  // Otherwise clouds, moonlight and the canopy handover erase solid branches
  // once the material opacity falls below the alphaTest threshold.
  #ifdef USE_ALPHATEST
    if (diffuseColor.a < alphaTest * opacity || opacity <= 0.001) discard;
  #endif
  diffuseColor.a *= mix(1.0, mix(0.16,0.72,uSunShade), smoothstep(0.05, 0.98, vShH));`);
    };
    mat.customProgramCacheKey = () => 'spr_shadow_v5';
    const m = new T.Mesh(geo, mat);
    m.userData.swayAmt = swayAmt;
    m.userData.anchor = anchor;
    m.rotation.y = -Math.PI / 2; m.renderOrder = 0; m.visible = false; m.frustumCulled = false; sc.add(m);
    return m;
  });

  let wait = 0, lastSPR = null, lastExtra = null, hadSPR = false;
  return {
    pool,
    hideAll() { for (const m of pool) if (m.visible) { m.userData._wasVis = true; m.visible = false; } else m.userData._wasVis = false; },
    restoreAll() { for (const m of pool) if (m.userData._wasVis) m.visible = true; },
    // extra: sprite-like casters a perspective map supplies itself (cards that are not in SPR): { visible, userData:{key,h,ax,c}, material:{map}, position, scale }
    update(dt, { on, SPR = EMPTY, P, strength, ang = -Math.PI / 2, lenMul = 1, shadowRGB = null, t = 0, wind = 1, wdx = .82, wdz = -.57, extra = null, extraMax = 40, extraRange = 34, sunShade=0 }) {
      if (!on || strength <= 0.008) {
        for (const m of pool) { m.visible = false; m.userData.caster = null; }
        wait = 0; lastSPR = lastExtra = null;
        return;
      }
      // The main loop may provide a new empty array every frame in a
      // perspective map. Treat empty sources as the same, but rebuild on
      // the first frame of a map/source handover, not .22s later.
      if ((SPR.length > 0) !== hadSPR || (SPR.length > 0 && SPR !== lastSPR) || extra !== lastExtra) wait = 0;
      hadSPR = SPR.length > 0;
      lastSPR = SPR; lastExtra = extra;
      uTime.value = t; uWind.value = Math.min(2.6, wind); uWDir.value.set(wdx, wdz);
      uSunShade.value=Math.max(0,Math.min(1,sunShade));
      const op = Math.min(.78, (.60+.12*uSunShade.value) * strength);
      const lm = Math.max(.55, Math.min(1.3+2.2*uSunShade.value, lenMul));
      const casterOpacity=s=>validCaster(s) ? op*(1-Math.max(0,Math.min(1,s.userData.groundShadowWeight||0))) : 0;
      const sr = shadowRGB ? shadowRGB[0] / 255 : 4 / 255;
      const sg = shadowRGB ? shadowRGB[1] / 255 : 7 / 255;
      const sb = shadowRGB ? shadowRGB[2] / 255 : 18 / 255;
      for (const m of pool) {
        const opacity = casterOpacity(m.userData.caster);
        m.material.opacity = opacity;
        m.visible = opacity > MIN_OPACITY;
        if (!m.visible) continue;
        m.material.color.setRGB(sr, sg, sb);
        m.rotation.y = ang - Math.PI / 2;
        if (m.userData._baseZ) m.scale.z = m.userData._baseZ * lm;
      }
      if ((wait -= dt) > 0) return; wait = .22;
      const near = [];
      for (const s of SPR) {
        const q = s.userData;
        if (!validCaster(s) || !q.key || q.h < .65 || /grass|flower|rug/.test(q.key) || q.worldAlignedShadow) continue;
        const isBld = /^bld_|^chk_/.test(q.key);
        const lim = isBld ? 58 : RANGE;
        const d = (s.position.x - P.x) ** 2 + (s.position.z - P.z) ** 2;
        if (d < lim * lim) near.push([isBld ? d * .25 : d, s, isBld]);
      }
      if (extra && extra.length) {
        const ex = [];
        for (const s of extra) {
          if (!validCaster(s) || casterOpacity(s)<=MIN_OPACITY) continue;
          const d = (s.position.x - P.x) ** 2 + (s.position.z - P.z) ** 2;
          if (d < extraRange * extraRange) ex.push([d, s, false, true]);
        }
        ex.sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < ex.length && i < extraMax; i++) near.push(ex[i]);
      }
      near.sort((a, b) => a[0] - b[0]);
      pool.forEach((m, i) => {
        const hit = near[i], s = hit && hit[1]; m.userData.caster = s || null;
        m.material.opacity = casterOpacity(s);
        m.visible = m.material.opacity > MIN_OPACITY;
        if (!s) return;
        const isBld = hit[2], q = s.userData, k = q.key || '';
        m.material.color.setRGB(sr, sg, sb);
        m.rotation.y = ang - Math.PI / 2;
        if (m.material.map !== s.material.map) { const first = !m.material.map; m.material.map = s.material.map; if (first) m.material.needsUpdate = true; }
        m.userData.anchor.value.set(q.ax ?? .5, q.groundShadowC ?? q.c ?? .03);
        m.userData.swayAmt.value = /^fol_/.test(k) ? (/tree|sapling/.test(k) ? .012 : /bush|shrub|banana/.test(k) ? .022 : /creeping|fallen/.test(k) ? 0 : .036) : 0;
        m.position.set(s.position.x, (q.groundShadowY ?? s.position.y) + .03, s.position.z);
        const baseZ = Math.abs(s.scale.y) * (isBld ? .74 : .90);
        m.userData._baseZ = baseZ;
        m.scale.set(s.scale.x, 1, baseZ * lm);
      });
    },
  };
}
