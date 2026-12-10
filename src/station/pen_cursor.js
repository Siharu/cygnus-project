// ===== GLITCHY PIXEL SIGNAL CURSOR =====
// Compact retro pixel-art pointer matching Cygnus / WNCORE analog-signal tone:
// crisp #0b0e13 outline, pale parchment fill, occasional subtle RGB chromatic split,
// horizontal scanline slice tears, and a sharp click pulse.
// Respects calm-ui & prefers-reduced-motion. Zero layout thrash (translate3d only).

export function initPenCursor() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return null;

  const S = 32; // crisp 32x32 pixel canvas (hotspot at pointer tip: 4, 3)
  const HX = 4, HY = 3;
  const cv = document.createElement('canvas');
  cv.id = 'pen-cursor';
  cv.width = cv.height = S;
  cv.style.cssText =
    'position:fixed;left:0;top:0;width:32px;height:32px;pointer-events:none;z-index:99999;' +
    'image-rendering:pixelated;opacity:0;will-change:transform;';
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;

  // Classic sharp 12x17 pixel-art arrow bitmap (0=empty, 1=#0b0e13 outline, 2=parchment fill, 3=steel shadow)
  const SHAPE = [
    '1...........',
    '11..........',
    '121.........',
    '1221........',
    '12221.......',
    '122221......',
    '1222221.....',
    '12222221....',
    '122222221...',
    '1222222221..',
    '12222333331.',
    '122133111111',
    '121.1231....',
    '11..1221....',
    '1....1231...',
    '.....1221...',
    '......11....',
  ];

  // Pre-render clean base cursor + cyan/crimson RGB ghost sprites for zero-alloc glitch slicing
  function makeSprite(palette) {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < SHAPE.length; y++) {
      const row = SHAPE[y];
      for (let x = 0; x < row.length; x++) {
        const k = row[x];
        if (k !== '.' && palette[k]) {
          ctx.fillStyle = palette[k];
          ctx.fillRect(HX + x, HY + y, 1, 1);
        }
      }
    }
    return c;
  }

  const spMain = makeSprite({ '1': '#0b0e13', '2': '#e6dcc0', '3': '#8f96a0' });
  const spCyan = makeSprite({ '1': 'rgba(72,196,214,0.52)', '2': 'rgba(110,224,238,0.45)', '3': 'rgba(72,196,214,0.35)' });
  const spRed  = makeSprite({ '1': 'rgba(208,58,68,0.52)', '2': 'rgba(232,88,92,0.45)', '3': 'rgba(208,58,68,0.35)' });

  let mx = -100, my = -100, lx = -100, ly = -100;
  let visible = false, down = false, overText = false;
  let lastT = performance.now(), speed = 0, clickPulse = 0;
  let glitchEnd = 0, nextGlitch = lastT + 1400, sliceY = 6, sliceH = 4, sliceDx = 2;

  const isTextEl = el => !!(el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit)$/i.test(el.type))));
  const isCalm = () => document.body.classList.contains('calm-ui') || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function triggerGlitch(now, dur) {
    glitchEnd = now + dur;
    sliceY = HY + 2 + ((Math.random() * 11) | 0);
    sliceH = 2 + ((Math.random() * 4) | 0);
    sliceDx = (Math.random() < 0.5 ? -1 : 1) * (1 + ((Math.random() * 2) | 0));
  }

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
  function onDown(e) {
    if (!isTextEl(e.target)) {
      down = true;
      clickPulse = 1;
      if (!isCalm()) triggerGlitch(performance.now(), 95);
    }
  }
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

    const dx = mx - lx, dy = my - ly;
    lx = mx; ly = my;
    const instSpeed = Math.hypot(dx, dy) / dt;
    speed += (instSpeed - speed) * Math.min(1, dt * 16);
    clickPulse = Math.max(0, clickPulse - dt * 5.5);

    const calm = isCalm();
    if (!calm && now >= nextGlitch) {
      triggerGlitch(now, 65 + Math.random() * 85);
      nextGlitch = now + 1500 + Math.random() * 2400;
    }
    const glitching = !calm && now < glitchEnd;
    const fastSplit = !calm && speed > 420 ? 1 : 0;

    // Position hotspot (HX, HY) directly on pointer
    const ox = Math.round(mx - HX);
    const oy = Math.round(my - HY + (down ? 1 : 0));
    cv.style.transform = `translate3d(${ox}px,${oy}px,0)`;

    g.clearRect(0, 0, S, S);

    // 1. Subtle RGB chromatic signal ghosts during glitch bursts or quick flicks
    if (glitching || fastSplit) {
      const split = glitching ? (Math.abs(sliceDx) >= 2 ? 2 : 1) : 1;
      g.drawImage(spCyan, -split, 0);
      g.drawImage(spRed, split, 0);
    }

    // 2. Main crisp pixel pointer (with horizontal scanline slice tear during glitch burst)
    if (glitching) {
      // Top section above tear
      if (sliceY > 0) g.drawImage(spMain, 0, 0, S, sliceY, 0, 0, S, sliceY);
      // Shifted tear band
      g.drawImage(spMain, 0, sliceY, S, sliceH, sliceDx, sliceY, S, sliceH);
      // Bottom section below tear
      const bot = sliceY + sliceH;
      if (bot < S) g.drawImage(spMain, 0, bot, S, S - bot, 0, bot, S, S - bot);
      // 1-2 subtle dead-pixel static specks
      g.fillStyle = '#e6dcc0';
      g.fillRect(HX + 9 + sliceDx, sliceY + 1, 2, 1);
      g.fillStyle = '#c83c48';
      g.fillRect(HX - 1, sliceY + sliceH, 2, 1);
    } else {
      g.drawImage(spMain, 0, 0);
    }

    // 3. Crisp click signal snap at tip
    if (clickPulse > 0.05) {
      const r = Math.round(1 + (1 - clickPulse) * 4);
      g.fillStyle = `rgba(230,220,192,${(clickPulse * 0.85).toFixed(2)})`;
      g.fillRect(HX - r, HY, 1, 1);
      g.fillRect(HX + r, HY, 1, 1);
      g.fillRect(HX, HY - r, 1, 1);
      g.fillRect(HX, HY + r, 1, 1);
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
