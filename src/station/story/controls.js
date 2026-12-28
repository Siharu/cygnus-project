// ===== CONTROLS — shared key table, rebinding with conflict detection, and help/settings display.
import { DEFAULT_KEYS } from './core.js';

export const KEY_ACTIONS = [
  { id: 'up', label: 'walk up' },
  { id: 'down', label: 'walk down' },
  { id: 'left', label: 'walk left' },
  { id: 'right', label: 'walk right' },
  { id: 'run', label: 'run / slide on rope' },
  { id: 'swing', label: 'tap repel / hold stagger' },
  { id: 'roll', label: 'roll (alternate)' },
  { id: 'act', label: 'examine / interact' },
  { id: 'focus', label: 'cycle nearby interaction' },
  { id: 'note', label: 'note what I see' },
  { id: 'rest', label: 'rest' },
  { id: 'log', label: 'pocket receiver' },
  { id: 'bag', label: 'field bag', need: 'bag' },
  { id: 'map', label: 'chart', need: 'map' },
  { id: 'sneak', label: 'tap roll / hold crouch' },
  { id: 'scout', label: 'Bimo scouts', need: 'scout' },
  { id: 'quick', label: 'use quick item', need: 'bag' },
  { id: 'menu', label: 'save / settings' },
  { id: 'compass', label: 'compass', need: 'compass' },
  { id: 'mute', label: 'mute' },
  { id: 'help', label: 'this help' },
];

export const KEYS = [['WASD','walk'],['Shift','run / slide on rope'],['Space','tap repel / hold stagger'],['V','roll (alternate)'],['E','examine / interact'],['X','cycle nearby interaction'],['T','note what I see'],['Click','companion'],['R','rest'],['Tab','pocket receiver'],['B','field bag'],['G','chart'],['C','tap roll / hold crouch'],['F','Bimo scouts'],['Q','use quick item'],['O','save / settings'],['N','compass'],['M','mute'],['H','this help'],['Esc','close']];
export const TAPS = [['Drag left','walk (far = run)'],['Tap right','examine'],['Tap next','cycle nearby interaction'],['Tap pal','companion'],['Hold right','swing'],['Swipe right side','roll'],['Dodge button','tap roll / hold crouch'],['2x tap left','rest'],['RX button','pocket receiver']];
// keys for tools the story has not reached yet stay off the list
const NEED = { logbook: 'log', 'field bag': 'bag', chart: 'map', sneak: 'sneak', 'Bimo scouts': 'scout', 'use quick item': 'bag', compass: 'compass' };
export const known = (k, unlocked) => { const need = NEED[k[1]]; return !need || !!unlocked?.[need] || (need==='log' && !!unlocked?.assignments); };

const LABELS = {
  Space: 'Space', Tab: 'Tab', Escape: 'Esc', Enter: 'Enter',
  ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', ControlRight: 'R-Ctrl',
  AltLeft: 'Alt', AltRight: 'R-Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`',
};
export function keyLabel(code) {
  if (!code) return '?';
  if (LABELS[code]) return LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export function buildKeyList(bindings) {
  const b = { ...DEFAULT_KEYS, ...(bindings || {}) };
  const wasd = b.up === 'KeyW' && b.left === 'KeyA' && b.down === 'KeyS' && b.right === 'KeyD'
    ? [['WASD', 'walk']]
    : [[`${keyLabel(b.up)}/${keyLabel(b.left)}/${keyLabel(b.down)}/${keyLabel(b.right)}`, 'walk']];
  const rest = KEY_ACTIONS.filter(a => !['up', 'down', 'left', 'right'].includes(a.id))
    .map(a => [keyLabel(b[a.id]), a.label]);
  // insert Click -> companion right after examine
  const exIdx = rest.findIndex(r => r[1] === 'examine / interact');
  if (exIdx >= 0) rest.splice(exIdx + 1, 0, ['Click', 'companion']);
  rest.push(['Esc', 'close']);
  return [...wasd, ...rest];
}

export function rebindKey(bindings, action, code) {
  if (!code || code === 'Escape') return { ok: false, bindings, conflict: null, error: 'Escape is reserved for closing screens.' };
  const act = KEY_ACTIONS.find(a => a.id === action);
  if (!act) return { ok: false, bindings, conflict: null, error: 'Unknown action.' };
  const cur = { ...DEFAULT_KEYS, ...(bindings || {}) };
  const norm = code === 'ShiftRight' ? 'ShiftLeft' : code;
  const hit = KEY_ACTIONS.find(a => a.id !== action && cur[a.id] === norm);
  if (hit) return { ok: false, bindings: cur, conflict: hit.id, error: `${keyLabel(norm)} is already used by ${hit.label}.` };
  return { ok: true, bindings: { ...cur, [action]: norm }, conflict: null, error: null };
}

export function codeMatches(eCode, boundCode) {
  if (eCode === boundCode) return true;
  if (boundCode === 'ShiftLeft' && eCode === 'ShiftRight') return true;
  return false;
}
