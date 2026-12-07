// ===== DRIFTER — WEATHER =====
// Dynamic weather for the station and Silvan: clear -> overcast -> mist -> drizzle -> rain -> storm.
// The state machine drifts between conditions on its own; every value main.js reads is smoothed,
// so the sky, fog, light, wind, rain and sound all fade between states over about 15 seconds.
//
//   main.js reads (WX = createWeather(...)):
//     WX.fogT/fogW/fogM   fog colour target / blend / density multiplier
//     WX.amb              sprite tint multiplier [r,g,b]
//     WX.hemi, WX.sun     hemisphere / directional light multipliers
//     WX.windNow          gusting wind strength (1 = the original grass sway)
//     WX.mist, WX.shaft   mist sprite / daylight-ray or moonbeam opacity multipliers
//     WX.rain, WX.wet     rain intensity 0..1 / how wet the ground is 0..1
//     WX.scatter          0..1.2 how much the air scatters light (fog, rain)
//     WX.flash            lightning flash 0..1
//     WX.wa               wind sound multiplier
//     WX.air              the current place's smoothed rain exposure and sound mix (see AIR)
//
//   One weather state serves every map. A map that needs different treatment exports `air`:
//     { shelter, hiss, patter, roar, wind, floor, splash: [x0, z0, x1, z1] }
//   shelter scales visible rain and rain sound (tree cover); hiss / patter / roar / wind shape the sound of the
//   surroundings; floor is the lowest ground the rain reaches and splash limits ground rings (both low-camera shots).
//     WX.label            HUD name
//
//   Debug / testing:  ?weather=clear|cloudy|mist|drizzle|rain|storm  holds one condition
//                     __W.WX.set('storm')  switches at runtime (add true to hold it)
//   Rain streak and splash counts follow ?fx= (see FXT in main.js).

const S = {
  clear:   { label: 'CLEAR', cloud: 0.1,    rain: 0,   fogM: 1,    fogW: 0,   fogT: [.094, .157, .212], amb: [1, 1, 1],       hemi: 1,   sun: 1,   wind: 1,   mist: 1,    shaft: 1,   wet: 0,  bolt: 0 },
  cloudy:  { label: 'CLOUDY', cloud: 0.62, rain: 0,   fogM: 1.08, fogW: .4,  fogT: [.075, .125, .17],  amb: [.84, .88, .94],  hemi: .72, sun: .36, wind: 1.3, mist: 1.15, shaft: .35, wet: 0,  bolt: 0 },
  overcast:{ label: 'OVERCAST', cloud: .97, rain: 0, fogM: 1.15, fogW: .5, fogT: [.07, .11, .15], amb: [.68, .74, .85], hemi: .6, sun: .2, wind: 1.1, mist: 1.3, shaft: .1, wet: 0, bolt: 0 },
  mist:    { label: 'MIST', cloud: 0.55,     rain: 0,   fogM: 1.6,  fogW: .65, fogT: [.2, .27, .31],     amb: [.86, .92, .97], hemi: .9,  sun: .45, wind: .35, mist: 1.8,  shaft: .9,  wet: .3, bolt: 0 },
  drizzle: { label: 'DRIZZLE', cloud: 0.8,  rain: .3,  fogM: 1.18, fogW: .5,  fogT: [.1, .15, .2],   amb: [.66, .73, .84], hemi: .58,  sun: .18, wind: 1.2, mist: 1.4,  shaft: .25, wet: .7, bolt: 0 },
  rain:    { label: 'RAIN', cloud: 0.92,     rain: .75, fogM: 1.3,  fogW: .6,  fogT: [.085, .125, .17], amb: [.52, .6, .74],   hemi: .46,  sun: .09,  wind: 2,   mist: 1.6,  shaft: .05, wet: 1,  bolt: .25 },
  storm:   { label: 'STORM', cloud: 1,    rain: 1,   fogM: 1.5,  fogW: .72, fogT: [.045, .065, .1], amb: [.4, .46, .62],   hemi: .34, sun: .04,  wind: 3.2, mist: 1.7,  shaft: 0,   wet: 1,  bolt: 1 },
  // Rain of Obsedia: oily black rain. Heavy, almost windless, the light goes out of the sky.
  black:   { label: 'BLACK RAIN', cloud: 1, rain: .85, fogM: 1.4, fogW: .7, fogT: [.075, .07, .095], amb: [.66, .65, .74], hemi: .62, sun: 0, wind: .5, mist: 1.1, shaft: 0, wet: 1, bolt: 0, black: 1 }
};
for (const s of Object.values(S)) s.black ??= 0;

 // Separate daytime palette: default overcast; cloud breaks may reveal restrained daylight.
 const DAY = {
  clear:   { fogT:[.31,.33,.33], amb:[.94,.93,.90], hemi:1,   sun:1,   shaft:.82 },
  cloudy:  { fogT:[.27,.29,.29], amb:[.87,.87,.85], hemi:.92, sun:.40, shaft:.42 },
  overcast:{ fogT:[.22,.24,.25], amb:[.78,.79,.78], hemi:.82, sun:.16, shaft:.08 },
  mist:    { fogT:[.30,.33,.33], amb:[.88,.89,.87], hemi:.94, sun:.34, shaft:.34 },
  drizzle: { fogT:[.18,.21,.23], amb:[.73,.76,.78], hemi:.72, sun:.13, shaft:.10 },
  rain:    { fogT:[.13,.16,.19], amb:[.64,.68,.72], hemi:.60, sun:.06, shaft:.015 },
  storm:   { fogT:[.09,.12,.16], amb:[.54,.58,.64], hemi:.48, sun:.02, shaft:0 },
  black:   { fogT:[.075,.07,.095], amb:[.66,.65,.74], hemi:.62, sun:0, shaft:0 }
 };

