// ===== DRIFTER — INTERIORS: PUTTING THE FURNITURE ON THE CAMERA'S ANGLE =====
// A few of the interior sprites were drawn for a different camera: their ground lines are far from the 30 degrees
// the rooms are built on. The source PNGs are left alone; each of these is re-projected as it loads. Verticals stay
// vertical. [s, c, k] maps a source pixel (x, y) to (s*x, c*x + k*y): c tilts level lines, s and k restretch.
const ISO = {
  // the operator's cottage sheets are drawn at 2:1; bring floor and walls to the rooms' 30 degrees
  cottage_s_floor: [1, 0, 1.155], cottage_s_right_wall: [1, .213, 1], cottage_s_left_wall: [1, -.213, 1], // Door panel has a wider source sheet. Match its projected cornice to
  // the adjoining wall while keeping the threshold anchored to the floor.
  cottage_s_door_wall: [1, .226, 1.136],
  // flat things on a wall: only the tilt was wrong
  whiteboard: [1, -.437, 1], wall_map: [1, -.29, 1], wtch_p_pinned_map: [1, .29, 1], shed_p_tool_board: [1, -.237, 1],
  // furniture with both ground lines off
  desk_monitors: [.94, -.276, 1.063], desk_phone: [.907, .171, 1.102],
  wtch_p_thermos: [.94, .138, 1.062], booth_p_field_telephone: [.925, .22, 1.08],
  // drawn straight on, with no side to show: its front is laid along the x axis
  workbench: [1, .577, 1],
  // Wall panels. The side buildings' walls were drawn at about 24 degrees and to differing heights, so every seam
  // stepped. Each is brought to 30 degrees and one height per room; the fourth number nudges the ground anchor
  // (in pixels) so the tops meet.
  booth_s_right_wall_bulletin: [1, 0.121, 1.0234, 0.7], booth_s_right_wall_ajar: [1, -0.1572, 0.9624, 0.6], booth_s_left_wall_service: [1, -0.1339, 1.0, 0.1],
  wtower_s_arched_hatch: [1, -0.1346, 1.0198, 0.7], wtower_s_right_wall_plate: [1, -0.1372, 0.9987, 0.4], wtower_s_left_wall_pipe: [1, 0.1393, 1.0, 0.0],
  shed_s_door_wall: [1, -0.137, 0.9646, 1.4], shed_s_right_corrugated: [1, -0.1424, 1.0092, 0.6], shed_s_left_corrugated: [1, 0.1463, 1.0, 0.0],
  depot_s_closed_roller: [1, -0.21, 1.0, -0.1], depot_s_raised_roller: [1, -0.2318, 0.9982, -1.1], depot_s_frosted_cold_corner: [1, -0.2305, 0.9663, -1.2],
  depot_s_left_wall: [1, -0.2036, 1.0175, -0.6], depot_s_open_personnel: [1, -0.2277, 1.01, -0.3], wtch_s_right_wall_window: [1, 0.1541, 0.999, -0.1],
  wtch_s_left_wall_slit: [1, 0.1436, 1.001, 0.1], window_back: [1, -0.0063, 1.0288, 0.6], wall_back: [1, 0.0118, 0.9968, 0.9],
  wall_left: [1, -0.01, 1.0, -0.8], window_left: [1, 0.0002, 1.0268, -1.0], door_left: [1, -0.0011, 1.0195, -2.5],
};

// corrects the entries of a DEFS table in place (size and ground anchor); call once, before any sprite is made
export function fitDefs(defs) {
  for (const k in ISO) {
    const d = defs[k]; if (!d || d.fit) continue;
    const [s, c, kk, dy = 0] = ISO[k], f = Math.max(0, -c * d.w), w = Math.ceil(s * d.w), h = Math.ceil(kk * d.h + Math.abs(c) * d.w);
    const ay = c * d.ax * d.w + kk * (1 - d.c) * d.h + f + dy;        // where the ground anchor lands, from the top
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
