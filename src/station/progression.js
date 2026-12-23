const ranks = ['Basic', 'Familiar', 'Practiced', 'Skilled', 'Mastered'];
// A little field experience within the first rank, never synthetic journal entries.
const baseline = [.4, .6, .25, .35];
const recoveryPct = (index,rank) => (rank || baseline[index]) * 2.5;
// Existing flags survive loading, so repeated interactions cannot farm credit.
const routines = ['bedClaimed', 'meal', 'waterStored', 'serviced', 'backup', 'checkedBimo', 'checkedShu'];
const skills = [
  ['Weapon familiarity', 'hits landed', [0, 5, 18, 45, 90]],
  ['Survival', 'field practice', [0, 30, 120, 300, 600]],
  ['Exploration', 'places visited or verified', [0, 1, 3, 5, 7]],
  ['Enemy knowledge', 'distinct Husk notes', [0, 1, 3, 5, 7]]
];
const count = n => Number.isFinite(n) && n > 0 ? n : 0;
const level = (value, thresholds) => thresholds.filter(n => value >= n).length - 1;

export function profile(state) {
  const completed = routines.filter(key => state.flags?.[key]).length;
  const values = [
    count(state.practice?.hits), Math.floor(count(state.practice?.rain)) + completed * 10,
    Object.values(state.places).filter(p => ['visited','verified'].includes(p?.state)).length,
    new Set(state.notes.filter(n => /^husk-/.test(n.id)).map(n => n.id)).size
  ];
  return skills.map(([name, unit, thresholds], i) => {
    const value = values[i];
    const rank = level(value, thresholds);
    const next = thresholds[rank + 1];
    const earned = next ? (value - thresholds[rank]) / (next - thresholds[rank]) : 0;
    const fraction = rank ? earned : baseline[i] + earned * (1 - baseline[i]);
    return {name, unit, value, ...(i === 1 ? {routines: completed} : {}), rank, recovery: recoveryPct(i,rank), title:ranks[rank], next, fraction, score:(rank + fraction)/4};
  });
}

export function createProgression(read, toast) {
  let current, practice, levels, reviewIn = 0;
  const pending = new Map();
  function sync() {
    const state = read();
    if (state !== current) {
      current = state;
      reviewIn = 0;
      pending.clear(); // a different save never inherits another slot's rank notices
      practice = state.practice = {hits:count(state.practice?.hits), rain:count(state.practice?.rain)};
      levels = profile(state).map(row => row.rank);
    }
  }
  function advance(index, value) {
    const thresholds = skills[index][2];
    if (value >= thresholds[levels[index]+1]) {
      levels[index] = level(value, thresholds);
      pending.set(index,skills[index][0] + ' · ' + ranks[levels[index]]);
    }
  }
  function flush() {
    // The UI can refuse a low-priority notice while a field observation is
    // being read. Preserve the most recent rank and retry in a free frame.
    for (const [index,message] of pending) {
      if (toast(message) !== false) pending.delete(index);
      break;
    }
  }
  return {
    hit() {
      sync();
      advance(0, ++practice.hits);
      flush();
    },
    travel(dt, exposed) {
      sync();
      if (exposed) practice.rain += count(dt);
      reviewIn -= dt;
      if (reviewIn <= 0) {
        reviewIn = 1;
        const rows = profile(current);
        for (const i of [1,2,3]) advance(i, rows[i].value);
      }
      flush();
    },
    recovery(index) {
      sync();
      return 1 + recoveryPct(index,levels[index]) / 100;
    }
  };
}
