// Weather scheduling deliberately uses gameplay time, not wall-clock time.
// More ordinary showers without turning the rare storm / black-rain events
// into the normal climate. The night clearing retains its original respite.
export const WEATHER_NEXT = Object.freeze({
  clear:    { cloudy: .60, mist: .40 },
  cloudy:   { clear: .34, overcast: .24, mist: .08, drizzle: .34 },
  overcast: { cloudy: .28, drizzle: .38, rain: .34 },
  mist:     { clear: .38, cloudy: .34, overcast: .28 },
  drizzle:  { overcast: .30, rain: .50, mist: .20, black: .065 },
  rain:     { drizzle: .40, storm: .25, overcast: .35, black: .115 },
  storm:    { rain: .80, drizzle: .20, black: .10 },
  black:    { rain: .60, drizzle: .40 },
});
export const WEATHER_HOLD = Object.freeze({
  clear: [85, 140], cloudy: [35, 80], overcast: [40, 90], mist: [45, 90],
  drizzle: [40, 80], rain: [60, 120], storm: [35, 70], black: [45, 80],
});
const STELLAR_HOLD = [105, 178];
export function initialWeather(random = Math.random) {
  return random() < .55 ? 'clear' : 'cloudy';
}
export function weatherHold(name, stellar = false, random = Math.random) {
  const [a,b] = stellar && name === 'clear' ? STELLAR_HOLD : WEATHER_HOLD[name];
  return a + random() * (b-a);
}
export function nextWeather(name, random = Math.random) {
  const tab = WEATHER_NEXT[name];
  let r = random() * Object.values(tab).reduce((a,b) => a+b, 0);
  for (const [k,w] of Object.entries(tab)) {
    r -= w;
    if (r < 0) return k;
  }
  return Object.keys(tab).at(-1);
}
