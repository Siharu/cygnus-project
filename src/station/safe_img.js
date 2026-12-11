// Image loading that never blocks a map: a file that fails twice is replaced by a transparent canvas
// of the expected size, logged once, and listed in window.__missing (the same list main.js fills).
// Pass required: true for art the map cannot stand up without; that still throws.

function blank(w = 1, h = 1) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
  c.naturalWidth = c.width; c.naturalHeight = c.height;   // code written for <img> keeps working
  c.missing = true;
  return c;
}

function once(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error(src.split('/').pop()));
    i.src = src;
  });
}

export async function loadImage(src, { label = 'asset', w, h, required = false } = {}) {
  try { return await once(src); } catch {}
  try { return await once(src + (src.includes('?') ? '&' : '?') + 'retry=1'); }
  catch (e) {
    const msg = `${label} asset ${e.message} failed to load`;
    if (required) throw new Error(msg);
    console.warn(msg + ', using a blank');
    (window.__missing ||= []).push(src.split('/assets/').pop());
    return blank(w, h);
  }
}
