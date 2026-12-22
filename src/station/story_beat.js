// A short, non-blocking reaction cue. Shared timing for camera, objective hush and audio.
export const REACTION_DURATION = 4.2;
export const REACTION_ZOOM = 1.18;
const smooth = t => { t=Math.max(0,Math.min(1,t)); return t*t*(3-2*t); };

// Ease in, let the shot hold, then restore the normal gameplay framing.
export function reactionWeight(sec) {
  if (!Number.isFinite(sec) || sec <= 0 || sec >= REACTION_DURATION) return 0;
  if (sec < .95) return smooth(sec/.95);
  if (sec < 2.55) return 1;
  return 1-smooth((sec-2.55)/(REACTION_DURATION-2.55));
}

// A quiet dissonant drone, not a jump-scare hit. Audio routes through the game's
// story music bus, while a separate ambient multiplier leaves the user's slider intact.
export function playReactionTension(ac, output, ambientDuck) {
  if (!ac || ac.state !== 'running' || !output) return false;
  const t=ac.currentTime, end=t+REACTION_DURATION;
  try {
    if (ambientDuck) {
      const g=ambientDuck.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value,t);
      g.linearRampToValueAtTime(.55,t+.65);
      g.setValueAtTime(.55,t+2.3);
      g.linearRampToValueAtTime(1,end);
    }
    // Slight beating between the two lows and a nearly inaudible upper partial.
    for (const [type,hz,to,level] of [['sine',82,79,.045],['triangle',86,84,.023],['sine',166,161,.012]]) {
      const o=ac.createOscillator(), g=ac.createGain(), filter=ac.createBiquadFilter();
      o.type=type; o.frequency.setValueAtTime(hz,t);o.frequency.linearRampToValueAtTime(to,end);
      filter.type='lowpass';filter.frequency.value=330;
      g.gain.setValueAtTime(.0001,t);
      g.gain.linearRampToValueAtTime(level,t+.85);
      g.gain.linearRampToValueAtTime(level*.65,t+2.55);
      g.gain.exponentialRampToValueAtTime(.0001,end);
      o.connect(filter);filter.connect(g);g.connect(output);
      o.onended=()=>{o.disconnect();filter.disconnect();g.disconnect();};
      o.start(t);o.stop(end+.015);
    }
    return true;
  } catch (_) {
    // Audio must never obstruct the story, even with missing browser audio support.
    return false;
  }
}
