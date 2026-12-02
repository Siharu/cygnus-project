// ===== CONTROLS — the one list shown by the help panel (?) and the Settings controls tab. Keys are fixed in code, so this is a reference, not a rebinding screen.
export const KEYS = [['WASD','walk'],['Shift','run / slide on rope'],['Space','swing'],['E','examine'],['Click','Shu or Bimo'],['R','rest'],['Tab','logbook'],['B','field bag'],['G','chart'],['C','sneak'],['F','Bimo scouts'],['Q','use quick item'],['O','save / settings'],['N','compass'],['M','mute'],['H','this help'],['Esc','close']];
export const TAPS = [['Drag left','walk (far = run)'],['Tap right','examine'],['Tap pal','Shu or Bimo'],['Hold right','swing'],['2x tap left','rest'],['Top right','logbook']];
// keys for tools the story has not reached yet stay off the list
const NEED = { logbook: 'log', 'field bag': 'bag', chart: 'map', sneak: 'sneak', 'Bimo scouts': 'scout', 'use quick item': 'bag', compass: 'compass' };
export const known = (k, unlocked) => { const need = NEED[k[1]]; return !need || !!unlocked?.[need]; };
