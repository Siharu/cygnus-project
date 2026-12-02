// ===== ARRIVAL — a short drawn helicopter drop. Placeholder art: replace with authored frames later.
export function playIntro(done) {
  const box = document.createElement('div'); box.id = 'intro';
  box.innerHTML = '<canvas width="480" height="270"></canvas><p></p>'; document.body.appendChild(box);
  const g = box.querySelector('canvas').getContext('2d'), p = box.querySelector('p');
  const LINES = ['A Logbook Drifter, newly issued. One remote WNCORE relay station.', 'Four operators are meant to be waiting.', 'Huge boulders close the road on both approaches.', 'The relay light is still on.'];
  const t0 = performance.now(); let raf, ended = false;
  const ridge = (y, amp, c, off) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 270); for (let x = 0; x <= 480; x += 8) g.lineTo(x, y + Math.sin((x + off) * .021) * amp + Math.sin((x + off) * .063) * amp * .4); g.lineTo(480, 270); g.fill(); };
  const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); box.remove(); done(); };
  (function frame(now) {
    const t = (now - t0) / 1000; if (t > 14) return end();
    g.fillStyle = '#0d1626'; g.fillRect(0, 0, 480, 270); ridge(150, 26, '#18263a', t * 8); ridge(185, 20, '#101b29', t * 22); ridge(225, 12, '#080f16', t * 48);
    g.fillStyle = Math.sin(t * 2.4) > -.1 ? '#ff3a28' : '#40100c'; g.fillRect(430 - t * 9, 168, 3, 3);
    const x = 90 + t * 17, y = 62 + Math.max(0, t - 8) * 15 + Math.sin(t * 3) * 3;
    g.fillStyle = '#05080c'; g.fillRect(x, y, 46, 17); g.fillRect(x - 34, y + 4, 36, 5); g.fillRect(x - 38, y - 4, 6, 16); g.fillRect(x + 8, y + 21, 34, 2); g.fillRect(x + 21, y - 6, 3, 7);
    const w = 44 * Math.abs(Math.cos(t * 19)) + 8; g.fillRect(x + 22 - w, y - 7, w * 2, 2); g.fillStyle = '#d8a050'; g.fillRect(x + 33, y + 4, 8, 6);
    p.textContent = LINES[Math.min(3, Math.floor(t / 3.5))] + (t > 1 ? ('ontouchstart' in window ? '  (tap to skip)' : '  (click to skip)') : '');
    raf = requestAnimationFrame(frame);
  })(t0);
  box.onclick = end; return end;
}
