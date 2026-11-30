// ===== FIELD CHART — a separate Three.js scene, drawn only while the map is open.
// One conversion: chart = ORIGIN[map] + (world - CENTRE[map]) * SCALE. Nothing else offsets positions.
import { PLACES } from './content.js';

export const REGION = { // where each playable section sits on the chart (chart units: +x east, -y north on screen)
  0: { at: [0, 0], c: [0, 0], half: [42, 36] },
  4: { at: [-9, 17], c: null, half: [14, 14] },
  1: { at: [-16, 40], c: null, half: [20, 20] },
  3: { at: [24, 19], c: null, half: [8, 8] },
  2: { at: [38, 44], c: null, half: [22, 22] },
};
const S = .42, R = Math.SQRT1_2;
// world X/Z -> north-up chart axes (the field compass's north is world (.866,-.5))
export function project(map, x, z, bounds) {
  const g = REGION[map];
  if (map === 0) { const e = x * .866 + z * .5, n = x * .5 - z * .866; return [e * S, -n * S]; }
  const b = bounds[map]; if (!b) return [g.at[0], g.at[1]];
  const u = (x - (b.x0 + b.x1) / 2) / ((b.x1 - b.x0) / 2), v = (z - (b.z0 + b.z1) / 2) / ((b.z1 - b.z0) / 2);
  const e = u * .866 + v * .5, n = u * .5 - v * .866;
  return [g.at[0] + e * g.half[0] * R, g.at[1] - n * g.half[1] * R];
}
export const COLORS = { reported: '#8f9a9c', scouted: '#8fb3c4', visited: '#d8cfae', verified: '#e3a84e' };

