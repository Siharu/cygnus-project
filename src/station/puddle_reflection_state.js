// Mutate the active world only during the planar puddle capture. Keep exact
// original geometry, anchor, visibility and transforms even if rendering fails.
export function withPuddleReflection({ scene, hide, sprites, actors, glows, shadows, reflectedQuad, tower, towerMirror, up, elevatedSprites=[] }, draw) {
  const hidden = [...new Set(hide.filter(Boolean))].map(o => [o, o.visible]);
  const spriteStates = [], actorStates = [], glowStates = [];
  const background = scene.background, fog = scene.fog;
  try {
    hidden.forEach(([o]) => { o.visible = false; });
    shadows.hideAll();
    const activeSprites = new Set(sprites.filter(s => s.visible));
    const elevated = new Set(elevatedSprites);
    for (const s of activeSprites) {
      if (s.isSprite) {
        spriteStates.push([s, s.geometry, s.center.y, s.scale.y,s.position.y]);
        if(elevated.has(s))s.position.y=-s.position.y;
        s.geometry = s === tower ? towerMirror : reflectedQuad;
        s.center.y = 1 - s.center.y;
      } else {
        spriteStates.push([s, null, null, s.scale.y,s.position.y]);
        s.scale.y = -s.scale.y;
      }
    }
    for (const m of new Set(actors.filter(m => m && m.visible && !activeSprites.has(m)))) {
      actorStates.push([m, m.position.y, m.scale.y]);
      m.position.y = -m.position.y;
      m.scale.y = -m.scale.y;
    }
    for (const g of glows) {
      const p = g.s.position;
      glowStates.push([p, p.x, p.y, p.z]);
      if (g.dv) p.addScaledVector(up, -2 * g.dv);
      else p.y = -p.y;
    }
    scene.background = scene.fog = null;
    return draw();
  } finally {
    // Restore exact values, not inverse operations that can drift or replace
    // a custom sprite quad, and restore duplicate registry entries only once.
    for (const [p, x, y, z] of glowStates) p.set(x, y, z);
    for (const [m, y, sy] of actorStates) { m.position.y = y; m.scale.y = sy; }
    for (const [s, geometry, cy, sy, y] of spriteStates) {
      if (s.isSprite) { s.geometry = geometry; s.center.y = cy; }
      s.scale.y = sy; s.position.y=y;
    }
    shadows.restoreAll();
    for (const [o, visible] of hidden) o.visible = visible;
    scene.background = background;
    scene.fog = fog;
  }
}
