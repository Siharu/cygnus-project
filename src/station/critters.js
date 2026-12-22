// ===== DRIFTER — CRITTERS (Blender 5.3 HD-2D wildlife + weather/wind nature behaviour) =====
// Loads crisp Blender-rendered HD-2D pixel-art sprite strips from assets/game/critters/*.png
// (keeping instant procedural pixel fallback so startup is synchronous and resilient).
// Grounded critters cast soft contact shadows that shrink/fade when leaping or flying, and
// react naturally to rain, wind gusts, lightning flashes, the Drifter, and nearby companions.

import { butterflyActivity } from '../env/climate.js';
import { birdsMayReturn, stepLocalBirdWeather } from './bird_weather.js';
import { WOODLAND_ART, WOODLAND_SPEC, woodlandActor, stepWoodland } from './woodland.js';
const PAL = {
  k: '#0a0a18', g: '#6f9a4a', G: '#466b34', y: '#c9c27a', w: '#f1ead2', b: '#8a6a48', B: '#5b4430',
  c: '#d8c3a0', o: '#d9903f', r: '#a9633a', R: '#74412a', m: '#d9d3bd', M: '#9c9782', s: '#a9c0bc', S: '#5f7c7e', e: '#ffd980',
};
const ART = {
  butterfly: [
    ['ko...ok','keokoek','rokykor','.yk.ky.'],
    ['.ok.ko.','.yekey.','..oko..','..rkr..'],
    ['..oko..','..eke..','...k...','..rkr..']
  ],
  frog: [
    ['............', '......kk.kk.', '.....kwgkwg.', '...kkgggggk.', '..kgggGggggk', '.kgGggggyyk.', 'kGGgGgyyyk..', 'kGkkGkkkGk..'],
    ['............', '......kk.kk.', '.....kwgkwg.', '...kkgggggk.', '..kgggGgyyyk', '.kgGggyyyyyk', 'kGGgGgyyyyk.', 'kGkkGkkkGk..'],
    ['.........kk.', '.......kkgwk', '.....kkggggk', '...kkggGyyk.', '..kgGGyyyk..', '.kGGkkGk....', 'kGk...kG....', 'kk..........'],
    ['............', '.....kk.kk..', '....kwgkwg..', '..kkggggggk.', '.kggGGggyyk.', 'kGGGggyyyyk.', 'kGkkGkkkkk..', '............'],
  ],
  bird: [
    ['...........', '......kk...', '.....kbbk..', '.....bwbboo', '.kkkbbbbk..', 'kBBBBbbcck.', '..kkBbcck..', '.....o.o...'],
    ['...........', '...........', '...kk......', 'kkkbbbkkk..', 'kBBBbbbbbk.', '..kBbbcbwbk', '....kcck.oo', '.....oo....'],
    ['...........', '.....kk....', '....kbbk...', '...oobwbk..', '.kkkbbbbk..', 'kBBBBbbcck.', '..kkBbcck..', '.....o.o...'],
    ['...........', '...........', '....kkkk...', '.kkkbbbbk..', 'kBBBBbbwbko', '.kkBBbcck..', '....o..o...', '...........'],
    ['.kk........', '.kBBk......', '..kBBk.kk..', '...kBBkbbk.', 'kkkkbbbbwbo', 'kBBbbbcck..', '..kkkkk....', '...........'],
    ['...........', '.......kk..', 'kk....kbbk.', 'kBkkkbbbwbo', '.kBbbBBcck.', '....kBBk...', '...kBBk....', '...kk......'],
  ],
  squirrel: [
    ['..kk..........', '.krrk....k.k..', 'krrrrk..krkrk.', 'krRrrk..krrrrk', 'krRrk...krrwrk', 'krRrk..krrrrk.', '.krRrkkrrrcck.', '..krrrrrrcck..', '...kkRRkkRRk..'],
    ['...kk.........', '..krrk...k.k..', '.krrrrk.krkrk.', '.krRrrk.krrwrk', '..krRrk.krrrrk', '..krRrkkrrrcck', '...krrrrrrcck.', '....kkRRkkRRk.', '..............'],
    ['..............', '..............', '.kkk.....k.k..', 'krrrkk..krkrk.', 'krRRrrkkrrrwrk', '.kkkrrrrrrrrk.', '....krrcccrrk.', '...kRk.....kRk', '..kk........kk'],
    ['..............', 'kkk...........', 'krrkk....k.k..', '.krRrk..krkrk.', '..krRrkkrrrwrk', '...krrrrrrrrk.', '....krrcccrk..', '.....kRRkRRk..', '......kk..kk..'],
    ['..............', '..............', 'kkk......k.k..', 'krRrk...krkrk.', '.krRRrkkrrrwrk', '..kkkrrrrrrrk.', '....krrcccrrk.', '....kRk...kRk.', '....kk.....kk.'],
  ],
  moth: [['mm.mm', 'mmkmm', '.MkM.', '..k..'], ['.....', '.mkm.', '.mkm.', '..M..'], ['.m.m.', '.mkm.', '..M..', '.....']],
  fish: [
    ['.....kkk....', 'kk.kkSSSkk..', 'kSkSssssswk.', 'kSSssssssssk', 'kk.kksssskk.', '.....kkkk...'],
    ['.....kkk....', 'kk.kkSSSkk..', 'kSkSssssswk.', 'kSSssssssssk', 'kk.kksssskk.', '.....kkkk...'],
    ['.....kkk....', 'kk.kkSSSkk..', 'kSkSssssswk.', 'kSSssssssssk', 'kk.kksssskk.', '.....kkkk...'],
  ],
  eyes: [['ee.....ee', 'ee.....ee']],
  ...WOODLAND_ART,
};
const PX = { butterfly:.062, frog: .08, bird: .085, squirrel: .09, moth: .064, fish: .1, eyes: .066 };
// World size [w, h] for Blender HD-2D sprite sheets (faithful to real animal proportions in world units)
const HD_SPEC = {
  frog:     { n: 4, cw: 56, ch: 48, w: .92,  h: .78, sh: .58 },
  bird:     { n: 6, cw: 60, ch: 60, w: .92,  h: .92, sh: .48 },
  squirrel: { n: 5, cw: 72, ch: 60, w: 1.24, h: 1.03, sh: .68 },
  moth:     { n: 3, cw: 36, ch: 36, w: .44,  h: .44, sh: 0 },
  fish:     { n: 3, cw: 64, ch: 44, w: 1.18, h: .81, sh: 0 },
  fox:      { n: 5, cw: 84, ch: 54, ...WOODLAND_SPEC.fox },
  hare:     { n: 5, cw: 64, ch: 60, ...WOODLAND_SPEC.hare },
};

