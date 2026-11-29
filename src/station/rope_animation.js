// Decode the original rope-climb PNG frames from the committed ZIP archive.
// The archive is kept intact in Git; frames are decoded once at runtime into CanvasTextures.
const ARCHIVE = '../../assets/drifter_player_complete_animations_8d/drifter_rope_climb_frames_60.zip';
const FRAME_W = 64, FRAME_H = 96;

const natural = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
const direction = name => {
  if (/(^|[/_ -])(down|descend|descending)([/_ -]|$)/i.test(name)) return 'down';
  if (/(^|[/_ -])(up|ascend|ascending)([/_ -]|$)/i.test(name)) return 'up';
  if (/(^|[/_ -])(idle|hang|hold)([/_ -]|$)/i.test(name)) return 'hold';
  return '';
};

async function inflateRaw(data) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser does not support raw ZIP decompression.');
  }
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function makeTexture(T, bytes) {
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_W;
  canvas.height = FRAME_H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, FRAME_W, FRAME_H);
  ctx.drawImage(bitmap, 0, 0, FRAME_W, FRAME_H);
  bitmap.close?.();
  const texture = new T.CanvasTexture(canvas);
  texture.magFilter = T.NearestFilter;
  texture.minFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export async function loadRopeClimbFrames(T) {
  const response = await fetch(new URL(ARCHIVE, import.meta.url));
  if (!response.ok) throw new Error('Could not fetch rope-climb archive (' + response.status + ').');
  const zip = new Uint8Array(await response.arrayBuffer());
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);

  // Locate the End Of Central Directory record (including the maximum ZIP comment).
  let end = -1;
  for (let i = Math.max(0, zip.length - 65557); i <= zip.length - 22; i++) {
    if (view.getUint32(i, true) === 0x06054b50) end = i;
  }
  if (end < 0) throw new Error('Invalid rope-climb ZIP: end record not found.');
  const entries = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const records = [];

  for (let i = 0; i < entries; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('Invalid ZIP central-directory entry.');
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(zip.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;

    if (!/\.png$/i.test(name) || /(^|[/_-])(preview|atlas|sheet)([/_.-]|$)/i.test(name)) continue;
    if (flags & 1) throw new Error('Encrypted ZIP entries are not supported: ' + name);
    records.push({ name, method, compressedSize, localOffset, kind: direction(name) });
  }

  if (!records.length) throw new Error('The rope-climb archive contains no usable PNG frames.');
  records.sort(natural);

  const decoded = { down: [], up: [], hold: [] };
  for (const record of records) {
    const local = record.localOffset;
    if (view.getUint32(local, true) !== 0x04034b50) throw new Error('Invalid ZIP local header: ' + record.name);
    const localNameLength = view.getUint16(local + 26, true);
    const localExtraLength = view.getUint16(local + 28, true);
    const start = local + 30 + localNameLength + localExtraLength;
    const compressed = zip.subarray(start, start + record.compressedSize);
    let bytes;
    if (record.method === 0) bytes = compressed;
    else if (record.method === 8) bytes = await inflateRaw(compressed);
    else throw new Error('Unsupported ZIP compression method ' + record.method + ' for ' + record.name);
    const texture = await makeTexture(T, bytes);
    decoded[record.kind || 'down'].push(texture);
  }

  // If the archive provides only one movement direction, use the same art in reverse
  // for climbing back up. It remains the actual authored animation, not the walk cycle.
  if (!decoded.down.length && decoded.up.length) decoded.down = [...decoded.up].reverse();
  if (!decoded.up.length && decoded.down.length) decoded.up = [...decoded.down].reverse();
  if (!decoded.hold.length) {
    const source = decoded.down.length ? decoded.down : decoded.up;
    if (source.length) decoded.hold = [source[Math.floor(source.length * .5)]];
  }
  if (!decoded.down.length) throw new Error('No climb movement frames were found in the rope-climb archive.');
  console.info('[rope] loaded authored climb frames', {
    down: decoded.down.length, up: decoded.up.length, hold: decoded.hold.length
  });
  return decoded;
}
