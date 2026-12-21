// Each beat is [fraction of pause, turn in eighths, idle pose].
// Only use resting poses here. The warning, scream and strike clips belong to combat.
const hold = [[0,0,0],[.15,0,1],[.22,0,2],[.76,0,3],[.82,0,2],[.9,0,1]];
const glance = [[0,0,0],[.14,0,1],[.22,1,2],[.33,1,3],[.7,1,4],[.85,0,5]];
const doubleTake = [[0,0,0],[.12,1,2],[.26,0,0],[.4,1,3],[.71,1,4],[.85,0,5]];
const scan = [[0,0,0],[.14,1,1],[.34,1,2],[.45,0,3],[.58,-1,3],[.78,-1,4],[.9,0,5]];
const slump = [[0,0,0],[.18,0,1],[.34,0,2],[.4,0,3],[.47,0,4],[.8,0,3],[.93,0,5]];

// Minimum rest, extra rest, possible performances. The blind Husk
// listens, the deaf one checks both sides of the road.
const habits = {
  skoth: [1.6,1.6,hold,glance,hold,doubleTake],
  jawie: [.65,.75,doubleTake,glance],
  white: [1.9,1.4,hold,glance],
  bloater: [2.3,1.7,slump,hold],
  disabled_blind: [1.5,1.3,glance,hold],
  disabled_deaf: [1.6,1.1,scan,glance],
  disabled_crippled: [2.1,1.2,slump,hold],
};

function variation(m) {
  m.seed = (Math.imul(m.seed,1664525) + 1013904223) >>> 0;
  return m.seed / 4294967296;
}

export function huskMotion(id,kind) {
  const habit = habits[kind];
  if (!habit) return null;
  const m = {seed:17, habit, beat:null, pose:0, foot:0, wait:0, elapsed:0};
  for (const c of id) m.seed = (Math.imul(m.seed,31) + c.charCodeAt(0)) >>> 0;
  m.foot = variation(m);
  m.wait = 1.3 + 4.7 * variation(m);
  return m;
}

// Called only after sensing, when the actor is free to patrol. Turning
// here changes the actual next sight cone. Never aim at an unseen player.
export function pausePatrol(a,dt) {
  const m = a.motion;
  if (!m) return false;
  if (!m.beat) {
    m.wait -= dt;
    if (m.wait > 0 || dt <= 0) return false;
    const h = m.habit;
    m.beat = h[2 + Math.floor(variation(m)*(h.length-2))];
    m.duration = .78 * (h[0] + variation(m)*h[1]);
    m.elapsed = 0;
    m.side = variation(m) < .5 ? -1 : 1;
    m.x = a.hx;
    m.z = a.hz;
    m.wait = 4 + 6 * variation(m);
  }
  m.elapsed += dt;
  const f = m.elapsed / m.duration;
  if (f >= 1) {
    m.beat = null;
    a.hx = m.x;
    a.hz = m.z;
    return false;
  }
  let i = 0;
  while (i+1 < m.beat.length && f >= m.beat[i+1][0]) i++;
  const [,turn,pose] = m.beat[i];
  const angle = turn * m.side * Math.PI/4;
  a.hx = m.x*Math.cos(angle) - m.z*Math.sin(angle);
  a.hz = m.x*Math.sin(angle) + m.z*Math.cos(angle);
  m.pose = pose;
  return true;
}

// Keep the gait independent of the combat clock. A blocked step holds
// its foot pose and faster pursuits use a capped cadence.
export function gaitFrame(m, distance, dt, clip, stride) {
  const cycles = distance / stride;
  const cap = Math.min(19,Math.max(11,clip.fps*2.15));
  m.foot = (m.foot + Math.min(cycles,dt*cap/clip.cols)) % 1;
  return Math.floor(m.foot * clip.cols);
}

// Filter the displayed direction only. Short collision corrections shouldn't
// flicker between neighbouring rows or change the actor's sight cone.
export function walkDirection(m, row, dt) {
  if (m.row == null || m.row === row || (Math.abs(m.row-row)>1 && Math.abs(m.row-row)!==7)) {
    m.row=row;
    m.turnTime=0;
  } else {
    if(m.nextRow!==row) m.turnTime=0;
    m.nextRow=row;
    m.turnTime+=dt;
    if(m.turnTime>=.055){ m.row=row; m.turnTime=0; }
  }
  return m.row;
}
