// ===== CYGNUS — MINI ANIMATED PIXEL WEATHER WINDOW (HUD top-left) =====
// Renders a tiny 48x30 live pixel-art sky/weather vignette (drifting clouds, rolling mist,
// falling rain streaks, storm flash, sun/moon phase) at ~10 fps (~0.02 ms/frame).

export function createMiniWeather(container) {
  const W = 48, H = 30;
  const cv = document.createElement('canvas');
  cv.id = 'wx-mini';
  cv.width = W;
  cv.height = H;
  cv.setAttribute('aria-hidden', 'true');
  container.prepend(cv);
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;

  const STARS = [[5, 4], [14, 7], [24, 3], [33, 6], [41, 4], [10, 12], [29, 11], [44, 10]];
  let lastDraw = 0;

  function skyColors(hour, wxName) {
    const night = hour < 5.5 || hour >= 20.5;
    const dusk = (hour >= 17.5 && hour < 20.5) || (hour >= 5.5 && hour < 7.5);
    const darkWx = wxName === 'storm' || wxName === 'rain' || wxName === 'overcast';
    if (night) return darkWx ? ['#0c1119', '#192230'] : ['#090f1d', '#1c2a42'];
    if (dusk) return darkWx ? ['#2a2630', '#5a433d'] : ['#24334b', '#b86c43'];
    if (wxName === 'storm') return ['#262d38', '#46515e'];
    if (wxName === 'rain' || wxName === 'overcast') return ['#3c4754', '#6d7a87'];
    if (wxName === 'mist') return ['#4e5d6b', '#93a1ab'];
    return ['#3d5c78', '#8eb0c4'];
  }

  function drawCloud(x, y, w, h, col) {
    g.fillStyle = col;
    const ix = Math.round(x), iy = Math.round(y);
    g.fillRect(ix, iy + 2, w, h - 2);
    g.fillRect(ix + 2, iy, w - 4, h);
    g.fillRect(ix + 5, iy - 1, Math.max(2, w - 10), 2);
  }

  function render(nowMs, state) {
    const reduced = document.body.classList.contains('calm-ui')
      || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const t = reduced ? 12.0 : nowMs * 0.001;
    if (!reduced && nowMs - lastDraw < 95) return; // ~10 fps pixel cadence
    lastDraw = nowMs;

    const hour = state?.hour ?? 12;
    const wx = (state?.wx || 'clear').toLowerCase();
    const moonPhase = state?.moonPhase ?? 0.5;
    const flash = state?.flash ?? 0;
    const night = hour < 5.5 || hour >= 20.5;
    const dusk = (hour >= 17.5 && hour < 20.5) || (hour >= 5.5 && hour < 7.5);

    const [topC, botC] = skyColors(hour, wx);
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, topC);
    grad.addColorStop(1, botC);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // Subtle horizon treeline silhouette
    g.fillStyle = night ? '#070b12' : '#1b2624';
    for (let x = 0; x < W; x += 3) {
      const th = 3 + ((x * 7) % 4);
      g.fillRect(x, H - th, 3, th);
    }

    // Stars & moon at night, or sun disc by day
    if (night && wx !== 'storm' && wx !== 'overcast') {
      g.fillStyle = 'rgba(235,240,255,0.72)';
      for (let i = 0; i < STARS.length; i++) {
        const [sx, sy] = STARS[i];
        if (((Math.floor(t * 2 + i) % 5) !== 0) || reduced) g.fillRect(sx, sy, 1, 1);
      }
    }
    if (wx !== 'storm') {
      const cx = night ? 35 : 34, cy = dusk ? 16 : 9;
      if (night) {
        g.fillStyle = wx === 'rain' || wx === 'overcast' ? 'rgba(210,224,242,0.4)' : '#e6eef8';
        g.fillRect(cx - 2, cy - 2, 5, 5);
        g.fillRect(cx - 3, cy - 1, 7, 3);
        g.fillRect(cx - 1, cy - 3, 3, 7);
        // Simple shadow bite for crescent phases
        if (moonPhase < 0.35 || moonPhase > 0.65) {
          g.fillStyle = topC;
          const off = moonPhase < 0.5 ? -2 : 2;
          g.fillRect(cx + off - 1, cy - 2, 3, 5);
        }
      } else if (wx === 'clear' || wx === 'cloudy' || wx === 'mist') {
        g.fillStyle = dusk ? '#f2a45a' : '#f4e6b8';
        g.fillRect(cx - 2, cy - 2, 5, 5);
        g.fillRect(cx - 3, cy - 1, 7, 3);
        g.fillRect(cx - 1, cy - 3, 3, 7);
      }
    }

    // Drifting clouds
    const cloudy = wx === 'cloudy' || wx === 'overcast' || wx === 'rain' || wx === 'storm';
    if (cloudy) {
      const spd = wx === 'storm' ? 7.5 : wx === 'rain' ? 4.8 : 2.6;
      const c1 = wx === 'storm' ? '#1c222b' : wx === 'rain' ? '#323c48' : dusk ? '#9c6048' : '#b8c3cc';
      const c2 = wx === 'storm' ? '#2c3440' : wx === 'rain' ? '#495563' : dusk ? '#d48554' : '#d8e0e6';
      const x1 = ((t * spd) % (W + 24)) - 18;
      const x2 = ((t * spd * 0.65 + 26) % (W + 24)) - 18;
      drawCloud(x1, 5, 19, 6, c1);
      drawCloud(x2, 10, 16, 5, c2);
      if (wx === 'overcast' || wx === 'rain' || wx === 'storm') {
        const x3 = ((t * spd * 0.45 + 10) % (W + 28)) - 20;
        drawCloud(x3, 2, 24, 6, c1);
      }
    }

    // Rolling mist wisps
    if (wx === 'mist' || wx === 'fog') {
      for (let i = 0; i < 3; i++) {
        const mx = ((t * (2.2 + i * 0.9) + i * 17) % (W + 26)) - 22;
        const my = 16 + i * 4;
        g.fillStyle = i % 2 === 0 ? 'rgba(218,228,234,0.45)' : 'rgba(195,210,220,0.32)';
        g.fillRect(Math.round(mx), my, 22, 2);
        g.fillRect(Math.round(mx) + 4, my - 1, 14, 1);
      }
    }

    // Diagonal rain streaks + storm flash
    if (wx === 'rain' || wx === 'storm') {
      const drops = wx === 'storm' ? 14 : 8;
      g.fillStyle = wx === 'storm' ? 'rgba(210,226,245,0.78)' : 'rgba(185,208,228,0.62)';
      for (let i = 0; i < drops; i++) {
        const ry = Math.floor((t * (wx === 'storm' ? 38 : 26) + i * 7) % (H - 4)) + 4;
        const rx = Math.floor((i * 11 - ry * 0.45 + W * 4) % W);
        g.fillRect(rx, ry, 1, 3);
      }
      if (wx === 'storm' && (flash > 0.35 || (!reduced && Math.floor(t * 7) % 29 === 0))) {
        g.fillStyle = 'rgba(235,244,255,0.45)';
        g.fillRect(0, 0, W, H);
      }
    }
  }

  return { el: cv, render };
}
