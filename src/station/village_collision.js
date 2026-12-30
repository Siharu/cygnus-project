// Pure ES collision, swept movement, and audit module for Overgrown Village (Map 10).
// Zero Three.js imports so Node tests and browser runtime share the same checks.
import { VILLAGE_BOUNDS, VILLAGE_SPAWN } from './village_layout.js';
import { moveStationPlayer, stationPositionClear } from './station_collision.js';
import { collisionSegmentClear } from './collision_navigation.js';
import { analyzeAssetCandidates, footprintOverlap } from './dev_asset_diagnostics.js';

export const VILLAGE_PLAYER_RADIUS = 0.4;
export const VILLAGE_OVERLAP_EPS = 0.03;

/**
 * Wraps the shared swept station player solver within VILLAGE_BOUNDS.
 */
export function moveVillagePlayer(o, dx, dz, r = VILLAGE_PLAYER_RADIUS, boxes = [], extraBoxes = [], circles = []) {
  const b = VILLAGE_BOUNDS;
  const allBoxes = extraBoxes.length ? [...boxes, ...extraBoxes] : boxes;
  moveStationPlayer(o, dx, dz, r, allBoxes, circles, b.x0, b.x1, b.z0, b.z1);
}

function toDiagnosticCandidate(box, index, fallbackPrefix = 'solid') {
  const height = Number.isFinite(box.height) && box.height > 0 ? box.height : 1.0;
  return {
    name: box.name || `${fallbackPrefix}_${index}`,
    x: box.x,
    z: box.z,
    rx: box.rx,
    rz: box.rz,
    y0: Number.isFinite(box.y0) ? box.y0 : 0,
    y1: Number.isFinite(box.y1) ? box.y1 : height,
    physical: true,
    owner: box.owner ?? `${fallbackPrefix}:${index}`,
    overlapGroup: box.overlapGroup ?? null,
    kind: box.kind || 'prop',
    reviewOverlap: box.reviewOverlap !== false,
    reviewSize: box.reviewSize !== false,
  };
}

function findAabbOverlaps(boxes, eps = VILLAGE_OVERLAP_EPS) {
  const overlaps = [];
  for (let i = 0; i < boxes.length; i++) {
    const a = boxes[i];
    if (!a || a.reviewOverlap === false) continue;
    if (!(a.rx > 0 && a.rz > 0) || !Number.isFinite(a.x) || !Number.isFinite(a.z)) continue;
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      if (!b || b.reviewOverlap === false) continue;
      if (!(b.rx > 0 && b.rz > 0) || !Number.isFinite(b.x) || !Number.isFinite(b.z)) continue;
      if (a.owner != null && a.owner === b.owner) continue;
      if (a.overlapGroup != null && a.overlapGroup === b.overlapGroup) continue;
      const ox = Math.min(a.x + a.rx, b.x + b.rx) - Math.max(a.x - a.rx, b.x - b.rx);
      const oz = Math.min(a.z + a.rz, b.z + b.rz) - Math.max(a.z - a.rz, b.z - b.rz);
      if (ox > eps && oz > eps) {
        overlaps.push({
          a: a.name || `solid_${i}`,
          b: b.name || `solid_${j}`,
          ox: +ox.toFixed(4),
          oz: +oz.toFixed(4),
          ax: +a.x.toFixed(3),
          az: +a.z.toFixed(3),
          bx: +b.x.toFixed(3),
          bz: +b.z.toFixed(3),
        });
      }
    }
  }
  return overlaps;
}

