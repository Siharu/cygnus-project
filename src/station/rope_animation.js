// Load the authored 64x96 rope animations extracted from the source ZIP.
// Keep climb and slide separate: Shift+S must never reuse the normal climb cycle.
const ROOT = '../../assets/drifter_player_complete_animations_8d/rope_climb_frames/60_Frames_64x96/';
const FRAME_COUNT = 30;

function removeEdgeMagenta(ctx, width, height) {
  const image = ctx.getImageData(0, 0, width, height);
  const pixels = image.data;
  const total = width * height;
  const keyed = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;

  // The supplied rope sheets use a magenta matte. Only key pixels connected
  // to the outside border, so matching colors inside the character are retained.
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
    keyed[i] = r > 95 && b > 95 && g < 125 &&
      r > g * 1.35 && b > g * 1.35 && Math.abs(r - b) < 115 ? 1 : 0;
  }

  const push = index => {
    if (index < 0 || index >= total || visited[index] || !keyed[index]) return;
    visited[index] = 1;
    queue[tail++] = index;
  };
  for (let x = 0; x < width; x++) { push(x); push((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { push(y * width); push(y * width + width - 1); }

  while (head < tail) {
    const index = queue[head++], x = index % width;
    pixels[index * 4 + 3] = 0;
    if (x > 0) push(index - 1);
    if (x + 1 < width) push(index + 1);
    if (index >= width) push(index - width);
    if (index + width < total) push(index + width);
  }
  ctx.putImageData(image, 0, 0);
}

function loadFrame(T, url, name) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = FRAME_W;
        canvas.height = FRAME_H;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, FRAME_W, FRAME_H);
        ctx.drawImage(image, 0, 0, FRAME_W, FRAME_H);
        removeEdgeMagenta(ctx, FRAME_W, FRAME_H);

        const texture = new T.CanvasTexture(canvas);
        texture.magFilter = T.NearestFilter;
        texture.minFilter = T.NearestFilter;
        texture.generateMipmaps = false;
        texture.needsUpdate = true;
        resolve(texture);
      } catch (error) {
        reject(new Error('Could not process rope animation frame ' + name + ': ' + error.message));
      }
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
