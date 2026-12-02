// ===== WNCORE RECEIVER — a degraded television link laid over the existing story messages.
// It never creates, receives or edits a message: it reads story.S.msgs, sets `read`, and replies through story.reply().

// calls that put themselves on screen; every message can still be replayed from the station terminal
export const AUTO_CALLS = ['hq_three', 'hq_region', 'hq_city'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clock = t => t == null ? '--:--' : String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');

// pure: what the receiver says about one message (tested with node)
export function describe(m, S) {
  if (!m) return null;
  if (m.dir === 'in') return { out: false, header: 'INCOMING TRANSMISSION', operator: m.from, type: m.kind, title: m.title, text: m.body,
    replies: m.replies && !m.answered ? m.replies : [], stamp: clock(m.received) };
  const t = S.timers?.find(t => t.kind === 'sent' && t.arg === m.id);
  const progress = m.state === 'Transmitting' ? Math.max(0, Math.min(.95, 1 - ((t ? t.at - S.play : 0) / 2))) : ['Sent', 'Acknowledged', 'Replied'].includes(m.state) ? 1 : 0;
  return { out: true, header: 'OUTGOING TRANSMISSION', operator: 'This station', type: m.type, title: m.title, text: m.observation, replies: [], stamp: clock(m.sentAt ?? m.created),
    state: m.state, progress, attach: (m.attach || []).map(id => S.notes.find(n => n.id === id)?.title).filter(Boolean),
    confirm: ['Acknowledged', 'Replied'].includes(m.state) ? 'WNCORE records desk: receipt confirmed.' : m.state === 'Sent' ? 'Delivered. Waiting for the records desk.' : m.state === 'Queued' ? 'No link. Held until the station terminal.' : 'Preparing report.' };
}

const W = 128, H = 96;
function silhouette() { // head and shoulders, drawn once
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#04080a';
  g.beginPath(); g.moveTo(14, H); g.bezierCurveTo(18, 68, 40, 66, 52, 62); g.lineTo(54, 52); g.bezierCurveTo(38, 42, 40, 12, 64, 12); g.bezierCurveTo(90, 12, 90, 42, 74, 52); g.lineTo(76, 62); g.bezierCurveTo(90, 66, 110, 68, 114, H); g.fill();
  g.strokeStyle = '#8fb4b4'; g.lineWidth = 1.5; g.stroke();
  // shaggy, overgrown hair: ragged crown, a fringe over the brow and locks down past the ears
  g.beginPath(); g.moveTo(43, 52);
  for (const c of [[36,50,34,45],[38,44,39,40],[31,24,40,15],[46,5,60,8],[70,3,80,10],[93,17,90,31],[89,41,94,48],[88,51,83,52],[84,46,79,42],[80,32,75,25],[72,32,63,34],[66,29,66,26],[58,34,50,35],[53,32,53,29],[47,37,49,45],[47,51,43,52]]) g.quadraticCurveTo(...c);
  g.closePath(); g.fillStyle = '#04080a'; g.fill(); g.lineWidth = 1; g.stroke();
  g.fillRect(39, 31, 5, 14); // headset cup
  return c;
}
function noise() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), d = g.createImageData(W, H);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}

