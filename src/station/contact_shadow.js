// ===== soft contact shadows under standing furniture in the interiors =====
// A shared footprint-shaped patch, with a short falloff beyond its contact
// core. Depth-test solid furniture; never shadow a hung or tabletop object.
const SKIP = /stair|rug|floor|cable|power_strip|door|window|vine|ladder|beam/;
let tex = null, geo = null;
const SIZE = 64;

// Rounded square (superellipse): broad middle beneath a real footprint,
// transparent corners, no sharp rectangular outline. One texture for every
// contact patch, irrespective of its actual width or depth.
export function contactMaskAlpha(x, y) {
  const d = (Math.abs(x)**4 + Math.abs(y)**4)**.25;
  const t = Math.max(0, Math.min(1, (d-.48)/.46));
  return .92*(1-t*t*(3-2*t));
}
function texture(T) {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d'), im = g.createImageData(SIZE,SIZE);
  for (let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
    const i=(y*SIZE+x)*4, a=contactMaskAlpha((x+.5-SIZE/2)/(SIZE/2),(y+.5-SIZE/2)/(SIZE/2));
    im.data[i]=2; im.data[i+1]=3; im.data[i+2]=6; im.data[i+3]=Math.round(255*a);
  }
  g.putImageData(im,0,0);
  tex = new T.CanvasTexture(c);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=false;
  return tex;
}
export function contactShadow(T, group, it, def) {
  if (it.layer || it.y || it.top || SKIP.test(it.k)) return null;
  const s = it.scale || 1, W=it.W || def.W, [rx, rz] = it.solid || [W * s * .22, W * s * .22];
  if (!(rx>0 && rz>0)) return null;
  // Interior floor and furniture are authored non-fog materials; the contact
  // follows that same treatment, rather than getting brightened by outdoor fog.
  geo ??= new T.PlaneGeometry(1,1);
  const opacity=it.solid?.length ? .45 : .39;
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: texture(T), transparent: true, opacity, depthTest: true, depthWrite: false, fog: false }));
  m.scale.set(rx*2.6,rz*2.6,1);
  m.rotation.x = -Math.PI / 2; m.position.set(it.x, .02, it.z); m.renderOrder = -8;
  group.add(m); return m;
}
