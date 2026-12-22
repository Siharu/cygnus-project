// ===== DRIFTER — FIELD COMPASS + WAYPOINT =====
// A compass button (top left, or N) picks a destination; the needle and an on-screen marker lead there.
// N/E/S/W are true world directions: on the isometric camera, north is up and to the right.
//
// API:  const NAV = createCompass({ T, cam, ctx })
//   ctx.list()        -> [{ id, group, name }] destinations
//   ctx.route(id)     -> { x, z, label, final } next point to walk to (final = the destination itself)
//   ctx.panel(html)   opens the shared panel;  ctx.close()  closes it
//   ctx.isOpen()      true while the compass panel is open
//   ctx.toast(text)
//   NAV.toggle()   NAV.update(P, visible)   NAV.id (current destination or null)

const DIRS = [['N', .866, -.5], ['E', .866, .5], ['S', -.866, .5], ['W', -.866, -.5]];

export function createCompass({ T, cam, ctx }) {
  let id = null, name = '', lastAng = null;
  const hud = document.createElement('div'); hud.id = 'nav-hud'; hud.className = 'hide';
  hud.innerHTML = '<button id="nav-compass" type="button" aria-label="Compass: choose waypoint"><canvas width="260" height="26"></canvas><span></span></button>';
  const mark = document.createElement('div'); mark.id = 'wp-mark'; mark.className = 'hide';
  mark.innerHTML = '<b></b><span></span><small></small>';
  document.body.append(hud, mark);
  const btn = hud.firstChild, g = btn.querySelector('canvas').getContext('2d');
  const glyph = mark.querySelector('b'), label = mark.querySelector('span'), distEl = mark.querySelector('small');

  // A thin strip: ticks every 15 degrees, letters at the eight directions, the way the camera faces in the middle.
  // World north is -z, east +x. A gold diamond shows the waypoint.
  const NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], SPAN = 110;   // degrees shown across the strip
  let head = 315, lastKey = null; const fwd = new T.Vector3();
  function draw(wp) {                            // wp: bearing of the waypoint in degrees, or null
    const key = Math.round(head * 2) + '/' + (wp == null ? '-' : Math.round(wp * 2)); if (key === lastKey) return; lastKey = key;
    const W = 260, H = 26; g.clearRect(0, 0, W, H);
    const X = d => W / 2 + (((d - head + 540) % 360) - 180) / SPAN * W;     // screen x of a bearing
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '8px Silk, monospace';
    for (let d = 0; d < 360; d += 15) {
      const x = X(d); if (x < 6 || x > W - 6) continue;
      const fade = 1 - Math.abs(x - W / 2) / (W / 2) * .75, big = d % 45 == 0;
      g.globalAlpha = fade; g.fillStyle = d == 0 ? '#e3b15e' : '#a8997a';
      g.fillRect(Math.round(x), big ? 17 : 19, 1, big ? 5 : 3);
      if (big) { g.fillStyle = d == 0 ? '#e3b15e' : '#d8cdb0'; g.fillText(NAMES[d / 45], Math.round(x), 13); }
    }
    g.globalAlpha = 1; g.fillStyle = '#e3b15e'; g.fillRect(W / 2 - 1, 23, 3, 1); g.fillRect(W / 2, 24, 1, 1);
    if (wp != null) {
      const off = ((wp - head + 540) % 360) - 180, x = Math.max(8, Math.min(W - 8, W / 2 + off / SPAN * W));
      g.fillStyle = '#e3b15e'; g.beginPath(); g.moveTo(x, 17); g.lineTo(x + 4, 21); g.lineTo(x, 25); g.lineTo(x - 4, 21); g.closePath(); g.fill();
    }
  }
  const bearing = (x, z) => (Math.atan2(x, -z) * 180 / Math.PI + 360) % 360;   // north is world -z, east +x (checked against the isometric camera)
  const north = () => draw(null);
  north();

  function toggle() {
    if (ctx.isOpen()) { ctx.close(); return; }
    const items = ctx.list(), groups = [...new Set(items.map(q => q.group))];
    const options = groups.map(gr => '<optgroup label="' + gr + '">' + items.filter(q => q.group == gr).map(q => '<option value="' + q.id + '">' + q.name + '</option>').join('') + '</optgroup>').join('');
    if (!ctx.panel('<div class="hd"><span>FIELD COMPASS</span><button id="wp-close" type="button">×</button></div><div class="wp-panel"><label for="wp-to">WHERE TO, DRIFTER?</label><select id="wp-to">' + options + '</select><div class="wp-actions"><button id="wp-set" type="button">SET WAYPOINT</button><button id="wp-clear" type="button">CLEAR</button></div></div>')) return;
    const $ = k => document.getElementById(k), sel = $('wp-to');
    if (items.some(q => q.id == id)) sel.value = id;
    $('wp-close').onclick = ctx.close;
    $('wp-set').onclick = () => { const q = items.find(q => q.id == sel.value); if (!q) return; id = q.id; name = q.name; ctx.close(); ctx.toast('Waypoint set · ' + name); };
    $('wp-clear').onclick = () => { id = null; ctx.close(); ctx.toast('Waypoint cleared.'); };
  }
  btn.onclick = () => { btn.blur(); toggle(); };

  const a = new T.Vector3(), b = new T.Vector3();
  const clamp = (v, half, size) => Math.max(half + 8, Math.min(size - half - 8, v));
  return {
    toggle,
    get id() { return id; },
    update(P, visible) {
      hud.classList.toggle('hide', !visible.hud);
      cam.getWorldDirection(fwd); if (Math.hypot(fwd.x, fwd.z) > .05) head = (bearing(fwd.x, fwd.z) + (ctx.turn?.() || 0)) % 360;   // a zone may face another way round
      const t = id && visible.hud && ctx.route(id);
      if (!t || !visible.mark) { mark.classList.add('hide'); north(); return; }
      const d = Math.hypot(t.x - P.x, t.z - P.z);
      if (t.final && d < 2.6) { id = null; mark.classList.add('hide'); north(); ctx.toast('Arrived · ' + name); return; }
      a.set(P.x, .08, P.z).project(cam); b.set(t.x, .08, t.z).project(cam);
      let dx = (b.x - a.x) * innerWidth / 2, dy = (a.y - b.y) * innerHeight / 2;
      if (Math.hypot(dx, dy) < .5) { dx = 0; dy = -1; }
      draw((bearing(t.x - P.x, t.z - P.z) + (ctx.turn?.() || 0)) % 360);
      mark.classList.remove('hide');
      label.textContent = t.final ? name : t.label; distEl.textContent = Math.round(t.distance ?? d) + 'm' + (!t.final && t.distance != null ? ' · ' + name.split(' · ')[0] : '');
      const on = Math.abs(b.x) < .85 && Math.abs(b.y) < .8;
      mark.classList.toggle('at', on);
      const hw = mark.offsetWidth / 2, hh = mark.offsetHeight / 2;
      let x, y;
      if (on) { x = (b.x + 1) * innerWidth / 2; y = (1 - b.y) * innerHeight / 2 - hh - 14; glyph.style.transform = 'rotate(180deg)'; }
      else {   // slide along the screen edge, pointing the way; only the arrow turns, the text stays upright
        const ox = (a.x + 1) * innerWidth / 2, oy = (1 - a.y) * innerHeight / 2;
        const k = Math.min((innerWidth / 2 - 40) / Math.abs(dx || 1e-6), (innerHeight / 2 - 60) / Math.abs(dy || 1e-6));
        x = ox + dx * k; y = oy + dy * k; glyph.style.transform = 'rotate(' + (Math.atan2(dy, dx) * 180 / Math.PI + 90) + 'deg)';
      }
      x = clamp(x, hw, innerWidth); y = clamp(y, hh, innerHeight);
      for (const k of ['dc', 'nav-hud', 'h-status', 'help-btn']) {          // keep clear of the HUD text and the compass button
        const r = document.getElementById(k).getBoundingClientRect();
        if (r.width && x + hw > r.left && x - hw < r.right && y + hh > r.top && y - hh < r.bottom) y = r.top < innerHeight / 2 ? r.bottom + hh + 6 : r.top - hh - 6;
      }
      mark.style.left = x + 'px'; mark.style.top = y + 'px';
    },
  };
}
