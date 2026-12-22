// ===== RAIN OF OBSEDIA — what black rain does. It only shows effects; nothing here explains them.
//   mood: 'normal' · 'calm' (it is falling: they stand and look up) · 'surge' (just stopped: they are worse than before)
const SURGE = 90; // seconds
// Solid shelter stops direct exposure; sparse canopy and light wind lee do not.
export const obsediaSheltered = (room, roofed = 0) => room >= 0 || roofed >= .85;
export function createObsedia() {
  const o = { mood: 'normal', exposed: false, slow: 1, drain: 1, notice: 1, haste: 1, left: 0 };
  // black: 0..1 how much black rain is in the air; sheltered: enclosed room or solid overhead roof
  o.update = (dt, black, sheltered) => {
    const was = o.mood;
    if (black > .3) { o.mood = 'calm'; o.left = SURGE; }
    else if (o.left > 0) { o.left = Math.max(0, o.left - dt); o.mood = o.left ? 'surge' : 'normal'; }
    else o.mood = 'normal';
    o.exposed = black > .3 && !sheltered;
    o.slow = o.exposed ? .68 : 1;
    o.drain = o.exposed ? 2.2 : 1;
    o.notice = o.mood === 'surge' ? 1.45 : 1;
    o.haste = o.mood === 'surge' ? 1.25 : 1;
    return o.mood === was ? null : o.mood; // the change, if there was one
  };
  return o;
}