function findDiagnosticOverlaps(boxes, prefix) {
  const candidates = boxes
    .filter(b => b && b.rx > 0 && b.rz > 0 && Number.isFinite(b.x) && Number.isFinite(b.z))
    .map((b, i) => toDiagnosticCandidate(b, i, prefix));
  const res = analyzeAssetCandidates(candidates);
  const pairs = [];
  if (res.overlap.size > 0) {
    const idxs = [...res.overlap].sort((m, n) => m - n);
    for (let p = 0; p < idxs.length; p++) {
      const a = candidates[idxs[p]];
      if (a.reviewOverlap === false) continue;
      for (let q = p + 1; q < idxs.length; q++) {
        const b = candidates[idxs[q]];
        if (b.reviewOverlap === false) continue;
        if (a.owner != null && a.owner === b.owner) continue;
        if (a.overlapGroup != null && a.overlapGroup === b.overlapGroup) continue;
        if (footprintOverlap(a, b)) {
          pairs.push({
            a: a.name,
            b: b.name,
            ax: +a.x.toFixed(3),
            az: +a.z.toFixed(3),
            bx: +b.x.toFixed(3),
            bz: +b.z.toFixed(3),
          });
        }
      }
    }
  }
  return { count: res.overlap.size, pairs, checks: res.checks, truncated: res.truncated };
}

function runGridBfs({ start, boxes, circles, bounds, radius, step, targets }) {
  const nx = Math.floor((bounds.x1 - bounds.x0) / step) + 1;
  const nz = Math.floor((bounds.z1 - bounds.z0) / step) + 1;
  const total = nx * nz;
  const clear = new Uint8Array(total);
  const visited = new Uint8Array(total);

  const idx = (ix, iz) => iz * nx + ix;
  const gx = ix => bounds.x0 + ix * step;
  const gz = iz => bounds.z0 + iz * step;

  for (let iz = 0; iz < nz; iz++) {
    const z = gz(iz);
    for (let ix = 0; ix < nx; ix++) {
      const x = gx(ix);
      if (stationPositionClear(x, z, radius, boxes, circles, bounds.x0, bounds.x1, bounds.z0, bounds.z1)) {
        clear[idx(ix, iz)] = 1;
      }
    }
  }

  // Seed BFS from start's nearest clear grid node within 1.5 * step (and clear segment).
  const sx = Math.round((start.x - bounds.x0) / step);
  const sz = Math.round((start.z - bounds.z0) / step);
  const queue = [];
  let seeded = false;
  for (let dz = -2; dz <= 2 && !seeded; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const ix = sx + dx, iz = sz + dz;
      if (ix < 0 || ix >= nx || iz < 0 || iz >= nz) continue;
      const k = idx(ix, iz);
      if (!clear[k]) continue;
      const pt = { x: gx(ix), z: gz(iz) };
      if (Math.hypot(pt.x - start.x, pt.z - start.z) <= step * 1.55 &&
          collisionSegmentClear(start, pt, boxes, circles, radius)) {
        visited[k] = 1;
        queue.push(k);
        seeded = true;
        break;
      }
    }
  }

  // Fallback: if start itself is clear, expand from all clear cells within one cell.
  if (seeded) {
    let head = 0;
    const dirs4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const dirsD = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (head < queue.length) {
      const cur = queue[head++];
      const ix = cur % nx;
      const iz = (cur - ix) / nx;
      for (const [dx, dz] of dirs4) {
        const jx = ix + dx, jz = iz + dz;
        if (jx < 0 || jx >= nx || jz < 0 || jz >= nz) continue;
        const nk = idx(jx, jz);
        if (clear[nk] && !visited[nk]) {
          visited[nk] = 1;
          queue.push(nk);
        }
      }
      // Diagonal steps require both adjacent cardinal nodes to be clear (prevents corner clipping).
      for (const [dx, dz] of dirsD) {
        const jx = ix + dx, jz = iz + dz;
        if (jx < 0 || jx >= nx || jz < 0 || jz >= nz) continue;
        const nk = idx(jx, jz);
        if (clear[nk] && !visited[nk] && clear[idx(ix + dx, iz)] && clear[idx(ix, iz + dz)]) {
          visited[nk] = 1;
          queue.push(nk);
        }
      }
    }
  }

  const reachRadius = Math.max(step * 1.45, radius + 0.2);
  const cellSpan = Math.ceil(reachRadius / step) + 1;
  const blockedTargets = [];
  const unreachableTargets = [];

  for (const t of targets) {
    if (!t || !Number.isFinite(t.x) || !Number.isFinite(t.z)) {
      blockedTargets.push({ name: t?.name || 'invalid_target', x: t?.x, z: t?.z, reason: 'invalid_coords' });
      continue;
    }
    if (!stationPositionClear(t.x, t.z, radius, boxes, circles, bounds.x0, bounds.x1, bounds.z0, bounds.z1)) {
      blockedTargets.push({ name: t.name || 'unnamed', x: +t.x.toFixed(3), z: +t.z.toFixed(3), reason: 'not_clear' });
      continue;
    }
    if (!seeded) {
      unreachableTargets.push({ name: t.name || 'unnamed', x: +t.x.toFixed(3), z: +t.z.toFixed(3), reason: 'spawn_unseeded' });
      continue;
    }
    const tx = Math.round((t.x - bounds.x0) / step);
    const tz = Math.round((t.z - bounds.z0) / step);
    let ok = false;
    for (let dz = -cellSpan; dz <= cellSpan && !ok; dz++) {
      for (let dx = -cellSpan; dx <= cellSpan; dx++) {
        const ix = tx + dx, iz = tz + dz;
        if (ix < 0 || ix >= nx || iz < 0 || iz >= nz) continue;
        if (!visited[idx(ix, iz)]) continue;
        const node = { x: gx(ix), z: gz(iz) };
        if (Math.hypot(node.x - t.x, node.z - t.z) <= reachRadius &&
            collisionSegmentClear(node, t, boxes, circles, radius)) {
          ok = true;
          break;
        }
      }
    }
    if (!ok) {
      unreachableTargets.push({ name: t.name || 'unnamed', x: +t.x.toFixed(3), z: +t.z.toFixed(3), reason: 'no_walkable_path' });
    }
  }

  return { visitedCount: queue.length, gridNodes: total, seeded, blockedTargets, unreachableTargets };
}