const DAY_STATES=Object.fromEntries(Object.keys(S).map(k=>[k,{...S[k],...(DAY[k]||{})}]));
// where each condition can go next (weights) and how long it lasts (seconds)
const NEXT = {
  clear:   { cloudy: .6, mist: .4 },
  cloudy:  { clear: .46, overcast: .24, mist: .08, drizzle: .22 },
  overcast:{ cloudy: .32, drizzle: .35, rain: .33 },
  mist:    { clear: .46, cloudy: .34, overcast: .2 },
  drizzle: { overcast: .3, rain: .5, mist: .2, black: .08 },
  rain:    { drizzle: .4, storm: .3, overcast: .3, black: .14 },
  storm:   { rain: .8, drizzle: .2, black: .1 },
  black:   { rain: .6, drizzle: .4 }
};
const HOLD = { clear: [105, 178], cloudy: [40, 90], overcast: [40, 90], mist: [50, 100], drizzle: [40, 80], rain: [60, 120], storm: [35, 70], black: [45, 80] };
const AIR = { shelter: 1, hiss: 1, patter: 1, roar: 1, wind: 1 }; // open paved ground: the station
const NUM = ['cloud', 'rain', 'fogM', 'fogW', 'hemi', 'sun', 'wind', 'mist', 'shaft', 'black'];
const rand = ([a, b]) => a + Math.random() * (b - a);
function weighted(tab) { let r = Math.random() * Object.values(tab).reduce((a, b) => a + b, 0); for (const k in tab) { r -= tab[k]; if (r <= 0) return k; } return Object.keys(tab)[0]; }

