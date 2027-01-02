import {renderScatteredPages} from './scattered_pages_ui.js';
import {CROWN_SHARD_ID,activeMeleeWeapon,ownsCrownShard} from '../secret_weapon.js';
import {contactScene,contactAssessment} from './contact_review.js';
import { renderThinkThunk } from './thinkthunk_ui.js';
import { thoughtReview, thoughtPacket } from './thinkthunk_state.js';
import { stationHandoverPacket } from './field_observations.js';
import { morning } from './morning.js';
import { isPrimaryTouch } from '../touch.js';
import { renderFieldManual } from './field_manual.js';
import { fieldHelpCandidate, fieldHelpFlag, fieldReserves } from './field_help.js';
// ===== STORY INTERFACES — HUD, Logbook, bag, station terminal, forum/archive, chart, saves.
import { MYSTERIES, FORUM, ARCHIVE, PLACES, HUSK_FIELDS } from './content.js';
import { SLOTS, BAG_SLOTS, DEFAULT_SETTINGS, exportSaveData, parseSaveImport, mysteryEvidence, readableEvidence } from './core.js';
import { unlocks, openQuestions } from './guide.js';
import {checkpointName,checkpointSummary} from './checkpoint_label.js';
import { icon, itemIcon, onArt, loadArt } from './icons.js';
import { kindOf, effects, supplyAction, kindsPresent, createFeed, groupedBag, serving } from './items.js';
import { observationPresentation, renderSceneObservation } from './observation_presentation.js';
import { EXTRA_CHART_PLACES } from './chart_exploration.js';
import { keyLabel } from './controls.js';
import { renderAudioSection, renderDisplaySection, renderControlsSection, applySettingAction, handleRebindKeydown, fsEl } from './settings_ui.js';
import { picture } from './art.js';
import { picture as keepsakeArt } from '../morning_art.js';
import { creatureFieldIntel } from '../creature_intel.js';
import { createMiniWeather } from './hud_weather_mini.js';
import { createStaminaHud } from './hud_stamina.js';
import { createObjectivePresentation, createAutosavePulse, fieldTipDuration } from './hud_presentation.js';
import { createOverlayQueue, placeOverlay, safeViewport, visibleOverlayBoxes } from './overlay_coordinator.js';
import { ENV } from '../../env/env.js';
import { createReceiverPanel, receiverReadings } from './receiver_ui.js';
import {newReceiverPhysics,stepReceiverPhysics} from './receiver_physics.js';
import { createBookCover, PAGE_FLIP_IMG } from './paper.js';
import { LOG_SECTIONS as SECTIONS, logEntries, logFilters, visibleLogEntries, unreadLogMessage, freshLogEntry, markLogEntry } from './logbook_view.js';
import { forumView, quoteText } from './forum.js';
import { exposureHudState, WARMTH_WARN_BELOW, COLD_WARNING_TEXT, HUD_WET_SHOW } from '../vitals.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const EXP_ICO = {
  wet: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2C6 5.4 3.6 7.8 3.6 10.3a4.4 4.4 0 0 0 8.8 0C12.4 7.8 10 5.4 8 2.2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6.2 10.6a2 2 0 0 0 1.4 1.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
  chill: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.6 8.8V3.6a1.6 1.6 0 0 0-3.2 0v5.2a2.9 2.9 0 1 0 3.2 0z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="11.2" r="1.2" fill="currentColor"/><path d="M8 6.4v4.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  cold: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2.8 5l10.4 6M13.2 5L2.8 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M6.6 3.2 8 4.4l1.4-1.2M6.6 12.8 8 11.6l1.4 1.2" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
};
const when = t => t == null ? 'unknown' : 'field time ' + Math.floor(t / 60) + 'm ' + String(Math.floor(t % 60)).padStart(2, '0') + 's';

const TOOLS = { log: ['Logbook', 'Tab', 'open:log', 'Your records, kept as you find them.'], bag: ['Bag', 'B', 'open:bag', 'What you are carrying.'],
  map: ['Chart', 'G', 'open:map', 'Ground you have seen, drawn out.'], sneak: ['Dodge', 'C', 'sneak', 'Tap to roll when possible. Hold the key to crouch and move quietly.'],
  scout: ['Scout', 'F', 'scout', 'Send Bimo ahead or call him back.'], compass: ['Wayfinder', 'N', null, 'Set your own waypoint (top left).'] };
const MAP_HELP = '<p>The chart fills in as you walk. Shrouded ground is unsurveyed; report and scout marks are approximate. Distances between regions are schematic.</p><p>Drag to move. Scroll or pinch to zoom.<br>Select a mark to read it.<br>Double-click to place a personal pin.</p><p>Cyan square = tracked Logbook destination.</p>';
const NEEDS = { log: 'log', bag: 'bag', map: 'map' };
const MENU_TABS = ['Saves', 'Audio', 'Display', 'Controls'], MENU_ICON = { Saves: 'save', Audio: 'audio', Display: 'display', Controls: 'controls' };
const STATUS = ['unverified', 'reported', 'observed', 'corroborated', 'contradicted', 'field-verified'];
const TYPES = ['discovery', 'hazard', 'missing person', 'route update', 'survivor sighting', 'correction'];

