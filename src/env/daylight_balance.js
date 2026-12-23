// Shared clear-day presentation policy. The authored game art and renderer
// use numeric display RGB. Preserve moonlight, low-sun/weather/events and
// enclosed scenes; remove the old duplicate photographic grade only when
// ordinary outdoor daylight genuinely lights the world.
const clamp01 = x => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
const smooth = (a,b,x) => { const t=clamp01((x-a)/(b-a)); return t*t*(3-2*t); };

export function naturalDayWeight(sunY, weather={}, ordinary=true) {
  if (!ordinary) return 0;
  const rain=clamp01(weather.rain),storm=clamp01(weather.storm),black=clamp01(weather.black);
  // Clouds and humidity still have their physical scattering, fill and direct
  // shade terms. They do not in themselves justify an extra colored filter.
  const adverse=Math.max(rain,storm*.85,black);
  return smooth(.105,.32,sunY)*
    (1-smooth(.025,.76,adverse))*(1-smooth(.02,.4,black));
}

export function naturalDayFromEnv(env, wx) {
  if (env?.key?.body !== 'sun' || env?.events?.length) return 0;
  return naturalDayWeight(env.sun?.dir?.y ?? env.key.dir?.y ?? 0,{
    rain:env.wx?.rain ?? wx?.rain ?? 0,
    storm:env.wx?.storm ?? (wx?.name==='storm'?1:0),
    black:wx?.black ?? env.wx?.black ?? (env.wx?.name==='black' || wx?.name==='black' ? 1 : 0),
  });
}

// Hex values are artist-authored display colors, as are the raw sprite
// textures. In the existing LinearSRGB output target the automatic sRGB
// decode makes the clear-day fog and hemispheric paint darker than intended.
// Recover numeric RGB in ordinary daylight without changing the renderer,
// texture color spaces, or the carefully established night/room palette.
export function restoreDayDisplayHex(color,hex,weight) {
  const a=clamp01(weight);
  color.r+=(((hex>>16)&255)/255-color.r)*a;
  color.g+=(((hex>>8)&255)/255-color.g)*a;
  color.b+=((hex&255)/255-color.b)*a;
  return color;
}