function extractRoomSolids(roomId, room) {
  if (Array.isArray(room.solids)) {
    return room.solids.map((b, i) => ({
      x: b.x,
      z: b.z,
      rx: b.rx,
      rz: b.rz,
      name: b.name || `${roomId}_solid_${i}`,
      owner: b.owner ?? `${roomId}:${i}`,
      height: b.height || 1.2,
      reviewOverlap: b.reviewOverlap !== false,
    }));
  }
  const boxes = [];
  const items = Array.isArray(room.items) ? room.items : [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it) continue;
    const owner = it.owner ?? `${roomId}:${it.k || 'prop'}:${i}`;
    if (Array.isArray(it.collisionParts) && it.collisionParts.length) {
      for (let p = 0; p < it.collisionParts.length; p++) {
        const part = it.collisionParts[p];
        if (!part?.solid) continue;
        boxes.push({
          x: it.x + (part.dx || 0),
          z: it.z + (part.dz || 0),
          rx: part.solid[0],
          rz: part.solid[1],
          name: `${it.k || 'prop'}:${part.name || p}`,
          owner,
          height: it.H || it.h || 1.2,
          reviewOverlap: it.reviewOverlap !== false,
        });
      }
    } else if (Array.isArray(it.solid) && it.solid.length >= 2) {
      boxes.push({
        x: it.x,
        z: it.z,
        rx: it.solid[0],
        rz: it.solid[1],
        name: it.k || `${roomId}_prop_${i}`,
        owner,
        height: it.H || it.h || 1.2,
        reviewOverlap: it.reviewOverlap !== false,
      });
    }
  }
  return boxes;
}

/**
 * Programmatically audits exterior solids, target clearance, grid BFS reachability,
 * and every village interior room for overlaps and reachability.
 * Returns a pure JSON-serializable report.
 */
