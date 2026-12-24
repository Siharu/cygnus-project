// One transient presentation rail. World speech has priority over incidental
// logbook/tool notices; management feedback can still appear in an open menu.
// Time is supplied by the caller so suspended/covered notices keep their time.
const PRIORITY = Object.freeze({ unlock: 1, notice: 2, field: 3 });
const allowed = (kind, mode) => mode === 'world' || (mode === 'menu' && kind === 'notice');

export function createOverlayQueue() {
  let active = null, waiting = [], sequence = 0, last = null, mode = 'blocked';

  function update(now, nextMode = mode) {
    if (active && last !== null) {
      active.remaining -= Math.max(0, now - last);
      if (active.remaining <= 0) active = null;
    }
    last = now;
    mode = nextMode;
    if (active && !allowed(active.kind, mode)) {
      waiting.push(active);
      active = null;
    }
    waiting = waiting.filter(e => e.remaining > 0);
    waiting.sort((a, b) => PRIORITY[b.kind] - PRIORITY[a.kind] || a.sequence - b.sequence);
    const index = waiting.findIndex(e => allowed(e.kind, mode));
    if (index >= 0 && (!active || PRIORITY[waiting[index].kind] > PRIORITY[active.kind])) {
      const next = waiting.splice(index, 1)[0];
      if (active) waiting.push(active);
      active = next;
    }
    return active;
  }

  function push(kind, key, content, duration, now) {
    if (!Object.hasOwn(PRIORITY, kind) || !Number.isFinite(duration) || duration <= 0) return update(now);
    update(now);
    if (active?.kind === kind && active.key === key ||
      waiting.some(e => e.kind === kind && e.key === key)) return active;
    // Speech and direct feedback describe the current situation, not history.
    // Do not preserve stale ambient lines when newer speech arrives. Unlocks,
    // unlike speech, are durable one-off discoveries and keep FIFO order.
    if (kind !== 'unlock') {
      if (active?.kind === kind) active = null;
      waiting = waiting.filter(e => e.kind !== kind);
    }
    waiting.push({ kind, key, content, remaining: duration, sequence: ++sequence });
    return update(now);
  }

  function clear(now) { active = null; waiting = []; last = now; }
  return { push, update, clear, has: kind => active?.kind === kind || waiting.some(e => e.kind === kind) };
}

// Shared safe placement of an overlay's center. A candidate must fit the
// viewport AND clear every visible obstacle. If no location can do so, return
// null instead of pushing an element outside the viewport or covering a prop.
// Obstacle edge coordinates form a complete set of axis-aligned candidates.
export function placeOverlay(preferred, size, viewport, obstacles = [], { gap = 6, margin = 6, fixedX = false } = {}) {
  const halfW = Math.max(0, size.width) / 2, halfH = Math.max(0, size.height) / 2;
  const minX = viewport.left + margin + halfW, maxX = viewport.right - margin - halfW;
  const minY = viewport.top + margin + halfH, maxY = viewport.bottom - margin - halfH;
  if (![minX,maxX,minY,maxY,preferred.x,preferred.y].every(Number.isFinite) || minX > maxX || minY > maxY) return null;
  const clamp = (v,a,b) => Math.max(a, Math.min(b,v));
  const x = clamp(preferred.x,minX,maxX), y = clamp(preferred.y,minY,maxY);
  const valid = obstacles.filter(r => r && [r.left,r.right,r.top,r.bottom].every(Number.isFinite) && r.right > r.left && r.bottom > r.top);
  const overlaps = (cx,cy) => valid.some(r => cx+halfW > r.left-gap+1e-6 && cx-halfW < r.right+gap-1e-6 &&
      cy+halfH > r.top-gap+1e-6 && cy-halfH < r.bottom+gap-1e-6);
  if (!overlaps(x,y)) return {x,y};
  const xs = new Set(fixedX ? [x] : [x,minX,maxX]), ys = new Set([y,minY,maxY]);
  for (const r of valid) {
    if (!fixedX) { xs.add(clamp(r.left-gap-halfW,minX,maxX)); xs.add(clamp(r.right+gap+halfW,minX,maxX)); }
    ys.add(clamp(r.top-gap-halfH,minY,maxY)); ys.add(clamp(r.bottom+gap+halfH,minY,maxY));
  }
  let best = null, cost = Infinity;
  for (const cx of xs) for (const cy of ys) {
    if (overlaps(cx,cy)) continue;
    const d = (cx-x)**2 + (cy-y)**2;
    if (d < cost) { cost = d; best = {x:cx,y:cy}; }
  }
  return best;
}

const probes = new WeakMap();
export function safeViewport(doc = document) {
  let probe = probes.get(doc);
  if (!probe) {
    probe = doc.createElement('div');
    probe.setAttribute('aria-hidden','true');
    probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    doc.body.appendChild(probe); probes.set(doc,probe);
  }
  const win = doc.defaultView, cs = win.getComputedStyle(probe);
  return { left:parseFloat(cs.paddingLeft)||0, top:parseFloat(cs.paddingTop)||0,
    right:win.innerWidth-(parseFloat(cs.paddingRight)||0),bottom:win.innerHeight-(parseFloat(cs.paddingBottom)||0) };
}

export function visibleOverlayBoxes(ids, doc = document) {
  const boxes = [];
  for (const id of ids) {
    const el = doc.getElementById(id);
    if (!el || el.hidden || el.closest?.('.hide,[hidden]')) continue;
    const style = doc.defaultView.getComputedStyle(el);
    if (style.visibility !== 'visible' || style.display === 'none' || Number(style.opacity) < 0.08) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) boxes.push(r);
  }
  return boxes;
}
