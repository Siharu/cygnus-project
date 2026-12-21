// Scene time only advances when the Drifter can act. Keep the short interval
// after the corner in the save so loading cannot skip the warning or repeat it.
export const TREE_LINE = -220;
export function streetCue(f,z,dark) {
  if (f.encounter || f.sighted || z <= -180) return;
  // A resumed game can already be at the square. Skip earlier sounds there.
  if (!f.street) { f.street=true; f.streetDark=dark; }
  else if (z<=-95 || (f.steps && z<=-38) || f.doorSound) return;
  if (z > -38) {
    f.steps=f.doorSound=true;
    return {sound:'door',text:'A door slammed. Upstairs somewhere.'};
  }
  if (z > -95) {
    f.steps=true;
    return {sound:'steps',text:'Footsteps. Half a beat behind mine.'};
  }
  return {text:f.streetDark ? 'The whole street’s dark. I can hear my boots across the square.' : 'Streetlights. Who’s keeping the grid up?'};
}

export function afterCorner(state,dt,z) {
  const f=state.flags;
  if (!f.encounter || f.escaped || f.treeLine || dt<=0) return;
  if (!f.chase) {
    // Older saves used an absolute play timestamp.
    f.cornerTime ??= Math.max(0,Math.min(5,(f.chaseAt ?? state.play)-state.play));
    f.cornerTime=Math.max(0,f.cornerTime-dt);
    if (!f.cornerTime) return 'chase';
    if (!f.cornerLook && f.cornerTime<=4.65) { f.cornerLook=true; return 'cornerLook'; }
    if (!f.behind && f.cornerTime<=1.65) { f.behind=true; return 'behind'; }
    return;
  }
  if (z<TREE_LINE) return 'treeLine';
  if (z<-173 && !f.treesInSight) return 'treesInSight';
}
