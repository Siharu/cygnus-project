// The city chase shares one flood from the Drifter's last street corner.
// The coarse field only supplies steering. World collision still resolves every step.
import { BOUNDS } from './city_layout.js';
import { HALF, CITY_EDGE } from './city_approach.js';

// Still faster than walking, but even stragglers can't overtake a healthy sprint.
export function pursuitSpeed(distance, phase = 0, sprintCapacity = 9.4) {
  // Uneven strides without a catch-up boost beyond the sprint cap.
  const stride = Math.min(8.1, 5.1 + distance * .18) - .43 * (1 - Math.cos(phase)) / 2;
  // Cap against available sprint, never actual velocity. Stopping or walking
  // still lets the pack close in, including when the player is sprained.
  return Math.min(stride, sprintCapacity * .96);
}

// Keep the two gutters occupied while the pack is strung out. Collapse
// toward the Drifter up close, and use the shared flood around corners.
export function pursuitAim(streets, a, player, distance) {
  const spread = Math.min(1, (distance - 3) / 9);
  if (spread > 0 && a.lane && streets.clear(a,player)) {
    const side = {x:player.x + spread*a.lane, z:player.z};
    if (streets.clear(a,side) && streets.clear(side,player)) return side;
    return player;
  }
  return streets.steer(a,player);
}

const CELL = .8, PAD = .45;
const width = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / CELL) + 1;
const height = Math.ceil((BOUNDS.z1 + 222) / CELL) + 1;
const cardinal = [-width, -1, 1, width];

export function streetField(origin, boxes = [], circles = []) {
  const x0 = origin.x + BOUNDS.x0, z0 = origin.z - 222;
  const blocked = new Uint8Array(width * height);
  const next = new Int32Array(blocked.length);
  const queue = new Int32Array(blocked.length);
  const cell = (x,z) => Math.round((x - x0) / CELL) + width * Math.round((z - z0) / CELL);
  const X = k => x0 + (k % width) * CELL, Z = k => z0 + Math.floor(k / width) * CELL;
  for (let k = 0; k < blocked.length; k++) {
    if (k < width || k >= blocked.length - width || k % width === 0 || k % width === width - 1 ||
      (Z(k) < origin.z + CITY_EDGE && Math.abs(X(k) - origin.x) > HALF)) blocked[k] = 1;
  }
  const mark = (p, rx, rz, round) => {
    const l = Math.max(0, Math.ceil((p.x - rx - x0) / CELL));
    const r = Math.min(width - 1, Math.floor((p.x + rx - x0) / CELL));
    const t = Math.max(0, Math.ceil((p.z - rz - z0) / CELL));
    const b = Math.min(height - 1, Math.floor((p.z + rz - z0) / CELL));
    for (let i = t; i <= b; i++) for (let j = l; j <= r; j++) {
      const k = i * width + j;
      if (!round || Math.hypot(X(k) - p.x, Z(k) - p.z) <= rx) blocked[k] = 1;
    }
  };
  for (const b of boxes) mark(b, b.rx + PAD, b.rz + PAD, false);
  for (const c of circles) mark(c, c.r + PAD, c.r + PAD, true);

  // Never hit or spawn through a fence, even if both actors fit either side.
  function clear(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const steps = Math.ceil(Math.hypot(dx, dz) / (CELL * .5));
    for (let i = 1; i < steps; i++) {
      if (blocked[cell(a.x + dx * i / steps, a.z + dz * i / steps)]) return false;
    }
    return true;
  }

  let goal = -1;
  function flood(k) {
    goal = k;
    next.fill(-1);
    next[k] = k;
    let end = 1;
    queue[0] = k;
    for (let i = 0; i < end; i++) {
      const head = queue[i];
      for (const d of cardinal) {
        const n = head + d;
        if (!blocked[n] && next[n] === -1) {
          next[n] = head;
          queue[end++] = n;
        }
      }
    }
  }
  function openCell(p) {
    const k = cell(p.x,p.z);
    if (!blocked[k]) return k;
    for (const d of cardinal) if (blocked[k+d] === 0) return k+d;
    return -1;
  }
  function steer(a, target) {
    if (clear(a,target)) return target;
    const k = openCell(target), start = openCell(a);
    if (k < 0 || start < 0) return target;
    if (goal !== k) flood(k);
    if (next[start] < 0 || start === k) return target;
    let n = next[start];
    // Look down the current straight, but turn at the actual kerb.
    const dir = n - start;
    for (let i = 0; i < 4 && next[n] - n === dir; i++) n = next[n];
    return { x:X(n), z:Z(n) };
  }
  return { steer, clear };
}

// Loose ranks in the clearing between the dead lamps. Every face turns north.
export function stopPoint(origin, i) {
  const row = Math.floor(i / 7), lane = (i * 3) % 7 - 3;
  return { x:origin.x + lane * 1.32 + .42 * (row % 2),
    z:origin.z - 218.7 + row * 1.55 + Math.abs(lane) * .21 + .25 * Math.sin(i * 4) };
}

// Prefer the street edges, then work inward if a kiosk or utility pole blocks a slot.
export function entrance(i, origin, P, col, slots) {
  const row = Math.floor(i / 2), sign = i % 2 ? -1 : 1;
  const angle = Math.atan2(P.hx || 0, P.hz || 0);
  let p;
  for (let n = 0; n < 20; n++) {
    if (!i) {
      const yaw = angle + Math.ceil(n / 2) * (n % 2 ? .34 : -.34);
      p = {x:P.x - 8 * Math.sin(yaw), z:P.z - 8 * Math.cos(yaw)};
    } else {
      // Break up the straight lines along both kerbs. Stable on retry.
      const inset = .8 + .8 * Math.sin(2.31*i);
      p = { x:origin.x + sign * (7.4 - inset - (n % 5) * 1.1),
        z:P.z + 7 - row * 2.45 + .48 * Math.cos(3.7*i) + Math.floor(n/5) * 7 };
    }
    const {x,z} = p;
    col?.(p, PAD);
    if (Math.hypot(p.x - x, p.z - z) > .05 || Math.hypot(p.x-P.x,p.z-P.z) < 5) continue;
    if (!slots.some(q => Math.hypot(q.x-p.x,q.z-p.z) < 1.25)) break;
  }
  return p;
}
