// ===== ANIMATED BLACK & RED FOUNTAIN PEN CURSOR =====
// Crisp pixel-art black & crimson lacquer fountain pen with gold nib, trim bands,
// and pocket clip. Subtle spring-damper tilt with pointer motion and tactile dip on click.
// Zero layout thrash (transform: translate3d only). Disabled on coarse-pointer touch screens.

export function initPenCursor() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return null;

  const S = 44; // crisp 44x44 pixel-art canvas (hotspot at nib tip: 3, 3)
  const cv = document.createElement('canvas');
  cv.id = 'pen-cursor';
  cv.width = cv.height = S;
  cv.style.cssText =
    'position:fixed;left:0;top:0;width:44px;height:44px;pointer-events:none;z-index:99999;' +
    'image-rendering:pixelated;opacity:0;will-change:transform;';
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;

  // Pre-render the crisp pixel-art black & red fountain pen onto an offscreen sprite
  // so every frame is a single fast drawImage with subtle tilt around the nib tip (3, 3).
  const sp = document.createElement('canvas');
  sp.width = sp.height = S;
  const sg = sp.getContext('2d');
  sg.imageSmoothingEnabled = false;

  function spx(x, y, col, w = 1, h = 1) {
    sg.fillStyle = col;
    sg.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function sline(x0, y0, x1, y1, col, w = 1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    sg.fillStyle = col;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      sg.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), w, w);
    }
  }

  // ---- Build static crisp pixel-art Black & Red Fountain Pen (pointing to (3, 3)) ----
  // 1. Dark #0b0e13 silhouette outline
  spx(2, 2, '#0b0e13', 3, 3);
  sline(3, 3, 11, 11, '#0b0e13', 4);
  spx(5, 8, '#0b0e13', 4, 3);
  spx(8, 5, '#0b0e13', 3, 4);
  // Grip + barrel outer outline
  sline(10, 10, 35, 35, '#0b0e13', 7);
  // Rounded finial cap end
  spx(35, 35, '#0b0e13', 5, 5);
  spx(36, 34, '#0b0e13', 3, 1);
  spx(34, 36, '#0b0e13', 1, 3);

  // 2. Crimson-red lacquer lower/main barrel (18,18 -> 34,34)
  sline(18, 18, 34, 34, '#6e1018', 5);   // deep shadow burgundy
  sline(18, 17, 34, 33, '#a41c24', 4);   // rich crimson red lacquer
  sline(18, 16, 33, 31, '#cf2c34', 2);   // lit crimson bevel
  sline(19, 16, 32, 29, '#f06464', 1);   // sharp lacquer highlight

  // 3. Glossy obsidian-black grip section (11,11 -> 18,18) & black cap finial (33,33 -> 38,38)
  sline(11, 11, 17, 17, '#14171e', 5);
  sline(11, 10, 17, 16, '#262c38', 3);
  sline(12, 10, 17, 15, '#4c566a', 1);   // specular ridge on black grip

  // Black finial tip at back of pen (33,33 -> 37,37)
  sline(33, 33, 37, 37, '#14171e', 5);
  sline(33, 32, 36, 35, '#2b313e', 3);
  spx(34, 32, '#58647a', 2, 1);          // finial glint

  // 4. Gold trim rings (nib collar, mid barrel band, finial band)
  // Nib collar (10,10)
  sline(9, 12, 12, 9, '#b68938', 2);
  spx(11, 9, '#f4d98c', 2, 1);
  // Center gold cap band (18,18)
  sline(16, 20, 20, 16, '#9c7228', 2);
  sline(17, 20, 20, 17, '#d8ac4e', 2);
  spx(19, 16, '#fff0b2', 2, 1);
  // Finial gold ring (32,32)
  sline(30, 34, 34, 30, '#b68938', 2);
  spx(33, 30, '#f4d98c', 1, 2);

  // 5. Sleek gold pocket clip along upper-right edge of barrel
  sline(22, 17, 32, 27, '#0b0e13', 3);
  sline(22, 17, 32, 27, '#c89b42', 2);
  sline(23, 17, 31, 25, '#f6de96', 1);
  spx(21, 17, '#0b0e13', 2, 2);
  spx(22, 17, '#ffeeb0', 1, 1); // clip ball tip

  // 6. Gold & steel fountain pen nib (3,3 -> 10,10)
  spx(3, 3, '#e8c46a', 2, 2);
  spx(5, 5, '#d4a64a', 5, 5);
  spx(5, 6, '#ad7d2a', 4, 3);
  spx(6, 5, '#f5dd92', 3, 2);
  spx(4, 4, '#fff4c4', 1, 1); // bright nib shoulder glint
  // Split ink slit + breather hole
  spx(4, 4, '#141820', 1, 1);
  spx(5, 5, '#141820', 1, 1);
  spx(6, 6, '#141820', 2, 2);

  let mx = -100, my = -100, lx = -100, ly = -100;
  let visible = false, down = false, overText = false;
  let tilt = 0, tiltV = 0, dip = 0, lastT = performance.now();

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

  function render(now) {
    requestAnimationFrame(render);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    if (!visible || overText) return;

    const vx = (mx - lx) / dt;
    const vy = (my - ly) / dt;
    lx = mx; ly = my;

    // Subtle hand-held fountain pen tilt on motion + crisp dip on press
    const target = Math.max(-0.14, Math.min(0.14, -vx * 0.00012 + vy * 0.00005)) + (down ? -0.07 : 0);
    tiltV += (target - tilt) * 110 * dt;
    tiltV *= Math.exp(-12 * dt);
    tilt = Math.max(-0.18, Math.min(0.18, tilt + tiltV * dt));
    dip += ((down ? 1 : 0) - dip) * Math.min(1, dt * 24);

    // Position nib tip (3, 3) directly on cursor hotspot
    const ox = Math.round(mx - 3 - dip * 1.1);
    const oy = Math.round(my - 3 + dip * 1.1);
    cv.style.transform = `translate3d(${ox}px,${oy}px,0)`;

    g.clearRect(0, 0, S, S);
    g.save();
    g.translate(3, 3);
    g.rotate(tilt);
    g.drawImage(sp, -3, -3);
    g.restore();

    // Crimson-black ink bead at nib tip while clicking
    if (down) {
      g.fillStyle = '#0b0e13';
      g.fillRect(1, 1, 3, 3);
      g.fillStyle = '#9e1c24';
      g.fillRect(2, 2, 2, 2);
    }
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
