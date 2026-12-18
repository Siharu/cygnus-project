// Prefer the encounter as photographed in this save. Archive prints cover older records.
const files = {
  station: 'station.png', silvan: 'silvan.png', city: 'city.png',
  relay: 'relay.png', sighting: 'sighting.png'
};

export function picture(n, photos = {}) {
  const id = n.encoreOf || n.id;
  const related = id.startsWith('scout-') ? 'bimo' : id === 'sight-figure' ? 'figure' :
    id === 'sighting' ? 'overlook' : n.location;
  const shot = photos?.[id] || photos?.[related];
  const file = files[id] || files[n.location];
  if (!shot?.url && !file) return null;
  const img = new Image();
  img.src = shot?.url || 'assets/game/journal/' + file;
  img.alt = shot?.caption || n.title;
  img.className = 'field-polaroid';
  return { el: img, caption: img.alt };
}
