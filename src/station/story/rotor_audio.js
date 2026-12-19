// ===== ROTOR AND RADIO SOUND for the arrival — procedural, through the game's master gain.
export function createRotorAudio(a) {
  if (!a) return { update() {}, squelch() {}, stop() {} };
  const { ac, out } = a, bus = ac.createGain(); bus.gain.value = 0; const pan = ac.createStereoPanner?.();
  if (pan) { bus.connect(pan); pan.connect(out); }
  else bus.connect(out);
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = (loop = true) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = loop; return s; };
  const filter = (type, f) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; return n; };
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  // blade slap: low noise chopped about eleven times a second
  const slap = src(), lp = filter('lowpass', 260), chop = gain(.28), lfo = ac.createOscillator(), depth = gain(.26);
  lfo.type = 'sawtooth'; lfo.frequency.value = 11; lfo.connect(depth); depth.connect(chop.gain); slap.connect(lp); lp.connect(chop); chop.connect(bus);
  const whine = ac.createOscillator(), wg = gain(.012); whine.type = 'triangle'; whine.frequency.value = 415; whine.connect(wg); wg.connect(bus);
  const air = src(), bp = filter('bandpass', 900), ag = gain(0); air.connect(bp); bp.connect(ag); ag.connect(bus);
  const nodes = [slap, lfo, whine, air]; nodes.forEach(n => n.start());
  let stopped = false;
  return {
    update(level, wash, bearing) {
      pan?.pan.setTargetAtTime(bearing, ac.currentTime, .2);
      whine.frequency.setTargetAtTime(367 + 48*level, ac.currentTime, .3);
      bus.gain.setTargetAtTime(level * level * .8, ac.currentTime, .15); ag.gain.setTargetAtTime(wash * .12, ac.currentTime, .2); lp.frequency.setTargetAtTime(140 + 220 * level, ac.currentTime, .2); },
    squelch(len) { if (stopped) return; const s = src(false), f = filter('bandpass', 2600), g = gain(0), t = ac.currentTime; g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f); f.connect(g); g.connect(out); s.onended = () => g.disconnect(); s.start(t); s.stop(t + len); },
    stop() { if (stopped) return; stopped = true; nodes.forEach(n => n.stop()); bus.disconnect(); pan?.disconnect(); },
  };
}
