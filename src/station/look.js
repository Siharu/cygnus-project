// ===== DRIFTER — LOOKS (rendering experiments) =====
// Pick one with ?look=classic|shadows|deep|ember  (default: deep). Press L in game to try the next one (reloads).
//   moon   how brightly the open ground is lit (r, g, b), so the shadows have something to cut into
//   cast   trees and bushes throw their own silhouette across the ground (lighting.js)
//   haze   aerial perspective: things farther from the camera sink into coloured air
//   mist   banks of ground mist standing between the trunks
// shadows fall away from the overlook's moon (cliff.js: x .27, z -.95), i.e. toward the lower left of the station screen
const MOON = Math.atan2(.954, -.273);
export const LOOKS = {
  classic: { cast: false, haze: null, mist: 0, grade: 0 },
  shadows: { cast: true, len: .9, dark: .78, angle: MOON, moon: [1.35, 1.45, 1.55], haze: null, mist: 0, grade: 0 },
  deep:    { cast: true, len: 1.05, dark: .82, angle: MOON, moon: [1.5, 1.72, 1.95], haze: { color: [.2, .34, .47], near: 34, far: 58, amt: .88 }, mist: 85, mistColor: 0x9cc0d8, mistA: .2, grade: 1 },
  ember:   { cast: true, len: 1.7, dark: .8, angle: MOON, moon: [1.7, 1.45, 1.3], haze: { color: [.55, .3, .27], near: 33, far: 60, amt: .84 }, mist: 65, mistColor: 0xe8ac88, mistA: .17, grade: 1,
             sky: 0x8a6a80, sun: 0xff9a62, sunI: 2.2, amb: [1.12, .96, .9] },
};
const asked = (location.search.match(/[?&]look=(\w+)/) || [])[1];
export const lookName = LOOKS[asked] ? asked : 'deep';
export const LOOK = LOOKS[lookName];
export function nextLook() {
  const names = Object.keys(LOOKS), q = new URLSearchParams(location.search);
  q.set('look', names[(names.indexOf(lookName) + 1) % names.length]); location.search = q.toString();
}

// must run before the first material compiles. Isometric camera only: the perspective shots keep their own distance haze
export function installHaze(T) {
  const h = LOOK.haze; if (!h) return;
  const f = v => v.toFixed(4);
  T.ShaderChunk.fog_fragment = T.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix(',
    `if ( isOrthographic ) {
      float air = smoothstep( ${f(h.near)}, ${f(h.far)}, fogDepth ) * ${f(h.amt)};
      gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, vec3( ${h.color.map(f).join(', ')} ), .75 ), air );
    }
    gl_FragColor.rgb = mix(`);
}

export function createMist({ T, sc, rnd, tex }) {
  const grp = new T.Group(); sc.add(grp); const list = [];
  for (let i = 0; i < (LOOK.mist || 0); i++) {
    let x, z; do { x = rnd() * 90 - 45; z = rnd() * 90 - 45; } while (Math.hypot(x + 10, z + 8) < 17);   // keep the clearing readable
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, color: LOOK.mistColor, transparent: true, depthWrite: false, fog: false }));
    const w = 9 + rnd() * 13; s.scale.set(w, w * .3, 1); s.center.set(.5, .35); s.frustumCulled = false; grp.add(s);
    list.push({ s, x, z, y: .2 + rnd() * 1.3, ph: rnd() * 9, a: LOOK.mistA * (.6 + rnd() * .7) });
  }
  return { update(t, visible, density) { grp.visible = visible; if (!visible) return;
    for (const m of list) { m.s.position.set(m.x + Math.sin(t * .05 + m.ph) * 3.5, m.y, m.z + Math.cos(t * .037 + m.ph) * 2.5); m.s.material.opacity = m.a * density * (.8 + .2 * Math.sin(t * .21 + m.ph * 3)); } } };
}
