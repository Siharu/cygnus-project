// ===== STORY INTERFACES — HUD, Logbook, bag, station terminal, forum/archive, chart, saves.
import { OBJECTIVES, MYSTERIES, FORUM, ARCHIVE, PLACES } from './content.js';
import { SLOTS, BAG_SLOTS } from './core.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const when = t => t == null ? 'unknown' : 'field time ' + Math.floor(t / 60) + 'm ' + String(Math.floor(t % 60)).padStart(2, '0') + 's';
const TABS = ['Overview', 'Mysteries', 'Leads', 'People', 'Places', 'Evidence', 'Reports', 'Field notes', 'Transmissions'];
const STATUS = ['unverified', 'reported', 'observed', 'corroborated', 'contradicted', 'field-verified'];
const TYPES = ['discovery', 'hazard', 'missing person', 'route update', 'survivor sighting', 'correction'];

export function createUI(game) {
  const { story, saves } = game;
  const el = (id, tag = 'div') => { const d = document.createElement(tag); d.id = id; document.body.appendChild(d); return d; };
  const hud = el('shud'), root = el('sui'), note = el('snote'); root.className = 'hide';
  let screen = null, arg = {};
  hud.innerHTML = '<div id="h-obj"></div><div id="h-quick"></div><div id="h-pal"></div><div id="h-mode"></div><nav id="h-bar"><button data-a="open:log">Logbook <kbd>Tab</kbd></button><button data-a="open:bag">Bag <kbd>B</kbd></button><button data-a="open:map">Chart <kbd>G</kbd></button><button data-a="sneak">Sneak <kbd>C</kbd></button><button data-a="scout">Scout <kbd>F</kbd></button><button data-a="open:menu">Save <kbd>O</kbd></button></nav>';

  let noteT;
  function notify(text) { note.textContent = text; note.classList.add('on'); clearTimeout(noteT); noteT = setTimeout(() => note.classList.remove('on'), 3200); }
  const btn = (a, label, cls = '') => `<button type="button" class="${cls}" data-a="${a}">${label}</button>`;
  const frame = (title, tabs, body) => `<header><b>${title}</b>${btn('close', 'Close ×')}</header>${tabs ? '<nav class="tabs">' + tabs + '</nav>' : ''}<main>${body}</main>`;
  const entry = n => `<article><h4>${n.pinned ? '★ ' : ''}${esc(n.title)}</h4><p>${esc(n.text)}</p><dl><dt>Source</dt><dd>${esc(n.source)}</dd><dt>Status</dt><dd>${esc(n.status)}</dd><dt>Event time</dt><dd>${esc(n.event ?? 'unknown')}</dd><dt>Recorded</dt><dd>${when(n.received)}</dd><dt>Location</dt><dd>${esc(PLACES[n.location]?.n || n.location || 'unknown')}</dd></dl>${n.memo ? '<p class="memo">My note: ' + esc(n.memo) + '</p>' : ''}${btn('pin:' + n.id, n.pinned ? 'Unpin' : 'Pin')}${btn('memo:' + n.id, 'Annotate')}</article>`;

  const SCREENS = {
    log() {
      const S = story.S, tab = arg.tab || 'Overview', tabs = TABS.map(t => btn('tab:' + t, t, t === tab ? 'on' : '')).join('');
      let body = '';
      if (tab === 'Overview') {
        const cur = story.current();
        body = `<article><h4>${cur ? esc(cur.title) : 'First report sent'}</h4><p>${cur ? esc(cur.hint) : 'Act one is complete. The south trail, through the meadow into Silvan, is the way on.'}</p></article>` +
          '<h3>Done</h3><ul>' + OBJECTIVES.filter(o => o.id in S.done).map(o => '<li>✔ ' + o.title + '</li>').join('') + '</ul><h3>Latest records</h3>' + (S.notes.slice(-3).reverse().map(entry).join('') || '<p>Nothing recorded yet.</p>');
      } else if (tab === 'Mysteries') {
        body = MYSTERIES.map(m => { const ev = S.notes.filter(n => n.threads.includes(m.id)), hy = S.hyps.filter(h => h.mystery === m.id);
          return `<article><h4>${m.title}</h4><p>${m.q}</p>${ev.length ? '<ul>' + ev.map(n => `<li><label><input type="checkbox" data-cite="${m.id}" value="${esc(n.id)}"> <span>${esc(n.title)} <i>(${esc(n.source)}, ${esc(n.status)})</i></span></label></li>`).join('') + '</ul><input class="txt" id="hy-' + m.id + '" maxlength="240" placeholder="A theory. Tick the records it rests on.">' + btn('hyp:' + m.id, 'Record as hypothesis') : '<p><i>No records on this yet.</i></p>'}${hy.map(h => `<p class="memo">Hypothesis, not fact: ${esc(h.text)} <i>(cites ${h.cites.length})</i></p>`).join('')}</article>`; }).join('');
      } else if (tab === 'Transmissions') {
        body = '<p>' + btn('open:report', 'New field report') + '</p>' + (S.msgs.slice().reverse().map(m => m.dir === 'in'
          ? `<article><h4>← ${esc(m.title)}</h4><p>${esc(m.body)}</p><dl><dt>From</dt><dd>${esc(m.from)}</dd><dt>Type</dt><dd>${esc(m.kind)}</dd><dt>Event time</dt><dd>unknown</dd><dt>Received</dt><dd>${when(m.received)}</dd></dl></article>`
          : `<article><h4>→ ${esc(m.title)} <em>${m.state}</em></h4><p>${esc(m.observation)}</p><dl><dt>Type</dt><dd>${esc(m.type)}</dd><dt>Status claimed</dt><dd>${esc(m.status)}</dd><dt>Attachments</dt><dd>${m.attach.length}</dd></dl></article>`).join('') || '<p>No messages.</p>');
      } else {
        const list = S.notes.filter(n => n.cat === tab || (tab === 'Leads' && /unverified|reported/.test(n.status) && n.cat !== 'Reports')).sort((a, b) => b.pinned - a.pinned || b.received - a.received);
        body = list.map(entry).join('') || '<p>Nothing here yet.</p>';
      }
      return frame('LOGBOOK', tabs, body);
    },
    bag() {
      const S = story.S, sel = S.bag.find(i => i.id === arg.item) || S.bag[0], d = sel && story.itemDef(sel);
      const slots = Array.from({ length: BAG_SLOTS }, (_, i) => { const it = S.bag[i]; return it ? btn('item:' + it.id, esc(story.itemDef(it).n) + (it.qty > 1 ? ' ×' + it.qty : '') + (S.quick === it.id ? ' [Q]' : ''), it === sel ? 'on' : '') : '<span></span>'; }).join('');
      const detail = d ? `<article><h4>${esc(d.n)}</h4><p>${esc(d.d)}</p><dl><dt>Kind</dt><dd>${esc(d.cat)}</dd><dt>Quantity</dt><dd>${sel.qty}</dd></dl>${d.use ? btn('use:' + sel.id, 'Use') + btn('quick:' + sel.id, 'Set as quick item') : ''}${d.locked ? '<p><i>Issue equipment. It stays with me.</i></p>' : btn('drop:' + sel.id, 'Leave behind')}</article>` : '';
      const bars = v => '▮'.repeat(Math.ceil(v * 5)) + '▯'.repeat(5 - Math.ceil(v * 5));
      return frame('FIELD BAG ' + S.bag.length + '/' + BAG_SLOTS, null, `<p>Food ${bars(S.vit.food)} &nbsp; Water ${bars(S.vit.water)}</p><div class="slots">${slots}</div>${detail}`);
    },
    terminal() {
      const S = story.S, st = S.flags.stationReport, open = S.msgs.filter(m => m.dir === 'in' && m.replies && !m.answered), q = S.msgs.filter(m => m.dir === 'out' && ['Draft', 'Queued', 'Failed'].includes(m.state));
      const first = !st && 'OP-01' in S.done ? `<article><h4>Station status report</h4><p>Four operators assigned. I have searched the station and found none of them. The relay is powered.</p>${S.msgs.some(m => m.type === 'station') ? '<p><em>Sending…</em></p>' : btn('station', 'Transmit to WNCORE')}</article>` : !st ? '<article><p>Relay link: connected. Search the station before reporting.</p></article>' : '';
      return frame('WNCORE TERMINAL — relay connected', null, first +
        open.map(m => `<article><h4>${esc(m.title)}</h4><p>${esc(m.body)}</p>${m.replies.map(r => btn('reply:' + m.id + ':' + r[0], esc(r[1]))).join('')}</article>`).join('') +
        (q.length ? '<h3>Outbox</h3>' + q.map(m => `<article><h4>${esc(m.title)} <em>${m.state}</em></h4><p>${esc(m.observation)}</p>${btn('send:' + m.id, 'Transmit')}</article>`).join('') : '') +
        `<p>${btn('open:report', 'New field report')}${btn('tabopen:Transmissions', 'Message history')}${btn('open:menu', 'Save at the station')}</p>`);
    },
    report() {
      const S = story.S, opts = (a, sel) => a.map(x => `<option${x === sel ? ' selected' : ''}>${x}</option>`).join('');
      const places = Object.entries(PLACES).filter(([id]) => story.placeState(id) !== 'unknown');
      return frame(arg.connected ? 'FIELD REPORT — relay connected' : 'FIELD REPORT — no relay here, it will queue', null,
        `<form onsubmit="return false"><label>Title<input class="txt" id="r-title" maxlength="80" value="Field report"></label><label>Type<select id="r-type">${opts(TYPES)}</select></label><label>Location<select id="r-loc"><option value="">Unknown</option>${places.map(([id, p]) => `<option value="${id}" ${id === 'city' ? 'selected' : ''}>${p.n} (${story.placeState(id)})</option>`).join('')}</select></label><label>What I observed<select id="r-obs"><option>It is physically there. I saw it myself.</option><option>I saw something I cannot identify.</option><option>A route or hazard differs from the record.</option><option>I need to correct an earlier report.</option></select></label><label>Status<select id="r-status">${opts(STATUS, 'observed')}</select></label><label>Request<select id="r-req"><option value="">None</option><option>Please compare with network records.</option><option>Please advise.</option></select></label><fieldset><legend>Attach Logbook records</legend>${S.notes.filter(n => n.cat !== 'Transmissions').map(n => `<label class="check"><input type="checkbox" name="att" value="${esc(n.id)}" ${n.location === 'city' ? 'checked' : ''}> ${esc(n.title)}</label>`).join('') || '<i>No records.</i>'}</fieldset><p>${btn('file:send', arg.connected ? 'Review and transmit' : 'Queue for the relay')}${btn('file:draft', 'Save draft')}</p></form>`);
    },
    forum() {
      const tab = arg.tab || 'forum', f = FORUM.find(f => f.id === arg.id), a = ARCHIVE.find(a => a.id === arg.id);
      const tabs = btn('mon:forum', 'Operator forum', tab === 'forum' ? 'on' : '') + btn('mon:archive', 'Archive', tab === 'archive' ? 'on' : '');
      let body;
      if (f) body = `<article><h4>${f.title}</h4><p><i>${f.label}. Posted dates not shown.</i></p>${f.posts.map(p => `<p><b>${p[0]}</b><br>${p[1]}</p>`).join('')}<p class="lock">🔒 Replying requires an operator’s personal password.</p>${btn('keep:' + f.id, 'Save to Logbook as network report')}${btn('mon:forum', 'Back')}</article>`;
      else if (a) body = `<article><h4>${a.title}</h4><p>${esc(a.body)}</p><dl><dt>Source</dt><dd>${a.source}</dd><dt>Completeness</dt><dd>${a.complete}</dd><dt>Status</dt><dd>${a.status}</dd><dt>Event time</dt><dd>${a.event ?? 'unknown'}</dd><dt>Recorded</dt><dd>${a.made ?? 'unknown'}</dd><dt>Received by WNCORE</dt><dd>${a.got ?? 'unknown'}</dd></dl>${btn('keep:' + a.id, 'Save to Logbook')}${btn('mon:archive', 'Back')}</article>`;
      else body = (tab === 'forum' ? FORUM : ARCHIVE).map(x => btn('read:' + x.id, x.title + (story.S.read[x.id] ? ' ✔' : ''), 'row')).join('');
      return frame('STATION MONITOR — read only', tabs, body);
    },
    map() {
      return `<header><b>FIELD CHART — north up</b>${btn('layer:old', 'Station sheet')}${btn('layer:field', 'My field notes')}${btn('zoom:0.8', '+')}${btn('zoom:1.25', '−')}${btn('reset', 'Reset')}${btn('me', 'My position')}${btn('close', 'Close ×')}</header><aside id="map-info">Drag to pan. Select a mark for its source. Double-click to drop a pin (up to 5).<br>? reported · ◌ scouted · ● visited · ✔ verified</aside>`;
    },
    menu() {
      const row = s => { const st = s.state, label = s.key === 'auto' ? 'Autosave' : s.key === 'backup' ? 'Previous autosave' : 'Slot ' + s.key.slice(4);
        const info = st ? `${OBJECTIVES.find(o => !(o.id in st.done))?.title || 'Act one complete'} · ${when(st.play)} · ${esc(new Date(st.savedAt).toLocaleString())}` : s.corrupt ? 'Damaged. Use another save.' : 'Empty';
        return `<article><h4>${label}</h4><p>${info}</p>${SLOTS.includes(s.key) ? (arg.atStation ? btn('save:' + s.key, 'Save here') : '') : ''}${st ? btn('load:' + s.key, 'Load') : ''}</article>`; };
      const t = story.S.settings;
      return frame('SAVE AND SETTINGS', null, (arg.atStation ? '' : '<p>Manual saves are made at the relay station terminal.</p>') + saves.list().map(row).join('') + `<h3>Display</h3><p>${btn('set:text', 'Text size ' + Math.round(t.text * 100) + '%')}${btn('set:hud', 'HUD size ' + Math.round(t.hud * 100) + '%')}${btn('set:calm', 'Reduced screen effects: ' + (t.calm ? 'on' : 'off'))}</p><p>${btn('new', arg.confirm ? 'Press again: start over' : 'Start a new game')}</p>`);
    },
  };

  function draw() {
    if (!screen) return;
    const m = root.querySelector('main'), top = m?.scrollTop || 0;
    root.innerHTML = SCREENS[screen](); root.className = 's-' + screen;
    if (screen === 'map') root.appendChild(game.map.labels); else if (root.querySelector('main')) root.querySelector('main').scrollTop = top;
  }
  function open(name, a = {}) {
    if (!game.canOpen()) return;
    screen = name; arg = a; document.body.classList.toggle('on-chart', name === 'map');
    if (name === 'report' || name === 'terminal') arg.connected = game.connected();
    if (name === 'menu') arg.atStation = game.connected();
    if (name === 'map') game.openMap();
    if (name === 'log') game.logOpened();
    draw();
  }
  function close() { document.body.classList.remove('on-chart'); screen = null; root.className = 'hide'; root.innerHTML = ''; }

  function act(a) {
    const [k, v, w] = a.split(':'), S = story.S;
    const find = id => S.notes.find(n => n.id === id);
    if (k === 'close') return close();
    if (k === 'open') return screen === v ? close() : open(v);
    if (k === 'sneak') return game.toggleSneak();
    if (k === 'scout') return game.scout();
    if (k === 'tab') arg.tab = v;
    else if (k === 'tabopen') return open('log', { tab: v });
    else if (k === 'pin') { const n = find(a.slice(4)); n.pinned = !n.pinned; }
    else if (k === 'memo') { const n = find(a.slice(5)), t = prompt('My note on this record', n.memo); if (t !== null) n.memo = t.slice(0, 240); }
    else if (k === 'hyp') { const cites = [...root.querySelectorAll(`[data-cite="${v}"]:checked`)].map(i => i.value); if (!story.hypothesis(v, root.querySelector('#hy-' + v).value, cites)) return notify('A theory needs words and at least one record.'); }
    else if (k === 'item') arg.item = v;
    else if (k === 'use') game.use(v);
    else if (k === 'quick') S.quick = v;
    else if (k === 'drop') { if (arg.drop !== v) { arg.drop = v; return notify('Press Leave behind again to confirm.'); } story.removeItem(v); }
    else if (k === 'station') { const d = story.draft({ type: 'station', title: 'Station status', location: 'station', observation: 'Four operators assigned. None found. The relay is powered.', attach: S.notes.filter(n => n.threads.includes('m1')).map(n => n.id) }); story.transmit(d.id, game.connected()); }
    else if (k === 'reply') { if (story.reply(v, w, game.connected())) notify('Reply queued for the relay.'); }
    else if (k === 'send') story.transmit(v, game.connected());
    else if (k === 'file') {
      const q = id => root.querySelector('#r-' + id).value, attach = [...root.querySelectorAll('[name=att]:checked')].map(i => i.value);
      if (v === 'send' && !attach.length) return notify('HQ will want evidence. Attach at least one record.');
      if (v === 'send' && !arg.review) { arg.review = true; return notify('Check it over, then press again to send.'); }
      const d = story.draft({ type: q('type'), title: q('title') || 'Field report', location: q('loc') || null, observation: q('obs') + (q('req') ? ' ' + q('req') : ''), status: q('status'), request: q('req'), attach });
      if (v === 'send') story.transmit(d.id, game.connected());
      notify(v === 'send' ? (d.state === 'Queued' ? 'Queued. It sends from the station terminal.' : 'Transmitting.') : 'Draft saved.'); return open('log', { tab: 'Transmissions' });
    }
    else if (k === 'mon') { arg.tab = v; arg.id = null; }
    else if (k === 'read') { arg.id = v; S.read[v] = true; story.flag(v.startsWith('f-') ? 'forumRead' : 'archiveRead'); }
    else if (k === 'keep') { const f = FORUM.find(f => f.id === v), x = f || ARCHIVE.find(x => x.id === v);
      story.record({ id: 'src-' + v, cat: 'Reports', title: x.title, text: f ? x.posts.map(p => p[0] + ': ' + p[1]).join(' ') : x.body, source: f ? 'WNCORE operator forum' : x.source, status: 'unverified', threads: v === 'f-d' ? ['m1'] : v === 'a-dome' ? [] : [] }); notify('Saved to the Logbook.'); }
    else if (k === 'layer') { game.map.layers[v].visible = !game.map.layers[v].visible; if (v === 'field') game.map.labels.classList.toggle('hide', !game.map.layers.field.visible); return; }
    else if (k === 'zoom') { game.map.view.zoom = Math.max(18, Math.min(90, game.map.view.zoom * v)); return; }
    else if (k === 'reset') { Object.assign(game.map.view, { x: 8, y: 16, zoom: 62 }); return; }
    else if (k === 'me') { game.centreMap(); return; }
    else if (k === 'save') notify(saves.write(v, game.snapshot()) ? 'Saved.' : 'Could not save in this browser.');
    else if (k === 'load') return game.load(v);
    else if (k === 'set') { const t = S.settings; if (v === 'calm') t.calm = !t.calm; else t[v] = t[v] >= 1.3 ? .85 : Math.round((t[v] + .15) * 100) / 100; game.applySettings(); }
    else if (k === 'new') { if (!arg.confirm) arg.confirm = true; else return game.newGame(); }
    draw();
  }
  for (const box of [hud, root]) box.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { b.blur(); act(b.dataset.a); } });

  // chart: pan, zoom, pins, mark details
  let drag = null;
  root.addEventListener('pointerdown', e => { if (screen === 'map' && !e.target.closest('button,header')) drag = [e.clientX, e.clientY]; });
  addEventListener('pointermove', e => { if (drag && screen === 'map') { const u = game.map.unit(); game.map.view.x -= (e.clientX - drag[0]) * u; game.map.view.y -= (e.clientY - drag[1]) * u * 1.35; drag = [e.clientX, e.clientY]; } });
  addEventListener('pointerup', () => drag = null);
  root.addEventListener('wheel', e => { if (screen === 'map') act('zoom:' + (e.deltaY > 0 ? 1.1 : .9)); }, { passive: true });
  root.addEventListener('dblclick', e => { if (screen !== 'map' || e.target.closest('button,header')) return; const p = game.map.toChart(e.clientX, e.clientY); if (!p) return; const S = story.S; S.pins.push({ x: p[0], y: p[1] }); if (S.pins.length > 5) S.pins.shift(); game.openMap(true); });
  root.addEventListener('click', e => {
    const b = e.target.closest('.ml'); if (!b) return; const it = game.map.items.find(i => i.id === b.dataset.id), info = root.querySelector('#map-info');
    const linked = story.S.notes.filter(n => n.location === it.id);
    info.innerHTML = `<b>${esc(it.name)}</b><br>${it.state === 'pin' ? 'My own mark.' : it.state === 'me' ? 'Where I am.' : 'State: ' + it.state + (it.source ? '<br>Source: ' + esc(it.source) : '') + (PLACES[it.id]?.onOldMap ? '<br>On the station sheet.' : '<br>Not on the station sheet.') + (it.optional ? '<br>Optional ground in this act.' : '') + linked.map(n => '<br>• ' + esc(n.title)).join('')}`;
  });

  function hudUpdate(s) {
    const set = (id, h) => { const d = document.getElementById(id); if (d.__h !== h) { d.__h = h; d.innerHTML = h; } };
    hud.classList.toggle('hide', !s.show);
    set('h-obj', s.objective ? `<b>${esc(s.objective.title)}</b><small>${esc(s.objective.hint)}</small>` : '<b>Field report sent</b><small>The south trail leads on, through the meadow into Silvan.</small>');
    const q = story.S.bag.find(i => i.id === story.S.quick);
    set('h-quick', q ? `[Q] ${esc(story.itemDef(q).n)} ×${q.qty}` : story.S.bag.length >= BAG_SLOTS ? 'Bag full' : '');
    set('h-pal', s.companion); set('h-mode', s.mode);
  }
  return { open, close, draw, notify, hudUpdate, act, get screen() { return screen; } };
}