const SHEET_CACHE = {};
function loadHdSheet(T, kind, cb) {
  if (typeof Image === 'undefined' || !HD_SPEC[kind]) return;
  if (SHEET_CACHE[kind]) { if (SHEET_CACHE[kind].tex) cb(SHEET_CACHE[kind].tex); else SHEET_CACHE[kind].cbs.push(cb); return; }
  const entry = SHEET_CACHE[kind] = { tex: null, cbs: [cb] };
  const sp = HD_SPEC[kind], img = new Image();
  img.onload = () => {
    const out = [false, true].map(flip => {
      const arr = [];
      for (let i = 0; i < sp.n; i++) {
        const cv = document.createElement('canvas'); cv.width = sp.cw; cv.height = sp.ch;
        const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
        if (flip) { g.translate(sp.cw, 0); g.scale(-1, 1); }
        g.drawImage(img, i * sp.cw, 0, sp.cw, sp.ch, 0, 0, sp.cw, sp.ch);
        const t = new T.CanvasTexture(cv);
        t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false;
        arr.push(t);
      }
      return arr;
    });
    entry.tex = out;
    for (const fn of entry.cbs) fn(out);
    entry.cbs.length = 0;
  };
  img.onerror = () => {};
  img.src = new URL('../../assets/game/critters/' + kind + '.png', import.meta.url).href;
}

