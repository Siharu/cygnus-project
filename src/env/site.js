// Static map configuration is resolved once by the caller on map entry.
// Read live, post-event ENV on each sample. Never modify player exposure.
import {coverAt,windLee} from './receivers.js';
import { sampleRoofZones, sampleWindShelter } from './exposure.js';

const grounds = {
  station: 'gravel', forest: 'soil', meadow: 'grass', coast: 'sand',
  city: 'concrete', road: 'asphalt', cliff: 'stone'
};
const defaults = { humidity: .5, canopy: 0, windExposure: 1, drainage: .5 };

export function resolveProfile(map = {}) {
  const biome = map.biome === 'temperate_forest' ? 'forest' : map.biome;
  const config = map.environment ?? {};
  const fields = { ...defaults };
  if (biome === 'forest') Object.assign(fields, { canopy: .7, humidity: .75 });
  if (biome === 'meadow') fields.drainage = .65;
  for (const key of Object.keys(fields)) {
    const value = config[key] ?? fields[key];
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError(key);
    fields[key] = value;
  }
  const zones = config.zones ?? [];
  if (!Array.isArray(zones)) throw new TypeError('environment.zones');
  for (const zone of zones) {
    const { center, radius, strength, feather = 0 } = zone;
    if (zone.kind !== 'shelter' || !Array.isArray(center) || center.length !== 2 ||
        ![center[0], center[1], radius, strength, feather].every(Number.isFinite) ||
        radius <= 0 || strength < 0 || strength > 1 || feather < 0 || feather > radius)
      throw new RangeError('Invalid shelter zone');
  }
  return Object.freeze({ ...fields, map, biome, zones,
    ground: config.ground ?? (Object.hasOwn(grounds, biome) ? grounds[biome] : 'soil'),
    acoustics: config.acoustics ?? map.ambienceBed ?? 'open' });
}

// World X/Z. Caller owns out. Shelter, rain and wetness are fractions.
// Wetness here is global. Use moisture.sample for local film and soil history.
// Explicit indoor flag lets an exterior emitter keep sampling during room visits.
export function sampleSite(profile, env, x, z, out, indoor = false, baking = false) {
  sampleRoofZones(profile.map, x, z, out);
  let shelter = indoor ? 1 : out.factor;
  for (const zone of profile.zones) {
    const distance = Math.hypot(x-zone.center[0], z-zone.center[1]);
    if (distance >= zone.radius) continue;
    const fade = zone.feather ? Math.min(1, (zone.radius-distance)/zone.feather) : 1;
    if (zone.strength * fade > shelter) {
      shelter = zone.strength * fade;
      out.kind = 'shelter';
    }
  }
  if(!indoor&&!baking)shelter=Math.max(shelter,coverAt(profile.map.id,x,z));
  if (indoor) out.kind = 'indoor';
  out.factor = out.shelter = shelter;
  out.material = profile.ground;
  out.rain = env.wx.rain * (1-shelter);
  out.wetness = env.wx.wet;
  const speed = indoor ? 0 : env.wind.speed * profile.windExposure *
    (1-Math.max(sampleWindShelter(profile.map,x,z),baking?0:windLee(profile.map.id,x,z,env.wind)));
  out.windX = speed * env.wind.dirx;
  out.windZ = speed * env.wind.dirz;
  return out;
}
