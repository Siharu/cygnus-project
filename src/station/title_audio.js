// ===== TITLE SOUNDSCAPE — night air on a high ledge. Procedural (the repo has no audio files), through the game's master gain,
// so Settings volume and mute apply. Noise loops have unequal lengths and every level wanders, so it does not audibly repeat.
export function createTitleAudio(AC, dest) {
  const bus = AC.createGain(); bus.gain.value = 0; bus.connect(dest); bus.gain.setTargetAtTime(1, AC.currentTime, 1.4);
  const nodes = [];
  const noise = (secs, brown) => { const b = AC.createBuffer(1, AC.sampleRate * secs, AC.sampleRate), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; }
    const f = AC.sampleRate / 20 | 0; for (let i = 0; i < f; i++) { const k = i / f; d[i] *= k; d[d.length - 1 - i] *= k; } return b; };
  const place = pan => { if (!AC.createStereoPanner) return bus; const p = AC.createStereoPanner(); p.pan.value = pan; p.connect(bus); return p; };
  const layer = (buf, type, freq, Q, pan) => { const s = AC.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = Q;
    const g = AC.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(place(pan)); s.start(0, Math.random() * buf.duration); nodes.push(s); return { f, g }; };
  const low = noise(13, true), white = noise(7, false);
  const air = layer(low, 'lowpass', 340, .5, -.15), far = layer(low, 'lowpass', 150, .5, .3), edge = layer(white, 'bandpass', 620, 3.5, -.45),
    leaves = layer(white, 'bandpass', 3100, .6, .35), near = layer(white, 'highpass', 4200, .4, -.6);
  // the station, a long way down: a thin mains hum
  const hum = AC.createGain(); hum.gain.value = 0; hum.connect(place(.35));
  for (const [f, v] of [[100, 1], [150, .4]]) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(hum); o.start(); nodes.push(o); }

  const tone = (t, f0, f1, len, vol, pan, type = 'sine') => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .3); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g); g.connect(place(pan)); o.start(t); o.stop(t + len + .05); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  let next = 0, gust = .4, aim = .4, gustAt = 0, owlAt = AC.currentTime + rnd(6, 14), cricketAt = 0, radioAt = AC.currentTime + rnd(18, 40), done = false;
  const set = (p, v, tc) => p.setTargetAtTime(v, AC.currentTime, tc);
  return {
    update(wind = 1) {
      const t = AC.currentTime; if (done || AC.state !== 'running' || t < next) return; next = t + .1;
      if (t > gustAt) { aim = Math.random() ** 1.5; gustAt = t + rnd(3, 9); }
      gust += (aim - gust) * .05; const w = Math.min(1.6, .6 + wind * .4);
      set(air.g.gain, (.10 + .16 * gust) * w, .5); set(air.f.frequency, 260 + 260 * gust, .8);
      set(far.g.gain, .09 + .03 * Math.sin(t * .13), 1);
      set(edge.g.gain, .002 + .022 * gust * gust * w, .6); set(edge.f.frequency, 480 + 380 * gust + 60 * Math.sin(t * .7), .5);
      set(leaves.g.gain, .003 + .018 * gust * w, 1.3); set(near.g.gain, .006 * Math.max(0, gust - .45) * w, .4);
      set(hum.gain, .0045 * (.6 + .4 * Math.sin(t * .19)), 1.5);
      if (t > cricketAt) { const pan = rnd(-.8, .8), f = rnd(4100, 4700); for (let i = 0, n = 2 + (Math.random() * 3 | 0); i < n; i++) tone(t + i * .075, f, f, .04, .0045, pan); cricketAt = t + rnd(.9, 4.5); }
      if (t > owlAt) { const pan = rnd(-.7, .7), f = rnd(330, 390); tone(t + .1, f, f * .93, .45, .016, pan); tone(t + .85, f * .96, f * .86, .8, .014, pan); owlAt = t + rnd(24, 55); }
      if (t > radioAt) { for (let i = 0, at = t; i < 5; i++) { const len = Math.random() < .5 ? .07 : .2; tone(at, 880, 880, len, .0022, .4); at += len + .09; } radioAt = t + rnd(35, 70); }
    },
    stop(fade = 2.5) { if (done) return; done = true; const t = AC.currentTime;
      bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(0, t + fade);
      for (const n of nodes) n.stop(t + fade + .05); setTimeout(() => bus.disconnect(), (fade + .3) * 1000); },
  };
}
