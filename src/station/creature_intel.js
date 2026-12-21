// ===== CYGNUS — FIELD-VERIFIED CREATURE INTEL BADGES =====
// Unlocks practical sensory, light-polarity, and crowbar interrupt badges on verified
// creature records in the Field Logbook (docs/PROGRESSION_AND_AI_SPEC.md §1.1 & §3 Rank 5).

export const CREATURE_INTEL = {
  skoth: {
    sense: 'Sight + Sound',
    light: 'Watch directly (±38°, High Beam ±52°) to freeze',
    crowbar: 'Heavy stagger knocks back; 2 heavies force retreat',
  },
  glowbub: {
    sense: 'Light-Bound',
    light: 'Stays latched in dark — lead to a lamp or flare',
    crowbar: 'Quick repel knocks it loose',
  },
  noire: {
    sense: 'Shadow-Bound',
    light: 'Avoids lamps; High Beam forces recoil',
    crowbar: 'Heavy stagger interrupts shadow-lash',
  },
  jawie: {
    sense: 'Sound Only (Pack)',
    light: 'Ignores lamps; rain cuts hearing',
    crowbar: 'Four head lengths. Sidestep. Street props give way.',
  },
  white: {
    sense: 'Edge-of-Light',
    light: 'Holds at lamp rim; lamp Off to crouch past',
    crowbar: 'Heavy stagger buys escape window',
  },
  bloater: {
    sense: 'Caller (48 m) • Bone burst',
    light: 'Take solid cover. Surviving means it can regrow.',
    crowbar: 'Heavy stagger cancels scream swell',
  },
  disabled_blind: {
    sense: 'Sound Only',
    light: 'Ignores lamps completely',
    crowbar: 'Crouch quietly or Heavy stagger',
  },
  disabled_deaf: {
    sense: 'Sight Only',
    light: 'Lamp Off cuts sight range sharply',
    crowbar: 'Bait linear rush into cover',
  },
  disabled_crippled: {
    sense: 'Low Ambush (Short Leash)',
    light: 'Eye-glint catches beams behind debris',
    crowbar: 'Quick repel interrupts ankle grab',
  },
  infected_think: { sense: 'Mimic (Quiet Tell)', light: 'Give wide berth', crowbar: 'Heavy stagger breaks pursuit' },
  infected_talk:  { sense: 'Mimic (Echo Tell)',  light: 'Keep lamp off its back', crowbar: 'Heavy stagger breaks pursuit' },
  infected_trick: { sense: 'Mimic (Stalk Tell)', light: 'High Beam forces brief recoil', crowbar: 'Quick repel breaks lunge' },
  infected_build: { sense: 'Mimic (Dash Tell)',  light: 'Sidestep straight dash', crowbar: 'Heavy stagger on stall' },
  infected_see:   { sense: 'Mimic (Scan Tell)',  light: 'Cross behind slow scan arc', crowbar: 'Heavy stagger breaks pursuit' },
  infected_glitch:{ sense: 'Mimic (Static Tell)',light: 'Radio distortion warns early', crowbar: 'Heavy stagger breaks pursuit' },
  oldbones: {
    sense: 'Seismic Heavy (Territorial)',
    light: 'Ignores lamp pushback; loses dark crouch >5 m',
    crowbar: 'Do not duel — Heavy only flinches briefly',
  },
  ghuul_specimen_b: {
    sense: 'Presence Only',
    light: 'Static interference + companion freeze',
    crowbar: 'Never chases — observe and keep distance',
  },
  aquatic: {
    sense: 'Seafront Sighting Only',
    light: 'Submerges near seawall; never attacks',
    crowbar: 'Report shore sighting to WNCORE',
  },
};

export function creatureKindFromRecordId(id = '') {
  const m = String(id).match(/^husk-(.+)$/);
  if (!m) return null;
  const raw = m[1];
  if (raw === 'skoth_patrol') return 'skoth';
  return CREATURE_INTEL[raw] ? raw : null;
}

// Returns tactical field-intel object only when the record is verified/observed in the field.
export function creatureFieldIntel(note) {
  if (!note) return null;
  const kind = creatureKindFromRecordId(note.id);
  if (!kind) return null;
  if (note.status !== 'field-verified' && note.status !== 'corroborated' && note.status !== 'observed') return null;
  return { kind, ...CREATURE_INTEL[kind] };
}
