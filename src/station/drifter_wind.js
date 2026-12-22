// Use the existing sprite pixels for the hair tips and scarf. Integer offsets
// keep the effect sharp at the same scale as the walk and run frames.
import { SLOT_INDEX } from './drifter_wardrobe.js';
export function createDrifterWind(T) {
  const masks = new WeakMap();
  let canvas, context, texture, pixels, lastSource, lastHair, lastScarf, lastCloth;
  const poses = new Set(['idle', 'walking', 'running', 'resting']);

  function readMask(source) {
    const cell = source.image;
    const { width, height } = cell;
    const { data } = cell.getContext('2d').getImageData(0, 0, width, height);
    let top = height;
    const scarf = [], jacket = [], trousers = [];
    const slots=source.userData?.outfit?.id!=='default'?source.userData?.wardrobeSlots:null;
    for (let y = 0; y < height * .87; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] < 128) continue;
        top = Math.min(top, y);
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if(slots){
          const slot=slots[y*width+x];
          if(slot===SLOT_INDEX.scarf)scarf.push({x,y,i});
          else if(slot===SLOT_INDEX.jacket)jacket.push({x,y,i});
          else if(slot===SLOT_INDEX.trousers)trousers.push({x,y,i});
          continue;
        }
        // The scarf is deep red. Exclude warm skin and tan pack pixels.
        if (y < height*.61 && y > height * .36 && r > 45 && r > g * 1.65 && r > b * 1.45 && g < 70)
          scarf.push({ x, y, i });
        else if(y>height*.39 && y<height*.64 && b>=r*.94 && b>22) jacket.push({x,y,i});
        else if(y>=height*.64 && y<height*.86 && g>20 && r<g*1.4) trousers.push({x,y,i});
      }
    }
    const scarfTop = scarf[0]?.y ?? height;
    const scarfEnd = scarf.at(-1)?.y ?? scarfTop;
    const mask = { width, height, top, data, jacket, trousers, scarf, scarfTop, scarfEnd };
    masks.set(source, mask);
    return mask;
  }

  return function windFrame(source, pose, speed, wind, camera, time, wetness=0) {
    if (!source || !poses.has(pose) || (speed < .35 && wetness < .04)) return source;
    const right = camera.matrixWorld.elements;
    const across = wind.dirx * right[0] + wind.dirz * right[2];
    const strength = Math.max(0,Math.min(1, (speed - .35) / 2.6));
    const flutter = Math.sin(time * 7) * .23 + Math.sin(time * 11) * .11;
    const bend = strength * (across + flutter);
    const hair = Math.round(bend * 1.7);
    const wet=Math.round(Math.min(1,wetness)*10);
    const loose=1-wet*.055;
    const scarf = Math.round(bend * 3*loose);
    const hem=Math.round(strength*loose*(across+Math.sin(time*4.8)*.48)*1.5);
    const leg=Math.round(strength*loose*(across+Math.sin(time*6.1-.8)*.35));
    const cloth=(hem+4)*100+(leg+2)*12+wet;
    if (!hair && !scarf && !hem && !leg && !wet) return source;
    if (source === lastSource && hair === lastHair && scarf === lastScarf && cloth===lastCloth) return texture;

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
    // Dampen the cloth in place, pin the waist and cuffs. Sweep only
    // loose folds. Preserve the pack, boots and exposed hands underneath.
    function layer(parts,shift,anchor,span,darken){
      // Clear the trailing outline only. Folds within the silhouette
      // still need the original unshifted fabric beneath them.
      if(shift)for(const {x,y,i} of parts){
        const dx=Math.round(shift*Math.max(0,1-Math.abs(y/height-anchor)/span));
        if(dx && x-dx>=0 && x-dx<width && !data[i-4*dx+3])output[i+3]=0;
      }
      for(const {x,y,i} of parts){
        const fold=Math.max(0,1-Math.abs(y/height-anchor)/span);
        const dx=Math.round(shift*fold);
        const j=i+dx*4;
        if(x+dx<0||x+dx>=width)continue;
        const gain=1-wet*darken;
        for(let k=0;k<3;k++)output[j+k]=data[i+k]*gain;
        output[j+3]=data[i+3];
      }
    }
    layer(mask.trousers,leg,.754,.106,.019);
    layer(mask.jacket,hem,.59,.17,.024);
    layer(mask.scarf,0,0,1,.018);
    if (scarf && scarfEnd - scarfTop >= 6) {
      for (const { x, y, i } of mask.scarf) {
        const tip = Math.max(0, (y - scarfTop) / (scarfEnd - scarfTop) * 2 - 1);
        const shifted = x + Math.round(scarf * tip);
        if (x === shifted || shifted < 0 || shifted >= width) continue;
        const target = (y * width + shifted) * 4;
        for(let k=0;k<3;k++)output[target+k]=data[i+k]*(1-wet*.018);
        output[target+3]=data[i+3];
      }
    }
    context.putImageData(pixels, 0, 0);
    texture.needsUpdate = true;
    lastSource = source;
    lastHair = hair;
    lastScarf = scarf;lastCloth=cloth;
    return texture;
  };
}
