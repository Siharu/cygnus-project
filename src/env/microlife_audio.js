// ===== A DIFFERENT SKY — PROCEDURAL WEB AUDIO MICRO-LIFE =====
// Zero-asset procedural environmental micro-life cues per docs/ENV_STORYTELLING_SPEC.md:
//   1. Distant Train Bell in Wind (6 Risset sine partials, Embankment & Wet Road)
//   2. Wet Crow Call (FM sawtooth through forest formant bandpass, Silvan/Overlook/Meadow)
//   3. Snapped Guy-Wire Aeolian Hum (Strouhal f = 0.20 * U / D, Overlook/Embankment/City)
//   4. Pine-Needle vs Tin/Puddle Drip Resonance (Silvan, Wet Road, City when wet)
// All envelopes use exponentialRampToValueAtTime(0.0001, ...) to prevent click artifacts.

export const RISSET_BELL_RATIOS = [0.56, 0.92, 0.923, 1.19, 2.0, 2.74];
export const GUY_WIRE_DIAMETER_M = 0.006;
export const STROUHAL_NUM = 0.20;

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Strouhal Aeolian vortex-shedding frequency f1 = St * U / D (clamped 85..440 Hz). */
export function strouhalFrequency(windSpeedMs, diameterM = GUY_WIRE_DIAMETER_M) {
  const u = Math.max(0, windSpeedMs || 0);
  const d = Math.max(0.002, diameterM || GUY_WIRE_DIAMETER_M);
  const f = (STROUHAL_NUM * u) / d;
  return Math.max(85, Math.min(440, f));
}

/** Target frequency and gain for the continuous snapped guy-wire Aeolian hum. */
export function computeGuyWireTarget({ map = 0, indoors = false, windSpeed = 0, gust = 0 } = {}) {
  const hasWires = map === 2 || map === 3 || map === 6;
  if (!hasWires || indoors) return { freq: 110, gain: 0 };
  // Map engine windSpeed (~0..3.5) onto physical m/s (~0..13 m/s)
  const uMs = Math.max(0, windSpeed) * 3.6 + Math.max(0, gust) * 2.4;
  if (uMs < 2.0) return { freq: 100, gain: 0 };
  const freq = strouhalFrequency(uMs);
  const norm = clamp01((uMs - 2.0) / 10.0);
  return { freq, gain: 0.004 + norm * 0.014 };
}

export function shouldTriggerCrow({ map = 0, indoors = false, storm = 0, daylight = 0.5 } = {}) {
  if (indoors || storm > 0.55 || daylight < 0.08) return false;
  return map === 1 || map === 3 || map === 4 || map === 8;
}

export function shouldTriggerTrainBell({ map = 0, indoors = false, windSpeed = 0 } = {}) {
  if (indoors) return false;
  if (map !== 5 && map !== 6) return false;
  return windSpeed >= 0.42;
}

/**
 * Create procedural micro-life audio synthesizer routed into the ambience ducking bus.
 */
