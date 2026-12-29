import {openTitleArchive} from './story/scattered_pages_ui.js';
// ===== MAIN MENU — New game / Continue / Load / Settings / Credits / Exit, over the title scene.
// Uses act one's own saves and settings (story/core.js through the game object) and the shared settings_ui.js renderer.
import { SLOTS } from './story/core.js';
import {checkpointName,checkpointSummary} from './story/checkpoint_label.js';
import { renderAllSettingsSections, applySettingAction, handleRebindKeydown, fsEl } from './story/settings_ui.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Let the live scene render beneath the departing still. Never hold up input.
export function revealTitle() {
  const loading = document.getElementById('ovs');
  document.getElementById('ov').classList.add('live');
  Promise.allSettled(loading.getAnimations().map(a => a.finished)).then(() => loading.remove());
}

export function createTitleMenu({ game, start, touch }) {
  const ov = document.getElementById('ov'), nav = document.getElementById('menu'), panel = document.getElementById('tp'), title = document.getElementById('gt');
  title.innerHTML = '<span class="title-prefix">A Different</span><span class="title-name">Sky</span>';
  nav.querySelector('[data-m="exit"]').textContent = 'Quit Game';
  nav.insertBefore(nav.querySelector('[data-m="continue"]'), nav.firstElementChild);
  panel.setAttribute('aria-labelledby','title-panel-heading');
  let view = null, from = null, over = false, timer = 0;
  let confirmReset = false, listening = null, rebindMsg = '';
  const saves = game.saves, settings = () => game.story.S.settings;
  const go = () => { if (over) return; over = true; clearTimeout(timer); removeEventListener('keydown', key, true); start(); };
  const summaryHtml=st=>{const q=checkpointSummary(st);return `${esc(q.location)}<br>${esc(q.objective)}<br>${esc(q.time)} · ${esc(q.stamp)}`;};
  const pendingKey=()=>{try{return localStorage.getItem('drifter.pending');}catch{return null;}};
  const clearPending=()=>{try{localStorage.removeItem('drifter.pending');}catch{/* storage unavailable */}};
  const hasAny = () => saves.list().some(s => s.state || s.corrupt);
  const archiveButton=document.createElement('button');archiveButton.type='button';archiveButton.dataset.m='scattered';archiveButton.textContent='Scattered Pages';
  nav.insertBefore(archiveButton,nav.querySelector('[data-m="settings"]'));archiveButton.hidden=true;
  function openArchive(){const a=game.archiveView?.(true);if(!a?.unlocked)return;view='Scattered Pages';nav.hidden=true;panel.hidden=true;openTitleArchive(a,home);}


  function home() {
    clearPending();
    view = null; confirmReset = false; listening = null; rebindMsg = '';
    panel.hidden = true; panel.innerHTML = ''; nav.hidden = false; archiveButton.hidden=!game.archiveView?.(true)?.unlocked;
    const resume = nav.querySelector('[data-m="continue"]'), fresh = nav.querySelector('[data-m="new"]');
    const available = !!saves.latest();
    resume.disabled = !available;
    resume.setAttribute('aria-disabled', String(!available));
    resume.title = available ? 'Resume your latest save' : 'No saved game yet';
    resume.classList.toggle('primary', available); fresh.classList.toggle('primary', !available);
    (from && !from.disabled ? from : available ? resume : fresh).focus({ preventScroll: true });
  }
  function show(name, html, focus = true) {
    view = name; nav.hidden = true; panel.hidden = false;
    panel.innerHTML = `<h2 id="title-panel-heading">${name}</h2><div class="body">${html}</div><button type="button" data-p="back">‹ Back</button>`;
    if (focus) (name === 'New game' || name === 'Quit game' ? panel.querySelector('[data-p="back"]') : panel.querySelector('.body button:not([disabled]),.body input') || panel.querySelector('[data-p="back"]'))?.focus({ preventScroll: true });
  }
  function newGame(sure) {
    if (!sure && (saves.latest() || saves.corrupt('auto'))) return show('New game', '<p>This erases the autosave and its backup. Manual slots are kept.</p><button type="button" data-p="erase">Erase and start over</button>');
    try { for (const k of ['auto', 'backup', 'pending']) localStorage.removeItem('drifter.' + k); } catch { /* no storage */ }
    go();
  }
  function load() {
    const rows = saves.list().filter(s => s.state || s.corrupt || SLOTS.includes(s.key)).map(s => {
      const st = s.state, label = checkpointName(s.key);
      const info = st ? summaryHtml(st) : s.corrupt ? 'Damaged. It cannot be loaded.' : 'Empty';
      return `<button type="button" class="slot" data-p="load" data-k="${s.key}"${st ? '' : ' disabled'}><b>${label}</b><span>${info}</span></button>`;
    }).join('');
    show('Load game', (hasAny() ? '' : '<p>No saved games yet.</p>') + rows);
  }
  function confirmPending(key) {
    const valid=['auto','backup',...SLOTS].includes(key);
    const st=valid?saves.read(key):null;
    if (!st) return show('Load checkpoint','<p role="alert">The selected checkpoint is missing or damaged. Nothing else will load automatically.</p><button type="button" data-p="choose-slot">Choose another checkpoint</button>');
    show('Load checkpoint',`<p>Selected: <b>${checkpointName(key)}</b><br>${summaryHtml(st)}</p><button type="button" data-p="resume-pending">Resume selected checkpoint</button><p class="dim">The game will restore this slot, not the latest autosave.</p>`);
  }
  function options(keep) {
    const t = settings(), top = panel.querySelector('.body')?.scrollTop || 0;
    show('Settings', renderAllSettingsSections(t, { touch, confirmReset, listening, rebindMsg }), !keep);
    if (keep) {
      const body = panel.querySelector('.body');
      if (keep.includes('toggle:dev')) {const details=panel.querySelector('details.devbox');if(details)details.open=true;}
      if (body) body.scrollTop = top;
      panel.querySelector(keep)?.focus({ preventScroll: true });
    }
  }
  const credits = () => show('Credits', `<h3>A Different Sky</h3><p>Cygnus Signal Series<br>Haru Nexis Studio</p><p>Released under the MIT Licence.<br>Copyright © 2026 webdevtestwub (see LICENSE).</p>
    <h3>Third party</h3><p>Three.js r187 — © Three.js Authors, MIT.</p><p>Pixelify Sans, Silkscreen and VT323 fonts — SIL Open Font Licence (local fonts and licence texts in story/fonts).</p>`);
  function exit(alreadyQuit = false) {
    if (alreadyQuit) {
      show('Quit game', '<p>Your game session has ended. Close this browser tab to leave the game, or return to the title menu.</p>');
      return;
    }
    show('Quit game', '<p>Leave the game? Your saved games are kept. If the browser prevents this tab closing automatically, you can close it yourself.</p><button type="button" data-p="close-game">Close game</button>');
  }
  function closeGame() {
    try { window.close(); } catch { /* normal browser tab */ }
    if (view === 'Quit game') exit(true);
  }

  nav.addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b || b.getAttribute('aria-disabled') === 'true') return;
    from = b; const m = b.dataset.m;
    if (m === 'new') newGame(); else if (m === 'continue') { if (saves.latest()) { try { localStorage.removeItem('drifter.pending'); } catch { /* no storage */ } go(); } }
    else if (m === 'scattered') openArchive(); else if (m === 'load') load(); else if (m === 'settings') options(); else if (m === 'credits') credits(); else if (m === 'exit') exit();
  });
  panel.addEventListener('click', e => {
    const sb = e.target.closest('[data-set-act]');
    if (sb) {
      const act = sb.dataset.setAct, t = settings();
      const res = applySettingAction(t, act, { confirmReset, listening });
      if ('confirmReset' in res) confirmReset = res.confirmReset;
      if ('listening' in res) listening = res.listening;
      if ('rebindMsg' in res) rebindMsg = res.rebindMsg;
      if (res.fs) {
        const d = document.documentElement;
        const q = fsEl() ? (document.exitFullscreen || document.webkitExitFullscreen)?.call(document) : (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d);
        q?.then?.(() => options('[data-set-act="fs"]'), () => {});
        return;
      }
      if (res.changed) { if(!act.startsWith('toggle:dev'))game.applySettings(); game.savePrefs(); }
      if (res.redraw) options(`[data-set-act="${act}"]`);
      return;
    }
    const b = e.target.closest('[data-p]'); if (!b) return;
    const p = b.dataset.p;
    if (p === 'back') home(); else if (p === 'erase') newGame(true); else if (p === 'close-game') closeGame();
    else if (p === 'resume-pending') {const k=pendingKey();if(k&&['auto','backup',...SLOTS].includes(k)&&saves.read(k))go();else confirmPending(k);}
    else if (p === 'choose-slot') {clearPending();load();}
    else if (p === 'load') { if (!saves.read(b.dataset.k)) return; try { localStorage.setItem('drifter.pending', b.dataset.k); } catch { return; } go(); }
  });
  panel.addEventListener('input', e => {
    const r = e.target.closest('[data-set-range]'); if (!r) return;
    const k = r.dataset.setRange;
    if (r.nextElementSibling) r.nextElementSibling.textContent = r.value + '%';
    r.setAttribute('aria-valuetext',r.value+'%');
    if (k === 'worldZoom' || k === 'vol' || k === 'volAmb' || k === 'volRadio' || k === 'volSfx' || k === 'volMusic' || k === 'bright') {
      settings()[k] = +r.value / 100; game.applySettings(); game.savePrefs();
    }
  });
  panel.addEventListener('change', e => {
    const r = e.target.closest('[data-set-range]'); if (!r) return;
    settings()[r.dataset.setRange] = +r.value / 100; game.applySettings(); game.savePrefs();
  });
  // the pointer and the keys move one selection, as in an old PC menu
  ov.addEventListener('pointerover', e => { const b = e.target.closest('#menu button:not([disabled])'); if (b && e.pointerType !== 'touch') b.focus({ preventScroll: true }); });
  function key(e) {
    if(view==='Scattered Pages')return;
    if(e.target?.closest?.('#playtest-debugger'))return;
    if (!document.getElementById('pn').classList.contains('hide')) return; // the help panel is on top
    if (listening && view === 'Settings') {
      e.preventDefault(); e.stopImmediatePropagation();
      const restoreKey=listening;
      const res = handleRebindKeydown(settings(), listening, e.code);
      if (res) {
        listening = res.listening; rebindMsg = res.msg;
        if (res.ok) { game.applySettings(); game.savePrefs(); }
        options(`[data-set-act="rebind:${restoreKey}"]`);
      }
      return;
    }
    if (e.code === 'Escape' && view) { e.preventDefault(); e.stopImmediatePropagation(); home(); return; }
    const range = e.target.type === 'range';
    const step = e.code === 'Tab' ? (e.shiftKey ? -1 : 1) : range ? 0 : e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0;
    if (step) {
      e.preventDefault(); e.stopImmediatePropagation();
      const list = [...(view ? panel : nav).querySelectorAll('button:not([disabled]):not([aria-disabled=true]),input:not([disabled]),summary')].filter(x=>x.getClientRects().length);
      const i = list.indexOf(document.activeElement);
      if (list.length) list[i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length]?.focus();
      return;
    }
    if (['KeyE','KeyR','Space','Enter'].includes(e.code)) e.stopImmediatePropagation();
  }
  addEventListener('keydown', key, true);

  // the title: clean nearly always; now and then the signal slips for a fraction of a second
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function glitch(ms = 90 + Math.random() * 160) {
    const t = settings();
    if (over || view || t.calm || t.fxGlitch === false || still.matches) return;
    title.classList.add('glitch');
    title.style.setProperty('--g', (Math.random() < .5 ? -1 : 1) * (0.6 + Math.random() * .9) + 'px');
    setTimeout(() => title.classList.remove('glitch'), ms);
  }
  (function later() { timer = setTimeout(() => { if (over) return; glitch(); later(); }, 20000 + Math.random() * 26000); })();
  const selected=pendingKey();
  if(selected)confirmPending(selected);else home();
  let quitRequested = false;
  try { quitRequested = sessionStorage.getItem('drifter.quit') === '1'; if (quitRequested) sessionStorage.removeItem('drifter.quit'); } catch { /* storage may be blocked */ }
  try { const url = new URL(location.href); if (url.searchParams.get('quit') === '1') { quitRequested = true; url.searchParams.delete('quit'); history.replaceState(history.state, '', url); } } catch { /* browser history may be restricted */ }
  if (quitRequested) {clearPending();exit(true);}
  return { glitch };
}