export function auditVillageCollisions({
  exteriorSolids = [],
  interiorRooms = {},
  targets = [],
  radius = VILLAGE_PLAYER_RADIUS,
  gridStep = 0.5,
  bounds = VILLAGE_BOUNDS,
  spawn = VILLAGE_SPAWN,
  extraCircles = [],
} = {}) {
  const exteriorOverlapPairs = findAabbOverlaps(exteriorSolids, VILLAGE_OVERLAP_EPS);
  const diagnosticOverlaps = findDiagnosticOverlaps(exteriorSolids, 'village_ext');

  const extTargets = [{ name: 'spawn', x: spawn.x, z: spawn.z }, ...targets];
  const extBfs = runGridBfs({
    start: spawn,
    boxes: exteriorSolids,
    circles: extraCircles,
    bounds,
    radius,
    step: gridStep,
    targets: extTargets,
  });

  const interiors = {};
  let interiorsOk = true;
  for (const [roomId, room] of Object.entries(interiorRooms || {})) {
    const rBoxes = extractRoomSolids(roomId, room);
    const rBounds = { x0: -room.irx, x1: room.irx, z0: -room.irz, z1: room.irz };
    const rSpawn = { x: room.spawn[0], z: room.spawn[1] };
    const rExit = { name: 'exit', x: room.exit[0], z: room.exit[1] };
    const rNotes = (Array.isArray(room.io) ? room.io : []).map((n, i) => ({
      name: n.n || `${roomId}_note_${i}`,
      x: n.dx ?? n.x,
      z: n.dz ?? n.z,
    }));
    const rOverlaps = findAabbOverlaps(rBoxes, VILLAGE_OVERLAP_EPS);
    const rDiag = findDiagnosticOverlaps(rBoxes, roomId);
    const rStep = Math.min(gridStep, 0.25);
    const rBfs = runGridBfs({
      start: rSpawn,
      boxes: rBoxes,
      circles: [],
      bounds: rBounds,
      radius,
      step: rStep,
      targets: [{ name: 'spawn', x: rSpawn.x, z: rSpawn.z }, rExit, ...rNotes],
    });
    const wallOverlaps = rBoxes
      .filter(b => b.x - b.rx < rBounds.x0 - 0.55 || b.x + b.rx > rBounds.x1 + 0.55 || b.z - b.rz < rBounds.z0 - 0.55 || b.z + b.rz > rBounds.z1 + 0.55)
      .map(b => ({ name: b.name, x: +b.x.toFixed(3), z: +b.z.toFixed(3), rx: b.rx, rz: b.rz }));

    const roomOk = rOverlaps.length === 0 &&
      rDiag.pairs.length === 0 &&
      rBfs.blockedTargets.length === 0 &&
      rBfs.unreachableTargets.length === 0;
    if (!roomOk) interiorsOk = false;

    interiors[roomId] = {
      solidCount: rBoxes.length,
      overlapPairs: rOverlaps,
      diagnosticOverlaps: rDiag,
      wallOverlaps,
      blockedTargets: rBfs.blockedTargets,
      unreachableTargets: rBfs.unreachableTargets,
      visitedNodes: rBfs.visitedCount,
      gridNodes: rBfs.gridNodes,
      ok: roomOk,
    };
  }

  const ok = exteriorOverlapPairs.length === 0 &&
    diagnosticOverlaps.pairs.length === 0 &&
    extBfs.blockedTargets.length === 0 &&
    extBfs.unreachableTargets.length === 0 &&
    interiorsOk;

  return {
    exteriorSolidCount: exteriorSolids.length,
    exteriorOverlapPairs,
    diagnosticOverlaps,
    blockedTargets: extBfs.blockedTargets,
    unreachableTargets: extBfs.unreachableTargets,
    exteriorVisitedNodes: extBfs.visitedCount,
    exteriorGridNodes: extBfs.gridNodes,
    interiors,
    ok,
  };
}
