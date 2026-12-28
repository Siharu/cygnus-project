// ===== UNIFIED SETTINGS UI — shared renderer and handlers for both the title menu and in-game menu.
import { DEFAULT_KEYS, cloneSettings, applyCalmPreset } from './core.js';
import { KEY_ACTIONS, TAPS, keyLabel, rebindKey } from './controls.js';
import {DEV_AREA_GROUPS,devAreaById} from './dev_areas.js';
import {DEV_WEATHER,validDevWeather} from './dev_session.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

export const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
export const fsSupported = () => {
  const d = document.documentElement;
  return !!(d.requestFullscreen || d.webkitRequestFullscreen) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
};
export const fsOn = () => !!fsEl();

// Paint the genuine native range input (never substitute a div with fake slider
// semantics). Both settings screens share these coordinates; zoom/brightness/
// accessibility values have nonzero minima, so the fill is range-relative.
export function rangeFill(value, min, max) {
  const lo = Number(min), hi = Number(max), n = Number(value);
  return Number.isFinite(n) && Number.isFinite(lo) && Number.isFinite(hi) && hi > lo
    ? Math.min(100, Math.max(0, (n-lo)/(hi-lo)*100)) : 0;
}

const slider = (key, label, min, max, step, val, unit = '%') =>
  `<div class="set"><label for="s-${key}">${label}</label><input type="range" id="s-${key}" data-set-range="${key}" min="${min}" max="${max}" step="${step}" value="${val}" aria-valuetext="${val}${unit}" style="--range-fill:${rangeFill(val,min,max)}%"><output for="s-${key}">${val}${unit}</output></div>`;

// A single delegated painter updates the track from the actual native value on
// click, drag, touch, keyboard or browser accessibility input. The existing
// title/in-game handlers still own settings persistence and announced values.
export function syncRangeFill(input) {
  input.style.setProperty('--range-fill', rangeFill(input.value,input.min,input.max)+'%');
}
if (typeof document !== 'undefined' && document.addEventListener) {
  const paint = e => {
    const input = e.target;
    if (input?.matches?.('input[type="range"][data-set-range]')) syncRangeFill(input);
  };
  document.addEventListener('input', paint, true);
  document.addEventListener('change', paint, true);
}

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

export function renderDisplaySection(t, { confirmReset = false, devTools = null } = {}) {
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
    `<p class="row">${toggleBtn('combatCueContrast', 'High-contrast combat cues', !!t.combatCueContrast)}</p>` +
    `<p class="dim">Makes supported creature movements easier to distinguish. No attack predictions or timing instructions.</p>` +
    `<p class="row">${toggleBtn('showCombatStamina', 'Show stamina', !!t.showCombatStamina)}</p>` +
    `<p class="dim">Optional numeric stamina in the receiver in every area. Stamina still matters when hidden.</p>` +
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
    renderDeveloper(t,devTools)
  );
}

