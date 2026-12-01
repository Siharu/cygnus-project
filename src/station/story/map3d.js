// ===== FIELD CHART — a separate Three.js scene, drawn only while the map is open.
// One conversion: chart = ORIGIN[map] + (world - CENTRE[map]) * SCALE. Nothing else offsets positions.
// What is drawn comes from chart_model.js (story state); the weather look comes from the game's WX (weather.js).
import { PLACES } from './content.js';
import { chartModel, weatherLook } from './chart_model.js';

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

// knowledge fog: how far the chart extends and the old sheet's mountain ring (same numbers as the rocks drawn below)
const FX0 = -96, FX1 = 112, FY0 = -70, FY1 = 100, FPPU = 2;
const RING = { c: [8, 14], r: [68, 58] };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const h2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, y, per) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = a => ((a % per) + per) % per;
  const a = h2(w(xi), w(yi)), b = h2(w(xi + 1), w(yi)), c = h2(w(xi), w(yi + 1)), d = h2(w(xi + 1), w(yi + 1)); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

export function createMap({ T, ren, bounds, weather }) {
  const WX = weather || {};
  const sc = new T.Scene(); sc.background = new T.Color(0x1c2429);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  sc.add(new T.HemisphereLight(0xd8e0e0, 0x303428, .95));
  const sun = new T.DirectionalLight(0xfff0d0, .5); sun.position.set(-30, 60, -20); sc.add(sun);
  const layers = { old: new T.Group(), field: new T.Group() }; sc.add(layers.old, layers.field);
  const mat = (c, o = 1) => new T.MeshLambertMaterial({ color: c, transparent: o < 1, opacity: o, flatShading: true });
  const slab = (g, x, y, w, d, c, h = .6, o = 1, lift = 0) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c, o)); m.position.set(x, h / 2 + lift, y); g.add(m); return m; };
  const groundSlab = slab(sc, 8, 14, 150, 130, 0x4a5248, .2, 1, -.6);
  const GROUND0 = new T.Color(0x4a5248), GROUND_WET = new T.Color(0x2c3a40);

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
  // weather overlay: drifting fog layers, dimming, wet tint, rain streaks and lightning, drawn over the chart
  const fx = document.createElement('canvas'); fx.id = 'map-fx'; fx.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  labels.appendChild(fx);
  const view = { x: 8, y: 16, zoom: 62 };
  function dispose(g) { g.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
  let items = [], model = null;

  // ---------- knowledge fog: a dark sheet over the chart with holes where the story has cleared the ground ----------
  function fogSheet(M, where) {
    const w = (FX1 - FX0) * FPPU | 0, h = (FY1 - FY0) * FPPU | 0, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), img = g.createImageData(w, h), px = img.data;
    const holes = M.fog.map(([id, r]) => [where(id), r]);
    for (let py = 0; py < h; py++) for (let qx = 0; qx < w; qx++) {
      const x = FX0 + qx / FPPU, y = FY0 + py / FPPU, ring = Math.hypot((x - RING.c[0]) / RING.r[0], (y - RING.c[1]) / RING.r[1]);
      let a = .40 + .50 * sm(.92, 1.3, ring), hole = 0;
      for (const [p, r] of holes) hole = Math.max(hole, 1 - sm(r * .55, r, Math.hypot(x - p[0], y - p[1])));
      a *= 1 - hole * .92;
      const i = (py * w + qx) * 4; px[i] = 7; px[i + 1] = 12; px[i + 2] = 15; px[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
    const tex = new T.CanvasTexture(cv); tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false;
    const geo = new T.PlaneGeometry(FX1 - FX0, FY1 - FY0); geo.rotateX(-Math.PI / 2);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    m.position.set((FX0 + FX1) / 2, 3.2, (FY0 + FY1) / 2); m.renderOrder = 6; return m;
  }

  function rebuild(story, player) {
    layers.field.remove(dyn); dispose(dyn); dyn = new T.Group(); layers.field.add(dyn); items = [];
    const M = model = chartModel(story.S, PLACES);
    const where = id => { const p = PLACES[id]; let [x, y] = p.x !== undefined ? project(p.map, p.x, p.z, bounds) : REGION[p.map].at; const o = M.off[id]; if (o) { x += o[0]; y += o[1]; } return [x, y]; };
    const ovAt = M.st.overlook ? where('overlook') : null;
    for (const m of M.marks) {
      const p = PLACES[m.id], [x, y] = where(m.id);
      if (m.id === 'city') { // drawn only from what has been learned, and only as precisely
        if (M.city === 'ring') road(dyn, Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 24 * 6.283) * 11, y + Math.sin(i / 24 * 6.283) * 9]), 0x8fb3c4, true);
        else if (M.city === 'ruins') for (let i = 0; i < 46; i++) { const h = 1 + ((i * 37) % 11) / 2.4; slab(dyn, x - 9 + (i % 7) * 3 + (i % 3) * .4, y - 7 + Math.floor(i / 7) * 2.5, 1.9, 1.7, 0x8c8490, h, 1, 2.4); }
        const rt = M.routes.cityRoute; if (rt.show) road(dyn, [REGION[3].at, [x, y]], rt.known ? 0xe3a84e : 0x8fb3c4, !rt.known);
      }
      if (m.id === 'overlook') { const rt = M.routes.ovRoad; if (rt.show) road(dyn, [P0(32, 22), P0(32, 36), [x, y]], rt.known ? 0xe8dcc0 : 0x8fb3c4, !rt.known); }
      items.push({ id: m.id, x, y, name: p.n, state: m.state, contradicted: m.contradicted || undefined, optional: p.optional, source: m.source });
    }
    if (M.routes.trail.known) road(dyn, [P0(-21, 18), P0(-21, 36), REGION[4].at, ...(M.st.silvan ? [REGION[1].at] : [])], 0xe8dcc0, false); // walked: drawn solid over the sheet's dashes
    if (M.river) { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([REGION[1].at[0] - 18 + t * 36, REGION[1].at[1] + Math.sin(t * 5) * 2.2 + 1.6]); } road(dyn, pts, 0x78a8be, false); }
    dyn.add(fogSheet(M, where));
    story.S.pins.forEach((q, i) => items.push({ id: 'pin' + i, x: q.x, y: q.y, name: 'My pin ' + (i + 1), state: 'pin' }));
    if (player) { const [x, y] = project(player.map, player.x, player.z, bounds); items.push({ id: 'me', x, y, name: 'You', state: 'me' }); }
    labels.innerHTML = ''; labels.appendChild(fx);
    for (const it of items) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.id = it.id; b.className = 'ml ' + it.state;
      const mark = { reported: '?', scouted: '◌', visited: '●', verified: '✔', pin: '◆', me: '▲' }[it.state];
      b.textContent = mark + ' ' + it.name + (it.contradicted ? ' ≠' : ''); it.el = b; labels.appendChild(b);
    }
  }

  // ---------- weather overlay (2D canvas over the chart) ----------
  let cloud = null, drops = [], lastT = 0, look = weatherLook(WX);
  function makeCloud() {
    cloud = document.createElement('canvas'); cloud.width = cloud.height = 256;
    const g = cloud.getContext('2d'), im = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const n = vn(x / 32, y / 32, 8) * .55 + vn(x / 16 + 3, y / 16 + 5, 16) * .3 + vn(x / 8 + 9, y / 8 + 1, 32) * .15, a = sm(.38, .78, n), i = (y * 256 + x) * 4;
      im.data[i] = 170; im.data[i + 1] = 190; im.data[i + 2] = 196; im.data[i + 3] = a * 200;
    }
    g.putImageData(im, 0, 0);
  }
  const CLOUDS = [[0, .004, .20, 1.6], [1, -.0026, .15, 2.4]]; // layer, drift, alpha, scale
  function drawFx(t) {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), dt = Math.min(.1, Math.max(0, t - lastT)); lastT = t;
    if (fx.width !== (W * dpr | 0) || fx.height !== (H * dpr | 0)) { fx.width = W * dpr | 0; fx.height = H * dpr | 0; }
    const g = fx.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    look = weatherLook(WX); if (!cloud) makeCloud();
    if (!drops.length) for (let i = 0; i < 260; i++) drops.push({ x: Math.random() * (W + 200) - 100, y: Math.random() * H, v: 700 + Math.random() * 500, l: 10 + Math.random() * 10 });
    const ppu = H / (2 * view.zoom * .8 * Math.max(1, .9 / (W / H))), tm = t * 1000; // pixels per chart unit, and ms for the drift
    for (const [o, sp, al, k] of CLOUDS) {
      const w = 512 * k, ox = ((-view.x * ppu * .3 * (o + 1) + tm * sp * 40) % w + w) % w, oy = ((-view.y * ppu * .3 * (o + 1) + tm * sp * 14) % w + w) % w;
      g.globalAlpha = Math.min(.7, al * look.cloudA);
      for (let x = -w + ox; x < W; x += w) for (let y = -w + oy; y < H; y += w) g.drawImage(cloud, x, y, w, w);
    }
    g.globalAlpha = 1;
    if (look.dark > .01) { g.fillStyle = `rgba(${look.dim[0]},${look.dim[1]},${look.dim[2]},${look.dark})`; g.fillRect(0, 0, W, H); }
    if (look.wet > .01) { g.fillStyle = `rgba(70,100,120,${look.wet * .06})`; g.fillRect(0, 0, W, H); }
    const n = Math.min(look.rainN, drops.length);
    if (n) {
      g.strokeStyle = 'rgba(185,205,220,.38)'; g.lineWidth = 1; g.beginPath();
      for (let i = 0; i < n; i++) { const p = drops[i]; p.y += p.v * dt; p.x += p.v * dt * look.slant; if (p.y > H + 20) { p.y = -20; p.x = Math.random() * (W + 200) - 100; } g.moveTo(p.x, p.y); g.lineTo(p.x + p.l * look.slant, p.y + p.l); }
      g.stroke();
    }
    if (look.flash > .01) { g.fillStyle = `rgba(205,222,255,${look.flash * .38})`; g.fillRect(0, 0, W, H); }
    groundSlab.material.color.copy(GROUND0).lerp(GROUND_WET, Math.min(1, look.wet) * .55); // wet ground reads darker
  }

  const v = new T.Vector3();
  function render(t = performance.now() / 1000) {
    const a = innerWidth / innerHeight, h = view.zoom * .8 * Math.max(1, .9 / a);
    Object.assign(cam, { left: -h * a, right: h * a, top: h, bottom: -h }); cam.updateProjectionMatrix();
    const el = 48 * Math.PI / 180; // fixed north-up orientation
    cam.position.set(view.x, Math.sin(el) * 220, view.y + Math.cos(el) * 220); cam.lookAt(view.x, 0, view.y);
    drawFx(t);
    ren.setRenderTarget(null); ren.render(sc, cam);
    for (const it of items) { v.set(it.x, 4, it.y).project(cam); it.el.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,${it.state === 'me' ? '20%' : '-100%'})`; }
  }
  const ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), -3), hit = new T.Vector3();
  return {
    labels, layers, view, rebuild, render, get items() { return items; }, get model() { return model; }, get look() { return look; },
    toChart(mx, my) { ray.setFromCamera({ x: mx / innerWidth * 2 - 1, y: 1 - my / innerHeight * 2 }, cam); return ray.ray.intersectPlane(ground, hit) ? [hit.x, hit.z] : null; },
    unit: () => 2 * cam.top / innerHeight,
  };
}
