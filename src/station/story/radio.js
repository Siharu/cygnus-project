import {BACKROOM_MAP} from '../backrooms_layout.js';
import {hqHandoverState} from './core.js';
// ===== WNCORE RECEIVER — a degraded television link laid over the existing story messages.
// It never creates, receives or edits a message: it reads story.S.msgs, sets `read`, and replies through story.reply().

// calls that put themselves on screen; every message can still be replayed from the station terminal
export const AUTO_CALLS = ['hq_three', 'hq_region', 'hq_city', 'wn_city_with'];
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
    state: m.state, progress, ...(m.assessment?{assessment:m.assessment.report}:{}), attach: (m.attach || []).map(id => S.notes.find(n => n.id === id)?.title).filter(Boolean),
    confirm: m.replyTo === 'erina' ? (progress === 1 ? 'Delivered on the station network.' : 'Local channel') : ['Acknowledged', 'Replied'].includes(m.state) ? 'WNCORE records desk: receipt confirmed.' : m.state === 'Sent' ? 'Delivered. Waiting for the records desk.' : m.state === 'Queued' ? 'No link. Held until the station terminal.' : 'Preparing report.' };
}

// pure: link strength to the WNCORE network, 0-5, from where the receiver is (tested with node)
export function netSignal({ map = 0, room = -1, rain = 0 } = {}) {
  const base = (map===BACKROOM_MAP||map===26)?0:map === 0 ? (room === 0 ? 5 : 4) : ({ 1: 1, 2: 1, 3: 3, 4: 2, 9: 0 })[map] ?? 2;
  const n = Math.max(0, Math.min(5, base - (rain > .6 && !(map === 0 && room === 0) ? 1 : 0)));
  return { bars: n, label: ['NO LINK', 'FAINT', 'WEAK', 'FAIR', 'GOOD', 'STRONG'][n] };
}

// the people on the other end. Nobody is named: the desk changes shifts.
const LOOKS = [
  { hair: 'shaggy', hc: '#0b0d10', skin: '#4a5456', cloth: '#1d3a3e', trim: '#6d8f8c', set: true },
  { hair: 'bun', hc: '#2a1713', skin: '#62564f', cloth: '#4a2b28', trim: '#a57a5c', glasses: true },
  { hair: 'crop', hc: '#55585a', skin: '#3d3a36', cloth: '#3b4128', trim: '#8d9166', beard: true, set: true },
  { hair: 'long', hc: '#17121f', skin: '#6b625c', cloth: '#2a2d4a', trim: '#7d82ab' },
  { hair: 'cap', hc: '#101417', skin: '#52483f', cloth: '#51411d', trim: '#c79a52', set: true },
];
const CAST = { hq_three: 0, hq_ask: 1, hq_region: 2, net_bulletin: 4, hq_ack: 3, hq_city: 1 };
export const lookFor = id => /^hq_missing/.test(id) ? 4 : /^erina/.test(id) ? 1 : CAST[id] ?? [...String(id)].reduce((n, c) => n + c.charCodeAt(0), 0) % LOOKS.length;

