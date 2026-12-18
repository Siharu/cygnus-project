// Use the existing sprite pixels for the hair tips and scarf. Integer offsets
// keep the effect sharp at the same scale as the walk and run frames.
export function createDrifterWind(T) {
  const masks = new WeakMap();
  let canvas, context, texture, pixels, lastSource, lastHair, lastScarf;
  const poses = new Set(['idle', 'walking', 'running', 'resting']);

  function readMask(source) {
    const cell = source.image;
    const { width, height } = cell;
    const { data } = cell.getContext('2d').getImageData(0, 0, width, height);
    let top = height;
    const scarf = [];
    for (let y = 0; y < height * .61; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] < 128) continue;
        top = Math.min(top, y);
        const r = data[i], g = data[i + 1], b = data[i + 2];
        // The scarf is deep red. Exclude warm skin and tan pack pixels.
        if (y > height * .36 && r > 45 && r > g * 1.65 && r > b * 1.45 && g < 70)
          scarf.push({ x, y, i });
      }
    }
    const scarfTop = scarf[0]?.y ?? height;
    const scarfEnd = scarf.at(-1)?.y ?? scarfTop;
    const mask = { width, height, top, data, scarf, scarfTop, scarfEnd };
    masks.set(source, mask);
    return mask;
  }

  return function windFrame(source, pose, speed, wind, camera, time) {
    if (!source || !poses.has(pose) || speed < .35) return source;
    const right = camera.matrixWorld.elements;
    const across = wind.dirx * right[0] + wind.dirz * right[2];
    const strength = Math.min(1, (speed - .35) / 2.6);
    const flutter = Math.sin(time * 7) * .23 + Math.sin(time * 11) * .11;
    const bend = strength * (across + flutter);
    const hair = Math.round(bend * 1.7);
    const scarf = Math.round(bend * 3);
    if (!hair && !scarf) return source;
    if (source === lastSource && hair === lastHair && scarf === lastScarf) return texture;

    const mask = masks.get(source) ?? readMask(source);
    const { width, height, top, data, scarfTop, scarfEnd } = mask;
    if (!canvas) {
      canvas = document.createElement('canvas');
      context = canvas.getContext('2d');
      texture = new T.CanvasTexture(canvas);
      texture.magFilter = texture.minFilter = T.NearestFilter;
      texture.generateMipmaps = false;
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      pixels = context.createImageData(width, height);
    }
    const output = pixels.data;
    output.set(data);
    const tipDepth = Math.round(height * .13);
    if (hair) {
      for (let y = top; y < top + tipDepth; y++) {
        const dx = Math.round(hair * (1 - (y - top) / tipDepth));
        if (!dx) continue;
        const start = y * width * 4;
        const end = start + width * 4;
        output.fill(0, start, end);
        output.set(data.subarray(start + Math.max(0, -dx) * 4, end - Math.max(0, dx) * 4),
          start + Math.max(0, dx) * 4);
      }
    }
    if (scarf && scarfEnd - scarfTop >= 6) {
      for (const { x, y, i } of mask.scarf) {
        const tip = Math.max(0, (y - scarfTop) / (scarfEnd - scarfTop) * 2 - 1);
        const shifted = x + Math.round(scarf * tip);
        if (x === shifted || shifted < 0 || shifted >= width) continue;
        const target = (y * width + shifted) * 4;
        output.set(data.subarray(i, i + 4), target);
      }
    }
    context.putImageData(pixels, 0, 0);
    texture.needsUpdate = true;
    lastSource = source;
    lastHair = hair;
    lastScarf = scarf;
    return texture;
  };
}