export function createRadio({ story, audio, connected, calm, onChange }) {
  let box = null, id = null, raf = 0, shown = 0, last = 0, drawn = 0, sound = null, art = null, lost = 0;
  const find = () => story.S.msgs.find(m => m.id === id);

  // ---------- sound: everything goes through the game's master gain, so volume and mute apply ----------
  function tone(f, at, len, vol, type = 'sine') {
    const a = audio(); if (!a) return;
    const o = a.ac.createOscillator(), g = a.ac.createGain(), t = a.ac.currentTime + at;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g); g.connect(a.out); o.onended = () => g.disconnect(); o.start(t); o.stop(t + len + .02);
  }
  function startSound() {
    const a = audio(); if (!a) return null;
    const { ac, out } = a, bus = ac.createGain(); bus.gain.value = 1; bus.connect(out);
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .0015 ? 5 : .6); // hiss with crackle
    const hiss = ac.createBufferSource(), bp = ac.createBiquadFilter(), hg = ac.createGain();
    hiss.buffer = buf; hiss.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = .6;
    hg.gain.setValueAtTime(.12, ac.currentTime); hg.gain.exponentialRampToValueAtTime(.012, ac.currentTime + .5); // opening burst, then a bed
    hiss.connect(bp); bp.connect(hg); hg.connect(bus);
    const hum = ac.createOscillator(), mg = ac.createGain(); hum.frequency.value = 62; mg.gain.value = .035; hum.connect(mg); mg.connect(bus);
    hiss.start(); hum.start();
    return { stop() { try { hiss.stop(); hum.stop(); } catch { /* already stopped */ } bus.disconnect(); } };
  }

  function paint(now, d) {
    const cv = box.querySelector('canvas'); if (!cv) return;
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (!art) art = { man: silhouette(), n: [noise(), noise(), noise()] };
    const still = calm();
    if (!still && now > lost && Math.random() < .012) lost = now + 120 + Math.random() * 260;
    const bad = !still && (now < lost || now - last < 700); // the picture breaks; the sound carries on
    const q = still ? .85 : bad ? .25 : .7 + .2 * Math.sin(now / 900);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#0a1316'; g.fillRect(0, 0, W, H);
    if (d.out) { // no operator on the way out: the report goes as blocks of data over a poor link
      const total = 14 * 8, sent = Math.round(d.progress * total);
      for (let i = 0; i < total; i++) { const x = 9 + (i % 14) * 8, y = 14 + (i / 14 | 0) * 8; g.fillStyle = i < sent ? '#c79a52' : i === sent && !still && (now / 200 | 0) % 2 ? '#7fa9a8' : '#1b2c30'; g.fillRect(x, y, 6, 6); }
      if (!still && bad) { const y = Math.random() * H | 0; g.drawImage(cv, 0, y, W, 6, (Math.random() - .5) * 18 | 0, y, W, 6); }
      g.globalAlpha = .08; g.drawImage(art.n[still ? 0 : (now / 90 | 0) % 3], 0, 0); g.globalAlpha = 1;
      box.querySelectorAll('.rx-sig i').forEach((b, i) => b.classList.toggle('on', i < Math.round(q * 5)));
      box.querySelectorAll('.rx-vu i').forEach(b => { b.style.height = (d.state === 'Transmitting' && !still ? 15 + Math.random() * 85 : 10) + '%'; });
      box.querySelector('.rx-q').textContent = d.progress >= 1 ? 'PACKETS DELIVERED' : d.state === 'Queued' ? 'HELD · NO LINK' : 'SENDING';
      return;
    }
    g.fillStyle = '#17333a'; g.fillRect(18, 8, 92, 80);
    const sway = still ? 0 : Math.round(Math.sin(now / 700) * 1.4);
    g.globalAlpha = .35; g.drawImage(art.man, sway - (bad ? 5 : 2), 0); g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#000'; g.globalAlpha = .5; g.globalCompositeOperation = 'source-over';
    g.drawImage(art.man, sway + (bad ? 5 : 2), 0); g.globalAlpha = 1; g.drawImage(art.man, sway, 0);
    if (!still) {
      for (let i = 0, n = bad ? 10 : 5; i < n; i++) { // displaced strips and colour bars
        const y = Math.random() * H | 0, h = 1 + Math.random() * (bad ? 9 : 3) | 0, dx = (Math.random() - .5) * (bad ? 40 : 10) | 0;
        g.drawImage(cv, 0, y, W, h, dx, y, W, h);
        g.globalAlpha = bad ? .65 : .45; g.fillStyle = ['#5f9ea0', '#9b4c46', '#c79a52', '#8d4f7c', '#c9d0c8'][Math.random() * (Math.random() < .85 ? 4 : 5) | 0];
        g.fillRect(Math.random() * W | 0, y, 8 + Math.random() * 50 | 0, 1 + (i % 3 === 0)); g.globalAlpha = 1;
      }
    }
    split(g, now, bad, still);
    g.globalAlpha = bad ? .34 : .09; g.drawImage(art.n[still ? 0 : (now / 90 | 0) % 3], 0, 0);
    g.globalAlpha = .35; g.fillStyle = '#000'; for (let y = 0; y < H; y += 2) g.fillRect(0, y, W, 1);
    if (bad && now < lost && Math.random() < .3) { g.globalAlpha = .8; g.fillRect(0, 0, W, H); }
    g.globalAlpha = 1;
    const bars = box.querySelectorAll('.rx-sig i'); bars.forEach((b, i) => b.classList.toggle('on', i < Math.round(q * 5)));
    const speaking = !d.out && shown < d.text.length;
    box.querySelectorAll('.rx-vu i').forEach(b => { b.style.height = (speaking && !still ? 15 + Math.random() * 85 : 10) + '%'; });
    box.querySelector('.rx-q').textContent = bad ? 'SIGNAL BREAKING' : q > .75 ? 'LINK STABLE' : 'LINK UNSTEADY';
  }

  // chromatic tear: red and blue are pulled apart sideways, drifting always and jumping in bands during bursts
  function split(g, now, bad, still) {
    const img = g.getImageData(0, 0, W, H), src = img.data.slice(), out = img.data;
    const base = still ? 2 : Math.round(3 + 1.5 * Math.sin(now / 310) + (bad ? 5 : 0));
    const band = still ? -99 : (now / 14) % (H + 40) - 20; // a rolling fault line
    let jump = 0;
    for (let y = 0; y < H; y++) {
      if (!still && y % 4 === 0) jump = Math.random() < (bad ? .3 : .05) ? Math.round((Math.random() - .5) * (bad ? 22 : 10)) : 0;
      const shift = base + jump + (Math.abs(y - band) < 5 ? 5 : 0);
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, at = dx => (y * W + Math.max(0, Math.min(W - 1, x + dx))) * 4;
        out[i] = src[at(shift)]; out[i + 1] = src[at(jump) + 1]; out[i + 2] = src[at(-shift) + 2];
      }
    }
    g.putImageData(img, 0, 0);
  }

  function frame(now) {
    if (!box) return;
    const d = describe(find(), story.S); if (!d) return close();
    if (now - drawn > 80) {
      if (!d.out) {
        if (shown < d.text.length) { shown = Math.min(d.text.length, shown + (now - drawn > 500 ? 3 : Math.ceil((now - drawn) / 28))); if (!calm() && Math.random() < .22) tone(260 + Math.random() * 190, 0, .05, .018, 'square'); }
        text(d);
      } else outgoing(d);
      drawn = now; paint(now, d);
    }
    raf = requestAnimationFrame(frame);
  }
  function text(d) {
    const p = box.querySelector('.rx-text'), part = d.text.slice(0, shown);
    if (p.textContent !== part) { p.textContent = part; p.scrollTop = p.scrollHeight; }
    const done = shown >= d.text.length, acts = box.querySelector('.rx-acts'), key = done + ':' + d.replies.length;
    if (acts.dataset.k === key) return;
    acts.dataset.k = key;
    acts.innerHTML = !done ? '<button type="button" data-r="all">Show full transcript</button>'
      : d.replies.map(r => `<button type="button" class="reply" data-r="reply" data-k="${esc(r[0])}">▶ ${esc(r[1])}</button>`).join('') + `<button type="button" data-r="close">${d.replies.length ? 'Answer later' : 'End transmission'}</button>`;
  }
  function outgoing(d) {
    box.querySelector('.rx-bar i').style.width = Math.round(d.progress * 100) + '%';
    box.querySelector('.rx-state').textContent = d.state.toUpperCase() + ' · ' + d.confirm;
  }

  function render(m) {
    const d = describe(m, story.S);
    box.className = d.out ? 'out' : 'in';
    box.innerHTML = `<div class="rx" role="dialog" aria-modal="true" aria-label="${d.header}">
<header><b>WNCORE NETWORK</b><em>${d.header}</em><span>CH 88.7 · ${connected() ? 'RELAY LINKED' : d.out ? 'NO RELAY' : 'RECEIVE ONLY'}</span><span class="rx-sig">SIG <i></i><i></i><i></i><i></i><i></i></span><span>FIELD ${d.stamp}</span><button type="button" data-r="close" aria-label="Close">×</button></header>
<div class="rx-main"><div class="rx-video"><canvas width="${W}" height="${H}"></canvas><span class="rx-q"></span></div>
<div class="rx-info"><div class="rx-who"><b>${esc(d.operator)}</b><span>${esc(d.type)}</span><span class="rx-vu">${'<i></i>'.repeat(9)}</span></div><h4>${esc(d.title)}</h4>
<p class="rx-text">${d.out ? esc(d.text) : ''}</p>${d.out ? `<div class="rx-att"><b>Attached observations (${d.attach.length})</b>${d.attach.map(a => '<span>▪ ' + esc(a) + '</span>').join('') || '<span>None</span>'}</div><div class="rx-bar"><i></i></div><div class="rx-state" aria-live="polite"></div>` : ''}
<div class="rx-acts">${d.out ? '<button type="button" data-r="close">Close link</button>' : ''}</div></div></div></div>`;
  }

  function open(msgId) {
    const m = story.S.msgs.find(m => m.id === msgId); if (!m) return false;
    close();
    id = msgId; shown = 0; lost = 0;
    box = document.createElement('div'); box.id = 'radio'; document.body.appendChild(box); render(m);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-r]'), cur = find();
      if (!b) { if (cur?.dir === 'in' && e.target.closest('.rx-text')) shown = cur.body.length; return; }
      if (b.dataset.r === 'close') return close();
      if (b.dataset.r === 'all') shown = cur.body.length;
      if (b.dataset.r === 'reply') { const d = story.reply(id, b.dataset.k, connected()); if (d) { onChange(); open(d.id); } }
    });
    if (m.dir === 'in' && !m.read) { m.read = true; onChange(); }
    sound = startSound(); tone(740, 0, .09, .05); tone(988, .13, .14, .05);
    document.body.classList.add('radio-on');
    last = drawn = performance.now(); raf = requestAnimationFrame(frame);
    return true;
  }
  function close() {
    if (!box) return;
    cancelAnimationFrame(raf); sound?.stop(); sound = null; box.remove(); box = null; id = null;
    document.body.classList.remove('radio-on'); tone(520, 0, .08, .04); tone(330, .1, .14, .04);
  }
  return { open, close, ping() { tone(880, 0, .12, .04); tone(880, .24, .12, .04); }, refresh() { if (box && !find()) close(); }, get isOpen() { return !!box; } };
}
