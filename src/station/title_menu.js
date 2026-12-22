// ===== MAIN MENU — New game / Continue / Load / Settings / Credits / Exit, over the title scene.
// Uses act one's own saves and settings (story/core.js through the game object) and the shared settings_ui.js renderer.
import { SLOTS } from './story/core.js';
import { OBJECTIVES } from './story/content.js';
import { saveObjective } from './story/guide.js';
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
  let view = null, from = null, over = false, timer = 0;
  let confirmReset = false, listening = null, rebindMsg = '';
  const saves = game.saves, settings = () => game.story.S.settings;
  const go = () => { if (over) return; over = true; clearTimeout(timer); removeEventListener('keydown', key, true); start(); };
  const when = st => { const p = Math.floor(st.play || 0), d = new Date(st.savedAt); return `${Math.floor(p / 60)} min played${isNaN(d) ? '' : ' · ' + esc(d.toLocaleString())}`; };
  const hasAny = () => saves.list().some(s => s.state || s.corrupt);

  function home() {
    view = null; confirmReset = false; listening = null; rebindMsg = '';
    panel.hidden = true; panel.innerHTML = ''; nav.hidden = false;
    nav.querySelector('[data-m="continue"]').setAttribute('aria-disabled', String(!saves.latest()));
    (from || nav.querySelector('[aria-disabled="false"]') || nav.querySelector('button')).focus({ preventScroll: true });
  }
  function show(name, html, focus = true) {
    view = name; nav.hidden = true; panel.hidden = false;
    panel.innerHTML = `<h2>${name}</h2><div class="body">${html}</div><button type="button" data-p="back">Back</button>`;
    if (focus) panel.querySelector('button,input')?.focus({ preventScroll: true });
  }
  function newGame(sure) {
    if (!sure && (saves.latest() || saves.corrupt('auto'))) return show('New game', '<p>This erases the autosave and its backup. Manual slots are kept.</p><button type="button" data-p="erase">Erase and start over</button>');
    try { for (const k of ['auto', 'backup', 'pending']) localStorage.removeItem('drifter.' + k); } catch { /* no storage */ }
    go();
  }
  function load() {
    const rows = saves.list().filter(s => s.state || s.corrupt || SLOTS.includes(s.key)).map(s => {
      const st = s.state, label = s.key === 'auto' ? 'Autosave' : s.key === 'backup' ? 'Previous autosave' : 'Slot ' + s.key.slice(4);
      const info = st ? esc(saveObjective(st, OBJECTIVES)) + '<br>' + when(st) : s.corrupt ? 'Damaged. It cannot be loaded.' : 'Empty';
      return `<button type="button" class="slot" data-p="load" data-k="${s.key}"${st ? '' : ' disabled'}><b>${label}</b><span>${info}</span></button>`;
    }).join('');
    show('Load game', (hasAny() ? '' : '<p>No saved games yet.</p>') + rows);
  }
  function options(keep) {
    const t = settings(), top = panel.querySelector('.body')?.scrollTop || 0;
    show('Settings', renderAllSettingsSections(t, { touch, confirmReset, listening, rebindMsg }), !keep);
    if (keep) {
      const body = panel.querySelector('.body');
      if (body) body.scrollTop = top;
      panel.querySelector(keep)?.focus({ preventScroll: true });
    }
  }
  const credits = () => show('Credits', `<h3>A Different Sky</h3><p>Cygnus Signal Series<br>Haru Nexis Studio</p><p>Released under the MIT Licence.<br>Copyright © 2026 webdevtestwub (see LICENSE).</p>
    <h3>Third party</h3><p>three.js r128 — © 2010–2021 Three.js Authors, MIT.</p><p>Pixelify Sans and Silkscreen fonts — SIL Open Font Licence (licence texts in story/fonts).</p><p>VT323 font — served by Google Fonts.</p>`);
  function exit() {
    show('Exit to desktop', '<p>Closing…</p>');
    window.close();
    setTimeout(() => { if (view === 'Exit to desktop') panel.querySelector('.body').innerHTML = '<p>The browser does not let this page close its own tab. Close the tab to leave, or go back.</p>'; }, 300);
  }

  nav.addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b || b.getAttribute('aria-disabled') === 'true') return;
    from = b; const m = b.dataset.m;
    if (m === 'new') newGame(); else if (m === 'continue') { if (saves.latest()) { try { localStorage.removeItem('drifter.pending'); } catch { /* no storage */ } go(); } }
    else if (m === 'load') load(); else if (m === 'settings') options(); else if (m === 'credits') credits(); else exit();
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
      if (res.changed) { game.applySettings(); game.savePrefs(); }
      if (res.redraw) options(`[data-set-act="${act}"]`);
      return;
    }
    const b = e.target.closest('[data-p]'); if (!b) return;
    const p = b.dataset.p;
    if (p === 'back') home(); else if (p === 'erase') newGame(true);
    else if (p === 'load') { if (!saves.read(b.dataset.k)) return; try { localStorage.setItem('drifter.pending', b.dataset.k); } catch { return; } go(); }
  });
  panel.addEventListener('input', e => {
    const r = e.target.closest('[data-set-range]'); if (!r) return;
    const k = r.dataset.setRange;
    if (r.nextElementSibling) r.nextElementSibling.textContent = r.value + '%';
    if (k === 'vol' || k === 'volAmb' || k === 'volRadio' || k === 'volSfx' || k === 'volMusic' || k === 'bright') {
      settings()[k] = +r.value / 100; game.applySettings(); game.savePrefs();
    }
  });
  panel.addEventListener('change', e => {
    const r = e.target.closest('[data-set-range]'); if (!r) return;
    settings()[r.dataset.setRange] = +r.value / 100; game.applySettings(); game.savePrefs();
  });
  // the pointer and the keys move one selection, as in an old PC menu
  ov.addEventListener('pointerover', e => { const b = e.target.closest('#menu button'); if (b) b.focus({ preventScroll: true }); });
  function key(e) {
    if (!document.getElementById('pn').classList.contains('hide')) return; // the help panel is on top
    if (listening && view === 'Settings') {
      e.preventDefault(); e.stopImmediatePropagation();
      const res = handleRebindKeydown(settings(), listening, e.code);
      if (res) {
        listening = res.listening; rebindMsg = res.msg;
        if (res.ok) { game.applySettings(); game.savePrefs(); }
        options();
      }
      return;
    }
    if (e.code === 'Escape') { if (view) home(); return; }
    const range = e.target.type === 'range';
    const step = e.code === 'ArrowDown' || (e.code === 'KeyS') ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0;
    if (step) { e.preventDefault(); const list = [...(view ? panel : nav).querySelectorAll('button:not([disabled]):not([aria-disabled=true]),input')], i = list.indexOf(document.activeElement);
      list[(i + step + list.length) % list.length]?.focus(); }
    if (['KeyE', 'KeyR', 'Space'].includes(e.code) && !range) e.stopImmediatePropagation(); // world keys stay asleep; Enter and Space still press the button
  }
  addEventListener('keydown', key, true);

  // the title: clean nearly always; now and then the signal slips for a fraction of a second
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  function glitch(ms = 90 + Math.random() * 160) {
    const t = settings();
    if (t.calm || t.fxGlitch === false || still.matches) return;
    title.classList.add('glitch');
    title.style.setProperty('--g', (Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 4) + 'px');
    setTimeout(() => title.classList.remove('glitch'), ms);
  }
  (function later() { timer = setTimeout(() => { if (over) return; glitch(); if (Math.random() < .3) setTimeout(glitch, 320); later(); }, 7000 + Math.random() * 14000); })();
  home();
  return { glitch };
}
