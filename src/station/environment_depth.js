// Local optical depth controls. Weather.mist is a legacy visual multiplier:
// 1 is neutral, 1.95 is actual dense mist. Do not use it as a 0..1 value.
const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function forestHumidity(weather = {}) {
  const mist = clamp01(((weather?.mist ?? 1) - 1) / .95);
  const rain = clamp01(weather?.rain ?? 0);
  return clamp01(.28 + rain * .57 + mist * .62);
}

// Valley cards are translucent accents over the existing ray-integrated fog.
// In fair/dry air, allow near ridges to cut in front of the more distant banks.
// Preserve full authored fog in dense mist and rain. Distances refer to the
// authored layer depths (not camera distance), so movement cannot cause pops.
export function overlookMistAccent(layerDepth, rain = 0, mist = 0, storm = 0) {
  const wet = clamp01(Math.max(rain, mist, storm));
  const clearAccent = .38 + .24 * smooth(50, 165, Math.abs(layerDepth));
  return clearAccent + (1 - clearAccent) * wet;
}
