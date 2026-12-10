// ===== ANIMATED FOUNTAIN PEN + PEACOCK FEATHER CURSOR =====
// Crisp pixel-art fountain pen nib with an iridescent peacock feather quill that sways
// organically with pointer velocity + idle breeze, and dips subtly on click.
// Zero layout thrash (transform: translate3d only). Disabled on coarse-pointer touch screens.

export function initPenCursor() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return null;

  const S = 48; // crisp 48x48 pixel-art canvas (hotspot at nib tip: 3, 3)
  const cv = document.createElement('canvas');
  cv.id = 'pen-cursor';
  cv.width = cv.height = S;
  cv.style.cssText =
    'position:fixed;left:0;top:0;width:48px;height:48px;pointer-events:none;z-index:99999;' +
    'image-rendering:pixelated;opacity:0;will-change:transform;';
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;

  let mx = -100, my = -100, lx = -100, ly = -100;
  let visible = false, down = false, overText = false;
  let sway = 0, swayV = 0, dip = 0, lastT = performance.now();

  const isTextEl = el => !!(el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit)$/i.test(el.type))));

  function onMove(e) {
    mx = e.clientX; my = e.clientY;
    overText = isTextEl(e.target);
    if (!visible) {
      lx = mx; ly = my; visible = true;
      document.body.classList.add('pen-cursor-on');
    }
    cv.style.opacity = overText ? '0' : '1';
  }
  function onLeave() { visible = false; cv.style.opacity = '0'; }
  function onDown(e) { if (!isTextEl(e.target)) down = true; }
  function onUp() { down = false; }

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  document.addEventListener('mouseleave', onLeave);

  function px(x, y, col, w = 1, h = 1) {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function drawLine(x0, y0, x1, y1, col, w = 1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    g.fillStyle = col;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      g.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), w, w);
    }
  }

  function render(now) {
    requestAnimationFrame(render);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    if (!visible || overText) return;

    const vx = (mx - lx) / dt;
    const vy = (my - ly) / dt;
    lx = mx; ly = my;

    // Spring-damper peacock feather physics driven by cursor motion + gentle idle breeze
    const breeze = Math.sin(now * 0.0031) * 0.16 + Math.sin(now * 0.0073) * 0.06;
    const impulse = Math.max(-1.6, Math.min(1.6, (-vx * 0.00055 + vy * 0.00032)));
    const target = breeze + impulse;
    swayV += (target - sway) * 78 * dt;
    swayV *= Math.exp(-7.5 * dt);
    sway = Math.max(-1.1, Math.min(1.1, sway + swayV * dt));
    dip += ((down ? 1 : 0) - dip) * Math.min(1, dt * 22);

    // Position nib tip (3, 3) directly on cursor hotspot
    const ox = Math.round(mx - 3 - dip * 1.2);
    const oy = Math.round(my - 3 + dip * 1.2);
    cv.style.transform = `translate3d(${ox}px,${oy}px,0)`;

    g.clearRect(0, 0, S, S);

    // ---- 1. Peacock Feather Plume (curving up-right from barrel collar at (17, 17)) ----
    // Spine (rachis) curves gently with sway
    const bx = 16, by = 16;
    const midX = 27 + sway * 2.2, midY = 23 + sway * 1.8;
    const tipX = 39 + sway * 5.8, tipY = 30 + sway * 4.4;

    // Outer dark feather barbs + iridescent emerald/teal plume
    for (let i = 1; i <= 14; i++) {
      const t = i / 14;
      const omt = 1 - t;
      const sx = omt * omt * bx + 2 * omt * t * midX + t * t * tipX;
      const sy = omt * omt * by + 2 * omt * t * midY + t * t * tipY;
      // Perpendicular normal for fan width (widest near the peacock eye at t~0.76)
      const tx = 2 * omt * (midX - bx) + 2 * t * (tipX - midX);
      const ty = 2 * omt * (midY - by) + 2 * t * (tipY - midY);
      const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl;
      const fan = Math.sin(Math.pow(t, 0.78) * Math.PI) * 7.8;

      if (fan > 1.2) {
        // Dark outline edge of feather barbs
        px(sx + nx * (fan + 1), sy + ny * (fan + 1), '#0b0e13', 2, 2);
        px(sx - nx * (fan + 1), sy - ny * (fan + 1), '#0b0e13', 2, 2);
        // Deep emerald-teal barbs
        const cOuter = i % 2 ? '#1c6d60' : '#258a72';
        const cInner = i % 2 ? '#2fa889' : '#3ec09c';
        drawLine(sx - nx * fan, sy - ny * fan, sx + nx * fan, sy + ny * fan, cOuter, 2);
        drawLine(sx - nx * (fan * 0.55), sy - ny * (fan * 0.55), sx + nx * (fan * 0.55), sy + ny * (fan * 0.55), cInner, 1);
      }
    }

    // Peacock Eye-Spot (Ocellus) near t = 0.76 with subtle iridescent shimmer
    const et = 0.76, eomt = 1 - et;
    const ex = eomt * eomt * bx + 2 * eomt * et * midX + et * et * tipX;
    const ey = eomt * eomt * by + 2 * eomt * et * midY + et * et * tipY;
    const shim = Math.sin(now * 0.005 + sway * 3) > 0;
    px(ex - 4, ey - 4, '#0b0e13', 9, 9);
    px(ex - 3, ey - 3, '#c89e3c', 7, 7);                     // antique gold ring
    px(ex - 2, ey - 2, shim ? '#2fb8c8' : '#26a0b4', 5, 5); // iridescent turquoise halo
    px(ex - 1, ey - 1, '#192a68', 3, 3);                     // deep indigo eye core
    px(ex - 1, ey - 1, '#8cf0ff', 1, 1);                     // specular glint

    // Feather rachis (quill stem)
    drawLine(bx, by, tipX - 3, tipY - 2, '#0b0e13', 2);
    drawLine(bx + 1, by, tipX - 4, tipY - 3, '#c9b88a', 1);

    // ---- 2. Fountain Pen Barrel, Brass Collar & Gold Nib (pointing to (3, 3)) ----
    // Ebony grip barrel (10,10) -> (18,18)
    drawLine(9, 9, 17, 17, '#0b0e13', 5);
    drawLine(10, 10, 16, 16, '#232832', 3);
    drawLine(10, 9, 16, 15, '#465062', 1); // cool highlight ridge

    // Antique brass collar rings at nib & feather ferrule
    px(9, 9, '#b88f42', 3, 3);
    px(9, 9, '#f0d284', 1, 2);
    px(15, 15, '#b88f42', 3, 3);
    px(15, 15, '#f0d284', 1, 2);

    // Gold fountain pen nib (3,3) -> (9,9)
    // Dark outline
    px(2, 2, '#0b0e13', 3, 3);
    drawLine(3, 3, 9, 9, '#0b0e13', 4);
    px(4, 7, '#0b0e13', 4, 3);
    px(7, 4, '#0b0e13', 3, 4);
    // Gold body
    px(3, 3, '#e8c46a', 2, 2);
    px(5, 5, '#d4a64a', 4, 4);
    px(5, 6, '#b4822e', 3, 3);
    px(4, 4, '#fff0b0', 1, 1); // nib highlight
    // Split ink slit + breather hole
    px(4, 4, '#141820', 1, 1);
    px(6, 6, '#141820', 2, 2);
    // Subtle dark-blue ink bead on click
    if (down) px(2, 2, '#3a6ea8', 2, 2);
  }

  requestAnimationFrame(render);
  return {
    destroy() {
      document.body.classList.remove('pen-cursor-on');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      cv.remove();
    },
  };
}
