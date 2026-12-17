// Session-only response to the existing weather clock. Two exposure endpoints
// per registered biome instance keep history independent of camera and map visits.
import { MAP_ENV } from './maps_env.js';
import { resolveProfile, sampleSite } from './site.js';

const unit = x => Math.min(1, Math.max(0, x));
const relax = (x, target, seconds, dt) =>
  target + (x - target) * Math.exp(-dt / seconds);

export function createMoisture(registry = MAP_ENV) {
  const states = Object.values(registry).map(map => ({
    profile: resolveProfile(map), open: new Float64Array(2), shade: new Float64Array(2)
  }));
  const byMap = new Map(states.map(s => [s.profile.map.id, s]));
  let initialized = false;

  function advance(pair, profile, shade, dt, rain, sun, wind) {
    const drying = (.48 + .52 * (1-profile.humidity) + .65 * sun +
      .14 * wind * profile.windExposure) * (1-.42*shade);
    const drainage = .35 + profile.drainage;
    // Surface film forms quickly. The deeper layer responds and drains slowly.
    // Both use the same forcing, so constant weather is independent of frame rate.
    const target = unit(rain * 1.65);
    pair[0] = relax(pair[0], target, target > pair[0] ? 18 : 105 / (drying * drainage), dt);
    pair[1] = relax(pair[1], rain, rain > pair[1] ? 95 : 420 / drainage, dt);
  }

  function step(dt, env) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const rain = unit(env.wx.rain), sun = unit(env.sun.dir.y) * (1-env.cloud.coverage);
    for (const s of states) {
      if (!initialized) {
        s.open[0] = s.shade[0] = unit(env.wx.wet);
        s.open[1] = s.shade[1] = unit(env.wx.wet) * .5;
      }
      advance(s.open, s.profile, 0, dt, rain, sun, env.wind.speed);
      advance(s.shade, s.profile, 1, dt, rain, sun, env.wind.speed);
    }
    initialized = true;
  }

  function sample(id, env, x, z, out, indoor = false) {
    const s = byMap.get(id);
    if (!s) throw new RangeError('Unregistered moisture profile ' + id);
    sampleSite(s.profile, env, x, z, out, indoor);
    const cover = out.shelter;
    out.wetness = (1-cover) * (s.open[0] + (s.shade[0]-s.open[0])*cover);
    out.saturation = (1-cover) * s.open[1];
    return out;
  }

  return { step, sample, state: id => byMap.get(id) };
}

export const moisture = createMoisture();