export function createCritters({ T, sc, habitat: H, sfx = () => {} }) {
  const grp = new T.Group(); sc.add(grp);
  const elev = H.elev || (() => 0);
  const rand = (a, b) => a + Math.random() * (b - a);
  const dist = (a, x, z) => Math.hypot(a.x - x, a.z - z);

  const draw = (rows, flip) => {
    const w = rows[0].length, h = rows.length, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    rows.forEach((row, y) => { for (let x = 0; x < w; x++) { const p = PAL[row[x]]; if (p) { g.fillStyle = p; g.fillRect(flip ? w - 1 - x : x, y, 1, 1); } } });
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; return t;
  };
  const TEX = {}, isHD = {};
  for (const k in ART) TEX[k] = [false, true].map(f => ART[k].map(rows => draw(rows, f)));

  const canvasTex = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')); return new T.CanvasTexture(c); };
  const cshTex = canvasTex(32, 32, g => {
    const gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    gr.addColorStop(0, 'rgba(3,5,14,.55)'); gr.addColorStop(.55, 'rgba(3,5,14,.25)'); gr.addColorStop(1, 'rgba(3,5,14,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  });
  const cshGeo = new T.PlaneGeometry(1, .62).rotateX(-Math.PI / 2);

  const list = [];
  let jump = null;

  for (const k of Object.keys(HD_SPEC)) {
    loadHdSheet(T, k, hdTex => {
      TEX[k] = hdTex; isHD[k] = true;
      const sp = HD_SPEC[k];
      for (const c of list) if (c.kind === k) {
        c.s.scale.set(sp.w, sp.h, 1);
        c.s.material.map = hdTex[c.left ? 1 : 0][c.fi || 0];
      }
      if (k === 'fish' && jump && jump.s) jump.s.scale.set(sp.w, sp.h, 1);
    });
  }

  const make = (kind, opts = {}) => {
    const rows = ART[kind][0], sp = WOODLAND_SPEC[kind] || (isHD[kind] && HD_SPEC[kind]);
    const m = new T.SpriteMaterial(Object.assign({ map: TEX[kind][0][0], alphaTest: .35, transparent: false, fog: true }, opts));
    const s = new T.Sprite(m);
    s.scale.set(sp ? sp.w : rows[0].length * PX[kind], sp ? sp.h : rows.length * PX[kind], 1);
    s.center.set(.5, 0); s.frustumCulled = false; s.visible = false; grp.add(s);
    return s;
  };
  const frame = (c, f, left) => {
    const arr = TEX[c.kind][left ? 1 : 0], idx = Math.min(arr.length - 1, f);
    c.fi = idx;
    const t = arr[idx];
    if (c.s.material.map !== t) c.s.material.map = t;
  };
  const faces = (dx, dz) => (dx - dz) < 0;

  const add = (kind, o, opts) => {
    const shR = (WOODLAND_SPEC[kind] || HD_SPEC[kind])?.sh || 0;
    let sh = null;
    if (shR > 0 && !o.abs) {
      sh = new T.Mesh(cshGeo, new T.MeshBasicMaterial({ map: cshTex, transparent: true, opacity: .7, depthWrite: false, fog: true }));
      sh.scale.setScalar(shR); sh.renderOrder = 1; sh.frustumCulled = false; sh.visible = false; grp.add(sh);
    }
    const c = Object.assign({ kind, s: make(kind, opts), sh, t: kind==='butterfly' ? o.a : Math.random() * 6, gone: 0, y: 0, fi: 0 }, o);
    // Stable individual return times without drawing extra gameplay randomness.
    c.returnAt = ({squirrel:.56,bird:.32,moth:.16}[kind] ?? 1) + .14*((list.length*.618)%1);
    list.push(c); return c;
  };

  for (const f of H.frogs || []) add('frog', { x: f.x, z: f.z, hx: f.x, hz: f.z, w: f.wx === undefined ? null : [f.wx, f.wz], state: 'sit', left: Math.random() < .5, next: rand(1, 8), croak: 0, landT: 0, k: 0 });
  (H.birds || []).forEach((b, flock) => { for (let i = 0; i < b.n; i++) { const x = b.x + rand(-1.8, 1.8), z = b.z + rand(-1.2, 1.2); add('bird', { x, z, hx: x, hz: z, flock, state: 'peck', left: Math.random() < .5, next: rand(.4, 2), hopT: 0, hx0: x, hz0: z, tx: x, tz: z, k: 0 }); } });
  (H.perches || []).forEach((p, i) => add('bird', { x: p.x, z: p.z, y: p.y, hx: p.x, hz: p.z, hy: p.y, gx: p.gx, gz: p.gz, sr: p.sr, abs: true, home: 'perch', flock: 'r' + (p.g || i), state: 'perch', left: Math.random() < .5, next: rand(.6, 4), k: 0 }));
  for (const q of H.squirrels || []) add('squirrel', { x: q.ax, z: q.az, ends: [[q.ax, q.az], [q.bx, q.bz]], at: 0, state: 'sit', left: false, next: rand(2, 9), alertT: 0, k: 0 });
  for (const route of H.foxes || []) add('fox', woodlandActor('fox',route));
  for (const route of H.hares || []) add('hare', woodlandActor('hare',route));
  // Use existing habitat points and stable phases. No per-frame spawning.
  for(const [i,b] of (H.birds||[]).slice(0,8).entries()){
    for(let j=0;j<2;j++)add('butterfly',{x:b.x,z:b.z,hx:b.x,hz:b.z,a:i*2.41+j*3.14,scatter:0,gate:.09+.18*j});
  }
  for (const l of H.moths || []) for (let i = 0; i < 3; i++) add('moth', { x: l.x, z: l.z, lamp: l, a: Math.random() * 9, sp: rand(1.3, 2.6), r: rand(.5, 1.5), scatter: 0 }, { fog: false });
  for (const e of H.eyes || []) add('eyes', { x: e.x, z: e.z, y: e.y, next: rand(0, 6), open: false }, { fog: false, depthTest: false, transparent: true });
  for (const c of list) if (c.kind == 'eyes') c.s.renderOrder = 5;

  // ---------- river life: shadows under the water, jumping fish, ripple rings ----------
  const flat = (tex, w, h, color, order) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, color, transparent: true, depthWrite: false, fog: false }));
    m.renderOrder = order; m.frustumCulled = false; m.visible = false; grp.add(m); return m;
  };
  const shadowTex = canvasTex(64, 24, g => {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(38, 12, 22, 7, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(20, 12); g.lineTo(2, 3); g.lineTo(7, 12); g.lineTo(2, 21); g.closePath(); g.fill();
  });
  const ringTex = canvasTex(64, 64, g => { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.stroke(); });
  const rings = [...Array(16)].map(() => ({ m: flat(ringTex, 1, 1, 0xb8d8d0, -97), age: 9, size: 1 }));
  const ripple = (x, z, size = 2.2) => { const r = rings.reduce((a, b) => a.age > b.age ? a : b); r.age = 0; r.size = size; r.m.position.set(x, .05, z); };
  const R = H.river, fish = [];
  if (R) for (const f of H.fish || []) {
    const m = flat(shadowTex, rand(.9, 1.7), rand(.34, .55), 0x010807, -98); m.material.opacity = .55;
    fish.push({ m, lx: f.x, home: f.x, off: f.off, v: rand(.35, .9) * (Math.random() < .5 ? -1 : 1), ph: rand(0, 9), dart: 0, x: R.ox + f.x, z: R.zc(f.x) + f.off * R.hw(f.x) });
  }
  jump = { s: R ? make('fish') : null, t: 9, next: 3, x: 0, z: 0, dir: 1 };
  if (jump.s) jump.s.center.set(.5, .5);

  const vol = (c, P, reach = 20) => Math.max(0, 1 - dist(c, P.x, P.z) / reach);
  const nearestThreat = (c, e, baseD) => {
    let md = baseD, tx = e.P.x, tz = e.P.z;
    for (const p of e.pals || []) {
      const pd = Math.hypot((c.gx ?? c.x) - p.x, (c.gz ?? c.z) - p.z);
      if (pd < md) { md = pd; tx = p.x; tz = p.z; }
    }
    return { d: md, x: tx, z: tz };
  };

  // ---------- behaviours ----------
  const mammal = (c,dt,e,d) => {
    const result=stepWoodland(c,dt,e,nearestThreat(c,e,d));
    if(result.rustle)sfx('rustle',vol(c,e.P,18)*.55);
    if(result.visible)frame(c,result.frame,c.left);
    return result.visible;
  };
  const STEP = {
    fox:mammal,
    hare:mammal,
    frog(c, dt, e, d) {
      const th = nearestThreat(c, e, d);
      if (c.state == 'gone') { c.gone -= dt; if (c.gone <= 0 && dist({ x: c.hx, z: c.hz }, e.P.x, e.P.z) > 24) { c.x = c.hx; c.z = c.hz; c.y = 0; c.state = 'sit'; } return false; }
      if (c.state == 'leap') {
        c.k = Math.min(1, c.k + dt / c.dur);
        c.x = c.from[0] + (c.to[0] - c.from[0]) * c.k; c.z = c.from[1] + (c.to[1] - c.from[1]) * c.k; c.y = Math.sin(c.k * Math.PI) * c.high;
        frame(c, c.k > .82 ? 3 : 2, c.left);
        if (c.k >= 1) {
          c.y = 0;
          if (c.dive) { c.state = 'gone'; c.gone = rand(18, 35); ripple(c.x, c.z); sfx('splash', vol(c, e.P)); return false; }
          if ((e.wet || 0) > .55) ripple(c.x, c.z, .85);
          c.state = 'sit'; c.landT = .18; c.next = rand(.2, .6);
        }
        return true;
      }
      const leap = (x, z, high, dur, dive) => { c.state = 'leap'; c.k = 0; c.from = [c.x, c.z]; c.to = [x, z]; c.high = high; c.dur = dur; c.dive = dive; c.left = faces(x - c.x, z - c.z); };
      if (th.d < 3.6) {
        if (c.w) leap(c.w[0], c.w[1], 1.3, .58, true);
        else { const a = Math.atan2(c.z - th.z, c.x - th.x) + rand(-.6, .6); leap(c.x + Math.cos(a) * 1.45, c.z + Math.sin(a) * 1.45, .62, .38, false); }
        return true;
      }
      c.next -= dt; c.croak = Math.max(0, c.croak - dt); c.landT = Math.max(0, c.landT - dt);
      if (c.next <= 0) {
        // Frogs love drizzle, rain, and wet ground!
        c.next = rand(2.2, 8.2) / (1 + e.rain * 1.5 + (e.wet || 0) * .5);
        if (Math.random() < .68) {
          c.croak = .95; sfx('croak', vol(c, e.P, 16));
          if ((e.wet || 0) > .5 && !R) ripple(c.x, c.z, .75);
        } else leap(c.hx + rand(-.75, .75), c.hz + rand(-.4, .4), .36, .32, false);
      }
      frame(c, c.landT > 0 ? 3 : (c.croak > 0 && Math.sin(c.croak * 18) > -.2 ? 1 : 0), c.left);
      return true;
    },
    butterfly(c,dt,e,d){
      const activity=e.climate ? butterflyActivity(e.climate,e.disturbance||0,e.wind||0) : 0;
      if(!e.tier || (e.tier===1 && c.gate>.2) || activity<c.gate*(c.flying?.55:1)){
        c.flying=false;
        return false;
      }
      c.flying=true;
      c.scatter=d<2.3 ? 1 : Math.max(0,c.scatter-dt*.45);
      c.a+=dt*(1.1+c.scatter);
      const r=1.6+c.scatter*1.4;
      c.x=c.hx+r*Math.cos(c.a)+.3*Math.sin(c.a*3.2);
      c.z=c.hz+r*Math.sin(c.a*1.6);
      c.y=.8+.3*Math.sin(c.a*3)+c.scatter*.95;
      frame(c,Math.floor(c.a*12)%3,Math.sin(c.a)>0);
      return true;
    },
    bird(c, dt, e, d) {
      const th = nearestThreat(c, e, d);
      if (c.state == 'gone') { c.gone -= dt; if (c.gone <= 0 && !(e.disturbance > c.returnAt) && birdsMayReturn(e) && Math.hypot((c.gx ?? c.hx) - e.P.x, (c.gz ?? c.hz) - e.P.z) > 24) { c.x = c.hx; c.z = c.hz; c.y = c.hy || 0; c.state = c.home || 'peck'; } return false; }
      if (c.state == 'ready') { c.next -= dt; frame(c, 3, c.left); if (c.next <= 0) c.state = 'fly'; return true; }
      if (c.state == 'fly') {
        const wPush = Math.max(0, (e.wind || 1) - .8) * .65;
        c.k += dt; c.x += (c.vx + (e.wdx || 0) * wPush) * dt; c.z += (c.vz + (e.wdz || 0) * wPush) * dt; c.y += (2.3 + c.k * 3.6) * dt;
        frame(c, 4 + (Math.floor(c.k * 12) & 1), c.left);
        if (c.k > 3) { c.state = 'gone'; c.gone = rand(22, 45); }
        return true;
      }
      if (th.d < (c.sr || 5.6)) {
        for (const o of list) if (o.kind == 'bird' && o.flock == c.flock && !o.roost && (o.state == 'peck' || o.state == 'perch')) {
          const a = Math.atan2((o.gz ?? o.z) - th.z, (o.gx ?? o.x) - th.x) + rand(-.7, .7), v = rand(3.6, 6.2);
          o.state = 'ready'; o.next = rand(.04, .28); o.k = 0; o.vx = Math.cos(a) * v; o.vz = Math.sin(a) * v; o.left = faces(o.vx, o.vz);
        }
        sfx('flutter', vol(c, e.P));
        return true;
      }
      const windy = (e.wind || 1) > 1.75 || e.rain > .18;
      if (c.abs) {
        c.next -= dt;
        if (c.next <= 0) {
          c.next = rand(1.2, 4.8); c.k = Math.random();
          // Face into strong wind on high roof perches
          if (windy && Math.random() < .65) c.left = faces(-(e.wdx || 1), -(e.wdz || 0));
          else if (c.k < .3) c.left = !c.left;
        }
        const f = windy && c.k < .45 ? 3 : (c.k > .62 && c.next > .35 && c.next < 1.25 ? 2 : 0);
        frame(c, f, c.left); c.y = c.hy;
        return true;
      }
      // Smooth ground hop between foraging spots
      if (c.hopT > 0) {
        c.hopT = Math.max(0, c.hopT - dt);
        const u = 1 - c.hopT / .24;
        c.x = c.hx0 + (c.tx - c.hx0) * u; c.z = c.hz0 + (c.tz - c.hz0) * u;
        c.y = Math.sin(u * Math.PI) * .16;
        frame(c, 3, c.left);
        return true;
      }
      c.next -= dt; c.y = 0;
      if (c.next <= 0) {
        c.next = rand(.3, 1.65); c.k = Math.random();
        if (c.k < .28) {
          c.hx0 = c.x; c.hz0 = c.z;
          c.tx = c.hx + rand(-1.3, 1.3); c.tz = c.hz + rand(-.85, .85);
          c.left = faces(c.tx - c.x, c.tz - c.z);
          c.hopT = .24;
          return true;
        }
      }
      const f = windy && c.k < .35 ? 3 : (c.k > .52 && c.next > .14 ? 1 : (c.k > .36 && c.next < .55 ? 2 : 0));
      frame(c, f, c.left);
      return true;
    },
    squirrel(c, dt, e, d) {
      const th = nearestThreat(c, e, d);
      if (c.state == 'gone') { c.gone -= dt; const h = c.ends[c.at]; if (c.gone <= 0 && !(e.disturbance > c.returnAt) && e.rain < .65 && Math.hypot(h[0] - e.P.x, h[1] - e.P.z) > 24) { c.x = h[0]; c.z = h[1]; c.state = 'sit'; c.next = rand(2, 8); } return false; }
      const run = (to, flee) => { c.state = 'run'; c.at = to; c.flee = flee; c.alertT = 0; c.left = faces(c.ends[to][0] - c.x, c.ends[to][1] - c.z); };
      if ((th.d < 5.2 || e.rain > .7) && !(c.state == 'run' && c.flee)) {
        const far = Math.hypot(c.ends[0][0] - th.x, c.ends[0][1] - th.z) > Math.hypot(c.ends[1][0] - th.x, c.ends[1][1] - th.z) ? 0 : 1;
        run(far, true); sfx('rustle', vol(c, e.P));
      } else if (th.d < 8.2 && c.state == 'sit' && c.alertT <= 0) {
        c.alertT = .55; c.left = faces(th.x - c.x, th.z - c.z);
      }
      if (c.state == 'run') {
        const to = c.ends[c.at], dx = to[0] - c.x, dz = to[1] - c.z, l = Math.hypot(dx, dz), v = (c.flee ? 9.2 : 5.6) * dt;
        c.k += dt;
        if (l <= v) { c.x = to[0]; c.z = to[1]; c.y = 0; if (c.flee) { c.state = 'gone'; c.gone = rand(15, 30); return false; } c.state = 'sit'; c.next = rand(3, 11); }
        else {
          c.x += dx / l * v; c.z += dz / l * v;
          const ph = (c.k * 3.8) % 1;
          c.y = Math.sin(ph * Math.PI) * .26;
          frame(c, ph < .36 ? 2 : ph < .74 ? 3 : 4, c.left);
        }
        return true;
      }
      c.alertT = Math.max(0, c.alertT - dt);
      c.next -= dt; if (c.next <= 0) run(1 - c.at, false);
      const flick = c.alertT > 0 || (c.next % 2.4 < .32);
      c.y = flick ? .04 : 0;
      frame(c, flick ? 1 : 0, c.left);
      return true;
    },
    moth(c, dt, e) {
      if (e.disturbance > c.returnAt || e.rain > .48 || (e.lampFactor !== undefined && e.lampFactor < .22)) return false;
      if ((e.flash || 0) > .35) c.scatter = .8;
      c.scatter = Math.max(0, c.scatter - dt);
      c.a += dt * c.sp * (1 + c.scatter * 1.4);
      const wPush = Math.max(0, (e.wind || 1) - .6) * .22;
      const r = (c.r + c.scatter * .9) * (.75 + .25 * Math.sin(c.a * 2.3));
      c.x = c.lamp.x + Math.cos(c.a) * r + Math.sin(c.a * 5.1) * .16 + (e.wdx || 0) * wPush;
      c.z = c.lamp.z + Math.sin(c.a * 1.31) * r + (e.wdz || 0) * wPush;
      c.y = c.lamp.y + Math.sin(c.a * 1.9) * .55 + Math.sin(c.a * 7.3) * .09;
      frame(c, Math.floor(c.a * 14) % 3, Math.sin(c.a) > 0);
      return true;
    },
    eyes(c, dt, e, d) {
      if (d < 8 || (e.flash || 0) > .3) { c.open = false; c.next = rand(10, 24); return false; }
      c.next -= dt;
      if (c.next <= 0) { c.open = !c.open; c.next = c.open ? rand(1.8, 5) : rand(4, 16); }
      if (!c.open || d > 24) return false;
      c.s.material.opacity = (c.next % 1.9 < .14 ? 0 : .9) * Math.min(1, (d - 8) / 3);
      return true;
    },
  };

  let shown = true;
  return {
    list, fish,
    counts: list.reduce((n, c) => (n[c.kind] = (n[c.kind] || 0) + 1, n), R ? { fish: fish.length } : {}),
    setVisible(v) { if(v&&!shown)for(const c of list)if(c.kind==='bird')c.s.visible=false; shown = v; grp.visible = v; },
    update(t, dt, e) {
      if (!shown) return;
      const P = e.P, tint = e.tint, step = e.hush ? 0 : dt;
      for (const c of list) {
        const d = c.gx === undefined ? dist(c, P.x, P.z) : Math.hypot(c.gx - P.x, c.gz - P.z);
        // Weather is advanced even for culled birds, so a flock that was
        // off camera when the storm arrived cannot suddenly launch on entry.
        const bird=c.kind==='bird';let hd=bird?Math.hypot((c.gx??c.hx)-P.x,(c.gz??c.hz)-P.z):d;
        if(bird)for(const p of e.pals||[]){const pd=Math.hypot((c.gx??c.hx)-p.x,(c.gz??c.hz)-p.z);if(pd<hd)hd=pd;}
        const shelter=bird?stepLocalBirdWeather(c,dt,e,{visible:c.s.visible&&d<=40,homeDistance:hd}):null;
        if(bird){
          const alpha=shelter?.alpha??1,fade=alpha<.999;
          const m=c.s.material;
          // Keep normal pixel cutouts unchanged; only weather fades need
          // translucent edges, without invisible depth-writing quads.
          if(m.transparent!==fade){m.transparent=fade;m.alphaTest=fade?.035:.35;m.depthWrite=!fade;m.needsUpdate=true;}
          m.opacity=alpha;
        }
        if (d > 40 && c.state != 'gone') { c.s.visible = false; if (c.sh) c.sh.visible = false; continue; }
        const vis = shelter?shelter.visible:e.hush ? c.s.visible : STEP[c.kind](c, step, e, d);
        if(shelter?.visible)frame(c,shelter.frame??0,c.left);
        c.s.visible = vis;
        if (c.sh) c.sh.visible = vis && e.shadows !== false && c.y < 1.6;
        if (!vis) continue;
        const gy = c.kind == 'moth' || c.kind == 'eyes' ? 0 : (c.abs ? 0 : elev(c.x, c.z));
        c.s.position.set(c.x, c.y + (c.kind == 'moth' || c.kind == 'eyes' ? 0 : gy + .02), c.z);
        if (c.sh && c.sh.visible) {
          const hFade = Math.max(0, 1 - c.y * .65);
          c.sh.position.set(c.x, gy + .028, c.z);
          c.sh.material.opacity = .68 * hFade * (e.shade ?? 1) * (shelter?.alpha??1);
        }
        if (c.kind != 'eyes') {
          if (c.kind == 'moth') c.s.material.color.setRGB(1.15, 1, .78);
          else c.s.material.color.setRGB(Math.min(1.4, tint[0] * 1.32), Math.min(1.4, tint[1] * 1.28), Math.min(1.4, tint[2] * 1.22));
        }
      }
      for (const f of fish) {
        const near = Math.abs(f.x - P.x) < 40; f.m.visible = near; if (!near) continue;
        if (Math.hypot(f.x - P.x, f.z - P.z) < 4.5 && f.dart <= 0 && !e.hush) { f.dart = 1.2; f.v = Math.abs(f.v) * (f.x < P.x ? -1 : 1); ripple(f.x, f.z, 1.4); }
        f.dart = Math.max(0, f.dart - step);
        f.lx += f.v * (1 + f.dart * 4) * step;
        if (Math.abs(f.lx - f.home) > 7) { f.v = Math.abs(f.v) * Math.sign(f.home - f.lx); }
        const wig = Math.sin(f.lx * 1.7 + f.ph) * .12, off = f.off + wig * .5, z = R.zc(f.lx) + off * R.hw(f.lx);
        const ahead = f.lx + Math.sign(f.v) * .4, za = R.zc(ahead) + off * R.hw(ahead);
        f.x = R.ox + f.lx; f.z = z; f.m.position.set(f.x, .045, z);
        f.m.rotation.y = -Math.atan2(za - z, ahead - f.lx) + Math.sin(t * 6 + f.ph) * .12;
      }
      if (jump.s) {
        jump.next -= step;
        if (jump.next <= 0) {
          const near = fish.filter(f => { const d = Math.hypot(f.x - P.x, f.z - P.z); return d > 3 && d < 17; });
          if (near.length) { const f = near[Math.random() * near.length | 0]; jump.t = 0; jump.x = f.x; jump.z = f.z; jump.dir = Math.sign(f.v) || 1; ripple(f.x, f.z, 1.8); sfx('splash', vol(jump, P) * .6); }
          jump.next = rand(3, 9);
        }
        const dur = .85; jump.s.visible = jump.t < dur;
        if (jump.s.visible) {
          jump.t += step; const k = Math.min(1, jump.t / dur), x = jump.x + jump.dir * 1.8 * k;
          const left = faces(jump.dir, 0), fi = k < .34 ? 0 : k < .68 ? 1 : 2;
          const arr = TEX.fish[left ? 1 : 0], tx = arr[Math.min(arr.length - 1, fi)];
          if (jump.s.material.map !== tx) jump.s.material.map = tx;
          jump.s.material.rotation = isHD.fish ? 0 : (left ? -1 : 1) * (.9 - 1.8 * k);
          jump.s.position.set(x, .1 + Math.sin(k * Math.PI) * 1.5, jump.z); jump.s.material.color.setRGB(tint[0] * 1.4, tint[1] * 1.4, tint[2] * 1.4);
          if (k >= 1) { ripple(x, jump.z, 2.6); sfx('splash', vol(jump, P)); jump.t = 9; jump.s.visible = false; }
        }
      }
      for (const r of rings) {
        r.age += step; const k = r.age / 1.3; r.m.visible = k < 1; if (!r.m.visible) continue;
        r.m.scale.setScalar(.3 + r.size * k); r.m.material.opacity = .65 * (1 - k);
      }
    },
  };
}