// Dev mode is a read-only visual inspection preference. Test controls enter a
// separate, explicitly non-saving sandbox; merely displaying diagnostics never does.
const diagnosticLayers=[
 {key:'devPlacement', label:'Placement bounds', color:'#42d8f0', meaning:'Cyan · asset footprint and anchor'},
 {key:'devOverlap', label:'Suspected overlap', color:'#ff5757', meaning:'Coral · footprint intersection (not proof of mesh collision)'},
 {key:'devOversize', label:'Unusual footprint', color:'#ffc04d', meaning:'Amber · unusually large bounds for review'}
];
export function renderDeveloper(t,tools=null){
 const on=t.dev===true, sandbox=tools?.sandbox===true;
 const title='<details class="devbox"'+((on||sandbox)?' open':'')+'><summary aria-label="Developer options"><span class="pen"></span><span>Developer options</span></summary>';
 const toggle=toggleBtn('dev','Dev mode',on);
 const intro='<p class="row">'+toggle+'</p><p class="dim">Inspect the island without changing objectives, progress, saves or story. Switch diagnostics on or off at any time. The Playtest Debug window appears at the top right; mark an issue, copy or download its local report. Asset overlay layers are optional.</p>';
 const endSandbox=sandbox?'<p role="status" class="dim">Test sandbox active. Normal progress is protected; test progress is not saved.</p><p class="row"><button type="button" class="warn" data-set-act="dev-end">End test sandbox · return to title</button></p>':'';
 if(!on)return title+intro+endSandbox+'</details>';
 const layers='<h3>Asset diagnostics</h3><p class="dim">Show color-coded asset placement and possible issues in the active area. These are inspection hints, not automatic fixes.</p>'+diagnosticLayers.map(layer=>
   '<p class="row">'+toggleBtn(layer.key,layer.label,t[layer.key]===true)+'<span class="dim"><span aria-hidden="true" style="color:'+layer.color+'">■ </span>'+esc(layer.meaning)+'</span></p>'
 ).join('');
 if(!tools?.started)return title+intro+layers+endSandbox+'<p class="dim">Diagnostics apply after you start or continue the game. Area, weather and enemy testing is available separately in-game.</p></details>';
 const ready=!!tools.ready,disabled=ready?'':' disabled';
 const button=(action,label,on=false,blocked=false)=>
  '<button type="button" data-set-act="'+esc(action)+'" class="'+(on?'on':'')+'" aria-pressed="'+!!on+'"'+(blocked?' disabled':disabled)+'>'+esc(label)+'</button>';
 const groups=DEV_AREA_GROUPS.filter(g=>!g.areas.some(a=>a.spoiler)).map(g=>'<h4>'+esc(g.label)+'</h4><p class="dev-grid">'+g.areas.map(a=>button('go:'+a.id,a.label)).join('')+'</p>').join('');
 const spoiler=DEV_AREA_GROUPS.find(g=>g.areas.some(a=>a.spoiler));
 const enemies=Array.isArray(tools.enemyKinds)?tools.enemyKinds:[];
 const spawnOk=tools.spawnAllowed===true;
 const selected=enemies.find(x=>x.id===tools.enemyKind)?.id||enemies[0]?.id;
 const count=Math.min(3,Math.max(1,Number(tools.spawnCount)||1));
 const sandboxIntro='<details class="dev-spoilers" open><summary>Separate test sandbox · changes are not saved</summary><p class="dim">Area jumps, weather overrides and enemy spawns enter a non-saving test sandbox. Save normal progress before using these actions. Turning the visual diagnostics off does not end an active sandbox.</p>';
 return title+intro+layers+endSandbox+sandboxIntro+'<h3>Area jump</h3>'+groups+
   (spoiler?'<details class="dev-spoilers"><summary>Optional test · spoilers</summary><p class="dim">Direct test entry, no route is displayed.</p><p class="dev-grid">'+spoiler.areas.map(a=>button('go:'+a.id,a.label)).join('')+'</p></details>':'')+
   '<h3>Weather</h3><p class="dim">Current: '+esc(tools.weatherNow||'—')+' · '+(tools.weatherOverride==='auto'?'dynamic':'override')+'. Existing rain/flash accessibility effects still apply.</p><p class="dev-grid">'+DEV_WEATHER.map(w=>button('dev-weather:'+w.id,w.label,tools.weatherOverride===w.id)).join('')+'</p>'+
   '<h3>Enemy spawning</h3><p class="dim">'+esc(tools.spawnReason||'Spawn nearby on safe, legal ground. Test actors are removed when changing area.')+'</p><p class="dev-grid">'+enemies.map(k=>button('dev-kind:'+k.id,k.label,k.id===selected,!spawnOk)).join('')+'</p>'+
   '<p class="dev-grid">'+[1,2,3].map(n=>button('dev-number:'+n,n+' at a time',count===n,!spawnOk)).join('')+'</p>'+
   '<p role="status" class="dim">Test actors: '+esc(tools.enemyCount||0)+' / '+esc(tools.enemyCap||6)+'</p><p class="dev-grid">'+button('dev-spawn','Spawn selected',false,!spawnOk||!selected)+button('dev-clear','Clear test actors',false,!tools.enemyCount)+'</p></details></details>';
}

export function renderControlsSection(t, { touch = false, unlocked = null, listening = null, rebindMsg = '', fieldStatus = '' } = {}) {
  const currentStatus=fieldStatus?`<article class="field-status-ref" aria-label="Current field status"><h4>Current field status</h4><p>${esc(fieldStatus)}</p></article>`:'';
  const fieldGuide = `<details class="field-guide-ref"><summary>Field HUD guide</summary><p>Press Tab on keyboard or tap RX on touch to open your receiver: ID, time, weather, signal, food/water reserves, field records and settings. Signal pips are not health. Food and water bars appear automatically when reserves run low. Damp, chilled and cold are exposure warnings; shelter and rest indoors help.</p><p>The amber marker points to the next route step. Follow it through doors or gates instead of walking directly into an obstacle.</p>${unlocked?.assignments||unlocked?.log?'<p>Use the Logbook to read and track assignments. Observations are facts; assessments in ThinkThunk are possible explanations, not proof.</p>':''}</details>`;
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
      if (diagnosticLayers.some(layer=>layer.key===key)) {
        if (settings.dev!==true) return {changed:false,redraw:false};
        settings[key] = settings[key]===false;
      } else settings[key] = !settings[key];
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
  if (kind==='go') return settings.dev===true&&devAreaById(key)?{changed:false,goArea:key,redraw:false}:{changed:false,redraw:false};
  if (kind==='dev-end') return {changed:false,devAction:kind,redraw:false};
  if (kind.startsWith('dev-')) {
    if(settings.dev!==true)return {changed:false,redraw:false};
    if(kind==='dev-weather'&&validDevWeather(key))return {changed:false,devAction:kind,value:key,redraw:true};
    if(kind==='dev-kind'&&/^[a-z0-9_-]+$/.test(key||''))return {changed:false,devAction:kind,value:key,redraw:true};
    if(kind==='dev-number'&&['1','2','3'].includes(key))return {changed:false,devAction:kind,value:+key,redraw:true};
    if(['dev-spawn','dev-clear'].includes(kind))return {changed:false,devAction:kind,redraw:true};
    return {changed:false,redraw:false};
  }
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
