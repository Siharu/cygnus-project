// Load the authored 64x96 rope animations extracted from the source ZIP.
// Keep climb and slide separate: Shift+S must never reuse the normal climb cycle.
const ROOT = '../../assets/drifter_player_complete_animations_8d/rope_climb_frames/60_Frames_64x96/';
const FRAME_COUNT = 30;

function loadFrame(T, url, name) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const texture = new T.Texture(image);
      texture.magFilter = T.NearestFilter;
      texture.minFilter = T.NearestFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      resolve(texture);
    };
    image.onerror = () => reject(new Error('Could not load rope animation frame: ' + name));
    image.src = url;
  });
}

async function loadSequence(T, action) {
  const base = new URL(ROOT + action + '/', import.meta.url);
  return Promise.all(Array.from({ length: FRAME_COUNT }, (_, index) => {
    const name = action + '_' + String(index + 1).padStart(3, '0') + '.png';
    return loadFrame(T, new URL(name, base).href, name);
  }));
}

export async function loadRopeClimbFrames(T) {
  const [climb, slide] = await Promise.all([
    loadSequence(T, 'climb'),
    loadSequence(T, 'slide')
  ]);
  console.info('[rope] loaded authored 64x96 animation frames', {
    climb: climb.length,
    slide: slide.length
  });
  return {
    climb,
    slide,
    up: [...climb].reverse(),
    hold: [climb[Math.floor(climb.length * .5)]]
  };
}
