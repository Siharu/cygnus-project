// Continuous diegetic location beds. No generic traffic in the abandoned city,
// no imaginary river in a forest that hasn't provided a real water distance.
// Read the existing scene positions/weather; never modify exposure or story.
const clamp = v => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
const fade = (near, far, d) => {
  const k = clamp((far-d)/(far-near)); return k*k*(3-2*k);
};
// city_expand.js SHORE.water=133 in coordinates relative to CITY.origin.z=1000.
// Small shoreline distortions do not matter at acoustic ranges of 20–65m.
// If actual shore distance is supplied, prefer it over the straight coastline.
export function sampleSiteBeds(params, out, map, windNorm, storm) {
  const {player,riverDist,cityUrban,mastDist,shoreDist}=params;
  const {biome,indoors,openness,roofed}=out;
  const room=params.env?.interior?.id;
  const op=clamp(openness), cover=clamp(roofed);
  const transmission=indoors ? 0 : (1-.48*cover);
  const waterReach=Number.isFinite(riverDist) ? fade(2,34,riverDist) : 0;
  out.riverGain=biome==='forest' ? .22*waterReach*transmission : 0;
  const coastD=Number.isFinite(shoreDist) ? Math.max(0,shoreDist)
    : Number.isFinite(player?.z) ? Math.abs(player.z-1133) : Infinity;
  const coastNear=map===2 ? fade(10,65,coastD) : 0;
  out.surfGain=(.12+.065*clamp(storm)+.035*clamp(windNorm/2.6))*coastNear*transmission;
  // Soft air escaping masonry at the active streets, not an engine/traffic drone.
  // Coast has its own wash instead, and the wild cliff trail lacks city activity.
  const urban=map===2?clamp(cityUrban):0;
  out.cityGain=.032*urban*(1-.83*coastNear)*transmission;
  // Relay/equipment room has close actual machinery. Cottage is quiet, the
  // water reservoir is unpowered unless its pump is observed; no fake hum.
  const relay=indoors && map===0 && (room==='relay0'||room==='relay1');
  const roomHum=room==='relay1'?.22:.14;
  const mastNear=Number.isFinite(mastDist)?fade(4,26,mastDist):0;
  out.mastHumGain=relay ? roomHum*(1-.32*op)
    : map===0&&!indoors ? .11*mastNear*transmission : 0;
  return out;
}

// Adjacent waves do not peak together. The envelope is slow, non-periodic
// over a typical play session; follows wind/storm amplitude but never time of day.
export function surfEnvelope(seconds,storm=0) {
  const t=Number.isFinite(seconds)?seconds:0;
  const rough=clamp(storm);
  const pulse=.5+.5*Math.sin(t*(.83+.17*rough)+.7*Math.sin(t*.21));
  const cross=.5+.5*Math.sin(t*.267+1.7);
  return .36+.49*pulse*pulse+.15*cross;
}