const W = 128, H = 96;
function portrait(L) { // head and shoulders, drawn once per operator; the mouth is added each frame
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const shape = (fill, draw) => { g.beginPath(); draw(); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = '#8fb4b4'; g.lineWidth = 1; g.stroke(); };
  const flat = (fill, x, y, w, h) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
  if (L.hair === 'long') shape(L.hc, () => { g.moveTo(40, 76); g.bezierCurveTo(34, 50, 36, 10, 64, 9); g.bezierCurveTo(92, 10, 94, 50, 88, 76); });
  if (L.hair === 'bun') shape(L.hc, () => g.arc(64, 11, 9, 0, 7));
  shape(L.cloth, () => { g.moveTo(14, H); g.bezierCurveTo(18, 68, 40, 66, 54, 62); g.lineTo(74, 62); g.bezierCurveTo(90, 66, 110, 68, 114, H); });
  shape(L.skin, () => g.rect(56, 48, 16, 18)); // neck
  flat(L.trim, 52, 64, 6, 4); flat(L.trim, 70, 64, 6, 4); flat(L.trim, 63, 68, 2, H - 68); // collar and placket
  shape(L.skin, () => { g.moveTo(47, 30); g.bezierCurveTo(47, 12, 81, 12, 81, 30); g.bezierCurveTo(81, 46, 74, 56, 64, 57); g.bezierCurveTo(54, 56, 47, 46, 47, 30); });
  if (L.beard) shape(L.hc, () => { g.moveTo(49, 38); g.quadraticCurveTo(64, 48, 79, 38); g.quadraticCurveTo(76, 60, 64, 61); g.quadraticCurveTo(52, 60, 49, 38); });
  if (L.hair === 'shaggy') shape(L.hc, () => { g.moveTo(44, 46); for (const q of [[38,40,43,36],[36,18,50,13],[56,6,70,11],[88,13,85,33],[90,42,83,46],[82,36,79,27],[72,30,66,23],[62,31,54,27],[52,35,47,30],[48,40,44,46]]) g.quadraticCurveTo(...q); });
  if (L.hair === 'bun' || L.hair === 'long') shape(L.hc, () => { g.moveTo(46, 36); g.bezierCurveTo(43, 9, 85, 9, 82, 36); g.quadraticCurveTo(76, 20, 58, 22); g.quadraticCurveTo(52, 28, 46, 36); });
  if (L.hair === 'crop') shape(L.hc, () => { g.moveTo(47, 29); g.bezierCurveTo(46, 9, 82, 9, 81, 29); g.lineTo(76, 21); g.lineTo(52, 21); });
  if (L.hair === 'cap') { shape(L.cloth, () => { g.moveTo(46, 26); g.bezierCurveTo(47, 6, 81, 6, 82, 26); }); flat(L.trim, 42, 25, 44, 3); flat(L.hc, 46, 28, 4, 12); flat(L.hc, 78, 28, 4, 12); }
  flat('#0a1316', 54, 33, 6, 2); flat('#0a1316', 68, 33, 6, 2); flat('#9fc4c0', 56, 33, 2, 2); flat('#9fc4c0', 70, 33, 2, 2); // eyes
  flat('#0a1316', 63, 36, 2, 6);
  if (L.glasses) { g.strokeStyle = '#c9d0c8'; g.strokeRect(52.5, 30.5, 10, 8); g.strokeRect(65.5, 30.5, 10, 8); flat('#c9d0c8', 63, 33, 2, 1); }
  if (L.set) { flat(L.trim, 43, 30, 5, 13); flat(L.trim, 80, 30, 5, 13); flat(L.trim, 47, 43, 2, 6); flat(L.trim, 49, 48, 8, 2); }
  return c;
}
// mouth shape for the letter being spoken: 0 shut, 1 parted, 2 open
export const mouthFor = ch => !ch || /[\s.,;:!?'"()-]/.test(ch) || /[mbp]/i.test(ch) ? 0 : /[aeo]/i.test(ch) ? 2 : 1;
function mouth(g, open, dx) {
  g.fillStyle = '#05090a'; g.fillRect(59 + dx, 46, 10, [1, 3, 6][open]);
  g.fillStyle = '#b9857a'; g.fillRect(59 + dx, 45, 10, 1); g.fillRect(60 + dx, 46 + [1, 3, 6][open], 8, 1);
}
function noise() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), d = g.createImageData(W, H);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}

