// ===== soft contact shadows under standing furniture in the interiors =====
// A flat patch on the floor, sized from the piece's solid footprint (or its drawn width). It is drawn after the
// floor and rugs and before the walls and furniture, so it can never darken a sprite: kept in the opaque pass
// (transparent, ordered by renderOrder).
const SKIP = /stair|rug|floor|cable|power_strip|door|window|vine|ladder|beam/;
let tex = null;
function texture(T) {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  // a rounded square with soft edges: only the blurred copy of an off-canvas shape is drawn
  g.shadowColor = 'rgba(2,3,6,1)'; g.shadowBlur = 10; g.shadowOffsetX = 128;
  g.fillRect(14 - 128, 14, 36, 36);
  return (tex = new T.CanvasTexture(c));
}
export function contactShadow(T, group, it, def) {
  if (it.layer || it.y || SKIP.test(it.k)) return null;
  const s = it.scale || 1, [rx, rz] = it.solid || [def.W * s * .22, def.W * s * .22];
  const m = new T.Mesh(new T.PlaneGeometry(rx * 2.6, rz * 2.6), new T.MeshBasicMaterial({ map: texture(T), transparent: true, opacity: .5, depthTest: false, depthWrite: false, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(it.x, .02, it.z); m.renderOrder = -8;
  group.add(m); return m;
}
