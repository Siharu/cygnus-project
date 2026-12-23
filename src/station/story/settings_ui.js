// ===== UNIFIED SETTINGS UI — shared renderer and handlers for both the title menu and in-game menu.
import { DEFAULT_KEYS, cloneSettings, applyCalmPreset } from './core.js';
import { KEY_ACTIONS, TAPS, keyLabel, rebindKey } from './controls.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

export const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
export const fsSupported = () => {
  const d = document.documentElement;
  return !!(d.requestFullscreen || d.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
};
export const fsOn = () => !!fsEl();

const slider = (key, label, min, max, step, val, unit = '%') =>
  `<div class="set"><label for="s-${key}">${label}</label><input type="range" id="s-${key}" data-set-range="${key}" min="${min}" max="${max}" step="${step}" value="${val}" aria-valuetext="${val}${unit}"><output for="s-${key}">${val}${unit}</output></div>`;

const toggleBtn = (key, label, on, warnWhenOn = false) =>
  `<button type="button" data-set-act="toggle:${key}" class="${on ? (warnWhenOn ? 'warn' : 'on') : ''}" aria-pressed="${!!on}">${label}: ${on ? 'on' : 'off'}</button>`;

export function renderAudioSection(t) {
  const pct = v => Math.round((v ?? 1) * 100);
  return (
    slider('vol', 'Master volume', 0, 100, 5, pct(t.vol)) +
    slider('volAmb', 'Ambience', 0, 100, 5, pct(t.volAmb)) +
    slider('volMusic', 'Story music', 0, 100, 5, pct(t.volMusic ?? .65)) +
    slider('volRadio', 'Radio & voice', 0, 100, 5, pct(t.volRadio)) +
    slider('volSfx', 'Effects', 0, 100, 5, pct(t.volSfx)) +
    `<p class="row">${toggleBtn('mute', 'Mute all', !!t.mute, true)}</p>` +
    `<p class="dim">Ambience covers wind, rain, river and relay hum. Story music only plays at key moments. <kbd>${esc(keyLabel(t.keys?.mute || 'KeyM'))}</kbd> mutes.</p>`
  );
}

// Presets touch rendering only. Preserve accessibility, time and brightness.
export const graphicsPresets = {
  Low: { gfx:1, envTier:0, qWeather:0.25, qShadows:false, qHalos:false },
  Medium: { gfx:1.5, envTier:1, qWeather:0.6, qShadows:true, qHalos:false },
  High: { gfx:2, envTier:2, qWeather:1, qShadows:true, qHalos:true }
};

export function renderDisplaySection(t, { confirmReset = false } = {}) {
  const pct = v => Math.round((v ?? 1) * 100);
  const presets = Object.keys(graphicsPresets);
  const active = presets.find(name => Object.entries(graphicsPresets[name]).every(([key,v]) => t[key] === v));
  const gfxBtn = (v, label) =>
    `<button type="button" data-set-act="val:gfx:${v}" class="${t.gfx === v ? 'on' : ''}" aria-pressed="${t.gfx === v}">${label}</button>`;
  const atmosphere = ['Auto', 'Low', 'Standard', 'Full'].map((label, i) => {
    const selected = (t.envTier ?? -1) === i - 1;
    return `<button type="button" data-set-act="val:envTier:${i - 1}" class="${selected ? 'on' : ''}" aria-pressed="${selected}">${label}</button>`;
  }).join('');
  const wxBtn = (v, label) =>
    `<button type="button" data-set-act="val:qWeather:${v}" class="${t.qWeather === v ? 'on' : ''}" aria-pressed="${t.qWeather === v}">${label}</button>`;
  const tod = t.tod || 'cycle';
  const todBtn = (v, label) =>
    `<button type="button" data-set-act="val:tod:${v}" class="${tod === v ? 'on' : ''}" aria-pressed="${tod === v}">${label}</button>`;
  return (
    `<h3>Readability &amp; accessibility</h3>` +
    slider('worldZoom', 'World zoom (isometric)', 100, 150, 5, pct(t.worldZoom)) +
    `<p class="dim">Magnify the isometric world and follow the Drifter more closely. Perspective and cinematic shots are unchanged. The map has its own zoom.</p>` +
    slider('text', 'Text size', 85, 130, 5, pct(t.text)) +
    slider('hud', 'HUD size', 85, 130, 5, pct(t.hud)) +
    `<p class="dim">Text size enlarges menus and subtitles. HUD size enlarges the receiver, objective and interaction labels. Touch targets stay at least 44 pixels.</p>` +
    slider('bright', 'Brightness', 75, 135, 5, pct(t.bright)) +
    `<h4>Reduced effects</h4><p class="row">${toggleBtn('calm', 'Reduced effects (all)', !!t.calm)}</p>` +
    `<p class="row">${toggleBtn('fxRain', 'Rain overlay', t.fxRain !== false)}${toggleBtn('fxFlash', 'Flashes', t.fxFlash !== false)}${toggleBtn('fxGlitch', 'Signal glitch', t.fxGlitch !== false)}${toggleBtn('fxSway', 'Motion / sway', t.fxSway !== false)}</p>` +
    `<h3>Graphics</h3><h4>Quality preset${active ? '' : ' · Custom'}</h4>
      <p class="row">${presets.map(name => `<button type="button" data-set-act="preset:${name}" class="${active === name ? 'on' : ''}" aria-pressed="${active === name}">${name}</button>`).join('')}</p>
      <h4>Display mode</h4><p class="row">${fsSupported() ? `<button type="button" data-set-act="fs">${fsOn() ? 'Leave fullscreen' : 'Fullscreen'}</button>` : '<span class="dim">Fullscreen is not available in this browser.</span>'}</p>` +
    `<h4>Time of day</h4><p class="row">${todBtn('cycle', 'Cycle')}${todBtn('dawn', 'Dawn')}${todBtn('day', 'Day')}${todBtn('dusk', 'Dusk')}${todBtn('night', 'Night')}</p>` +
    `<p class="row">${toggleBtn('mood', 'Moody atmosphere', t.mood !== false)}</p>` +
    `<p class="row">${toggleBtn('cinematicBars', 'Cinematic black bars', !!t.cinematicBars)}</p>` +
    `<h4>Render scale</h4><p class="row">${gfxBtn(1, 'Light 1×')}${gfxBtn(1.5, 'Standard 1.5×')}${gfxBtn(2, 'Sharp 2×')}</p>` +
    `<h4>Quality</h4><p class="row"><span class="dim">Atmosphere </span>${atmosphere}</p>` +
    `<p class="row"><span class="dim">Weather density </span>${wxBtn(0.25, 'Low')}${wxBtn(0.6, 'Med')}${wxBtn(1, 'Full')}</p>` +
    `<p class="row">${toggleBtn('qShadows', 'Shadows', t.qShadows !== false)}${toggleBtn('qHalos', 'Light halos', t.qHalos !== false)}${toggleBtn('outline', 'Drifter outline', t.outline !== false)}</p>` +
    `<p class="row">${toggleBtn('pauseBlur', 'Pause on tab switch', t.pauseBlur !== false)}</p>` +
    `<p class="row"><button type="button" data-set-act="reset" class="${confirmReset ? 'warn' : ''}">${confirmReset ? 'Press again to reset' : 'Reset all settings'}</button></p>` +
    `<details class="devbox"${t.dev ? ' open' : ''}><summary aria-label="Developer options"><span class="pen"></span></summary><p class="row">${toggleBtn('dev', 'Dev mode', !!t.dev)}</p>` +
    (t.dev ? `<p class="row">${['Station', 'Silvan', 'City', 'Overlook', 'Meadow', 'Rain Road', 'Embankment', 'Military Base'].map((n, i) => `<button type="button" data-set-act="go:${i}">${n}</button>`).join('')}</p><p class="dim">Pick a place in game, then close this menu.</p>` : '') + `</details>`
  );
}

export function renderControlsSection(t, { touch = false, unlocked = null, listening = null, rebindMsg = '', fieldStatus = '' } = {}) {
  const currentStatus=fieldStatus?`<article class="field-status-ref" aria-label="Current field status"><h4>Current field status</h4><p>${esc(fieldStatus)}</p></article>`:'';
  const fieldGuide = `<details class="field-guide-ref"><summary>Field HUD guide</summary><p>Open the top-left receiver to see time, weather, radio signal and food/water reserves. Signal pips are not health. Food and water bars appear automatically when reserves run low. Damp, chilled and cold are exposure warnings; shelter and rest indoors help.</p><p>The amber marker points to the next route step. Follow it through doors or gates instead of walking directly into an obstacle.</p>${unlocked?.assignments||unlocked?.log?'<p>Use the Logbook to read and track assignments. Observations are facts; assessments in ThinkThunk are possible explanations, not proof.</p>':''}</details>`;
  if (touch) {
    const visible=TAPS.filter(([,v])=>!unlocked||v!=='logbook'||!!(unlocked.log||unlocked.assignments));
    return currentStatus+`<dl class="keys">${visible.map(([k, v]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="dim">Touch controls.</p>${fieldGuide}`;
  }
  const keys = { ...DEFAULT_KEYS, ...(t.keys || {}) };
  const rows = KEY_ACTIONS.filter(a => !a.need || !unlocked || unlocked[a.need] || (a.need==='log' && unlocked.assignments)).map(a => {
    const active = listening === a.id;
    return `<div class="keyrow"><span>${esc(a.label)}</span><button type="button" data-set-act="rebind:${a.id}" class="${active ? 'on' : ''}">${active ? 'Press a key…' : esc(keyLabel(keys[a.id]))}</button></div>`;
  }).join('');
  return (
    currentStatus+(rebindMsg ? `<p class="rebind-msg">${esc(rebindMsg)}</p>` : '') +
    `<div class="keygrid">${rows}</div>` +
    `<p class="row"><button type="button" data-set-act="resetkeys">Reset keys</button></p>` +
    `<p class="dim">Select any action, then press a new key. Esc cancels.</p>${fieldGuide}`
  );
}

export function renderAllSettingsSections(t, opts = {}) {
  return (
    `<h3>Audio</h3>${renderAudioSection(t)}` +
    `${renderDisplaySection(t, opts)}` +
    `<h3>Controls</h3>${renderControlsSection(t, opts)}`
  );
}

export function applySettingAction(settings, act, state = {}) {
  const [kind, key, val] = act.split(':');
  if (kind === 'preset' && Object.hasOwn(graphicsPresets, key)) {
    Object.assign(settings, graphicsPresets[key]);
    return { changed: true, redraw: true };
  }
  if (kind === 'toggle') {
    if (key === 'calm') {
      applyCalmPreset(settings, !settings.calm);
    } else {
      settings[key] = !settings[key];
      if (['fxRain', 'fxFlash', 'fxGlitch', 'fxSway'].includes(key)) {
        settings.calm = !settings.fxRain && !settings.fxFlash && !settings.fxGlitch && !settings.fxSway;
      }
    }
    return { changed: true, redraw: true };
  }
  if (kind === 'val') {
    settings[key] = key === 'tod' ? val : +val;
    return { changed: true, redraw: true };
  }
  if (kind === 'reset') {
    if (!state.confirmReset) return { changed: false, confirmReset: true, redraw: true };
    Object.assign(settings, cloneSettings());
    return { changed: true, confirmReset: false, redraw: true, notice: 'Settings reset.' };
  }
  if (kind === 'resetkeys') {
    settings.keys = { ...DEFAULT_KEYS };
    return { changed: true, listening: null, rebindMsg: 'Keys reset to defaults.', redraw: true };
  }
  if (kind === 'rebind') {
    return { changed: false, listening: state.listening === key ? null : key, rebindMsg: '', redraw: true };
  }
  if (kind === 'go') return { changed: false, goMap: +key, redraw: false };
  if (kind === 'fs') {
    return { changed: false, fs: true, redraw: false };
  }
  return { changed: false, redraw: false };
}

export function handleRebindKeydown(settings, listening, code) {
  if (!listening) return null;
  if (code === 'Escape') return { done: true, ok: false, listening: null, msg: 'Cancelled.' };
  const res = rebindKey(settings.keys, listening, code);
  if (!res.ok) return { done: true, ok: false, listening: null, msg: res.error };
  settings.keys = res.bindings;
  return { done: true, ok: true, listening: null, msg: '' };
}