export function createMap({ T, ren, bounds }) {
  const sc = new T.Scene(); sc.background = new T.Color(0x1c2429);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  sc.add(new T.HemisphereLight(0xd8e0e0, 0x303428, .95));
  const sun = new T.DirectionalLight(0xfff0d0, .5); sun.position.set(-30, 60, -20); sc.add(sun);
  const layers = { old: new T.Group(), field: new T.Group() }; sc.add(layers.old, layers.field);
  const mat = (c, o = 1) => new T.MeshLambertMaterial({ color: c, transparent: o < 1, opacity: o, flatShading: true });
  const slab = (g, x, y, w, d, c, h = .6, o = 1, lift = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, h / 2 + lift, y); g.add(m); return m; };
  slab(sc, 8, 14, 150, 130, 0x4a5248, .2, 1, -.6);

  // the old station sheet: station, road, and forest and wilderness everywhere ahead. Never redrawn.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const trees = new T.InstancedMesh(new T.ConeGeometry(1.5, 3.4, 5), mat(0x35513f), 520), d = new T.Object3D();
  for (let i = 0; i < 520; i++) { let x, y; do { x = -52 + rnd() * 112; y = -34 + rnd() * 100; } while (Math.hypot(x, y) < 20);
    d.position.set(x, 1.2, y); d.scale.setScalar(.6 + rnd() * .8); d.updateMatrix(); trees.setMatrixAt(i, d.matrix); }
  layers.old.add(trees);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, h = 3 + rnd() * 6, m = new T.Mesh(new T.ConeGeometry(3 + rnd() * 3.5, h, 6), mat(0x6a747a)); m.position.set(8 + Math.cos(a) * 68 + rnd() * 6, h / 2 - .4, 14 + Math.sin(a) * 58); layers.old.add(m); }
  slab(layers.old, 0, 0, 30, 26, 0x6c6a55, .5);
  const road = (g, pts, c, dashed) => { const geo = new T.BufferGeometry().setFromPoints(pts.map(p => new T.Vector3(p[0], 3.4, p[1])));
    const m = dashed ? new T.LineDashedMaterial({ color: c, dashSize: 1.4, gapSize: 1, depthTest: false }) : new T.LineBasicMaterial({ color: c, depthTest: false });
    const l = new T.Line(geo, m); if (dashed) l.computeLineDistances(); l.renderOrder = 5; g.add(l); };
  const P0 = (x, z) => project(0, x, z, bounds);
  road(layers.old, [P0(-36, 16.5), P0(36, 16.5)], 0xe8dcc0);
  road(layers.old, [P0(-21, 18), P0(-21, 36), REGION[4].at, REGION[1].at], 0xc8bc98, true);
  slab(layers.old, ...P0(-14, -14), 2.4, 2.4, 0xd8b070, 7);
  for (const [x, z] of [[0, -16], [-33, -8], [15, -3]]) slab(layers.old, ...P0(x, z), 3, 2.4, 0xa89878, 2);

  let dyn = new T.Group(); layers.field.add(dyn);
  const labels = document.createElement('div'); labels.id = 'map-labels';
  const view = { x: 8, y: 16, zoom: 62 };
  function dispose(g) { g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
  let items = [];
  function rebuild(story, player) {
    layers.field.remove(dyn); dispose(dyn); dyn = new T.Group(); layers.field.add(dyn); items = [];
    const st = story.S;
    for (const [id, p] of Object.entries(PLACES)) {
      const rec = st.places[id]; if (!rec || rec.state === 'unknown') continue;
      let [x, y] = p.x !== undefined ? project(p.map, p.x, p.z, bounds) : REGION[p.map].at;
      const approx = rec.state === 'reported' || rec.state === 'scouted';
      if (approx && rec.dx) { x += rec.dx; y += rec.dy; }
      if (id === 'city') { // drawn only from what has been learned, and only as precisely
        if (approx) road(dyn, Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 24 * 6.283) * 11, y + Math.sin(i / 24 * 6.283) * 9]), 0x8fb3c4, true);
        else for (let i = 0; i < 46; i++) { const h = 1 + ((i * 37) % 11) / 2.4; slab(dyn, x - 9 + (i % 7) * 3 + (i % 3) * .4, y - 7 + Math.floor(i / 7) * 2.5, 1.9, 1.7, 0x8c8490, h, 1, 2.4); }
        road(dyn, [REGION[3].at, [x, y]], approx ? 0x8fb3c4 : 0xe3a84e, approx);
      }
      if (id === 'overlook') road(dyn, [project(0, 32, 22, bounds), project(0, 32, 36, bounds), [x, y]], approx ? 0x8fb3c4 : 0xe8dcc0, approx);
      items.push({ id, x, y, name: p.n, state: rec.state, contradicted: rec.contradicted, optional: p.optional, source: rec.source });
    }
    st.pins.forEach((q, i) => items.push({ id: 'pin' + i, x: q.x, y: q.y, name: 'My pin ' + (i + 1), state: 'pin' }));
    if (player) { const [x, y] = project(player.map, player.x, player.z, bounds); items.push({ id: 'me', x, y, name: 'You', state: 'me' }); }
    labels.innerHTML = '';
    for (const it of items) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.id = it.id; b.className = 'ml ' + it.state;
      const mark = { reported: '?', scouted: '◌', visited: '●', verified: '✔', pin: '◆', me: '▲' }[it.state];
      b.textContent = mark + ' ' + it.name + (it.contradicted ? ' ≠' : ''); it.el = b; labels.appendChild(b);
    }
  }
  const v = new T.Vector3();
  function render() {
    const a = innerWidth / innerHeight, h = view.zoom * .8 * Math.max(1, .9 / a);
    Object.assign(cam, { left: -h * a, right: h * a, top: h, bottom: -h }); cam.updateProjectionMatrix();
    const el = 48 * Math.PI / 180; // fixed north-up orientation
    cam.position.set(view.x, Math.sin(el) * 220, view.y + Math.cos(el) * 220); cam.lookAt(view.x, 0, view.y);
    ren.setRenderTarget(null); ren.render(sc, cam);
    for (const it of items) { v.set(it.x, 4, it.y).project(cam); it.el.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,${it.state === 'me' ? '20%' : '-100%'})`; }
  }
  const ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), -3), hit = new T.Vector3();
  return {
    labels, layers, view, rebuild, render, get items() { return items; },
    toChart(mx, my) { ray.setFromCamera({ x: mx / innerWidth * 2 - 1, y: 1 - my / innerHeight * 2 }, cam); return ray.ray.intersectPlane(ground, hit) ? [hit.x, hit.z] : null; },
    unit: () => 2 * cam.top / innerHeight,
  };
}
