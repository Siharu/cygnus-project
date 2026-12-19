// ===== COMPANION NAVIGATION — shared grid A*, path smoothing, steering and separation.
// Pure ES module: no DOM, no Three.js (tested directly with node).
// Satisfies PLAN.md Task 3 and Companion AI Section 15.

const DEFAULTS = { cell: 0.5, range: 22, maxNodes: 4000, radius: 0.35 };
const DIRS8 = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

export function isBlocked(x, z, opts) {
  const r = opts.radius ?? DEFAULTS.radius;
  const p = { x, z };
  if (opts.col) opts.col(p, r);
  if (opts.clamp) opts.clamp(p);
  return Math.hypot(p.x - x, p.z - z) > 0.05;
}

export function createNavCache() {
  const zones = new Map();
  return {
    get(zone) {
      let z = zones.get(zone);
      if (!z) { z = new Map(); zones.set(zone, z); }
      return z;
    },
    clear(zone) {
      if (zone == null) zones.clear();
      else zones.delete(zone);
    },
  };
}

function cellBlocked(gx, gz, cell, opts, cacheMap) {
  // Shu and Bimo share a zone cache but do not fit through the same gaps.
  const key = (opts.radius ?? DEFAULTS.radius) + ':' + cell + ':' + gx + ',' + gz;
  if (cacheMap && cacheMap.has(key)) return cacheMap.get(key);
  const b = isBlocked((gx + 0.5) * cell, (gz + 0.5) * cell, opts);
  if (cacheMap) cacheMap.set(key, b);
  return b;
}

export function lineClear(from, to, opts) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return true;
  const step = Math.max(0.2, (opts.cell ?? DEFAULTS.cell) * 0.5);
  const n = Math.ceil(dist / step);
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    if (isBlocked(from.x + dx * f, from.z + dz * f, opts)) return false;
  }
  return true;
}

export function smoothPath(from, pts, opts) {
  if (!pts || pts.length <= 1) return pts;
  const out = [];
  let cur = from;
  let i = 0;
  while (i < pts.length) {
    let far = i;
    for (let j = pts.length - 1; j > i; j--) {
      if (lineClear(cur, pts[j], opts)) { far = j; break; }
    }
    out.push(pts[far]);
    cur = pts[far];
    i = far + 1;
  }
  return out;
}

// Binary min-heap keyed on f score for fast A* without frame spikes
function pushHeap(h, item) {
  h.push(item);
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p].f <= h[i].f) break;
    const t = h[p]; h[p] = h[i]; h[i] = t; i = p;
  }
}
function popHeap(h) {
  const top = h[0], last = h.pop();
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      let l = i * 2 + 1, r = l + 1, m = i;
      if (l < h.length && h[l].f < h[m].f) m = l;
      if (r < h.length && h[r].f < h[m].f) m = r;
      if (m === i) break;
      const t = h[i]; h[i] = h[m]; h[m] = t; i = m;
    }
  }
  return top;
}