export function createMicrolifeAudio(AC, dest, wildlifeDest=dest) {
  // Continuous snapped guy-wire oscillators (fundamental + -12 dB 2nd harmonic)
  const wireGain = AC.createGain();
  wireGain.gain.value = 0.0001;
  const wireLP = AC.createBiquadFilter();
  wireLP.type = 'lowpass';
  wireLP.frequency.value = 950;
  wireLP.Q.value = 1.4;
  wireLP.connect(wireGain);
  wireGain.connect(dest);

  const wireOsc1 = AC.createOscillator();
  wireOsc1.type = 'sine';
  wireOsc1.frequency.value = 120;
  const wireOsc2 = AC.createOscillator();
  wireOsc2.type = 'triangle';
  wireOsc2.frequency.value = 240.6;
  const wireH2Gain = AC.createGain();
  wireH2Gain.gain.value = 0.25; // -12 dB second harmonic
  wireOsc1.connect(wireLP);
  wireOsc2.connect(wireH2Gain);
  wireH2Gain.connect(wireLP);
  wireOsc1.start();
  wireOsc2.start();

  let nextBellAt = 24 + Math.random() * 28;
  let nextCrowAt = 16 + Math.random() * 24;
  let nextDropAt = 1.5 + Math.random() * 2.5;

  function triggerTrainBell(now, windStrength = 0.6) {
    const f0 = 310;
    const lp = AC.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1350 + Math.random() * 350;
    const master = AC.createGain();
    const peak = 0.018 + clamp01(windStrength) * 0.014;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(peak, now + 0.025);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
    lp.connect(master);
    master.connect(dest);

    RISSET_BELL_RATIOS.forEach((ratio, idx) => {
      const osc = AC.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0 * ratio, now);
      const g = AC.createGain();
      const pGain = idx < 3 ? 0.24 : 0.11;
      g.gain.setValueAtTime(pGain, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (idx < 3 ? 3.2 : 1.9));
      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      osc.stop(now + 3.45);
    });
  }

  function triggerWetCrow(now, rain = 0) {
    const pulses = Math.random() < 0.55 ? 2 : 3;
    const baseFreq = 620 + Math.random() * 140;
    const formant = rain > 0.2 ? 1380 : 1620;
    for (let p = 0; p < pulses; p++) {
      const t0 = now + p * (0.36 + Math.random() * 0.06);
      const dur = 0.23 + Math.random() * 0.05;

      const bp = AC.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(formant, t0);
      bp.Q.value = 2.6;

      const envG = AC.createGain();
      envG.gain.setValueAtTime(0.0001, t0);
      envG.gain.exponentialRampToValueAtTime(0.024, t0 + 0.035);
      envG.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      const car = AC.createOscillator();
      car.type = 'sawtooth';
      car.frequency.setValueAtTime(baseFreq * (1 - p * 0.03), t0);
      car.frequency.exponentialRampToValueAtTime(baseFreq * 0.84, t0 + dur);

      const mod = AC.createOscillator();
      mod.type = 'sine';
      mod.frequency.setValueAtTime(28 + Math.random() * 6, t0);
      const modG = AC.createGain();
      modG.gain.setValueAtTime(65, t0);
      mod.connect(modG);
      modG.connect(car.frequency);

      car.connect(bp);
      bp.connect(envG);
      envG.connect(wildlifeDest);
      car.start(t0);
      mod.start(t0);
      car.stop(t0 + dur + 0.02);
      mod.stop(t0 + dur + 0.02);
    }
  }

  function triggerFoliageOrTinDrip(now, isPine = true) {
    const osc = AC.createOscillator();
    osc.type = 'sine';
    const g = AC.createGain();
    if (isPine) {
      osc.frequency.setValueAtTime(320 + Math.random() * 40, now);
      osc.frequency.exponentialRampToValueAtTime(185, now + 0.045);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.016, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.065);
    } else {
      osc.frequency.setValueAtTime(880 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(1440, now + 0.035);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.012, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  function update(dt, now, { map = 0, indoors = false, env = null, history = null, active = false, wildlife = 1 } = {}) {
    const windSpeed = env?.wind?.speed ?? 0;
    const gust = env?.wind?.gust ?? 0;
    const rain = env?.wx?.rain ?? 0;
    const wet = history ? ((map === 1 || map === 8) ? history.canopyWater : history.open[0]) : (env?.wx?.wet ?? 0);
    const storm = env?.wx?.storm ?? 0;
    const daylight = env?.sun?.up ? Math.max(0.2, env?.sun?.intensity ?? 0.5) : 0.05;

    // Continuous guy-wire Aeolian hum
    const gw = computeGuyWireTarget({ map, indoors, windSpeed, gust });
    const targetG = active && gw.gain > 0 ? gw.gain * (0.82 + 0.18 * Math.sin(now * 1.13)) : 0.0001;
    wireGain.gain.setTargetAtTime(Math.max(0.0001, targetG), now, 0.25);
    wireOsc1.frequency.setTargetAtTime(gw.freq, now, 0.2);
    wireOsc2.frequency.setTargetAtTime(gw.freq * 2.004, now, 0.2);

    if (!active || AC.state !== 'running' || dt <= 0) return;

    if (shouldTriggerTrainBell({ map, indoors, windSpeed }) && now >= nextBellAt) {
      triggerTrainBell(now, windSpeed * 0.45);
      nextBellAt = now + 38 + Math.random() * 36;
    }
    if ((!history || Math.max(history.disturbance, history.climate.alarm) < .45) && shouldTriggerCrow({ map, indoors, storm, daylight }) && now >= nextCrowAt) {
      if (wildlife > .35) { triggerWetCrow(now, rain); nextCrowAt = now + 28 + Math.random() * 34; }
      else nextCrowAt = now + 3.5; // do not queue crows behind silence
    }
    if (!indoors && (wet > 0.25 || rain > 0.12) && (map === 1 || map === 2 || map === 5 || map === 8) && now >= nextDropAt) {
      triggerFoliageOrTinDrip(now, map === 1 || map === 8);
      nextDropAt = now + 1.1 + Math.random() * 2.6;
    }
  }

  return { update, triggerTrainBell, triggerWetCrow, triggerFoliageOrTinDrip };
}
