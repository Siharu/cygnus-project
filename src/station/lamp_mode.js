// ===== CYGNUS — 3-STATE FIELD LAMP (High / Low / Off) =====
// Pure module per docs/PROGRESSION_AND_AI_SPEC.md §1.1 & §1.2.
// High Beam extends fog/night sight & pushes Noire back at 1.6x oil burn;
// Off cuts visibility to slip past White and Deaf Disabled, at the risk of Glowbub dark-latch.

export const LAMP_MODES = ['low', 'high', 'off'];

export const LAMP_CFG = {
  baseBurnPerSec: 0.0014,   // ~12 min continuous Low Beam on a full tank
  highBurnMul: 1.6,         // High Beam consumes oil at 1.6x rate
  refillIndoorsPerSec: 0.25,// refills quickly when resting/sheltering indoors at Station 01
  modes: {
    low: {
      label: 'Low beam',
      radius: 10.5,
      intensity: 0.95,
      fogSightBonus: 0,
      noirePushback: 0,
      skothFreezeCos: 0.788,  // ±38° standard look cone
      stealthDetectMul: 1.0,
    },
    high: {
      label: 'High beam',
      radius: 15.2,           // +45% sight/light reach
      intensity: 1.65,
      fogSightBonus: 0.45,
      noirePushback: 3.0,     // pushes Noire back 3.0 m
      skothFreezeCos: 0.616,  // ±52° widened freeze cone
      stealthDetectMul: 1.35, // brighter beacon -> easier for visual hunters to spot
    },
    off: {
      label: 'Lamp off',
      radius: 0,
      intensity: 0,
      fogSightBonus: 0,
      noirePushback: 0,
      skothFreezeCos: 0.788,
      stealthDetectMul: 0.55, // harder for visual hunters (Deaf/White) to spot
    },
  },
};

export function createLampState() {
  return {
    mode: 'low',
    oil: 1.0,                 // 0..1
  };
}

export function lampSpec(lamp) {
  const mode = (lamp && lamp.oil <= 0.001) ? 'off' : (lamp?.mode || 'low');
  return LAMP_CFG.modes[mode] || LAMP_CFG.modes.low;
}

export function cycleLampMode(lamp) {
  if (!lamp) return 'low';
  if (lamp.oil <= 0.001) {
    lamp.mode = 'off';
    return 'off';
  }
  const idx = LAMP_MODES.indexOf(lamp.mode);
  lamp.mode = LAMP_MODES[(idx + 1) % LAMP_MODES.length];
  return lamp.mode;
}

export function stepLamp(lamp, dt, { indoors = false, atStation = false } = {}) {
  if (!lamp || dt <= 0) return { mode: 'low', depleted: false };
  if (indoors && atStation) {
    lamp.oil = Math.min(1, lamp.oil + LAMP_CFG.refillIndoorsPerSec * dt);
    return { mode: lamp.mode, depleted: false };
  }
  if (lamp.mode === 'off') return { mode: 'off', depleted: false };
  const mul = lamp.mode === 'high' ? LAMP_CFG.highBurnMul : 1.0;
  const prev = lamp.oil;
  lamp.oil = Math.max(0, lamp.oil - LAMP_CFG.baseBurnPerSec * mul * dt);
  if (lamp.oil <= 0 && prev > 0) {
    lamp.mode = 'off';
    return { mode: 'off', depleted: true };
  }
  return { mode: lamp.mode, depleted: false };
}
