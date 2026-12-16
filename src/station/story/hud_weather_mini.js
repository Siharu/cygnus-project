// ===== CYGNUS — TRANSPARENT ANIMATED WEATHER VIGNETTE (HUD top-left) =====
// Renders stylized, translucent weather motion (soft drifting clouds, silky mist ribbons,
// diagonal rain + subtle glass droplets, sun/moon glow, storm shimmer) directly onto the
// frosted-glass #h-status card with zero opaque background box.

export function createMiniWeather(container) {
  const W = 96, H = 54;
  const cv = document.createElement('canvas');
  cv.id = 'wx-mini';
  cv.width = W;
  cv.height = H;
  cv.setAttribute('aria-hidden', 'true');
  container.prepend(cv);
  const g = cv.getContext('2d');

  const STARS = [[12, 9], [28, 13], [46, 7], [68, 12], [82, 8], [20, 22], [58, 19]];
  const BEADS = [[14, 14, 1.3], [31, 36, 1.1], [49, 22, 1.5], [73, 39, 1.2], [84, 18, 1.0], [23, 44, 1.2], [62, 46, 1.1]];
  let lastDraw = 0;

  function drawSoftCloud(x, y, w, h, alpha) {
    g.save();
    g.fillStyle = `rgba(238,243,248,${alpha})`;
    const r = h * 0.48;
    g.beginPath();
    g.arc(x + r, y + h - r, r * 0.85, 0, Math.PI * 2);
    g.arc(x + w * 0.38, y + h * 0.45, r * 1.15, 0, Math.PI * 2);
    g.arc(x + w * 0.66, y + h * 0.52, r * 0.98, 0, Math.PI * 2);
    g.arc(x + w - r, y + h - r, r * 0.78, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function render(nowMs, state) {
    const reduced = document.body.classList.contains('calm-ui')
      || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const t = reduced ? 12.0 : nowMs * 0.001;
    if (!reduced && nowMs - lastDraw < 65) return; // ~15 fps smooth atmospheric drift
    lastDraw = nowMs;

    const hour = state?.hour ?? 12;
    const wx = (state?.wx || 'clear').toLowerCase();
    const moonPhase = state?.moonPhase ?? 0.5;
    const flash = state?.flash ?? 0;
    const night = hour < 5.5 || hour >= 20.5;
    const dusk = (hour >= 17.0 && hour < 20.5) || (hour >= 5.5 && hour < 7.5);

    g.clearRect(0, 0, W, H);

    // Subtle stars at night (clear / mist / cloudy)
    if (night && wx !== 'storm' && wx !== 'overcast' && wx !== 'rain') {
      for (let i = 0; i < STARS.length; i++) {
        const [sx, sy] = STARS[i];
        const tw = reduced ? 0.65 : 0.35 + 0.45 * Math.sin(t * 1.6 + i * 1.7);
        g.fillStyle = `rgba(238,244,255,${tw.toFixed(2)})`;
        g.beginPath();
        g.arc(sx, sy, 0.9, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Soft glowing sun or crescent moon (skip in heavy storm)
    if (wx !== 'storm') {
      const cx = night ? 62 : 58, cy = dusk ? 22 : 18;
      if (night) {
        const a = wx === 'rain' || wx === 'overcast' ? 0.38 : 0.88;
        const glow = g.createRadialGradient(cx, cy, 2, cx, cy, 16);
        glow.addColorStop(0, `rgba(218,232,250,${(a * 0.45).toFixed(2)})`);
        glow.addColorStop(1, 'rgba(218,232,250,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(cx, cy, 16, 0, Math.PI * 2); g.fill();

        g.fillStyle = `rgba(236,242,252,${a})`;
        g.beginPath(); g.arc(cx, cy, 6.2, 0, Math.PI * 2); g.fill();
        if (moonPhase < 0.38 || moonPhase > 0.62) {
          g.save();
          g.globalCompositeOperation = 'destination-out';
          const off = moonPhase < 0.5 ? -3.4 : 3.4;
          g.beginPath(); g.arc(cx + off, cy - 0.8, 5.4, 0, Math.PI * 2); g.fill();
          g.restore();
        }
      } else if (wx === 'clear' || wx === 'cloudy' || wx === 'mist') {
        const a = wx === 'mist' ? 0.72 : 0.92;
        const col = dusk ? '248,186,122' : '250,236,196';
        const glow = g.createRadialGradient(cx, cy, 2, cx, cy, 19);
        glow.addColorStop(0, `rgba(${col},${(a * 0.55).toFixed(2)})`);
        glow.addColorStop(0.55, `rgba(${col},${(a * 0.16).toFixed(2)})`);
        glow.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = glow;
        g.beginPath(); g.arc(cx, cy, 19, 0, Math.PI * 2); g.fill();

        g.fillStyle = `rgba(${col},${a})`;
        g.beginPath(); g.arc(cx, cy, 5.8, 0, Math.PI * 2); g.fill();
      }
    }

    // Translucent drifting clouds
    const cloudy = wx === 'cloudy' || wx === 'overcast' || wx === 'rain' || wx === 'storm';
    if (cloudy) {
      const spd = wx === 'storm' ? 12 : wx === 'rain' ? 8 : 4.2;
      const a1 = wx === 'storm' ? 0.42 : wx === 'overcast' ? 0.46 : 0.36;
      const a2 = wx === 'storm' ? 0.58 : wx === 'rain' ? 0.52 : 0.44;
      const x1 = ((t * spd) % (W + 46)) - 38;
      const x2 = ((t * spd * 0.62 + 44) % (W + 46)) - 38;
      drawSoftCloud(x1, 10, 38, 14, a1);
      drawSoftCloud(x2, 18, 32, 12, a2);
      if (wx === 'overcast' || wx === 'rain' || wx === 'storm') {
        const x3 = ((t * spd * 0.42 + 18) % (W + 52)) - 42;
        drawSoftCloud(x3, 4, 44, 15, a1 * 0.9);
      }
    }

    // Silky drifting mist ribbons (soft horizontal fade at edges)
    if (wx === 'mist' || wx === 'fog') {
      for (let i = 0; i < 4; i++) {
        const mw = 46 + (i % 2) * 14;
        const mx = ((t * (3.6 + i * 1.1) + i * 28) % (W + mw)) - mw * 0.65;
        const my = 26 + i * 6.5;
        const lg = g.createLinearGradient(mx, my, mx + mw, my);
        const peak = i % 2 === 0 ? 0.42 : 0.28;
        lg.addColorStop(0, 'rgba(232,240,245,0)');
        lg.addColorStop(0.5, `rgba(232,240,245,${peak})`);
        lg.addColorStop(1, 'rgba(232,240,245,0)');
        g.strokeStyle = lg;
        g.lineWidth = i % 2 === 0 ? 3.2 : 2.2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(mx, my);
        g.quadraticCurveTo(mx + mw * 0.5, my + Math.sin(t * 0.8 + i) * 2.2, mx + mw, my);
        g.stroke();
      }
    }

    // Fine diagonal rain streaks + subtle glass condensation beads + storm shimmer
    if (wx === 'rain' || wx === 'storm') {
      const drops = wx === 'storm' ? 18 : 11;
      g.strokeStyle = wx === 'storm' ? 'rgba(224,238,252,0.68)' : 'rgba(212,230,246,0.52)';
      g.lineWidth = 1.1;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < drops; i++) {
        const ry = ((t * (wx === 'storm' ? 68 : 48) + i * 13) % (H + 10)) - 6;
        const rx = ((i * 19 - ry * 0.35 + W * 4) % (W + 8)) - 4;
        g.moveTo(rx, ry);
        g.lineTo(rx - 2.6, ry + 7.5);
      }
      g.stroke();

      // Tiny frosted-glass raindrop highlights
      g.fillStyle = 'rgba(240,247,255,0.28)';
      for (let i = 0; i < BEADS.length; i++) {
        const [bx, by, br] = BEADS[i];
        const drift = reduced ? 0 : ((t * 1.4 + i * 5) % 9);
        g.beginPath();
        g.arc(bx, (by + drift) % (H - 4) + 2, br, 0, Math.PI * 2);
        g.fill();
      }

      if (wx === 'storm' && (flash > 0.35 || (!reduced && Math.floor(t * 7) % 31 === 0))) {
        g.fillStyle = 'rgba(235,244,255,0.34)';
        g.fillRect(0, 0, W, H);
      }
    }

    // Soft bottom mist/edge fade so the vignette melts seamlessly into the glass card
    g.save();
    g.globalCompositeOperation = 'destination-in';
    const mask = g.createLinearGradient(0, 0, 0, H);
    mask.addColorStop(0, 'rgba(0,0,0,0.92)');
    mask.addColorStop(0.8, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0.18)');
    g.fillStyle = mask;
    g.fillRect(0, 0, W, H);
    g.restore();
  }

  return { el: cv, render };
}