const DROP_V = `
attribute vec4 aSeed; attribute float aEnd;
uniform float uT,uFall,uLen,uH,uDens,uPersp,uBase;
uniform vec2 uWind,uC,uW;
varying float vA;
void main(){
  float vary=.82+.36*fract(aSeed.w*37.17);
  float ph=fract(aSeed.y-uT*uFall*vary/uH);
  float y=ph*uH;
  vec2 f=vec2(aSeed.x,aSeed.z)*uW;
  vec2 v=mod(f-uC+uW*.5,uW)-uW*.5+uC;
  // isometric view: the volume is laid out in screen space; low perspective view: a box in the world ahead of the camera
  vec2 xz=(uPersp>.5?v:vec2((v.x/.7071-v.y/.4082)*.5,(-v.x/.7071-v.y/.4082)*.5))+uWind*y;
  vec3 p=vec3(xz.x,uBase+y,xz.y);
  p+=normalize(vec3(uWind.x,1.,uWind.y))*uLen*vary*aEnd;
  vA=(1.-aEnd*.9)*smoothstep(0.,.05,ph)*(1.-smoothstep(.9,1.,ph));
  if(uPersp>.5){float d=length(p-cameraPosition);vA*=smoothstep(4.,11.,d)*mix(1.,.35,smoothstep(16.,40.,d));} // no streaks across the lens, thinner far off
  if(aSeed.w>uDens){gl_Position=vec4(2.,2.,2.,1.);vA=0.;return;}
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
// black rain is drawn as real droplets (a teardrop per point) so it reads as matter, not as a tint
const BLK_V = `
attribute vec4 aSeed;
uniform float uT,uH,uDens,uPersp,uBase,uPPU;
uniform vec2 uWind,uC,uW;
varying float vNear,vA;
void main(){
  float near=fract(aSeed.w*13.31);                 // depth layer: near drops are larger and faster
  float ph=fract(aSeed.y-uT*(13.+9.*near+3.*fract(aSeed.w*71.))/uH);
  float y=ph*uH;
  vec2 f=vec2(aSeed.x,aSeed.z)*uW;
  vec2 v=mod(f-uC+uW*.5,uW)-uW*.5+uC;
  vec2 xz=(uPersp>.5?v:vec2((v.x/.7071-v.y/.4082)*.5,(-v.x/.7071-v.y/.4082)*.5))+uWind*y;
  xz.x+=sin(uT*1.7+aSeed.w*40.)*.09;
  vNear=near; vA=smoothstep(0.,.04,ph)*(1.-smoothstep(.9,1.,ph));
  gl_Position=projectionMatrix*viewMatrix*vec4(xz.x,uBase+y,xz.y,1.);
  float ppu=uPersp>.5?uPPU*projectionMatrix[1][1]/max(1.,gl_Position.w):uPPU;
  gl_PointSize=min(48.,(.28+.48*near*near)*ppu);
  if(aSeed.w>uDens){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;}
}`;
const BLK_F = `
uniform float uAlpha; varying float vNear,vA;
void main(){
  vec2 c=gl_PointCoord-.5;
  float w=.05+.13*smoothstep(-.45,.3,c.y);          // thin tail above, round head below
  float body=1.-smoothstep(w*.6,w,abs(c.x));
  body*=smoothstep(-.5,-.2,c.y)*(1.-smoothstep(.34,.46,c.y));
  if(body<.02) discard;
  float rim=smoothstep(.02,.1,-c.x)*smoothstep(0.,.25,c.y); // a cold glint down one side keeps it readable at night
  vec3 col=mix(vec3(.012,.01,.018),vec3(.34,.37,.48),rim*.8);
  gl_FragColor=vec4(col,body*vA*uAlpha*(.6+.4*vNear));
}`;
const DROP_F = `
uniform vec3 uColor; uniform float uAlpha; varying float vA;
void main(){gl_FragColor=vec4(uColor,vA*uAlpha);}`;
const SPL_V = `
attribute vec4 aSeed;
uniform float uT,uPPU,uDens,uAlpha,uSize,uPersp,uBase;
uniform vec2 uC,uW;
uniform vec4 uClip;
varying float vPh,vA;
void main(){
  float rate=.9+.8*fract(aSeed.w*31.7);
  float t=aSeed.z+uT*rate;
  float ph=fract(t);
  float cyc=floor(t);
  vec2 j=vec2(fract(sin((cyc+aSeed.w*91.)*12.9898)*43758.5453),fract(sin((cyc+aSeed.w*57.)*78.233)*24634.6345));
  vec2 f=fract(aSeed.xy+j)*uW;
  vec2 v=mod(f-uC+uW*.5,uW)-uW*.5+uC;
  float x=uPersp>.5?v.x:(v.x/.7071-v.y/.4082)*.5;
  float z=uPersp>.5?v.y:(-v.x/.7071-v.y/.4082)*.5;
  vPh=ph; vA=uAlpha*(1.-ph)*(1.-ph);
  if(aSeed.w>uDens||(uPersp>.5&&(x<uClip.x||z<uClip.y||x>uClip.z||z>uClip.w))){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
  gl_Position=projectionMatrix*viewMatrix*vec4(x,uBase+.04,z,1.);
  float ppu=uPersp>.5?uPPU*projectionMatrix[1][1]/max(1.,gl_Position.w):uPPU; // perspective: uPPU is half the buffer height
  gl_PointSize=min(64.,uSize*ppu*(.25+.75*ph));
}`;
const SPL_F = `
uniform vec3 uColor; uniform float uSquash,uBlack; varying float vPh,vA;
void main(){
  vec2 c=(gl_PointCoord-.5)*2.;
  float d=length(vec2(c.x,c.y/uSquash));
  if(d>1.) discard;
  float ring=smoothstep(.24,0.,abs(d-vPh));
  ring=max(ring,uBlack*(1.-smoothstep(.12,.3,d))*(1.-smoothstep(.1,.4,vPh))); // a black drop leaves a blot where it lands
  gl_FragColor=vec4(uColor,ring*vA);
}`;

// ctx: { T, sc, FXK }
export function createWeather({ T, sc, FXK, dayMode = false }) {
  const STATES=dayMode?DAY_STATES:S;
  const H = 22, UPH = .8165;                       // height of the rain volume, and screen-up per world unit of height
  const dir = new T.Vector3(), oil = new T.Color(0x6e5c82), ink = new T.Color(0x0b0912);
  const forced = (location.search.match(/[?&]weather=(\w+)/) || [])[1];
  let name = S[forced] ? forced : dayMode ? (Math.random() < .82 ? 'overcast' : 'cloudy') : (Math.random() < .6 ? 'clear' : 'cloudy');
  let hold = !!S[forced], timer = rand(HOLD[name]);
  const s0 = STATES[name];
  const W = {
    name, label: s0.label, fogT: s0.fogT.slice(), amb: s0.amb.slice(),
    wet: hold ? s0.wet : 0, windNow: s0.wind, wdx: 1, wdz: 0, scatter: 0, flash: 0, wa: 1,
    air: { ...AIR },
    set(n, h) { if (!S[n]) return false; name = n; W.name = n; W.label = STATES[n].label; hold = !!h; timer = rand(HOLD[n]); return true; }
  };
  for (const k of NUM) W[k] = s0[k];
  // save / load: state name, time left, held flag, wetness. Smoothed values snap to the state on load (no per-frame data).
  W.save = () => ({ name, timer: +timer.toFixed(1), wet: +W.wet.toFixed(3) });
  W.load = d => {
    if (!d || typeof d !== 'object' || !S[d.name] || forced) return false;
    name = d.name; W.name = name; W.label = STATES[name].label; hold = false;
    timer = Number.isFinite(d.timer) ? Math.max(5, Math.min(300, d.timer)) : rand(HOLD[name]);
    const t = STATES[name]; for (const k of NUM) W[k] = t[k];
    for (let i = 0; i < 3; i++) { W.fogT[i] = t.fogT[i]; W.amb[i] = t.amb[i]; }
    W.wet = Number.isFinite(d.wet) ? Math.max(0, Math.min(1, d.wet)) : t.wet; return true;
  };

  // ---- lightning ----
  let nextBolt = 6 + Math.random() * 8, boltAt = -99, pulses = [], clockT = 0;
  // near = a strong strike close by; otherwise a faint flicker far off. The thunder's delay and tone follow the distance.
  function strike(t, near) {
    boltAt = t; pulses = [];
    const n = near ? 2 + (Math.random() * 3 | 0) : 1 + (Math.random() * 2 | 0); let at = 0;
    for (let i = 0; i < n; i++) { pulses.push({ at, a: near ? .6 + Math.random() * .4 : .16 + Math.random() * .16 }); at += .08 + Math.random() * .16; }
    const dist = near ? Math.random() * .35 : .55 + Math.random() * .45;
    W.lastBolt = { near, delay: .25 + dist * 4.5 };
    thunder(W.lastBolt.delay, dist);
  }
  W.strike = (near = true) => strike(clockT, near); // debug / testing

  // ---- rain streaks + ground splashes (screen-aligned volumes; see DROP_V) ----
  const drops = FXK.rn > 0 ? (() => {
    const n = FXK.rn, pos = new Float32Array(n * 6), seed = new Float32Array(n * 8), end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = Math.random(), y = Math.random(), z = Math.random(), w = Math.random();
      for (let k = 0; k < 2; k++) { const o = (i * 2 + k) * 4; seed[o] = x; seed[o + 1] = y; seed[o + 2] = z; seed[o + 3] = w; end[i * 2 + k] = k; }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 4));
    g.setAttribute('aEnd', new T.BufferAttribute(end, 1));
    const u = { uT: { value: 0 }, uFall: { value: 26 }, uLen: { value: 1.5 }, uH: { value: H }, uDens: { value: 0 }, uAlpha: { value: .5 },
      uPersp: { value: 0 }, uBase: { value: 0 },
      uWind: { value: new T.Vector2() }, uC: { value: new T.Vector2() }, uW: { value: new T.Vector2(60, 60) }, uColor: { value: new T.Color(0xa9bdd0) } };
    const m = new T.LineSegments(g, new T.ShaderMaterial({ uniforms: u, vertexShader: DROP_V, fragmentShader: DROP_F, transparent: true, depthWrite: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 10; sc.add(m);
    return { m, u };
  })() : null;
  const blk = FXK.rn > 0 ? (() => {
    const n = Math.round(FXK.rn * 1.6), seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 4));
    const u = { uT: { value: 0 }, uH: { value: H * UPH }, uDens: { value: 0 }, uAlpha: { value: 1 }, uPersp: { value: 0 }, uBase: { value: 0 },
      uPPU: { value: 40 }, uWind: { value: new T.Vector2() }, uC: { value: new T.Vector2() }, uW: { value: new T.Vector2(60, 60) } };
    const m = new T.Points(g, new T.ShaderMaterial({ uniforms: u, vertexShader: BLK_V, fragmentShader: BLK_F, transparent: true, depthWrite: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 11; sc.add(m);
    return { m, u };
  })() : null;
  const splash = FXK.sp > 0 ? (() => {
    const n = FXK.sp, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 4));
    const u = { uT: { value: 0 }, uPPU: { value: 40 }, uDens: { value: 0 }, uAlpha: { value: .5 }, uSize: { value: 1.3 },
      uPersp: { value: 0 }, uBase: { value: 0 }, uSquash: { value: .577 }, uBlack: { value: 0 }, uClip: { value: new T.Vector4() },
      uC: { value: new T.Vector2() }, uW: { value: new T.Vector2(60, 40) }, uColor: { value: new T.Color(0xb4c8da) } };
    const m = new T.Points(g, new T.ShaderMaterial({ uniforms: u, vertexShader: SPL_V, fragmentShader: SPL_F, transparent: true, depthWrite: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 9; sc.add(m);
    return { m, u };
  })() : null;

  // ---- sound: rain hiss / patter / low roar, and thunder ----
  let A = null;
  W.audio = (AC, dest) => {
    try {
      const nb = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const mk = (type, f, Q) => {
        const s = AC.createBufferSource(); s.buffer = nb; s.loop = true;
        const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (Q) fl.Q.value = Q;
        const g = AC.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(dest); s.start(0, Math.random() * 2);
        return { g, fl };
      };
      A = { AC, dest, nb, hiss: mk('highpass', 2600), body: mk('bandpass', 900, .6), low: mk('lowpass', 260) };
    } catch (e) { console.warn('weather audio', e); }
  };
  // dist 0 (overhead) .. 1 (horizon): close strikes crack, far ones only roll. Never the same twice.
  function thunder(delay, dist) {
    if (!A) return;
    try {
      const AC = A.AC, t0 = AC.currentTime + delay;
      let out = A.dest;
      if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = (Math.random() * 2 - 1) * (.35 + .4 * dist); p.connect(A.dest); out = p; }
      const burst = (at, peak, f0, f1, len, rise) => {
        const s = AC.createBufferSource(); s.buffer = A.nb; s.loop = true; s.playbackRate.value = .6 + Math.random() * .6;
        const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f0, at); lp.frequency.exponentialRampToValueAtTime(f1, at + len);
        const g = AC.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + rise); g.gain.exponentialRampToValueAtTime(.001, at + len);
        s.connect(lp); lp.connect(g); g.connect(out); s.start(at, Math.random() * 2); s.stop(at + len + .1);
      };
      const near = 1 - dist;
      if (dist < .35) burst(t0, .5 * near, 3800, 500, .6, .012);                       // the crack
      burst(t0, .18 + .5 * near, 200 + 800 * near, 55, 3 + 2.5 * Math.random(), .08 + .7 * dist); // body
      const rolls = 1 + (Math.random() * 3 | 0);
      for (let i = 0; i < rolls; i++) burst(t0 + .4 + i * (.5 + Math.random() * .7), (.12 + .22 * near) * Math.random() + .05, 140 + 200 * near, 45, 1.6 + Math.random() * 2, .25);
    } catch (e) { /* audio is optional */ }
  }

  // ctx: { cx, cz (camera focus), hw, hh (half view size in world-screen units), ppu (pixels per unit), out (not in an interior),
  //        air (the map's `air`, optional), persp: null on the isometric camera, else { cam, ppu (half the buffer height), ground (false on the rope) } }
  W.update = (dt, t, ctx) => {
    // state machine
    if (!hold) {
      timer -= dt;
      if (timer <= 0) { const n = weighted(NEXT[name]); name = n; W.name = n; W.label = STATES[n].label; timer = rand(HOLD[n]); }
    }
    const T0 = STATES[name], k = 1 - Math.exp(-dt / 5);
    for (const p of NUM) W[p] += (T0[p] - W[p]) * k;
    for (let i = 0; i < 3; i++) { W.fogT[i] += (T0.fogT[i] - W.fogT[i]) * k; W.amb[i] += (T0.amb[i] - W.amb[i]) * k; }
    W.wet += (T0.wet - W.wet) * (1 - Math.exp(-dt * (T0.wet > W.wet ? 1 / 45 : 1 / 150)));
    // wind: slow gusts, drifting direction
    W.windNow = Math.max(.15, W.wind * (.78 + .22 * Math.sin(t * .37) + .14 * Math.sin(t * .91 + 1.3) + .08 * Math.sin(t * 2.3)));
    const wa = -.6 + .45 * Math.sin(t * .043); W.wdx = Math.cos(wa); W.wdz = Math.sin(wa);
    W.wa = .55 + .45 * Math.min(2, W.windNow);
    W.scatter = Math.max(0, Math.min(1.2, (W.fogM - 1) * 1.3 + W.rain * .55));
    // lightning (only once the storm has built)
    clockT = t;
    // a storm strikes every 8-30 s, a third of them close; ordinary rain only grumbles far off, rarely
    if (T0.bolt && W.rain > .55) { nextBolt -= dt * T0.bolt; if (nextBolt <= 0) { strike(t, T0.bolt >= 1 && Math.random() < .33); nextBolt = 8 + Math.random() * 22; } }
    let fl = 0; const age = t - boltAt;
    if (age < 2.5) for (const p of pulses) { const d = age - p.at; if (d >= 0) fl += p.a * Math.min(1, d / .025) * (.8 * Math.exp(-d / .09) + .2 * Math.exp(-d / .5)); } // sharp rise, soft afterglow
    W.flash = Math.min(1, fl) * (ctx.out ? 1 : .25);

    // the surroundings change over a second or two when you walk (or climb) from one place into another
    const to = ctx.air || AIR, ka = 1 - Math.exp(-dt / .8);
    for (const p in AIR) W.air[p] += ((to[p] ?? AIR[p]) - W.air[p]) * ka;

    // rain + splashes
    const swell = 1 + .12 * Math.sin(t * .17) + .07 * Math.sin(t * .47 + 2); // the downpour thickens and eases
    const rn = ctx.out ? W.rain * W.air.shelter * swell : 0, on = rn > .03, pc = ctx.persp;
    let cu = (ctx.cx - ctx.cz) * .7071, cv = -(ctx.cx + ctx.cz) * .4082, floor = 0;
    if (pc) {                                       // low camera: centre the rain a little way down the line of sight
      pc.cam.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z) || 1;
      cu = pc.cam.position.x + dir.x / l * 17; cv = pc.cam.position.z + dir.z / l * 17;
      floor = to.floor || 0;
    }
    const slant = .05 + .07 * W.windNow;
    if (drops) {
      drops.m.visible = on;
      if (on) {
        const u = drops.u, h = pc ? H : H * UPH;
        u.uT.value = t % 997; u.uDens.value = Math.min(1, rn * 1.15); u.uAlpha.value = (pc ? .5 : .62) * (.45 + .55 * rn) * (1 + W.flash * .5);
        u.uColor.value.setHex(0xa9bdd0).lerp(oil, W.black);
        u.uWind.value.set(-W.wdx * slant, -W.wdz * slant); u.uLen.value = (1.2 + .5 * rn) * (pc ? .62 : 1);
        u.uPersp.value = pc ? 1 : 0; u.uBase.value = pc ? Math.min(floor, pc.cam.position.y - 12) : 0;
        u.uC.value.set(cu, pc ? cv : cv - h * .5);
        if (pc) u.uW.value.set(34, 34); else u.uW.value.set(2 * ctx.hw + 6, 2 * ctx.hh + h + 6);
        u.uAlpha.value *= 1 - .85 * W.black; // pale streaks give way to the black droplets
      }
    }
    if (blk) {
      blk.m.visible = on && W.black > .02;
      if (blk.m.visible) {
        const u = blk.u, h = pc ? H : H * UPH;
        u.uT.value = t % 997; u.uDens.value = Math.min(1, rn * (.85 + .2 * Math.sin(t * .53))); u.uAlpha.value = Math.min(1, W.black * 1.4);
        u.uWind.value.set(-W.wdx * slant, -W.wdz * slant); u.uH.value = h;
        u.uPersp.value = pc ? 1 : 0; u.uBase.value = pc ? Math.min(floor, pc.cam.position.y - 12) : 0;
        u.uPPU.value = pc ? pc.ppu : ctx.ppu;
        u.uC.value.set(cu, pc ? cv : cv - h * .5);
        if (pc) u.uW.value.set(30, 30); else u.uW.value.set(2 * ctx.hw + 6, 2 * ctx.hh + h + 6);
      }
    }
    if (splash) {
      splash.m.visible = on && W.wet > .2 && !(pc && !pc.ground);
      if (splash.m.visible) {
        const u = splash.u, c = pc && to.splash;
        u.uT.value = t % 997; u.uDens.value = Math.min(1, rn * 1.1); u.uAlpha.value = (pc ? .42 : .5) * Math.min(1, W.wet);
        u.uColor.value.setHex(0xb4c8da).lerp(ink, W.black); u.uBlack.value = W.black; u.uAlpha.value = Math.min(1, u.uAlpha.value * (1 + W.black));
        u.uPersp.value = pc ? 1 : 0; u.uPPU.value = pc ? pc.ppu : ctx.ppu; u.uSquash.value = pc ? .34 : .577;
        u.uSize.value = pc ? .55 : 1.3; u.uC.value.set(cu, cv);
        if (c) u.uClip.value.set(c[0], c[1], c[2], c[3]); else u.uClip.value.set(-1e9, -1e9, 1e9, 1e9);
        if (pc) u.uW.value.set(26, 26); else u.uW.value.set(2 * ctx.hw + 4, 2 * ctx.hh + 4);
      }
    }

    // sound (master mute is handled by the master gain)
    if (A) {
      const m = W.air, r = W.rain * (ctx.out ? m.shelter : .22), mix = k => ctx.out ? m[k] : 1;
      A.hiss.g.gain.value = .045 * r * mix('hiss'); A.body.g.gain.value = .05 * r * mix('patter'); A.low.g.gain.value = .07 * r * r * mix('roar');
      A.hiss.fl.frequency.value = ctx.out ? 2600 : 700;
    }
  };
  return W;
}