export function createUI(game) {
  const { story, saves } = game;
  const el = (id, tag = 'div') => { const d = document.createElement(tag); d.id = id; document.body.appendChild(d); return d; };
  const hud = el('shud'), side = el('h-right'), root = el('sui'); root.className = 'hide';
  let screen = null, arg = {};
  let manualReturn=null, manualLesson=null;
  let receiver=null, receiverGuide=null, receiverSample={}, receiverEligible=false;
  const receiverState=newReceiverPhysics();let receiverLastAt=performance.now();
  document.addEventListener('cygnus:receiver-light',e=>{receiverSample=e.detail||{};});
  hud.innerHTML = '<div id="h-mark" class="hide"><i></i><span></span></div><div id="h-left"><div id="h-note"></div><div id="h-pal"></div><div id="h-quick"></div></div><span id="log-tip" hidden></span><nav id="h-dock"></nav><button id="h-logbook" type="button" data-a="open:log" aria-label="Logbook" title="Logbook" hidden></button><button id="h-dock-toggle" type="button" aria-label="Menu" aria-expanded="false" title="Menu"><span></span><span></span><span></span></button>';
  side.innerHTML = '<div id="h-mode"></div><button id="h-obj" class="px-box hide" type="button" aria-expanded="false" title="Toggle objective details"></button><aside id="field-help" hidden aria-label="Field help"><button type="button" id="field-help-guide" data-a="open:manual"><strong id="field-help-title"></strong><span id="field-help-copy" role="status"></span><span class="guide-link">Field guide ↗</span></button><button type="button" id="field-help-dismiss" aria-label="Dismiss field tip">×</button></aside><div id="h-unlock" role="status" aria-live="polite" class="hide"></div><div id="snote" role="status" aria-live="polite" hidden></div>';
  const $ = id => document.getElementById(id), note = $('snote'), touch = isPrimaryTouch();
  document.body.classList.toggle('touch-hud',touch);
  const objectiveEl=$('h-obj'), objectivePresentation=createObjectivePresentation();
  function refreshObjectivePresentation(state){
    objectiveEl.classList.toggle('expanded-details',state.expanded);
    objectiveEl.classList.toggle('manual-details',state.manual);
    objectiveEl.classList.toggle('pulse',state.pulse);
    objectiveEl.setAttribute('aria-expanded',String(state.expanded));
  }
  objectiveEl.addEventListener('click',()=>refreshObjectivePresentation(objectivePresentation.toggle(performance.now())));
  const dockToggle = $('h-dock-toggle');
  if(touch){
    const prompt=$('pr'), extra=$('h-left');
    const syncTouchRail=()=>{
      document.body.style.setProperty('--hud-touch-action-h',Math.max(48,prompt?.offsetHeight||0)+'px');
      document.body.style.setProperty('--hud-touch-extra-h',(extra?.offsetHeight||0)+'px');
    };
    const measureRail=new ResizeObserver(syncTouchRail);
    if(prompt)measureRail.observe(prompt);
    if(extra)measureRail.observe(extra);
    window.addEventListener('resize',syncTouchRail);
    syncTouchRail();
  }
  const fieldHelp = $('field-help');
  let currentHelp = null, helpReshowAt = 0, helpLastFrame = performance.now(), helpSave = story.S;
  const helpShown=new Map();
  const seenHelp = id => {
    if(!id || story.S.flags[fieldHelpFlag(id)])return;
    story.flag(fieldHelpFlag(id));game.mark();
    helpReshowAt=performance.now()+8000;
  };
  $('field-help-dismiss').addEventListener('click', () => {
    if(currentHelp)seenHelp(currentHelp);
    fieldHelp.hidden=true;currentHelp=null;
  });
  const setDockOpen = open => {
    if(open)game.cancelCrouchDodge?.();
    document.body.classList.toggle('dock-open', open);
    if (dockToggle) dockToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  const closeDock = () => setDockOpen(false);
  if (dockToggle) dockToggle.addEventListener('click', e => {
    e.stopPropagation();
    setDockOpen(!document.body.classList.contains('dock-open'));
  });
  document.addEventListener('keydown', e => {
    if (e.code === 'Escape' && document.body.classList.contains('dock-open')) closeDock();
  });
  // status cluster (top-left): tiny vertical animated weather window + time/cond + signal pip + conditional exposure/vitals
  const cluster = el('h-status');
  // Weather expansion, vitals and exposure warnings all change this height.
  const placeObjective = () => {
    const edge=Math.max(safeViewport().top+10,cluster.getBoundingClientRect().bottom+7);
    side.style.top = edge + 'px';
    document.body.style.setProperty('--hud-status-bottom',edge+'px');
  };
  new ResizeObserver(placeObjective).observe(cluster);
  window.addEventListener('resize', placeObjective);
  const toggleWeather = document.createElement('button');
  toggleWeather.type = 'button';
  toggleWeather.id = 'wx-toggle';
  toggleWeather.setAttribute('aria-label', 'Pocket receiver: weather, signal and survival details');
  toggleWeather.setAttribute('aria-expanded','false');
  toggleWeather.setAttribute('aria-controls','sui');
  toggleWeather.addEventListener('click', () => {
    if(!receiverEligible)return;
    if(screen==='receiver')receiver?.stow();
    else open('receiver');
  });
  cluster.appendChild(toggleWeather);
  const touchReceiver=document.createElement('button');touchReceiver.type='button';touchReceiver.id='receiver-touch';touchReceiver.setAttribute('aria-label','Open pocket receiver');touchReceiver.textContent='RX';touchReceiver.addEventListener('click',()=>toggleWeather.click());cluster.appendChild(touchReceiver);
  const miniWx = createMiniWeather(cluster);
  cluster.insertAdjacentHTML('beforeend', '<div id="wx-meta"><b id="wx-time"></b><span id="wx-cond"></span></div>');
  for (const id of ['wx', 'st']) if ($(id)) cluster.appendChild($(id));
  cluster.insertAdjacentHTML('beforeend', '<div id="h-exp" role="status"></div><div id="h-vit" role="group" aria-label="Food and water reserves"></div>');
  const staminaHud = createStaminaHud(document, cluster);
  // ---------- pickup feed: icon, name, kind and quantity; identical pickups merge; at most three rows ----------
  const feedEl = el('h-pick'), feed = createFeed(3, 3.4), rowEl = {}, rowT = {};
  feedEl.setAttribute('aria-live', 'polite');
  const rowHtml = r => itemIcon(r.id, r.def) + `<div><b>${esc(r.def.n)}</b><span>${esc(kindOf(r.def))} · Added to bag · ×${r.qty}</span></div>`;
  function dropRow(key) {
    clearTimeout(rowT[key]); feed.remove(key); const e = rowEl[key]; delete rowEl[key]; delete rowT[key];
    if (e) { e.classList.add('out'); setTimeout(() => e.remove(), 280); }
  }
  function pickup(id, def, qty = 1) {
    const res = feed.push(id, def, performance.now() / 1000, qty), r = res.row;
    for (const d of res.dropped) dropRow(d.key);
    clearTimeout(rowT[r.key]); rowT[r.key] = setTimeout(() => dropRow(r.key), 3400);
    const show = () => { // wait a moment for the art so the icon does not flicker from the fallback
      if (!feed.rows.includes(r)) return;
      let e = rowEl[r.key];
      if (!e) { e = rowEl[r.key] = document.createElement('div'); e.className = 'pk'; feedEl.append(e); requestAnimationFrame(() => e.classList.add('in')); }
      e.innerHTML = rowHtml(r);
      if (res.merged) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
    };
    if (res.merged) show(); else Promise.race([loadArt(id), new Promise(ok => setTimeout(ok, 220))]).then(show);
  }
  onArt(() => { if (screen === 'bag' || screen === 'inspect') draw(); for (const r of feed.rows) if (rowEl[r.key]) rowEl[r.key].innerHTML = rowHtml(r); });

  const savePulse=createAutosavePulse();
  let autoT, autoIv, doneTitle = null, doneT = 0, glow = {}, flash = {};
  const autoEl = el('autosave-ind');
  autoEl.setAttribute('aria-live', 'polite');
  autoEl.innerHTML = '<canvas width="28" height="24" aria-hidden="true"></canvas><div><b></b></div>';
  const autoCv = autoEl.firstChild, autoG = autoCv.getContext('2d');
  if (autoG) autoG.imageSmoothingEnabled = false;
  function drawAutoBook(frame) {
    if (!autoG) return;
    const g = autoG;
    g.clearRect(0, 0, 28, 24);
    const px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    // Outer PSX dark outline & worn leather cover
    px(1, 5, '#0b0e13', 26, 16);
    px(2, 6, '#362720', 24, 14);
    px(2, 18, '#1e1613', 24, 2);
    // Page block thickness
    px(3, 16, '#8e8065', 10, 3);
    px(15, 16, '#7a6d54', 10, 3);
    // Left & right open parchment pages
    px(3, 4, '#0b0e13', 22, 13);
    px(4, 5, '#e8dec2', 9, 11);
    px(15, 5, '#dfd2b0', 9, 11);
    px(13, 5, '#7c6b4e', 2, 12); // center spine crease
    px(14, 6, '#5c4e38', 1, 10);
    // Existing ink lines on left page
    px(5, 7, '#5a5042', 6, 1);
    px(5, 9, '#5a5042', 7, 1);
    px(5, 11, '#5a5042', 5, 1);
    px(5, 13, '#5a5042', 6, 1);
    // Red bookmark ribbon hanging below spine
    px(13, 17, '#0b0e13', 3, 6);
    px(14, 17, '#b8242c', 1, 4);
    px(14, 21, '#7c141a', 1, 1);
    // Stepped PSX animation: frames 0..3 scribbling on right page, 4 page flip, 5 settled
    const f = frame % 6;
    if (f <= 3) {
      if (f >= 0) px(16, 7, '#4c4338', 3 + f, 1);
      if (f >= 1) px(16, 9, '#4c4338', 2 + f, 1);
      if (f >= 2) px(16, 11, '#4c4338', 3 + (f - 1), 1);
      if (f >= 3) px(16, 13, '#4c4338', 4, 1);
      // Tiny black & red fountain pen nib writing on right page
      const nx = 18 + (f % 2) * 2, ny = 6 + f * 2;
      px(nx, ny, '#0b0e13', 3, 2);
      px(nx + 1, ny, '#e8c46a', 1, 1);       // gold nib
      px(nx + 2, ny - 1, '#0b0e13', 4, 3);
      px(nx + 3, ny - 2, '#b8242c', 3, 2);   // crimson barrel
      px(nx + 5, ny - 3, '#1a1e28', 2, 2);   // black cap
    } else if (f === 4) {
      // Page turn mid-flip (PSX chunky dithered curl)
      px(16, 7, '#4c4338', 6, 1);
      px(16, 9, '#4c4338', 5, 1);
      px(12, 3, '#0b0e13', 6, 13);
      px(13, 4, '#f5edd4', 4, 11);
      px(14, 5, '#cfc19c', 2, 9);
    } else {
      // Freshly logged page + red seal glint
      px(16, 7, '#4c4338', 6, 1);
      px(16, 9, '#4c4338', 7, 1);
      px(16, 11, '#4c4338', 5, 1);
      px(16, 13, '#a41c24', 3, 1);
      px(14, 18, '#e85258', 1, 2); // bookmark glint
    }
  }
  drawAutoBook(5);
  function autosaved() {
    if(!savePulse.shouldShow(performance.now()))return;
    autoEl.classList.add('on');
    autoEl.querySelector('b').textContent='Saved';
    clearTimeout(autoT); clearInterval(autoIv);
    const calm = document.body.classList.contains('calm-ui') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (calm) { drawAutoBook(5); }
    else {
      let f = 0; drawAutoBook(0);
      autoIv = setInterval(() => { f++; drawAutoBook(f); }, 190);
    }
    autoT = setTimeout(() => { autoEl.classList.remove('on'); autoEl.querySelector('b').textContent=''; clearInterval(autoIv); autoIv = null; }, savePulse.durationMs);
  }
  const overlays = createOverlayQueue(), worldMessage = $('msg'), unlockBox = $('h-unlock');
  let overlayMode = 'blocked', shownOverlay = null;
  // The body owns the actual legacy field-dialogue/radio panels. Menus still
  // need feedback from Save/Settings buttons, but world lines and discoveries
  // wait until the field is visible. Only one transient rail is ever drawn.
  function currentOverlayMode(show = true) {
    if (document.hidden || document.body.classList.contains('radio-on') ||
        document.body.classList.contains('cine') || $('field-lines') ||
        ($('pn') && !$('pn').classList.contains('hide'))) return 'blocked';
    if (screen) return 'menu';
    return show ? 'world' : 'blocked';
  }
  function renderOverlay(next = overlays.update(performance.now(), overlayMode)) {
    if (shownOverlay === next) return;
    shownOverlay = next;
    // Clear first: the old notification cannot crossfade underneath a new one.
    worldMessage?.classList.add('coordinated-toast');
    if (worldMessage) {
      worldMessage.textContent = '';
      worldMessage.style.opacity = 0;
      worldMessage.setAttribute('role', 'status');
      worldMessage.setAttribute('aria-live', 'polite');
    }
    note.textContent = ''; note.classList.remove('on'); note.hidden = true;
    unlockBox.classList.add('hide'); unlockBox.innerHTML = '';
    if (!next) return;
    if (next.kind === 'field' && worldMessage) {
      worldMessage.textContent = next.content; worldMessage.style.opacity = 1;
    } else if (next.kind === 'notice') {
      note.hidden = false; note.textContent = next.content; note.classList.add('on');
    } else if (next.kind === 'unlock') {
      unlockBox.classList.remove('hide'); unlockBox.innerHTML = next.content;
    }
  }
  function queueOverlay(kind, key, content, duration) {
    const now = performance.now();
    // Distinguish a management action from a world notice immediately, even
    // before the next frame; this also prevents a one-frame overlap.
    overlayMode = currentOverlayMode(overlayMode === 'world');
    overlays.update(now, overlayMode);
    renderOverlay(overlays.push(kind, key, content, duration, now));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      overlayMode = 'blocked';
      renderOverlay();
    }
  });
  function notify(text) { queueOverlay('notice', String(text), String(text), 3200); }
  function fieldToast(text) { queueOverlay('field', String(text), String(text), 4200); }
  function completed(title) { doneTitle = title; doneT = performance.now() + 2600; }
  function announce(kind, text) {
    if (kind === 'log'||kind==='assignments') return; // The persistent menu hint replaces this transient toast.
    const t = TOOLS[kind];
    const key = t ? kind : 'question:'+text;
    const html = '<div class="unlock-copy">'+(t
      ? `<b><small>Unlocked</small> ${esc(t[0])}</b><span>${esc(t[3])}${touch ? '' : ' · ' + esc(keyLabel(story.S.settings.keys?.[kind] || t[1]))}</span>`
      : `<b><small>New question</small> ${esc(text)}</b><span>Recorded in Logbook</span>`)+'</div>';
    if (t) glow[kind] = performance.now() + 9000;
    queueOverlay('unlock', key, '<i aria-hidden="true">'+icon(t ? kind : 'question')+'</i>'+html, 5200);
  }
  const btn = (a, label, cls = '') => `<button type="button" class="${cls}" data-a="${a}">${label}</button>`;
  const frame = (title, tabs, body, cls = '') => `<header><b>${title}</b>${btn('close', '×', 'x')}</header>${tabs ? '<nav class="tabs">' + tabs + '</nav>' : ''}<main class="${cls}">${body}</main>`;
  const place = id => PLACES[id]?.n || id || 'place unknown';
  // View-only index over the actual field notebook and radio state.
  const entries = section => logEntries(story.S,section,openQuestions(story.S),MYSTERIES);
  const currentLogList = () => visibleLogEntries(arg.tab,entries(arg.tab),arg.logFilter||'@all');
  const unreadMessage = m => unreadLogMessage(story.S,m);
  const bookBtn=(a,label,cls='')=>btn(esc(a),label,cls);
  function indexRow(e,selected){
    const fresh=freshLogEntry(story.S,e), pin=!!e.n?.pinned;
    const meta=e.c?'Private recollection':e.m?(e.m.dir==='in'?'Received'+(e.m.from?' · '+e.m.from:''):(e.m.state||'Outgoing')):e.n?(e.n.cat||'Field notes')+(e.n.disposition==='private'?' · private':''):'';
    return `<button type="button" data-a="${esc('sel:'+e.key)}" class="index-entry${e===selected?' on':''}" aria-pressed="${e===selected}" aria-label="${esc(e.title+(fresh?', unread':'')+(pin?', pinned':''))}"><span class="entry-copy"><span class="entry-name">${esc(e.title)}</span>${meta?'<small>'+esc(meta)+'</small>':''}</span><span class="entry-mark" aria-hidden="true">${pin?'★':fresh?'•':''}</span></button>`;
  }
  function timeline(S) {
    const labels = {
      'ex-Operator’s cottage': 'Two mugs. Both still warm.',
      "ex-Operator's cottage": 'Two mugs. Both still warm.',
      'msg-hq_missing': 'HQ spoke to the crew before my scheduled arrival.',
      'msg-hq_missing_who': 'Last contact was Erina, operator 44367.',
      'msg-hq_missing_when': 'Last contact: three hours and twelve minutes before my scheduled arrival.',
      'msg-hq_missing_what': 'Servers normal. HQ reports a recent supply run.',
      bimo: 'Bimo picked up a scent near maintenance.',
      shu: 'Found Shu. The rest of her name is scratched off.',
      sighting: 'A skyline where the map shows forest.',
      figure: 'The stranger disappeared around a corner.',
      survey: 'HQ wants the servers running.',
      cityCall: 'HQ can’t promise a combat team.'
    };
    const events = [];
    if ('OP-01' in S.done) events.push({ at: S.done['OP-01'], text: 'All four operators are missing.' });
    for (const n of S.notes) {
      if (n.id.startsWith('msg-') && !S.msgs.find(m => m.id === n.id.slice(4))?.read && !S.read['m:' + n.id.slice(4)]) continue;
      const text = labels[n.id] || (['Evidence', 'People', 'Places'].includes(n.cat) && n.title);
      if (text) events.push({ at: n.received, text });
    }
    const recent = events.sort((a,b) => b.at - a.at).slice(0,5);
    return '<span class="book-kicker">Field journal</span><h4>Recent discoveries</h4>' + (recent.length?'':'<p class="book-empty">Nothing has been written here yet.</p>') + '<ol class="trail">' + recent.map(e =>
      `<li><small>${when(e.at).replace('field time ', '')}</small>${esc(e.text)}</li>`).join('') + '</ol>';
  }
  function assessmentHtml(S,m){
    if(!m.assessment)return '';
    const a=m.assessment,cites=(a.cites||[]).map(id=>S.notes.find(n=>n.id===id&&readableEvidence(S,n))?.title).filter(Boolean);
    return `<section class="book-assessment"><small>My assessment · provisional, not verified · ${esc(m.state)}</small><h5>${esc(a.title)}</h5><p>${esc(a.report)}</p>${cites.length?'<small>Considered records</small><ul class="book-related">'+cites.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':''}${thoughtReview(S,m.id)?bookBtn('think-review:'+m.id,'Revisit thoughts','quiet'):''}</section>`;
  }
  function page(e) {
    const S = story.S;
    if(e.c){
      const c=e.c,scene=contactScene(S,c.id),all=contactScene(S,c.id,{all:true}),saved=contactAssessment(c);
      const latest=all.thoughts[all.thoughts.length-1];
      // A practiced Drifter keeps the short entry concise. Detailed facts
      // remain available through ordinary Review all at every rank.
      const facts=scene.mode==='brief'?[latest]:scene.thoughts;
      const label=c.assessment?.factCount===c.facts.length?'My thought · not proof':'Earlier thought · before later observations';
      return '<span class="book-kicker">Unverified contact · private</span><h4>'+esc(e.title)+'</h4>'+
        '<p>'+esc(c.location||'Place not recorded')+' · '+esc(when(c.at))+'</p>'+
        '<h5>What I remember</h5><ul class="book-related">'+facts.map(t=>'<li><b>'+esc(t.phrase)+':</b> '+esc(t.text)+'</li>').join('')+'</ul>'+
        (saved?'<section class="book-assessment"><small>'+esc(label)+'</small><h5>'+esc(saved.title)+'</h5><p>'+esc(saved.text)+'</p></section>':'')+
        '<p class="book-empty">A private recollection. Review in a safe shelter, when there is time.</p><div class="acts book-tools">'+
        (scene.mode==='brief'?'':bookBtn('contact-review:'+c.id,'Review thoughts'))+
        bookBtn('contact-all:'+c.id,'Review all','quiet')+'</div>';
    }
    if(e.q){
      const m=e.q, ev=mysteryEvidence(S,m.id), hy=S.hyps.filter(h=>h.mystery===m.id&&!h.assessmentKey), assessments=S.msgs.filter(x=>x.assessment?.mystery===m.id);
      const related=ev.length?'<h5>Related records</h5><ul class="book-related">'+ev.map(n=>arg.theory?`<li><label class="check"><input type="checkbox" data-cite="${esc(m.id)}" value="${esc(n.id)}"> ${esc(n.title)}</label></li>`:`<li>${esc(n.title)}</li>`).join('')+'</ul>':'';
      const form=ev.length?(arg.theory?`<label class="book-editor">My theory (choose supporting records above)<textarea class="txt" id="hy-${esc(m.id)}" maxlength="240" rows="3"></textarea></label><div class="acts">${bookBtn('hyp:'+m.id,'Keep theory')}${bookBtn('theory-cancel','Cancel','quiet')}</div>`:bookBtn('theory','Write a theory')):'';
      return `<span class="book-kicker">Open question</span><h4>${esc(m.title)}</h4><p>${esc(m.q)}</p><figure></figure>${related}${hy.map(h=>`<p class="memo"><small>My theory, not fact</small>${esc(h.text)}</p>`).join('')}${assessments.map(x=>assessmentHtml(S,x)).join('')}${form}`;
    }
    if(e.m){
      const m=e.m;
      return m.dir==='in'?`<span class="book-kicker">Incoming transmission</span><h4>${esc(m.title)}</h4><p>${esc(m.body)}</p><footer>${esc(m.from)} · ${esc(m.kind||'Transmission')}<br>Received at ${when(m.received).replace('field time ','')}</footer><div class="acts">${bookBtn('radio:'+m.id,m.replies&&!m.answered?'Reply':'Replay')}</div>`:
        `<span class="book-kicker">Outgoing report</span><h4>${esc(m.title)}</h4>${m.assessment?'<small>Observed facts</small>':''}<p>${esc(m.observation)}</p>${assessmentHtml(S,m)}<footer><b class="stamp">${esc(m.state)}</b> ${esc(m.type)} · marked ${esc(m.status)} · ${(m.attach||[]).length} attached</footer>${m.assessment?bookBtn('radio:'+m.id,'View WNCORE transmission','quiet'):''}`;
    }
    const n=e.n,ci=creatureFieldIntel(n);
    const intelHtml=ci?`<div class="intel"><b>Field observations</b><span><b>Sense:</b> ${esc(ci.sense)}</span><span><b>Light:</b> ${esc(ci.light)}</span><span><b>Crowbar:</b> ${esc(ci.crowbar)}</span></div>`:'';
    const deciding=n.kind&&!n.encoreOf&&!['sent','private'].includes(n.disposition);
    const edit=arg.memo===n.id;
    const memo=edit?`<label class="book-editor">My personal note<textarea class="txt" id="book-memo" maxlength="240" rows="3">${esc(n.memo)}</textarea></label><div class="acts">${bookBtn('memo-save:'+n.id,'Keep note')}${bookBtn('memo-cancel','Cancel','quiet')}</div>`:n.memo?`<p class="memo"><small>In my own words</small>${esc(n.memo)}</p>`:'';
    return `<span class="book-kicker">${esc(n.cat||'Field notes')}${n.pinned?' · pinned':''}</span><h4>${esc(n.title)}</h4><p>${esc(n.text)}</p><figure></figure>${intelHtml}${memo}<footer><b class="stamp">${esc(n.status)}</b>${esc(n.source)}<br>${esc(place(n.location))} · written ${when(n.received).replace('field time ','')}${n.disposition==='private'?' · kept private':n.disposition==='later'?' · waiting':''}${n.cat==='Reports'?' · event time '+esc(n.event??'unknown'):''}</footer>${deciding?'<div class="acts book-decision">'+bookBtn('dec:send:'+n.id,'Send to WNCORE')+bookBtn('dec:private:'+n.id,'Keep private','quiet')+'</div>':''}<div class="acts book-tools">${bookBtn('pin:'+n.id,n.pinned?'Unpin':'Pin','quiet')}${edit?'':bookBtn('memo:'+n.id,n.memo?'Edit note':'Add personal note','quiet')}${n.disposition!=='private'&&n.cat!=='Reports'?bookBtn('attach:'+n.id,'Attach to report','quiet'):''}</div>`;
  }

  const SCREENS = {
    manual(){return '<header><b id="field-manual-title">Field guide</b><button data-a="close" type="button" class="x" aria-label="Close field guide">×</button></header><main class="field-manual">'+renderFieldManual({touch,keys:story.S.settings.keys,unlocked:game.unlocked()})+'</main>'; },
    thinkthunk(){return renderThinkThunk(arg.scene,{...arg,packet:arg.packetDraft?thoughtPacket(arg.packetDraft):null,calm:!!story.S.settings.calm||story.S.settings.fxGlitch===false||story.S.settings.fxSway===false});},
    decide() {
      if(arg.mode==='figure')return frame('Someone ahead',null,`<p>A person-sized figure. I can’t identify him from here.</p><div class="acts col">${btn('figure-choice:hail','Call out')}${btn('figure-choice:watch','Keep my distance')}${btn('close','Leave him for now')}</div>`,'decide');
      if (arg.mode === 'pick') return frame('What I saw', null, `<article><h4>${esc(arg.q.n)}</h4></article><p class="dim">The station sheet does not show this ground. What do I put down?</p><div class="acts col">${arg.opts.map((o, i) => btn('pick:' + i, esc(o.label))).join('')}</div>`, 'decide');
      const n = story.S.notes.find(x => x.id === arg.id); if (!n) return frame('Noted', null, '', 'decide');
      return frame('Noted', null, `<article><h4>${esc(n.title)}</h4><p>${esc(n.text)}</p></article><p class="dim">It is in the book. What do I do with it?</p><div class="acts col">${btn('dec:send:' + n.id, '▶ Send to WNCORE')}${btn('dec:private:' + n.id, 'Keep private')}${btn('dec:later:' + n.id, 'Decide later')}</div>`, 'decide');
    },
    log() {
      const S=story.S,briefOnly=!unlocks(S).log,tab=!briefOnly&&SECTIONS.includes(arg.tab)?arg.tab:'Journal';arg.tab=tab;
      const journal=tab==='Journal',all=briefOnly?[]:entries(tab),filters=logFilters(tab,all);
      if(!filters.some(([key])=>key===arg.logFilter))arg.logFilter='@all';
      const list=visibleLogEntries(tab,all,arg.logFilter),sel=list.find(e=>e.key===arg.sel)||null;
      if(sel){arg.sel=sel.key;if(markLogEntry(S,sel))game.mark();}else arg.sel=null;
      const illustrated=sel?.q?S.notes.find(n=>n.threads.includes(sel.q.id)&&S.photos?.[n.id]):sel?.n;
      arg.pic=illustrated?picture(illustrated,S.photos):null;
      const unread=S.msgs.filter(unreadMessage).length;
      const tabs=(briefOnly?['Journal']:SECTIONS).map(x=>`<button type="button" data-a="tab:${x}" class="${x===tab?'on':''}" aria-pressed="${x===tab}">${x}${x==='Radio'&&unread?' <i aria-label="'+unread+' unread">'+unread+'</i>':''}</button>`).join('');
      const objective=game.objective(),assignments=game.assignments?.()||[],current=assignments.find(a=>a.id==='current');
      const heading=journal&&objective?`<div class="assignment"><small>${current&&!current.tracked?'Tracked destination':'Current objective'}</small><h2>${esc(objective.title)}</h2><p>${esc(objective.text)}</p>${current&&!current.tracked?'<small>Story lead: '+esc(current.next)+' </small>'+bookBtn('assignment:current','Resume current lead','quiet'):''}</div>`:journal?'':`<h2>${tab==='Evidence'?'Field records':tab==='Contacts'?'Unverified contacts':'Radio log'}</h2>`;
      const filter=filters.length>1?`<label class="book-filter"><span>Show</span><select data-log-filter aria-label="Filter ${esc(tab)} entries">${filters.map(([key,label])=>`<option value="${esc(key)}"${arg.logFilter===key?' selected':''}>${esc(label)}</option>`).join('')}</select></label>`:'';
      const report=tab==='Radio'&&'OP-09' in S.done?bookBtn('open:report','+ Field report','new'):'';
      const coldNote=S.vit?.cold?'<small class="pgs">Cold — rest indoors to recover.</small>':(S.vit?.warmth??1)<WARMTH_WARN_BELOW?`<small class="pgs">${esc(COLD_WARNING_TEXT)}</small>`:'';
      const assignmentCard=a=>`<article class="assignment-entry"><small>${esc(a.status)}${a.tracked?' · Tracking':''}</small><h5>${esc(a.title)}</h5><p>${esc(a.summary||a.text)}</p>${a.lastVerified?'<small class="assignment-meta">✓ '+esc(a.lastVerified)+'</small>':''}${a.next&&a.trackable?'<small class="assignment-meta">Next · '+esc(a.next)+'</small>':''}${a.trackable&&!a.tracked?bookBtn('assignment:'+a.id,'Track destination','quiet'):''}</article>`;
      const lead=assignments.find(a=>a.id==='island-survey'), otherAssignments=assignments.filter(a=>!['island-survey','current'].includes(a.id));
      const assignmentBlock=journal&&lead?`<section class="book-assignments"><h5>Original assignment</h5>${arg.logTutorial?'<p class="assignment-tutorial">Track a destination to move your world marker. Follow the story to resume the main lead.</p>':''}${assignmentCard(lead)}${otherAssignments.length?'<details><summary>Other assignments ('+otherAssignments.length+')</summary>'+otherAssignments.map(assignmentCard).join('')+'</details>':''}</section>`:'';
      const journalIndex=journal?`${game.archiveView?.().unlocked?bookBtn('open:scattered','Scattered Pages','recent-link'):''}${assignmentBlock}<div class="book-conditions">${game.map.moonLogbookHtml?.()||''}${coldNote}</div>${narrow()?bookBtn('timeline','Recent discoveries ›','recent-link'):''}<h5>Open questions</h5>`:'';
      const empty=journal?'No open questions yet.':arg.logFilter!=='@all'?'Nothing in this section.':tab==='Radio'?'No transmissions yet.':tab==='Contacts'?'No contacts recorded.':'No field records yet.';
      const index=list.map(e=>indexRow(e,sel)).join('')||`<p class="book-empty">${empty}</p>`;
      const idx=list.indexOf(sel),reading=!!(sel||(journal&&arg.logRead));
      const prevBtn=idx>0?bookBtn('pg:prev','‹ Prev','pg-nav prev'):'';
      const nextBtn=idx>=0&&idx<list.length-1?bookBtn('pg:next','Next ›','pg-nav next'):'';
      const detail=sel?page(sel):journal?(briefOnly?'<span class="book-kicker">Logbook Drifters · 010</span><h4>Field commission</h4><p>Survey the island. Can survivors be safely relocated?</p><h5>WNCORE liaison</h5><p>Four technical operators, posted here for months. Field reporting is my job.</p><h5>Reporting rule</h5><p>Facts first. Suspicions separate.</p>':timeline(S)):`<span class="book-kicker">${tab==='Radio'?'Radio log':tab==='Contacts'?'Unverified contacts':'Field records'}</span><h4>${all.length?'Choose an entry':'A blank page'}</h4><p class="book-empty">${all.length?'Select a record from the index to read it here.':tab==='Radio'?'Incoming and outgoing messages will appear here.':tab==='Contacts'?'Personal observations of people I meet. Claims are not proof.':'Observations and discoveries will be written here as you explore.'}</p>`;
      return `<div class="book ${narrow()?'single':'spread'}${reading?' reading':''} ${tab==='Radio'?'paper-radio':'paper-hand'}" role="region" aria-label="Field Logbook">
        <nav class="tabs" aria-label="Logbook sections">${tabs}</nav>
        <section class="pg left" aria-label="Entry index"><div class="list">${heading}${journalIndex}${filter}${report}<div class="entry-index">${index}</div></div>
          <div class="pg-foot"><span class="num">${journal?'Field journal':list.length+' '+(list.length===1?'entry':'entries')}</span><span class="num">${journal||tab==='Contacts'?'':Math.ceil(story.book().used)+' / '+story.book().notePages+' pages'}</span></div></section>
        <section class="pg right" aria-label="Entry reading"><div class="page" tabindex="-1">${detail}</div>
          <div class="pg-foot"><small class="book-more" hidden title="Scroll for more">↓ <span>More</span></small>${narrow()?bookBtn('log-index','‹ Index','pg-nav'):sel?.q?bookBtn('timeline','Discoveries','pg-nav'):''}${prevBtn}<span class="num">${sel?(idx+1)+' / '+list.length:''}</span>${nextBtn}</div></section>
        ${btn('close',touch?'Close':'<kbd>Esc</kbd> Close','x')}</div>`;
    },
    inspect() {
      const presentation=observationPresentation(arg);
      if(presentation==='scene')return renderSceneObservation(arg,{btn,esc});
      const d=arg.def, reward=arg.type==='reward', supply=arg.type==='supply', keepsake=arg.type==='keepsake';
      const label=reward?'Recovered weapon':supply?'Found item':keepsake?'Keepsake':arg.type==='evidence'?'Evidence':'Observation';
      const art=(supply||reward)?itemIcon(arg.id,d,'lg'):keepsake?'<img class="keepsake-image" alt="" src="'+keepsakeArt(arg.shift).c.toDataURL()+'">':'';
      const stow=(supply||reward)&&arg.canTake?.(), eff=supply?effects(d):[];
      return `<main class="inspect-surface ${presentation==='document'?'document-view':'item-view'}" role="dialog" aria-modal="true" aria-labelledby="inspect-title" tabindex="-1"><article class="inspect-detail ${art?'with-art':'read-only'} ${keepsake?'keepsake':''}">
        ${art?'<div class="inspect-art">'+art+'</div>':''}
        <div class="inspect-slip"><div class="inspect-text">
        <small class="specimen-kind">${supply?esc(kindOf(d))+' / 1 item':esc(label)}</small>
        <h4 id="inspect-title">${esc(arg.title)}</h4>
        ${arg.text?'<p class="specimen-note">'+esc(arg.text)+'</p>':''}
        ${eff.length?'<dl class="specimen-data"><dt>One serving</dt><dd>'+eff.join(' · ')+'</dd></dl>':''}
        ${(supply||reward)?'<p class="specimen-stow">'+(stow?(reward?'Equip from the field bag after recovery.':'Stow for later. You will not consume it.'):'No room in the field bag.')+'</p>':''}
        </div></div></article>
        <div class="acts inspect-actions">${supply?(stow?btn('inspect-take','Take into bag','primary'):'<button type="button" disabled>Bag full</button>')+btn('close','Leave it here'):reward&&!stow?'<button type="button" disabled>Bag full</button>'+btn('close','Leave it here'):arg.confirmLabel?btn('inspect-confirm',esc(arg.confirmLabel),'primary')+btn('close','Leave it for now'):btn('close',keepsake?'Put it down':'Continue','primary')}</div></main>`;
    },
    bag() {
      const S = story.S, defOf = i => story.itemDef(i), kinds = kindsPresent(S.bag, defOf);
      const items=groupedBag(S.bag,defOf);
      const cat = kinds.length > 1 && kinds.includes(arg.cat) ? arg.cat : 'All';
      const shown = items.filter(i => cat === 'All' || kindOf(i.def) === cat);
      const sel = shown.find(i => i.id === arg.item) || shown[0], d = sel?.def;
      const gain=d?.use?serving(d,S.vit):null,eff=gain?effects({use:gain}):[];
      const tabs = kinds.length > 1 ? ['All', ...kinds].map(k => btn('cat:' + k, esc(k) + ' <i>' + (k === 'All' ? items.length : items.filter(i => kindOf(i.def) === k).length) + '</i>', k === cat ? 'on' : '')).join('') : '';
      const quickKey=esc(keyLabel(S.settings.keys?.quick||'KeyQ'));
      const cells = shown.map(it => btn('item:' + esc(it.id), itemIcon(it.id, it.def) + `<span class="nm">${esc(it.def.n)}</span>` + (it.qty > 1 ? `<em class="qt">×${it.qty}</em>` : '') + (S.quick === it.id ? '<i class="qk">'+quickKey+'</i>' : ''), 'slot' + (it === sel ? ' on' : '')));
      const confirm = sel && arg.drop === sel.id;
      const consumable=d?.use&&(d.use.food||d.use.water), use=consumable?(eff.length?btn('use:'+esc(sel.id),supplyAction(d)+' one','primary'):'<button type="button" disabled>'+esc(supplyAction(d))+' (not needed)</button>'):'';
      const equipped=activeMeleeWeapon(S),weaponButton=sel?.id===CROWN_SHARD_ID&&ownsCrownShard(S)?btn('equip-weapon:'+ (equipped===CROWN_SHARD_ID?'stow':CROWN_SHARD_ID),equipped===CROWN_SHARD_ID?'Stow weapon':'Equip weapon','primary'):sel?.id==='crowbar'&&ownsCrownShard(S)&&equipped!=='crowbar'?btn('equip-weapon:crowbar','Equip crowbar','primary'):'';
      const acts = !d ? '' : confirm ? `<div class="discard-warning">Leave one here permanently? It cannot be recovered from this bag.</div>`+btn('drop:'+esc(sel.id),'Leave one behind','warn')+btn('cancel-drop','Keep it') : weaponButton + use + (consumable?btn('quick:' + esc(sel.id), S.quick === sel.id ? 'Clear quick slot' : 'Assign to '+quickKey):'') + (d.locked ? '' : btn('drop:' + esc(sel.id), 'Leave behind'));
      const detail = sel?.id === 'fieldkit' ? `<article class="det field-kit">
        <img src="${new URL('../../../assets/game/props/fieldkit_open.png', import.meta.url).href}" alt="Open field kit">
        <div><h4>${esc(d.n)}</h4><p>${esc(d.d)}</p>
        <p class="dim">Rations ×${S.bag.reduce((n,it) => n + (kindOf(defOf(it)) === 'Food' ? it.qty : 0), 0)} · Drinks ×${S.bag.reduce((n,it) => n + (kindOf(defOf(it)) === 'Drink' ? it.qty : 0), 0)}</p>
        ${unlocks(S).log ? btn('open:log', 'Open logbook') : ''}</div></article>` : d ? `<article class="det"><div class="big">${itemIcon(sel.id, d, 'lg')}</div><div><small>${esc(kindOf(d))} · ${sel.qty} carried${equipped===sel.id?' · Equipped':''}</small><h4>${esc(d.n)}</h4>${d.d ? '<p>' + esc(d.d) + '</p>' : ''}<dl><dt>Bag space</dt><dd>${sel.slots} stack${sel.slots===1?'':'s'}</dd>${consumable?'<dt>Useful now</dt><dd>'+(eff.length?eff.join(' · '):'No recovery needed')+'</dd>':''}</dl>${d.locked ? '<p><i>'+ (sel.id===CROWN_SHARD_ID?'Unique equipment. It stays with me.':'Issue equipment. It stays with me.')+'</i></p>' : ''}<div class="acts">${acts}</div></div></article>` : '';
      const bars = v => '▮'.repeat(Math.ceil(Math.max(0, Math.min(1, v)) * 5)) + '▯'.repeat(5 - Math.ceil(Math.max(0, Math.min(1, v)) * 5));
      const cond = S.vit.cold ? ' &nbsp; Cold (rest indoors)' : (S.vit.wetness ?? 0) >= HUD_WET_SHOW ? ' &nbsp; Wet' : '';
      return frame('FIELD BAG · ' + S.bag.length + '/' + BAG_SLOTS+' stacks', tabs, `<p class="bag-vitals">Food ${bars(S.vit.food)} &nbsp; Water ${bars(S.vit.water)} &nbsp; Warmth ${bars(S.vit.warmth ?? 1)}${cond}</p>${S.bag.length ? '' : '<p class="dim">The bag is empty.</p>'}<div class="slots">${cells.join('')}</div>${detail}`);
    },
    terminal() {
      const S = story.S, st = S.flags.stationReport;
      const waiting = S.msgs.filter(m => m.dir === 'in' && m.replies && !m.answered);
      const assignment = S.flags.chapterOne && waiting.find(m => m.id === 'hq_missing' || m.id === 'erina');
      const open = assignment || waiting[0];
      const q = S.msgs.filter(m => m.dir === 'out' && ['Draft', 'Queued', 'Failed'].includes(m.state));
      let body = '';
      if (!st && !('OP-01' in S.done)) body = '<p>Relay link up.<br>Search the station before reporting.</p>';
      else if (!st) {
        const packet=stationHandoverPacket(S,arg.shiftFind);
        const optional=packet.options.length?`<fieldset><legend>Optional observation to disclose</legend>${btn('station-detail:none','Do not include',packet.optional?'':'on')}${packet.options.map(k=>btn('station-detail:'+k,esc(morning[k].title),packet.optional===k?'on':'')).join('')}</fieldset>`:'';
        body=`<article><h4>Station status report</h4><p>${esc(packet.observation)}</p>${S.msgs.some(m=>m.type==='station')?'<p><i>Sending…</i></p>':optional+btn('station','▶ Transmit to WNCORE')}</article>`;
      }
      else if (assignment?.id === 'hq_missing') body = '<p>Control room · WNCORE HQ is on the line.</p>';
      else if (open) body = `<article><small>${esc(open.from)}</small><h4>${esc(open.title)}</h4><p>${esc(open.body)}</p>${open.replies.map(r => btn('reply:' + open.id + ':' + r[0], '▶ ' + esc(r[1]), 'row')).join('')}</article>`;
      else if (!q.length) body = '<p>No traffic waiting.</p>';
      body += q.map(m => `<article><small>${m.state}</small><h4>${esc(m.title)}</h4>${btn('send:' + m.id, '▶ Transmit')}</article>`).join('');
      body += S.msgs.filter(m => m.dir === 'in').reverse().map(m => btn('radio:' + m.id, '◉ ' + (m.read ? 'Replay' : 'Receive') + ': ' + esc(m.title), 'row')).join('');
      const sawHusk = S.husk?.last || S.notes.some(n => /^husk-/.test(n.id));
      const bar = ('OP-09' in S.done ? btn('open:report', 'New report') : '') + (sawHusk ? btn('open:husk', 'Husk report') : '') + (unlocks(S).log ? btn('tabopen:Radio', 'Messages') : '') + btn('open:menu', 'Save');
      return frame('WNCORE TERMINAL', null, body + `<div class="acts">${bar}</div>`);
    },
    report() {
      const S = story.S, opts = (a, sel) => a.map(x => `<option${x === sel ? ' selected' : ''}>${x}</option>`).join('');
      const places=Object.entries(PLACES).filter(([id])=>story.placeState(id)!=='unknown');
      // Keep optional witnessed terrain reportable without drawing it on the old sheet.
      const extra=[...new Set(S.notes.filter(n=>readableEvidence(S,n)).map(n=>n.location).filter(id=>id&&!PLACES[id]))];
      for(const id of extra)places.push([id,{n:id}]);
      const at=arg.attach?S.notes.find(n=>n.id===arg.attach)?.location:S.flags.chapterOne?game.where?.()?.location:'city';
      const selected=places.some(([id])=>id===at)?at:'';
      return frame('FIELD REPORT', null,
        `<p class="dim">${arg.connected ? 'Relay connected.' : 'No relay out here. It will wait in the queue.'}</p><form onsubmit="return false"><label>Where<select id="r-loc"><option value="">Unknown</option>${places.map(([id,p])=>`<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(p.n)}</option>`).join('')}</select></label><label>What I observed<select id="r-obs"><option>It is physically there. I saw it myself.</option><option>I saw something I cannot identify.</option><option>A route or hazard differs from the record.</option><option>I need to correct an earlier report.</option></select></label><fieldset><legend>Attach records</legend>${S.notes.filter(n => n.cat !== 'Transmissions' && readableEvidence(S,n)).map(n => `<label class="check"><input type="checkbox" name="att" value="${esc(n.id)}" ${(arg.attach?n.id===arg.attach:selected==='city'?n.location==='city':selected==='overlook'?n.id==='sighting':false) ? 'checked' : ''}> ${esc(n.title)}</label>`).join('') || '<i>No records.</i>'}</fieldset><details><summary>More details</summary><label>Title<input class="txt" id="r-title" maxlength="80" value="Field report"></label><label>Type<select id="r-type">${opts(TYPES)}</select></label><label>How sure<select id="r-status">${opts(STATUS, 'observed')}</select></label><label>Request<select id="r-req"><option value="">None</option><option>Please compare with network records.</option><option>Please advise.</option></select></label></details><div class="acts">${btn('file:send', arg.connected ? '▶ Transmit' : '▶ Queue')}${btn('file:draft', 'Save draft')}</div></form>`);
    },
    // Husk report (spec 4.3): the same form pattern as the field report above, with structured choices only
    husk() {
      const S = story.S, w = game.where?.() || {}, opts = (a, sel) => a.map(x => `<option${x === sel ? ' selected' : ''}>${x}</option>`).join('');
      const places = Object.entries(PLACES).filter(([id]) => story.placeState(id) !== 'unknown');
      const pick = k => `<label>${HUSK_FIELDS[k][0]}<select id="hk-${k}">${HUSK_FIELDS[k][1].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
      return frame('HUSK REPORT', null,
        `<p class="dim">${arg.connected ? 'Relay connected.' : 'No relay out here. It will wait in the queue.'}</p><form onsubmit="return false">${pick('count')}<label>Where<select id="hk-where"><option value="">Unknown</option>${places.map(([id, p]) => `<option value="${id}" ${id === w.location ? 'selected' : ''}>${p.n}</option>`).join('')}</select></label>${pick('did')}${pick('sense')}${pick('away')}<label>How sure<select id="hk-status">${opts(STATUS, 'observed')}</select></label><div class="acts">${btn('husk:send', arg.connected ? '▶ Transmit' : '▶ Queue')}${btn('husk:draft', 'Save draft')}</div></form>`);
    },
    forum() { return forumView(arg, story.S.read, story.S); },
    map() {
      const layer = (k, label) => btn('layer:' + k, label, 'm-btn' + (game.map.layers[k] ? ' on' : ''));
      const state = id => game.map.model?.st?.[id] || ({reported:'R',scouted:'S',visited:'V',verified:'X'})[story.placeState(id)];
      const known = id => !!state(id);
      const jumps = [['station', 'Station'], ['meadow', 'Meadow'], ['silvan', 'Silvan'], ['overlook', 'Overlook'], ['city', ['V','X'].includes(state('city')) ? 'City' : '???'],['wetroad','Rain Road'],['embankment','Embankment'],['base','Base'],['deepwood','Deepwood']]
        .filter(([id]) => id === 'station' || known(id))
        .map(([id, label]) => btn('mfocus:' + id, label, 'm-jump')).join('');
      return `<header><b>${icon("map")} FIELD CHART <small>Station sheet · 010 notes</small></b><span class="m-grp">${layer('old', 'Sheet')}${layer('field', 'Field notes')}</span><span class="m-grp">${btn('zoom:1.25', '+', 'm-btn')}${btn('zoom:0.8', '−', 'm-btn')}${btn('reset', 'Reset', 'm-btn')}${btn('me', 'Locate', 'm-btn')}</span><span class="m-focus">${jumps}</span><span id="chart-wx"></span>${btn('close', '×', 'x m-close')}</header><div id="map-legend" aria-label="Chart legend"><span><i class="lg-me">▲</i>You</span><span><i class="lg-pin">◆</i>Pin</span><span><i class="lg-track">□</i>Tracked</span><span><i class="lg-x">✓</i>Verified</span><span><i class="lg-v">●</i>Visited</span><span><i class="lg-s">◌</i>Scouted</span><span><i class="lg-r">?</i>Reported</span></div><aside id="map-info" class="${arg.mapTutorial?"":"collapsed"}"><button type="button" class="m-info-toggle" data-a="minfo" aria-expanded="${!!arg.mapTutorial}"><span>Chart guide</span><i>${arg.mapTutorial?"▾":"▴"}</i></button><div class="m-info-body">${MAP_HELP}</div></aside>`;
    },
    scattered() { return renderScatteredPages(game.archiveView?.(),arg)||frame('FIELD ARCHIVE',null,'<p>Unavailable in this session.</p>'); },
    menu() {
      const t = story.S.settings, tab = MENU_TABS.includes(arg.tab) ? arg.tab : 'Saves';
      const tabs = MENU_TABS.map(n => btn('mtab:' + n, icon(MENU_ICON[n]) + n, n === tab ? 'on' : '')).join('');
      if (arg.exit) {
        const quit = arg.exit === 'quit', status = game.leaveStatus();
        const verb = quit ? 'quit' : 'return to title';
        const body = `<article><h4>${quit ? 'Quit game?' : 'Return to title?'}</h4><p>Leaving without saving may lose progress since the last checkpoint. Your manual save slots will be kept.</p>${status.hasCheckpoint ? '' : '<p class="dim">No saved checkpoint is available for Continue.</p>'}${status.canSave ? '' : `<p class="dim">${esc(status.reason)}</p>`}${quit ? '<p class="dim">If the browser blocks closing the tab, you will return to the title screen and can close it yourself.</p>' : ''}${arg.exitError ? `<p role="alert">${esc(arg.exitError)}</p>` : ''}</article><div class="acts col">${btn('leave-cancel', 'Cancel')}${status.canSave ? btn('leave-confirm:save', 'Save &amp; ' + verb) : ''}${btn('leave-confirm:discard', (quit ? 'Quit' : 'Return to title') + ' without saving', 'warn')}</div>`;
        return frame('LEAVE SESSION', null, body, 'menu');
      }
      let body;
      if (tab === 'Audio') body = renderAudioSection(t);
      else if (tab === 'Display') body = renderDisplaySection(t, { confirmReset: !!arg.rs,devTools:game.developerStatus?.() });
      else if (tab === 'Controls') {
        // Keyboard users can read the very same status in the accessible
        // menu, without relying on pointing at the receiver during play.
        const v=story.S.vit,ex=v?exposureHudState(v):null,signal=game.signal?.();
        const hr=ENV?.time?.hour??12;
        const hh=String(Math.floor(((hr%24)+24)%24)).padStart(2,'0');
        const mm=String(Math.floor((hr-Math.floor(hr))*60)).padStart(2,'0');
        const condition=ENV?.interior?.id?'indoors':(ENV?.wx?.name||'clear');
        const status=[hh+':'+mm+' · '+condition,...fieldReserves(v,true).map(r=>`${r.key==='food'?'Food':'Water'} ${r.percent}%`)];
        if(ex?.wet)status.push(ex.wet>1?'Wet':'Damp');
        if(ex?.chilled)status.push(ex.chilled>1?'Freezing':'Chilled');
        if(ex?.cold)status.push('Cold — rest indoors');
        if(signal)status.push(`Radio signal ${signal.bars}/5 (${signal.label.toLowerCase()})`);
        body=btn('open:manual','Illustrated field guide','manual-link')+renderControlsSection(t,{touch,unlocked:game.unlocked(),listening:arg.listening,rebindMsg:arg.rebindMsg||'',fieldStatus:status.join(' · ')});
      }
      else {
        const row = s => { if (!s.state && !s.corrupt && !SLOTS.includes(s.key)) return ''; const st = s.state, label = checkpointName(s.key), summary=st?checkpointSummary(st):null;
          const info = summary ? `${esc(summary.location)}<br>${esc(summary.objective)}<br>${esc(summary.time)} · ${esc(summary.stamp)}` : s.corrupt ? 'Damaged. Use another save.' : 'Empty';
          return `<article><h4>${label}</h4><p>${info}</p>${SLOTS.includes(s.key) ? (arg.atStation&&!game.inDeveloperSandbox?.() ? btn('save:' + s.key, 'Save here') : '') : ''}${st ? btn('load:' + s.key, 'Load checkpoint') : ''}</article>`; };
        body = (arg.atStation ? '' : '<p>Manual saves are made at the relay station terminal. Autosave runs after discoveries and area changes.</p>') +
          '<p class="dim">Loading rebuilds the world from a checkpoint. Confirm the selected checkpoint on the title screen.</p>'+saves.list().map(row).join('') +
          (game.inDeveloperSandbox?.()?'<p class="dim">Developer sandbox: save, export, import and restart are disabled. End test sandbox or return to title.</p>':`<div class="acts">${btn('export', 'Export save (JSON)')}${btn('import', 'Import save (JSON)')}${btn('new', arg.confirm ? 'Press again: start over' : 'Start a new game', arg.confirm ? 'warn' : '')}</div>`);
      }
      const session = `<article><h4>Session</h4><div class="acts">${btn('close', 'Resume')}${game.archiveView?.().unlocked?btn('open:scattered','Scattered Pages'):''}${btn('leave:title', 'Return to title')}${btn('leave:quit', 'Quit game')}</div></article>`;
      return frame('SAVE AND SETTINGS', tabs, session + body, 'menu');
    },
  };

  const narrow = () => innerWidth < 850 || innerHeight < 520;
  const books = {};
  let flipTimer = null, pendingFlip = 0;
  function stopFlip() {
    if (flipTimer) { clearInterval(flipTimer); flipTimer = null; }
    root.querySelector('.flip-leaf')?.remove();
  }
  function playFlip(dir) {
    stopFlip();
    if (!dir || screen !== 'log') return;
    game.sfx?.('page', 0.45);
    const reduced = document.body.classList.contains('calm-ui') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced) return;
    const b = root.querySelector('.book'); if (!b) return;
    const leaf = document.createElement('div');
    leaf.className = 'flip-leaf' + (dir < 0 ? ' rev' : '');
    if (b.classList.contains('spread')) {
      leaf.style.backgroundImage = `url("${PAGE_FLIP_IMG}")`;
      let f = dir > 0 ? 0 : 5;
      const step = dir > 0 ? 1 : -1;
      const show = i => { leaf.style.backgroundPosition = `${-i * 900}px 0`; };
      show(f);
      b.append(leaf);
      flipTimer = setInterval(() => {
        f += step;
        if (f < 0 || f > 5) { stopFlip(); return; }
        show(f);
      }, 42);
    } else {
      leaf.classList.add('single-sweep');
      b.append(leaf);
      flipTimer = setTimeout(() => stopFlip(), 210);
    }
  }
  // the book is laid out at a fixed size and scaled to the window, so it never gets clipped
  function fit() {
    const b = root.querySelector('.book'); if (!b) return;
    b.style.setProperty('--s', narrow()?1:Math.min(1.2,(innerWidth-8)/980,(innerHeight-8)/640));
    b._checkMore?.();
  }
  function bind() { // attach the rendered field journal cover behind the pages and paste the picture into the entry
    const b = root.querySelector('.book'), mode = b.classList.contains('spread') ? 'spread' : 'single';
    books[mode] ||= createBookCover(mode);
    b.prepend(books[mode]);
    const f = b.querySelector('figure');
    if (f && arg.pic) { f.append(arg.pic.el); const c = document.createElement('figcaption'); c.textContent = arg.pic.caption; f.append(c); } else f?.remove();
    const rd=b.querySelector('.pg.right .page'),more=b.querySelector('.book-more');
    const checkMore=()=>{if(!rd||!more)return;more.hidden=!(rd.clientHeight>0&&rd.scrollHeight-rd.scrollTop-rd.clientHeight>5);};
    b._checkMore=checkMore;rd?.addEventListener('scroll',checkMore,{passive:true});rd?.querySelector('img')?.addEventListener('load',checkMore,{once:true});requestAnimationFrame(checkMore);document.fonts?.ready.then(checkMore);
    fit();
    if (pendingFlip) { const d = pendingFlip; pendingFlip = 0; playFlip(d); }
  }
  addEventListener('resize', () => { const b = root.querySelector('.book'); if (!b) return; if (b.classList.contains('single') !== narrow()) draw(); else fit(); });
  function draw() {
    if (!screen) return;
    if(screen==='receiver'){
      receiver?.dispose();
      receiver=createReceiverPanel(root,{state:receiverState,waitForPose:!!arg.waitForPose,onClose:close,onLog:unlocks(story.S).log||unlocks(story.S).assignments?()=>{close();open('log');}:undefined,onBag:unlocks(story.S).bag?()=>{close();open('bag');}:undefined,onMap:unlocks(story.S).map?()=>{close();open('map');}:undefined,onSettings:()=>{close();open('menu');},reduced:()=>!!story.S.settings.calm||story.S.settings.fxSway===false||matchMedia('(prefers-reduced-motion: reduce)').matches,allowRain:()=>story.S.settings.fxRain!==false&&story.S.settings.qWeather>0,allowGlitch:()=>story.S.settings.fxGlitch!==false});
      receiver.update(receiverReadings(ENV,game.signal?.(),story.S.vit,receiverGuide,receiverSample),performance.now());
      return;
    }
    stopFlip();
    const oldItemFocus=['inspect','bag','thinkthunk'].includes(screen)&&root.contains(document.activeElement)?document.activeElement.dataset.a:null;
    const oldChartFocus=screen==='map'&&root.contains(document.activeElement)?document.activeElement.dataset.a:null;
    const oldInspectSurfaceFocus=screen==='inspect'&&document.activeElement===root.querySelector('.inspect-surface');
    const previousTab = root.querySelector('.book .tabs .on')?.dataset.a;
    const oldIndex=root.querySelector('.book .list');if(screen==='log'&&previousTab==='tab:'+arg.tab&&oldIndex?.getClientRects().length)arg.logScroll=oldIndex.scrollTop;
    const menuActive=screen==='menu'&&root.contains(document.activeElement)?document.activeElement:null;
    const menuKey=menuActive&&(menuActive.dataset.setAct?['setAct',menuActive.dataset.setAct]:menuActive.dataset.setRange?['setRange',menuActive.dataset.setRange]:menuActive.dataset.a?['a',menuActive.dataset.a]:null);
    const active = document.activeElement, bookAction = screen==='log'&&root.contains(active)?active?.dataset?.a:null;
    const filterFocused=screen==='log'&&root.contains(active)&&active?.matches?.('[data-log-filter]');
    const keep = ['main', '.list', '.page', ...(screen==='inspect'?['.inspect-detail']:[])].map(q => [q, root.querySelector(q)?.scrollTop || 0]), was = root.querySelector('.book .page h4')?.textContent;
    const archiveScroll=screen==='scattered'?root.querySelector('.scatter-scroll'):null,archiveX=archiveScroll?.scrollLeft||0,archiveY=archiveScroll?.scrollTop||0;
    root.toggleAttribute('aria-modal',screen==='manual');
    if(screen==='manual'){root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','field-manual-title');}
    else{root.removeAttribute('role');root.removeAttribute('aria-labelledby');}
    root.innerHTML = SCREENS[screen](); root.className = 's-' + screen + (screen==='decide'&&arg.mode==='figure'?' s-figure-decision':'');
    if(screen==='scattered')root.querySelector('.scatter-scroll')?.scrollTo(archiveX,archiveY);
    if (screen === 'log') bind();
    if (screen === 'map') {
      root.prepend(game.map.el);
      if(oldChartFocus)[...root.querySelectorAll('button[data-a]')].find(b=>b.dataset.a===oldChartFocus)?.focus({preventScroll:true});
    }
    if(screen==='log'){
      const singleReading=root.querySelector('.book.single.reading');
      let target=filterFocused?root.querySelector('[data-log-filter]'):bookAction?[...root.querySelectorAll('.book [data-a]')].find(x=>x.dataset.a===bookAction&&x.getClientRects().length):null;
      if(!target)target=singleReading?root.querySelector('.book .page'):root.querySelector('.book .tabs .on');
      target?.focus({preventScroll:true});
    }
    if(oldItemFocus){
      const buttons=[...root.querySelectorAll('button:not(:disabled)')];
      const target=buttons.find(b=>b.dataset.a===oldItemFocus);
      (target||buttons[0])?.focus({preventScroll:screen==='inspect'||screen==='thinkthunk'});
    }
    for (const [q, top] of keep) { const e = root.querySelector(q); if (q === '.list' && previousTab !== 'tab:' + arg.tab) continue; if (e && (q !== '.page' || e.querySelector('h4')?.textContent === was)) e.scrollTop = top; }
    if(screen==='menu'){
      const controls=[...root.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),summary')].filter(e=>e.getClientRects().length);
      const target=menuKey&&controls.find(e=>e.dataset[menuKey[0]]===menuKey[1]);
      (target||root.querySelector('nav.tabs .on')||controls[0])?.focus({preventScroll:true});
    }
    if(oldInspectSurfaceFocus)root.querySelector('.inspect-surface')?.focus({preventScroll:true});
    if(screen==='log'&&root.querySelector('.book .list')?.getClientRects().length&&Number.isFinite(arg.logScroll))root.querySelector('.book .list').scrollTop=arg.logScroll;
  }
  function open(name, a = {}) {
    if(name==='scattered'&&!game.archiveView?.().unlocked)return;
    if (!game.canOpen() || (NEEDS[name] && !unlocks(story.S)[NEEDS[name]] && !(name==='log'&&unlocks(story.S).assignments))) return;
    if(screen==='receiver')close();
    game.cancelCrouchDodge?.();
    if(name==='receiver'){
      if(!receiverEligible)return;
      seenHelp('status');
      toggleWeather.setAttribute('aria-expanded','true');
      const detail={open:true,animated:false};
      document.dispatchEvent(new CustomEvent('cygnus:receiver-check',{detail}));
      a={...a,waitForPose:detail.animated};
    }
    if(name==='manual'){
      manualReturn=screen==='menu'?{screen:'menu',arg:{...arg}}:{element:document.activeElement};
      manualLesson=currentHelp;
      if(currentHelp)seenHelp(currentHelp);
      fieldHelp.hidden=true;currentHelp=null;
    }
    if(name==='bag')seenHelp('bag');
    if(name==='map')seenHelp('chart');
    closeDock();
    screen = name; arg = a; document.body.classList.toggle('on-chart', name === 'map'); document.body.classList.toggle('on-book', name === 'log'); document.body.classList.add('on-screen');
    document.body.classList.toggle('on-thinkthunk',name==='thinkthunk');
    document.body.classList.toggle('on-thinkthunk-calm',name==='thinkthunk'&&(story.S.settings.calm||story.S.settings.fxGlitch===false||story.S.settings.fxSway===false));
    if (name === 'report' || name === 'terminal' || name === 'husk') arg.connected = game.connected();
    if (name === 'terminal') story.terminalVisit();   // held messages and new forum threads arrive once the terminal is used
    if (name === 'menu') arg.atStation = game.connected();
    if (name === 'map') {
      arg.mapTutorial=!story.S.flags.chartHelpSeen;
      if(arg.mapTutorial){story.flag('chartHelpSeen');game.mark();}
      game.openMap();
    }
    if (name === 'log') {
      arg.logTutorial=!story.S.flags.assignmentHelpSeen;
      if(arg.logTutorial){story.flag('assignmentHelpSeen');game.mark();}
    }
    if (name === 'log') { if(unlocks(story.S).log)game.logOpened();else if(!story.S.flags.assignmentBriefOpened){story.flag('assignmentBriefOpened');game.mark();} game.sfx?.('page', 0.35); }
    draw();
    if(name==='manual'){
      const aliases={'status':'receiver','assignment-menu':'book','log-menu':'book','compass':'marker'};
      const id=aliases[manualLesson]||manualLesson;
      if(id)root.querySelector('#manual-'+id)?.scrollIntoView({block:'start'});
      root.querySelector('[data-a=close]')?.focus({preventScroll:true});
      manualLesson=null;
    }
    if(name==='inspect'){
      const surface=root.querySelector('.inspect-surface');
      const reading=surface?.querySelector('.inspect-detail');
      if(reading)reading.scrollTop=0;
      // Actions stay visible; the initial focus reaches the dialog itself for
      // long copy so a screen reader can announce the heading before action.
      const first=reading&&reading.scrollHeight>reading.clientHeight+1?surface:root.querySelector('[data-a=close]');
      first?.focus({preventScroll:true});
    }else if(name==='map')root.querySelector('header button:not(:disabled)')?.focus({preventScroll:true});
    else if(name==='thinkthunk')root.querySelector('.tt-stage')?.focus({preventScroll:true});
    else if(name==='bag'||name==='scattered')root.querySelector('[data-a=close]')?.focus();
    if(name==='inspect'&&a.type==='keepsake'){
      const art=keepsakeArt(a.shift);
      art.ready.then(()=>{if(screen===name&&arg===a){const img=root.querySelector('.keepsake-image');if(img)img.src=art.c.toDataURL();}});
    }
  }
  function close() {
    if(screen==='manual'){
      root.removeAttribute('role');root.removeAttribute('aria-modal');root.removeAttribute('aria-labelledby');
      const prev=manualReturn;manualReturn=null;manualLesson=null;
      if(prev?.screen==='menu'){screen=null;return open('menu',prev.arg);}
      const el=prev?.element;
      requestAnimationFrame(()=>{(el?.getClientRects().length?el:dockToggle)?.focus({preventScroll:true});});
    }
    const wasReceiver=screen==='receiver';if(wasReceiver){receiver?.dispose();receiver=null;toggleWeather.setAttribute('aria-expanded','false');}if(screen==='decide'&&arg.mode==='figure')arg.onDefer?.();stopFlip(); document.body.classList.remove('on-chart', 'on-book', 'on-screen','on-thinkthunk','on-thinkthunk-calm'); screen = null; root.className = 'hide'; root.innerHTML = '';if(wasReceiver){document.dispatchEvent(new CustomEvent('cygnus:receiver-check',{detail:{open:false}}));toggleWeather.focus({preventScroll:true});} }

  function act(a) {
    const [k, v, w] = a.split(':'), S = story.S;
    const find = id => S.notes.find(n => n.id === id);
    if(k.startsWith('archive-')){
      if(screen!=='scattered'||!game.archiveView?.().unlocked)return;
      if(k==='archive-route'){arg.route=v;arg.page=null;}
      else if(k==='archive-page')arg.page=v;
      else if(k==='archive-page-close')arg.page=null;
      else if(k==='archive-fit')arg.fit=!arg.fit;
      else return;
      draw();if(arg.page)root.querySelector('.scatter-detail-close')?.focus({preventScroll:true});return;
    }
    if(k==='close'&&screen==='thinkthunk'&&arg.returnLog)return open('log',arg.returnLog);
    if(k==='figure-choice'&&screen==='decide'&&arg.mode==='figure'){
      if(arg.onChoose?.(v))close();return;
    }
    if (k === 'close') return close();
    if(k==='assignment'&&screen==='log'){
      if(game.trackAssignment?.(v))draw();return;
    }
    if((k==='contact-review'||k==='contact-all')&&screen==='log'){
      const id=a.slice(k.length+1);
      if(!game.openContactReview(id,k==='contact-all',{...arg}))notify('I need a safe shelter to collect my thoughts.');
      return;
    }
    if(k==='think-review'&&screen==='log'){
      const review=thoughtReview(S,v);
      if(review)return open('thinkthunk',{...review,returnLog:{...arg}});
      return;
    }
    if(k.startsWith('think-')){
      if(screen!=='thinkthunk'||arg.reviewOnly)return;
      const a=arg,view={phase:a.phase,activeThought:a.activeThought,selected:a.selected,included:a.included||[]};
      if(a.privateReview&&!game.canReviewContact()){close();return;}
      if(k==='think-all'&&a.privateReview){const scene=a.onReviewAll?.();if(scene){a.scene=scene;draw();}return;}
      if(k==='think-next'&&a.phase==='reflect') view.phase='conclude';
      else if(k==='think-back'&&a.phase==='conclude')view.phase='reflect';
      else if(k==='think-back'&&a.phase==='preview')view.phase='conclude';
      else if(k==='think-thought'&&a.phase==='reflect'&&a.scene.thoughts.some(t=>t.id===v))view.activeThought=v;
      else if(k==='think-choose'&&a.phase==='conclude'&&a.scene.conclusions.some(c=>c.id===v))view.selected=v;
      else if(k==='think-preview'&&a.phase==='conclude'&&a.packetDraft&&a.scene.conclusions.some(c=>c.id===a.selected))view.phase='preview';
      else if(k==='think-include'&&a.phase==='preview'&&a.packetDraft&&a.packetDraft.options.some(o=>o.id===v))view.included=view.included.includes(v)?view.included.filter(id=>id!==v):[...view.included,v];
      else if(k==='think-submit'&&a.phase===(a.packetDraft?'preview':'conclude')&&a.scene.conclusions.some(c=>c.id===a.selected)){
        if(a.onConfirm?.(a.privateReview?{...view,scene:a.scene}:undefined)){if(a.privateReview&&a.returnLog)open('log',a.returnLog);else close();}return;
      }else return;
      if(a.onChange?.(view)){
        const phaseChanged=view.phase!==a.phase;Object.assign(a,view);draw();
        if(phaseChanged){const stage=root.querySelector('.tt-stage');if(stage){stage.scrollTop=0;stage.focus({preventScroll:true});}}
      }
      return;
    }
    if(k==='inspect-take'&&screen==='inspect'&&arg.type==='supply'){
      if(arg.canTake?.()&&arg.onTake?.())return close();
      draw();root.querySelector('[data-a=close]')?.focus({preventScroll:true});return;
    }
    if(k==='inspect-confirm'&&screen==='inspect'&&typeof arg.onConfirm==='function'){
      const confirm=arg.onConfirm;
      close();
      confirm();
      return;
    }
    if (k === 'note') return game.noteKey();
    if (k === 'pick') { const o = arg.opts?.[+v]; const n = o?.write && story.record(o.write); return n ? open('decide', { id: n.id }) : close(); }
    if (k === 'dec') { // dec:<send|private|later>:<note id>; ids may hold ':' so the id is cut from the whole string
      const id = a.slice(4 + v.length + 1), d = v === 'send' ? 'sent' : v;
      const res = story.decide(id, d, { connected: game.connected(), day: game.isDay() });
      if (!res) { notify('Already decided.'); return screen === 'decide' ? close() : draw(); }
      if (res.draft && game.connected() && game.transmission(res.draft.id)) return;
      notify(res.draft ? (game.connected() ? 'Sent.' : 'No relay out here. It is in the queue, and goes out at the terminal.') : d === 'private' ? 'Kept private.' : 'It waits in the logbook.');
      return screen === 'decide' ? close() : draw();
    }
    if (k === 'open') return screen === v ? close() : open(v);
    if (k === 'sneak') return game.dodgeTap();
    if (k === 'scout') return game.scout();
    if (k === 'attach') return open('report', { attach: a.slice(7) });
    if(k==='timeline'){arg.sel=null;arg.theory=false;arg.memo=null;arg.logRead=true;pendingFlip=-1;return draw();}
    if(k==='log-index'){const last=arg.sel;arg.sel=null;arg.theory=false;arg.memo=null;arg.logRead=false;pendingFlip=-1;draw();[...root.querySelectorAll('.book .index-entry')].find(x=>x.dataset.a==='sel:'+last)?.focus({preventScroll:true});return;}
    if (k === 'tab') {
      if (v === arg.tab) return;
      const oldI = SECTIONS.indexOf(arg.tab), newI = SECTIONS.indexOf(v);
      pendingFlip = (oldI >= 0 && newI < oldI) ? -1 : 1;
      arg.tab=v;arg.sel=null;arg.theory=false;arg.memo=null;arg.logRead=false;arg.logFilter='@all';arg.logScroll=0;
    }
    else if (k === 'sel') {
      const nextKey = a.slice(4);
      if (nextKey === arg.sel) return;
      const list = arg.tab ? currentLogList() : [];
      const oldI = list.findIndex(e => e.key === arg.sel), newI = list.findIndex(e => e.key === nextKey);
      if(newI<0)return;
      pendingFlip = (oldI >= 0 && newI >= 0 && newI < oldI) ? -1 : 1;
      arg.sel=nextKey;arg.theory=false;arg.memo=null;arg.logRead=true;
    }
    else if (k === 'pg') {
      const list = arg.tab ? currentLogList() : [];
      const cur = list.findIndex(e => e.key === arg.sel);
      const step = v === 'prev' ? -1 : 1, ni = cur<0?(step>0?0:list.length-1):cur+step;
      if(ni<0||ni>=list.length)return;
      pendingFlip = step;
      arg.sel=list[ni].key;arg.theory=false;arg.memo=null;arg.logRead=true;
    }
    else if (k === 'theory') arg.theory = true;
    else if (k === 'theory-cancel') arg.theory = false;
    else if (k === 'tabopen') return open('log', { tab: v });
    else if(k==='pin'){const n=find(a.slice(4));if(n){n.pinned=!n.pinned;game.mark();}}
    else if(k==='memo'){const n=find(a.slice(5));if(n){arg.memo=n.id;draw();root.querySelector('#book-memo')?.focus();}return;}
    else if(k==='memo-save'){const n=find(a.slice(10)),field=root.querySelector('#book-memo');if(n&&field){n.memo=field.value.slice(0,240);game.mark();}arg.memo=null;}
    else if(k==='memo-cancel')arg.memo=null;
    else if (k === 'hyp') { const cites = [...root.querySelectorAll(`[data-cite="${v}"]:checked`)].map(i => i.value); if (!story.hypothesis(v, root.querySelector('#hy-' + v).value, cites)) return notify('A theory needs words and at least one record.'); arg.theory = false; game.mark(); }
    else if (k === 'item') { arg.item = v; arg.drop = null; }
    else if (k === 'cat') { arg.cat = v; arg.drop = null; }
    else if (k === 'mtab') { if(arg.tab!==v){const main=root.querySelector('main');if(main)main.scrollTop=0;}arg.tab = v; arg.confirm = arg.rs = false; arg.listening = null; arg.rebindMsg = ''; }
    else if (k === 'leave' && ['title','quit'].includes(v)) { arg.exit = v; arg.exitError = ''; arg.listening = null; draw(); root.querySelector('[data-a="leave-cancel"]')?.focus(); return; }
    else if (k === 'leave-cancel') { const mode = arg.exit; arg.exit = null; arg.exitError = ''; draw(); root.querySelector(`[data-a="leave:${mode}"]`)?.focus(); return; }
    else if (k === 'leave-confirm' && arg.exit && ['save','discard'].includes(v)) { const res = game.leaveSession(arg.exit, v === 'save'); if (!res.ok) { arg.exitError = res.error; draw(); root.querySelector('[data-a="leave-cancel"]')?.focus(); } else for (const b of root.querySelectorAll('button')) b.disabled = true; return; }
    else if (k === 'export') {
      const status=game.checkpointStatus({exporting:true});if(!status.canSave)return notify(status.reason);
      try {
        const blob = new Blob([exportSaveData(game.snapshot())], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'a-different-sky-save.json';
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        notify('Save exported.');
      } catch { notify('Could not export save.'); }
      return;
    }
    else if (k === 'import') {
      if(game.inDeveloperSandbox?.())return notify('Leave developer mode before importing a save.');
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => {
        const f = inp.files?.[0]; if (!f) return;
        f.text().then(txt => {
          const res = parseSaveImport(txt);
          if (!res.ok) return notify(res.error);
          if(game.inDeveloperSandbox?.())return notify('Leave developer mode before importing a save.');
          if (!saves.write('auto', res.state)) return notify('Could not store imported save.');
          notify('Save imported. Reloading…'); game.load('auto');
        }, () => notify('Could not read that file.'));
      };
      inp.click(); return;
    }
    else if(k==='equip-weapon'){game.equipWeapon?.(v==='stow'?null:v);}
    else if (k === 'use') { if(game.use(v)) return close(); }
    else if (k === 'quick') { const it=S.bag.find(i=>i.id===v); if(it&&story.itemDef(it).use){S.quick = S.quick===v?null:v;game.mark();} }
    else if(k==='cancel-drop'){arg.drop=null;}
    else if (k === 'drop') { if (arg.drop !== v) {arg.drop = v;draw();root.querySelector('[data-a=cancel-drop]')?.focus();return;} else { arg.drop = null; const it = S.bag.find(i => i.id === v), nm = it && story.itemDef(it).n; if (story.removeItem(v)) notify('Left behind: ' + nm); } }
    else if (k === 'station-detail' && screen === 'terminal') { arg.shiftFind=v==='none'?null:v;draw();return; }
    else if (k === 'station') {
      if(S.msgs.some(m=>m.type==='station')||!('OP-01' in S.done))return;
      const packet=stationHandoverPacket(S,arg.shiftFind);
      const d=story.draft({type:'station',title:'Station status',location:'station',observation:packet.observation,attach:packet.attach,shiftFind:packet.optional});
      story.transmit(d.id,game.connected());if(game.transmission(d.id))return;
    }
    else if (k === 'reply') { const d = story.reply(v, w, game.connected()); if (d) { game.mark(); notify(d.state === 'Queued' ? 'Reply queued for the relay.' : 'Transmitting reply.'); if (game.connected() && game.transmission(d.id)) return; } }
    else if (k === 'send') { story.transmit(v, game.connected()); if (game.connected() && game.transmission(v)) return; }
    else if (k === 'radio') { if (game.transmission(v)) return; }
    else if (k === 'file') {
      const q = id => root.querySelector('#r-' + id).value, attach = [...root.querySelectorAll('[name=att]:checked')].map(i => i.value);
      if (v === 'send' && !attach.length) return notify('HQ will want evidence. Attach at least one record.');
      if (v === 'send' && !arg.review) { arg.review = true; return notify('Check it over, then press again to send.'); }
      const d = story.draft({ type: q('type'), title: q('title') || 'Field report', location: q('loc') || null, observation: q('obs') + (q('req') ? ' ' + q('req') : ''), status: q('status'), request: q('req'), attach, obsKey: root.querySelector('#r-obs').selectedIndex });
      if (v === 'send') story.transmit(d.id, game.connected());
      if (v === 'send' && d.state !== 'Queued' && game.transmission(d.id)) return;
      notify(v === 'send' ? (d.state === 'Queued' ? 'Queued. It sends from the station terminal.' : 'Transmitting.') : 'Draft saved.'); return unlocks(S).log ? open('log', { tab: 'Radio' }) : close();
    }
    else if (k === 'husk') {
      const q = id => root.querySelector('#hk-' + id)?.value || '', w = game.where?.() || {}, where = q('where') || null, here = where && where === w.location;
      const d = story.huskReport({ count: q('count'), where, did: q('did'), sense: q('sense'), away: q('away'), status: q('status') || 'observed', x: here ? w.x : null, z: here ? w.z : null, map: here ? w.map : null },
        { connected: game.connected(), day: game.isDay(), send: v === 'send' });
      if (v === 'send' && d.state !== 'Queued' && game.transmission(d.id)) return;
      notify(v === 'send' ? (d.state === 'Queued' ? 'Queued. It sends from the station terminal.' : 'Transmitting.') : 'Draft saved.'); return unlocks(S).log ? open('log', { tab: 'Radio' }) : close();
    }
    else if (k === 'mon') { arg.tab = v; arg.id = null; arg.quote = null; }
    else if (k === 'quote') arg.quote = +v;
    else if (k === 'keepq') { const q = quoteText(arg.id, arg.quote); if (q) { story.record({ id: 'src-' + arg.id + '-' + arg.quote, cat: 'Reports', title: q.title, text: q.text, source: 'WNCORE operator forum', status: 'unverified', threads: arg.id === 'f-d' ? ['m1'] : [] }); notify('Quote saved to the Logbook.'); } }
    else if (k === 'skin') { arg.dark = !arg.dark; }
    else if (k === 'read') { arg.id = v; arg.quote = null; S.read[v] = true; story.flag(v.startsWith('f-') ? 'forumRead' : 'archiveRead'); }
    else if (k === 'keep') { const f = FORUM.find(f => f.id === v), x = f || ARCHIVE.find(x => x.id === v);
      story.record({ id: 'src-' + v, cat: 'Reports', title: x.title, text: f ? x.posts.map(p => p[0] + ': ' + p[1]).join(' ') : x.body, source: f ? 'WNCORE operator forum' : x.source, status: 'unverified', threads: v === 'f-d' ? ['m1'] : [] }); notify('Saved to the Logbook.'); }
    else if (k === 'layer') game.map.toggle(v);
    else if (k === 'zoom') { game.map.zoom(+v); return; }
    else if (k === 'reset') { game.map.reset(); return; }
    else if (k === 'me') { game.map.centreOnMe(); return; }
    else if (k === 'mfocus') { game.map.focus?.(v); return; }
    else if (k === 'minfo') { const info = root.querySelector('#map-info'); if (info) { const col = info.classList.toggle('collapsed'); arg.mapTutorial=!col; const tg = info.querySelector('.m-info-toggle'); if (tg) { tg.setAttribute('aria-expanded', String(!col)); const ic = tg.querySelector('i'); if (ic) ic.textContent = col ? '▴' : '▾'; } } return; }
    else if (k === 'delpin') { const i = +v; if (i >= 0 && i < story.S.pins.length) { story.S.pins.splice(i, 1); game.mark(); game.openMap(true); } return; }
    else if (k === 'save') {const res=game.writeCheckpoint(v,'manual');notify(res.ok?'Saved.':res.reason);}
    else if (k === 'load') return game.load(v);
    else if (k === 'set') { const t = S.settings; if (v === 'calm' || v === 'mute') t[v] = !t[v]; else if (v === 'gfx') t.gfx = +w; game.applySettings(); game.savePrefs(); }
    else if (k === 'new') { if(game.inDeveloperSandbox?.())return notify('End developer mode first.'); if (!arg.confirm) arg.confirm = true; else return game.newGame(); }
    draw();
  }
  root.addEventListener('change',e=>{const f=e.target.closest?.('[data-log-filter]');if(!f||screen!=='log')return;arg.logFilter=f.value;arg.sel=null;arg.theory=false;arg.memo=null;arg.logRead=false;draw();arg.logScroll=0;root.querySelector('.book .list')?.scrollTo({top:0});});
  const sliderVal = r => +r.value / 100;
  root.addEventListener('input', e => {
    const r = e.target.closest?.('[data-set-range]'); if (!r) return;
    const o = r.nextElementSibling, k = r.dataset.setRange;
    if (o) o.textContent = r.value + '%';
    r.setAttribute('aria-valuetext',r.value+'%');
    if (k === 'worldZoom' || k === 'vol' || k === 'volAmb' || k === 'volRadio' || k === 'volSfx' || k === 'volMusic' || k === 'bright') {
      story.S.settings[k] = sliderVal(r); game.applySettings(); game.savePrefs();
    }
  });
  root.addEventListener('change', e => {
    const r = e.target.closest?.('[data-set-range]'); if (!r) return;
    const k = r.dataset.setRange;
    story.S.settings[k] = sliderVal(r); game.applySettings(); game.savePrefs();
  });
  root.addEventListener('click', e => {
    const sb = e.target.closest?.('[data-set-act]'); if (!sb) return;
    const res = applySettingAction(story.S.settings, sb.dataset.setAct, { confirmReset: !!arg.rs, listening: arg.listening });
    if ('confirmReset' in res) arg.rs = res.confirmReset;
    if ('listening' in res) arg.listening = res.listening;
    if ('rebindMsg' in res) arg.rebindMsg = res.rebindMsg;
    if (res.fs) {
      const d = document.documentElement;
      try { const p = fsEl() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (d.requestFullscreen || d.webkitRequestFullscreen).call(d); p?.catch?.(() => notify('The browser blocked fullscreen.')); } catch { notify('The browser blocked fullscreen.'); }
      return;
    }
    if (res.goArea!==undefined) {
      game.developerTravel?.(res.goArea).then(r=>{if(!r?.ok)notify(r?.reason||'Could not jump.');});
      return;
    }
    if(res.devAction){
      const r=game.developerAction?.(res.devAction,res.value);
      if(!r?.ok)notify(r?.reason||'Developer action unavailable.');
      else if(res.devAction==='dev-spawn'){notify('Spawned '+(r.count||0)+' test actors.');close();return;}
      else if(res.devAction==='dev-clear')notify('Cleared test actors.');
      // Preserve focus/scroll when selecting and changing controls.
      const scroll=root.querySelector('main')?.scrollTop;draw();if(Number.isFinite(scroll)&&root.querySelector('main'))root.querySelector('main').scrollTop=scroll;
      [...root.querySelectorAll('[data-set-act]')].find(b=>b.dataset.setAct===sb.dataset.setAct)?.focus({preventScroll:true});
      return;
    }
    if (res.notice) notify(res.notice);
    if (res.changed) { if(!sb.dataset.setAct?.startsWith('toggle:dev'))game.applySettings(); game.savePrefs(); }
    if (res.redraw) {
      const preserve=sb.dataset.setAct?.startsWith('toggle:dev');
      const scroll=preserve?root.querySelector('main')?.scrollTop:null;
      draw();
      if(preserve){const details=root.querySelector('details.devbox');if(details)details.open=true;
       if(Number.isFinite(scroll)&&root.querySelector('main'))root.querySelector('main').scrollTop=scroll;
       [...root.querySelectorAll('[data-set-act]')].find(b=>b.dataset.setAct===sb.dataset.setAct)?.focus({preventScroll:true});}
    }
  });
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (screen === 'menu') draw(); });
  for (const box of [hud, side, root]) box.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { if(b.dataset.a!=='open:manual'&&(box!==root||!['inspect','bag','log','menu','map','manual'].includes(screen)))b.blur(); if (box === hud) closeDock(); act(b.dataset.a); } });

  // Keep destination focus within the actual horizontal strip. Native mobile
  // scrolling moves the strip, but some browsers focus an offscreen child
  // without revealing it; avoid scrolling the rest of the chart.
  root.addEventListener('focusin',e=>{
    if(screen!=='map')return;
    const button=e.target.closest?.('.m-focus .m-jump');
    const strip=button?.closest('.m-focus');
    if(!strip)return;
    const b=strip.getBoundingClientRect(),r=button.getBoundingClientRect(),pad=4;
    if(r.left<b.left+pad)strip.scrollLeft+=r.left-b.left-pad;
    else if(r.right>b.right-pad)strip.scrollLeft+=r.right-b.right+pad;
  });
  root.addEventListener('wheel',e=>{
    if(screen!=='map'||e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
    const strip=e.target.closest?.('.m-focus');
    if(!strip||strip.scrollWidth<=strip.clientWidth)return;
    const before=strip.scrollLeft;
    const scale=e.deltaMode===1?16:e.deltaMode===2?strip.clientWidth:1;
    strip.scrollLeft+=e.deltaY*scale;
    if(strip.scrollLeft!==before)e.preventDefault();
  },{passive:false});

  // chart: the map handles pan and zoom itself; pins and mark details come back here
  game.map.on.pin = p => { const S = story.S; S.pins.push({ x: p[0], y: p[1] }); if (S.pins.length > 5) S.pins.shift(); game.mark(); game.openMap(true); };
  game.map.on.select = it => {
    const info = root.querySelector('#map-info'); if (!info) return;
    const setInfo = (title, html, expand) => {
      info.classList.toggle('collapsed', !expand);
      info.innerHTML = `<button type="button" class="m-info-toggle" data-a="minfo" aria-expanded="${expand}"><span>${title}</span><i>${expand ? '▾' : '▴'}</i></button><div class="m-info-body">${html}</div>`;
    };
    arg.mapTutorial=false;
    if (!it) { setInfo('Chart guide', MAP_HELP, false); return; }
    const desc=PLACES[it.id]||EXTRA_CHART_PLACES[it.id];
    const linked = story.S.notes.filter(n => n.location === it.id);
    const sec = game.map.gridRef ? game.map.gridRef(it.x, it.y) : '';
    const me = game.map.items?.find(m => m.id === 'me');
    let bear = '';
    if (me && it.id !== 'me') {
      const dx = it.x - me.x, dy = it.y - me.y;
      const ang = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      const dir=dirs[Math.round(ang / 45) % 8], target=game.objective()?.target;
      const local=game.where()?.map===0&&(PLACES[it.id]?.map===0||it.state==='assignment'&&target?.map===0&&target.room<0);
      bear=local?` · ~${Math.round(Math.hypot(dx,dy)/.42)}m ${dir}`:` · Approx. ${dir} on chart`;
    }
    const meta = `<div class="m-meta"><span class="m-badge">${esc(it.state)}</span>${sec ? `<span>Sector ${sec}${bear}</span>` : ''}</div>`;
    const body = it.state === 'pin'
      ? `My own field mark.${btn('delpin:' + it.pinIndex, 'Remove pin', 'm-del')}`
      : it.state === 'me'
        ? 'Current field fix.'
        : it.state === 'assignment'
          ? 'Current tracked assignment destination, not a new field observation.'
          : `${it.source ? 'Source: ' + esc(it.source) + '<br>' : ''}${desc?.onOldMap ? 'Marked on station sheet.' : 'Not on station sheet.'}${desc?.optional ? '<br>Optional ground in this act.' : ''}${linked.map(n => '<br>• ' + esc(n.title)).join('')}`;
    setInfo(esc(it.name), `${meta}${body}`, true);
  };

  const help = $('help-btn');
  if (help) {
    help.innerHTML = icon('question') + (touch ? '' : '<kbd>' + esc(keyLabel(story.S.settings.keys?.help || 'KeyH')) + '</kbd>');
    help.addEventListener('click', () => closeDock());
  }
  const set = (id, h) => { const d = $(id); if (d.__h !== h) { d.__h = h; d.innerHTML = h; } };
  const wxTimeEl = $('wx-time'), wxCondEl = $('wx-cond');
  function hudUpdate(s) {
    const now = performance.now();
    receiverEligible=!!s.show&&!!s.helpEligible;
    if(s.show)receiverGuide=s.guide;
    if(receiver)receiver.update(receiverReadings(ENV,game.signal?.(),story.S.vit,receiverGuide,receiverSample),now);
    else if(receiverState.wet>.001||receiverState.oil>.001)stepReceiverPhysics(receiverState,(now-receiverLastAt)/1000,{},false);receiverLastAt=now;
    overlayMode = currentOverlayMode(s.show);
    renderOverlay(overlays.update(now, overlayMode));
    if(helpSave!==story.S){helpSave=story.S;helpShown.clear();currentHelp=null;helpReshowAt=0;helpLastFrame=now;}
    const helpDt=Math.min(250,Math.max(0,now-helpLastFrame));helpLastFrame=now;
    hud.classList.toggle('hide', !s.show);
    cluster.classList.toggle('hide',!s.show);
    if (s.show) {
      const hr = ENV?.time?.hour ?? 12;
      const wxName = ENV?.wx?.name || 'clear';
      const indoors = !!(ENV?.interior?.id);
      miniWx.render(now, { wind: ENV.wind.dirx * ENV.wind.speed, hour: hr, wx: wxName, moonPhase: ENV?.moon?.phase ?? 0.5, flash: ENV?.wx?.flash ?? 0 });
      const hh = Math.floor(((hr % 24) + 24) % 24), mm = Math.floor((hr - Math.floor(hr)) * 60);
      const tStr = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      const cStr = indoors ? 'INDOORS' : wxName.toUpperCase();
      if (wxTimeEl && wxTimeEl.textContent !== tStr) wxTimeEl.textContent = tStr;
      if (wxCondEl && wxCondEl.textContent !== cStr) wxCondEl.textContent = cStr;
    }
    // objective card: the finished step is ticked off before the next one shows
    const g = s.guide, ticking = !s.focused && doneTitle && now < doneT;
    objectiveEl.classList.toggle('hide', !s.show || !g); objectiveEl.classList.toggle('done', !!ticking);
    objectiveEl.classList.toggle('tracked',!!g?.trackedAssignment);
    const objectiveHtml=g?(ticking ? `<small>Done</small><b>✓ ${esc(doneTitle)}</b>` : `<small>${g.trackedAssignment?'Tracked destination':'Objective'}</small><b>${esc(g.title)}</b><span>${esc(g.text)}</span>${g.count ? '<em>' + Array.from({ length: g.count[1] }, (_, i) => `<i class="${i < g.count[0] ? 'on' : ''}"></i>`).join('') + ' ' + g.count[0] + '/' + g.count[1] + '</em>' : ''}`):'';
    set('h-obj',objectiveHtml);
    const objectiveState=objectivePresentation.update(s.show?objectiveHtml:'',now);
    refreshObjectivePresentation(objectiveState);
    const tools = Object.keys(TOOLS).filter(k => k!=='log'&&TOOLS[k][2] && (k==='sneak' ? !touch : s.tools[k]));
    const unread = story.S.msgs.some(unreadMessage) || story.S.notes.some(n => !['Reports','Transmissions'].includes(n.cat) && !story.S.read['n:' + n.id]);
    const lit = k => (glow[k] > now || g?.target?.tool === k ? ' glow' : '') + (k === 'sneak' && s.sneak ? ' on' : '');
    const kb = story.S.settings.keys || {};
    const toolKey = k => keyLabel(kb[k] || TOOLS[k][1]);
    const book=$('h-logbook'),bookAvailable=!!s.show&&!!(s.tools.log||s.tools.assignments),bookLabel=s.tools.log?'Logbook':'Assignment';
    book.hidden=!bookAvailable;
    book.title=bookLabel;
    book.setAttribute('aria-label',bookLabel+(unread?' · unread records':''));
    book.classList.toggle('glow',!!s.guide?.target?.tool&&s.guide.target.tool==='log');
    set('h-logbook',icon('log')+(unread?'<u aria-hidden="true"></u>':'')+'<span>'+esc(bookLabel)+'</span>');
    document.body.classList.toggle('has-field-book',bookAvailable);
    const hint = $('log-tip');
    const assignmentHintDue = s.show && !s.focused && !!(s.tools.log||s.tools.assignments) && !(s.tools.log?story.S.flags.logbookOpened:story.S.flags.assignmentBriefOpened);
    hint.hidden = touch || !s.show || s.focused || !(s.tools.log||s.tools.assignments) || !!(s.tools.log?story.S.flags.logbookOpened:story.S.flags.assignmentBriefOpened);
    if (!hint.hidden) {
      const label=s.tools.log?'Logbook':'Assignment';
      set('log-tip', esc(label+' ↗'));
      book.classList.add('guide-log');
    } else book.classList.toggle('guide-log',!!assignmentHintDue);
    set('h-dock', tools.map(k => `<button type="button" data-a="${TOOLS[k][2]}" class="${lit(k)}" title="${TOOLS[k][0]}" aria-label="${TOOLS[k][0]}">${icon(k)}${touch ? '' : '<kbd>' + esc(k==='log'?'RX':toolKey(k)) + '</kbd>'}${k === 'log' && unread ? '<u></u>' : ''}</button>`).join('') + `<button type="button" data-a="open:menu" title="Save and settings" aria-label="Save and settings">${icon('menu')}${touch ? '' : '<kbd>' + esc(keyLabel(kb.menu || 'KeyO')) + '</kbd>'}</button>`);
    const brief = (k, text) => { const f = flash[k] || (flash[k] = {}); if (f.text !== text) { f.text = text; f.until = performance.now() + 4000; } return performance.now() < f.until ? text : ''; };
    const q = story.S.bag.find(i => i.id === story.S.quick);
    set('h-quick', brief('quick', s.tools.bag && q ? `${touch ? '' : '<kbd>' + esc(keyLabel(kb.quick || 'KeyQ')) + '</kbd> '}${itemIcon(q.id, story.itemDef(q), 'sm')}${esc(story.itemDef(q).n)} ×${story.S.bag.filter(it=>it.id===q.id).reduce((n,it)=>n+it.qty,0)}` : ''));
    // companion and quick item appear for a few seconds when they change, and the companion stays up while busy
    set('h-note', s.noteable ? `<button type="button" data-a="note" class="note">${touch ? '' : '<kbd>' + esc(keyLabel(kb.note || 'KeyT')) + '</kbd> '}Note: ${esc(s.noteable)}</button>` : '');
    set('h-pal', /Scouting|scouting|Alert/.test(s.companion) ? s.companion : brief('pal', s.companion)); set('h-mode', s.show?s.mode:'');
    // vitals & exposure status icons: shown only when low/wet/chilled/cold
    const vit = story.S.vit;
    const ex = vit ? exposureHudState(vit) : null;
    set('h-exp', s.show && ex && ex.any ? [
      ex.wet ? `<span class="ex wet${ex.wet > 1 ? ' hi' : ''}" title="${ex.wet > 1 ? 'Soaked' : 'Damp'}">${EXP_ICO.wet}<span>${ex.wet > 1 ? 'Wet' : 'Damp'}</span></span>` : '',
      ex.chilled ? `<span class="ex chill${ex.chilled > 1 ? ' hi' : ''}" title="${ex.chilled > 1 ? 'Shivering' : 'Chilled'}">${EXP_ICO.chill}<span>${ex.chilled > 1 ? 'Freezing' : 'Chilled'}</span></span>` : '',
      ex.cold ? `<span class="ex cold" title="Cold — rest indoors to recover">${EXP_ICO.cold}<span>Cold</span></span>` : '',
    ].join('') : '');
    const reserves = s.show ? fieldReserves(vit,cluster.classList.contains('expanded')) : [];
    set('h-vit', reserves.map(({key,percent,level}) => `<span class="v ${level}" role="meter" aria-label="${key} reserve" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><i>${key}<span>${percent}%</span></i><b aria-hidden="true"><u style="width:${percent}%"></u></b></span>`).join(''));
    cluster.classList.toggle('warning',!!ex?.any||reserves.some(r=>r.level!=='normal'));
    staminaHud.update(s.stamina, {show:s.show, visible:story.S.settings.showCombatStamina===true});
    // Discrete, non-modal first-use guidance. Never interrupts a spoken line,
    // pursuit, loading screen, open management screen or story response.
    const speaking=!!shownOverlay;
    let candidate=fieldHelpCandidate({
      eligible:!!s.helpEligible&&s.show&&!s.focused&&!s.mode&&!speaking&&!ticking&&(!touch||!objectiveState.expanded)&&!objectiveState.manual&&now>=helpReshowAt&&!document.body.classList.contains('dock-open'),
      flags:story.S.flags,tools:s.tools,vit,ex,guide:g,marker:s.marker,touch,
      keys:Object.fromEntries(['act','focus','compass','bag','map','log'].map(k=>[k,keyLabel(kb[k]||({act:'KeyE',focus:'KeyX',compass:'KeyN',bag:'KeyB',map:'KeyG',log:'Tab'})[k])])),
      hasFocus:!$('pr')?.hidden&&!!$('pr')?.querySelector('.pr-label')?.textContent,
    });
    // Accumulate only visible, safe time, never wall-clock time in a menu or
    // during a suspension. The reference in Controls remains available.
    if(candidate){
      const elapsed=(helpShown.get(candidate.id)||0)+(candidate.id===currentHelp?helpDt:0);
      helpShown.set(candidate.id,elapsed);
      const allowance=fieldTipDuration({touch,largeText:story.S.settings.text>1.1||story.S.settings.hud>1.1});
      if(elapsed>=allowance){seenHelp(candidate.id);helpShown.delete(candidate.id);candidate=null;}
    }
    const helpId=candidate?.id||null;
    if(helpId!==currentHelp){
      currentHelp=helpId;
      $('field-help-title').textContent=candidate?.title||'';
      $('field-help-copy').textContent=candidate?.short||candidate?.text||'';
      $('field-help-copy').title=candidate?.text||'';
    }
    fieldHelp.hidden=!candidate;
    marker(s.show ? s.marker : null);
  }
  // objective marker: over the target when it is on screen, pinned to the edge and pointing when not
  function marker(m) {
    const box = $('h-mark'); box.classList.toggle('hide', !m); if (!m) return;
    const W = innerWidth, H = innerHeight, cx = W / 2, cy = H / 2;
    let { x, y } = m; if (m.behind) { x = W - x; y = H - y; }
    const on = !m.behind && x > 40 && x < W - 40 && y > 70 && y < H - 110;
    let turn = 0;
    if (!on) { const dx = x - cx, dy = y - cy, k = Math.min(Math.max(0,cx - 44) / Math.abs(dx || 1e-6), Math.max(0,cy - 130) / Math.abs(dy || 1e-6), 1); x = cx + dx * k; y = cy + dy * k; turn = Math.atan2(dy, dx) * 180 / Math.PI - 90; }
    box.classList.toggle('near', on && m.dist < 8);
    set('h-mark', `<i>${icon('mark')}</i><span>${m.label ? esc(m.label) + ' ' : ''}${m.dist}m</span>`);
    const width = box.offsetWidth, height = box.offsetHeight;
    const position = placeOverlay({x, y: y-(on ? height/2 : 0)}, {width,height}, safeViewport(), [...(m.avoidRects || []), ...visibleOverlayBoxes([
      'h-obj','h-unlock','field-help','h-pick','snote','nav-hud','h-status','autosave-ind','help-btn',
      'h-dock','h-dock-toggle','h-logbook','receiver-touch','log-tip','h-left','pr','msg','ttl','h-mode','touch-dodge','playtest-debugger'
    ])]);
    // The objective itself remains visible when no safe marker slot exists;
    // never put the marker offscreen or on top of another control.
    box.style.visibility = position ? '' : 'hidden';
    if (!position) return;
    box.style.left = position.x + 'px'; box.style.top = position.y + 'px'; box.firstChild.style.transform = `rotate(${turn}deg)`;
  }
  function focusLog(step){
    if(screen!=='log')return;
    const active=document.activeElement,right=root.querySelector('.book .pg.right'),left=root.querySelector('.book .pg.left');
    const area=(right?.contains(active)||!left?.getClientRects().length)?right:left;
    const focusable=[...area.querySelectorAll('button:not([disabled]),select:not([disabled]),textarea:not([disabled]),input:not([disabled])')].filter(e=>e.getClientRects().length);
    if(!focusable.length)return;
    const i=focusable.indexOf(active),n=i<0?(step>0?0:focusable.length-1):(i+step+focusable.length)%focusable.length;
    focusable[n].focus();
  }
  function rebind(code) {
    if (screen !== 'menu' || !arg.listening) return false;
    const res = handleRebindKeydown(story.S.settings, arg.listening, code);
    if (!res) return false;
    arg.listening = res.listening; arg.rebindMsg = res.msg;
    if (res.ok) { game.applySettings(); game.savePrefs(); }
    draw(); return true;
  }
  function menuFocus(step){
    if(screen!=='menu'&&screen!=='manual')return;
    const controls=[...root.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),summary')].filter(e=>e.getClientRects().length);
    if(!controls.length)return;
    const i=controls.indexOf(document.activeElement);
    controls[(i<0?(step>0?0:controls.length-1):(i+step+controls.length)%controls.length)].focus();
  }
  function itemFocus(step){
    const buttons=[...root.querySelectorAll('button:not(:disabled)')];
    if(screen==='receiver')for(let i=buttons.length-1;i>=0;i--)if(!buttons[i].getClientRects().length)buttons.splice(i,1);
    if(screen==='map'){
      // Small-screen chart uses wrapping/reordered groups. Keyboard order
      // follows the visible toolbar rows rather than the desktop DOM order.
      const header=root.querySelector('header');
      for(let i=buttons.length-1;i>=0;i--)if(!buttons[i].getClientRects().length)buttons.splice(i,1);
      buttons.sort((a,b)=>{
        const group=Number(!header?.contains(a))-Number(!header?.contains(b));
        if(group)return group;
        const ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();
        return Math.abs(ar.top-br.top)>6?ar.top-br.top:ar.left-br.left;
      });
    }
    if(!buttons.length)return;
    const i=buttons.indexOf(document.activeElement);
    buttons[(i<0?(step>0?0:buttons.length-1):(i+step+buttons.length)%buttons.length)].focus();
  }
  return { open, close, draw, receiverKey:code=>receiver?.key(code),stowReceiver:()=>receiver?.stow(), itemFocus, menuFocus, notify, fieldToast, fieldBusy:()=>overlays.has('field'), autosaved, pickup, completed, announce, hudUpdate, act, rebind, focusLog, get leaving() { return screen === 'menu' && !!arg.exit; }, get listening() { return screen === 'menu' && !!arg.listening; }, get privateContactReview(){return screen==='thinkthunk'&&arg.privateReview===true;}, get screen() { return screen; } };
}