export function findPath(from, to, opts = {}) {
  const cell = opts.cell ?? DEFAULTS.cell;
  const range = opts.range ?? DEFAULTS.range;
  const maxNodes = opts.maxNodes ?? DEFAULTS.maxNodes;
  const dist0 = Math.hypot(to.x - from.x, to.z - from.z);
  if (dist0 < 0.15) return [{ x: to.x, z: to.z }];
  if (dist0 > range * 1.6) return null;
  if (lineClear(from, to, opts)) return [{ x: to.x, z: to.z }];

  const cacheMap = opts.cache ? opts.cache.get(opts.zone || 'default') : null;
  const sx = Math.floor(from.x / cell), sz = Math.floor(from.z / cell);
  const tx = Math.floor(to.x / cell), tz = Math.floor(to.z / cell);
  const maxR = Math.ceil(range / cell);

  // If the exact goal cell is blocked, reject sealed targets cleanly
  if (isBlocked(to.x, to.z, opts) && cellBlocked(tx, tz, cell, opts, cacheMap)) {
    return null;
  }

  const hCost = (x, z) => {
    const dx = Math.abs(x - tx), dz = Math.abs(z - tz);
    return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
  };
  const keyOf = (x, z) => x + ',' + z;

  const open = [];
  const gScore = new Map();
  const parent = new Map();
  const closed = new Set();
  const startKey = keyOf(sx, sz);
  gScore.set(startKey, 0);
  pushHeap(open, { x: sx, z: sz, k: startKey, g: 0, f: hCost(sx, sz) });

  let expanded = 0;
  while (open.length && expanded < maxNodes) {
    const cur = popHeap(open);
    if (closed.has(cur.k)) continue;
    closed.add(cur.k);
    expanded++;

    if (cur.x === tx && cur.z === tz) {
      const raw = [];
      let k = cur.k;
      while (k && k !== startKey) {
        const [gx, gz] = k.split(',').map(Number);
        raw.push({ x: (gx + 0.5) * cell, z: (gz + 0.5) * cell });
        k = parent.get(k);
      }
      raw.reverse();
      if (raw.length) raw[raw.length - 1] = { x: to.x, z: to.z };
      else raw.push({ x: to.x, z: to.z });
      return smoothPath(from, raw, opts);
    }

    for (let i = 0; i < DIRS8.length; i++) {
      const [dx, dz, stepCost] = DIRS8[i];
      const nx = cur.x + dx, nz = cur.z + dz;
      if (Math.abs(nx - sx) > maxR || Math.abs(nz - sz) > maxR) continue;
      const nk = keyOf(nx, nz);
      if (closed.has(nk)) continue;
      if (!(nx === tx && nz === tz) && cellBlocked(nx, nz, cell, opts, cacheMap)) continue;
      // Prevent corner-cutting through diagonal wall edges
      if (dx !== 0 && dz !== 0) {
        if (cellBlocked(cur.x + dx, cur.z, cell, opts, cacheMap) || cellBlocked(cur.x, cur.z + dz, cell, opts, cacheMap)) {
          continue;
        }
      }
      const ng = cur.g + stepCost;
      if (ng < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, ng);
        parent.set(nk, cur.k);
        pushHeap(open, { x: nx, z: nz, k: nk, g: ng, f: ng + hCost(nx, nz) });
      }
    }
  }
  return null;
}

// Resolve at intervals smaller than a paw radius even at sprint speed on a
// slow frame. Resolving only the endpoint can push an actor out the far side.
export function moveAlong(pos, tmp, ux, uz, travel, radius, ctx) {
  const n = Math.max(1, Math.ceil(travel / radius));
  tmp.x = pos.x;
  tmp.z = pos.z;
  for (let i = 0; i < n; i++) {
    tmp.x += ux * travel / n;
    tmp.z += uz * travel / n;
    ctx.col(tmp, radius);
    ctx.clamp(tmp);
  }
  const progress = (tmp.x - pos.x) * ux + (tmp.z - pos.z) * uz;
  pos.x = tmp.x;
  pos.z = tmp.z;
  return progress;
}

export function separate(self, others, min = 0.9, dt = 0.016) {
  let nx = 0, nz = 0;
  if (!others || !others.length) return { x: 0, z: 0 };
  for (const o of others) {
    if (!o || o === self) continue;
    const dx = self.x - o.x, dz = self.z - o.z;
    const d = Math.hypot(dx, dz);
    if (d < min) {
      const push = (min - d) * 4.5 * dt;
      if (d > 1e-4) { nx += (dx / d) * push; nz += (dz / d) * push; }
      else { nx += push; }
    }
  }
  return { x: nx, z: nz };
}

// Check if a point is comfortably outside the visible camera view before allowing a last-resort teleport
export function isOffScreen(pos, view) {
  if (!view) return false;
  const dx = pos.x - view.cx, dz = pos.z - view.cz;
  const sx = Math.abs((dx - dz) * Math.SQRT1_2);
  const sy = Math.abs(-(dx + dz) * 0.4082);
  return sx > (view.hw || 16) * 1.15 || sy > (view.hh || 12) * 1.15;
}

// Arrival speed curve: smoothly slows into the target so gaits never skate or overshoot
export function arrivalSpeed(dist, maxSpeed, slowRadius = 2.4, stopRadius = 0.25) {
  if (dist <= stopRadius) return 0;
  if (dist >= slowRadius) return maxSpeed;
  return maxSpeed * ((dist - stopRadius) / (slowRadius - stopRadius));
}