export function createRadio({ handover, story, audio, connected, signal = () => netSignal(), calm, onChange, cue = () => {} }) {
  let stopCall = null, focusOrigin = null;
  let box = null, id = null, face = null, raf = 0, shown = 0, last = 0, drawn = 0, sound = null, art = null, lost = 0;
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

  function link(bad) {
    const n = Math.max(0, signal().bars - (bad ? 1 : 0));
    box.querySelectorAll('.rx-sig i').forEach((b, i) => b.classList.toggle('on', i < n));
  }

  function paint(now, d) {
    const cv = box.querySelector('canvas'); if (!cv) return;
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (!art) art = { n: [noise(), noise(), noise()], men: [] };
    const who = lookFor(id), man = art.men[who] ||= portrait(LOOKS[who]);
    if (!face) { face = document.createElement('canvas'); face.width = W; face.height = H; }
    const f = face.getContext('2d'); f.clearRect(0, 0, W, H); f.drawImage(man, 0, 0);
    mouth(f, !calm() && !d.out && shown < d.text.length ? mouthFor(d.text[shown - 1]) : 0, 0);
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
      link(bad);
      box.querySelectorAll('.rx-vu i').forEach(b => { b.style.height = (d.state === 'Transmitting' && !still ? 15 + Math.random() * 85 : 10) + '%'; });
      box.querySelector('.rx-q').textContent = d.progress >= 1 ? 'PACKETS DELIVERED' : d.state === 'Queued' ? 'HELD · NO LINK' : 'SENDING';
      return;
    }
    g.fillStyle = '#17333a'; g.fillRect(18, 8, 92, 80);
    const sway = still ? 0 : Math.round(Math.sin(now / 700) * 1.4);
    g.globalAlpha = .35; g.drawImage(face, sway - (bad ? 5 : 2), 0); g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#000'; g.globalAlpha = .5; g.globalCompositeOperation = 'source-over';
    g.drawImage(face, sway + (bad ? 5 : 2), 0); g.globalAlpha = 1; g.drawImage(face, sway, 0);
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
    link(bad);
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
    const current = find();
    const d = describe(current, story.S); if (!d) return close();
    // Let HQ pick up on the open station channel when the timed response arrives.
    if (current.type === 'station' && story.S.flags.chapterOne &&
        story.S.msgs.some(m => m.id === 'hq_missing' && !m.read)) return open('hq_missing');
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
    if (done && id === 'erina_where' && !find().read) { find().read = true; onChange(); }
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
    const local = m.id.startsWith('erina') || m.replyTo === 'erina';
    box.className = d.out ? 'out' : 'in';
    box.innerHTML = `<div class="rx" role="dialog" aria-modal="true" aria-label="${d.header}">
<header><b>${local ? 'STATION INTERNAL' : 'WNCORE NETWORK'}</b><em>${d.header}</em><span>${local ? 'LOCAL LINK' : connected() ? 'RELAY LINKED' : d.out ? 'NO RELAY' : 'RECEIVE ONLY'}</span><span class="rx-sig">NET <i></i><i></i><i></i><i></i><i></i> ${signal().label}</span><span>FIELD ${d.stamp}</span><button type="button" data-r="close" aria-label="Close">×</button></header>
<div class="rx-main"><div class="rx-video"><canvas width="${W}" height="${H}"></canvas><span class="rx-q"></span></div>
<div class="rx-info"><div class="rx-who"><b>${esc(d.operator)}</b><span>${esc(d.type)}</span><span class="rx-vu">${'<i></i>'.repeat(9)}</span></div><h4>${esc(d.title)}</h4>
<p class="rx-text">${d.out ? esc(d.text) : ''}</p>${d.assessment?'<section class="rx-assessment"><b>Provisional assessment · not verified</b><p>'+esc(d.assessment)+'</p></section>':''}${d.out ? `<div class="rx-att"><b>Attached observations (${d.attach.length})</b>${d.attach.map(a => '<span>▪ ' + esc(a) + '</span>').join('') || '<span>None</span>'}</div><div class="rx-bar"><i></i></div><div class="rx-state" aria-live="polite"></div>` : ''}
<div class="rx-acts">${d.out ? '<button type="button" data-r="close">Close link</button>' : ''}</div></div></div></div>`;
  }

  function open(msgId, conversation = null) {
    const m = story.S.msgs.find(m => m.id === msgId); if (!m) return false;
    if(!box)focusOrigin=document.activeElement;
    close(false);
    cue(.68);
    id = msgId; shown = 0; lost = 0;
    box = document.createElement('div'); box.id = 'radio'; document.body.appendChild(box);
    if (handover && (conversation || (m.dir === 'in' && (id === 'hq_missing' || id.startsWith('hq_missing_'))))) {
      document.body.classList.add('radio-on');
      sound = startSound();
      stopCall = handover({box,story,message:m,conversation,calm,signal,tone,close,connected,onChange,open});
      return true;
    }
    render(m);
    box.querySelector('button:not([disabled])')?.focus?.({preventScroll:true});
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-r]'), cur = find();
      if (!b) { if (cur?.dir === 'in' && e.target.closest('.rx-text')) shown = cur.body.length; return; }
      if (b.dataset.r === 'close') return close();
      if (b.dataset.r === 'all') shown = cur.body.length;
      if (b.dataset.r === 'reply') { const d = story.reply(id, b.dataset.k, id === 'erina' || connected()); if (d) { onChange(); open(d.id); } }
    });
    if (m.dir === 'in' && id !== 'erina_where' && !m.read) { m.read = true; onChange(); }
    sound = startSound(); tone(740, 0, .09, .05); tone(988, .13, .14, .05);
    document.body.classList.add('radio-on');
    last = drawn = performance.now(); raf = requestAnimationFrame(frame);
    return true;
  }
  function close(click=true) {
    if (!box) return;
    if(click)cue(.46);
    stopCall?.(); stopCall = null;
    cancelAnimationFrame(raf); sound?.stop(); sound = null; box.remove(); box = null; id = null;
    document.body.classList.remove('radio-on'); tone(520, 0, .08, .04); tone(330, .1, .14, .04);
    if(click){if(focusOrigin?.isConnected)focusOrigin.focus?.({preventScroll:true});focusOrigin=null;}
  }
  return { open, close,
    focusStep(delta=1){
      if(!box)return false;
      const controls=[...box.querySelectorAll('button:not([disabled])')].filter(b=>!b.hidden&&(!b.getClientRects||b.getClientRects().length));
      if(!controls.length)return false;
      const current=controls.indexOf(document.activeElement),index=current<0?(delta<0?controls.length-1:0):(current+delta+controls.length)%controls.length;
      controls[index].focus?.();return true;
    },
    scroll(key){
      if(!box)return false;
      const target=[...box.querySelectorAll('.comms,.field-set,.rx-main,.rx-text,.rx-att')].find(e=>e.scrollHeight>e.clientHeight+1);
      if(!target)return false;
      if(key==='Home')target.scrollTop=0;
      else if(key==='End')target.scrollTop=target.scrollHeight;
      else target.scrollTop+=(key==='ArrowDown'?40:key==='ArrowUp'?-40:key==='PageDown'?target.clientHeight*.85:-target.clientHeight*.85);
      return true;
    },
    advance() {
      const row = box?.querySelector('.field-set .answers');
      if (!row) return close();
      // Leave a real choice to the player. E never selects an answer by accident.
      if (row.childElementCount === 1) row.firstChild.click();
    },
    receiving(key) {
      if (!box) return false;
      return key === 'hq_missing' ? find()?.type === 'station' :
        id === 'hq_missing' && key === 'hq_missing_' + hqHandoverState(story.S).pending?.key;
    },
    ping(local) {
    if (local) {
      // The same two short flashes and long hold seen on the stranger's coat.
      for (const [at,len] of [[.25,.16],[.55,.16],[.85,.57]]) tone(660,at,len,.045,'triangle');
      return;
    }
    tone(880, 0, .12, .04); tone(880, .24, .12, .04); }, refresh() { if (box && !find()) close(); }, get isOpen() { return !!box; } };
}
