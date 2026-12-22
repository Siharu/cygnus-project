// Prefer the encounter as photographed in this save. Archive prints cover older records.
const files = {
  station: 'station.png', silvan: 'silvan.png', city: 'city.png',
  relay: 'relay.png', sighting: 'sighting.png'
};

export function picture(n, photos = {}) {
  const id = n.encoreOf || n.id;
  const related = id.startsWith('scout-') ? 'bimo' : id === 'sight-figure' ? 'figure' :
    id === 'sighting' ? 'overlook' : n.location;
  const entry = photos?.[id] || photos?.[related];
  // Imported saves must not turn a field photograph into an external image request.
  // Real in-game captures are embedded JPEGs; PNG/WebP data images remain portable.
  const shot = typeof entry?.url === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+={0,2}$/i.test(entry.url) ? entry : null;
  const file = files[id] || files[n.location];
  if (!shot?.url && !file) return null;
  const img = new Image();
  img.src = shot?.url || new URL('../../../assets/game/journal/' + file, import.meta.url).href;
  img.alt = shot?.caption || n.title;
  img.className = 'field-polaroid';
  return { el: img, caption: img.alt };
}
