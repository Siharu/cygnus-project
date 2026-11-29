// ===== DRIFTER — INTERIORS: PUTTING THE FURNITURE ON THE CAMERA'S ANGLE =====
// A few of the interior sprites were drawn for a different camera: their ground lines are far from the 30 degrees
// the rooms are built on. The source PNGs are left alone; each of these is re-projected as it loads. Verticals stay
// vertical. [s, c, k] maps a source pixel (x, y) to (s*x, c*x + k*y): c tilts level lines, s and k restretch.
const ISO = {
  // flat things on a wall: only the tilt was wrong
  whiteboard: [1, -.437, 1], wall_map: [1, -.29, 1], wtch_p_pinned_map: [1, .29, 1], shed_p_tool_board: [1, -.237, 1],
  // furniture with both ground lines off
  desk_monitors: [.94, -.276, 1.063], desk_phone: [.907, .171, 1.102],
  wtch_p_thermos: [.94, .138, 1.062], booth_p_field_telephone: [.925, .22, 1.08],
  // drawn straight on, with no side to show: its front is laid along the x axis
  workbench: [1, .577, 1],
};

// corrects the entries of a DEFS table in place (size and ground anchor); call once, before any sprite is made
export function fitDefs(defs) {
  for (const k in ISO) {
    const d = defs[k]; if (!d || d.fit) continue;
    const [s, c, kk] = ISO[k], f = Math.max(0, -c * d.w), w = Math.ceil(s * d.w), h = Math.ceil(kk * d.h + Math.abs(c) * d.w);
    const ay = c * d.ax * d.w + kk * (1 - d.c) * d.h + f;        // where the ground anchor lands, from the top
    defs[k] = { ...d, w, h, c: 1 - ay / h, W: d.W * w / d.w, fit: [s, c, 0, kk, 0, f] };
  }
}
// swaps a freshly loaded texture's picture for the corrected one
export function fitTexture(texture, def) {
  if (!def.fit) return;
  const cv = document.createElement('canvas'); cv.width = def.w; cv.height = def.h;
  const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.setTransform(...def.fit); g.drawImage(texture.image, 0, 0);
  texture.image = cv; texture.needsUpdate = true;
}
