// Exact segment tests against the same footprints used by world collision.
// A coarse navigation cell can include both sides of a thin barrier.
export function clearContact(a, b, world, chew = null) {
  if (!world) return true;
  const dx = b.x - a.x, dz = b.z - a.z;
  const mx = a.x + dx/2, mz = a.z + dz/2;
  const ax = Math.abs(dx), az = Math.abs(dz);
  // Separating axes of an axis-aligned box and a segment.
  for (const box of world.boxes || []) {
    const x = box.x - mx, z = box.z - mz;
    if (Math.abs(x) > box.rx + ax/2 || Math.abs(z) > box.rz + az/2) continue;
    if (Math.abs(x*dz - z*dx) <= box.rx*az + box.rz*ax) return false;
  }
  const lengthSq = dx*dx + dz*dz;
  for (const c of world.circles || []) {
    if (Math.abs(c.x - mx) > c.r + ax/2 || Math.abs(c.z - mz) > c.r + az/2) continue;
    const x = c.x - a.x, z = c.z - a.z;
    const t = Math.max(0, Math.min(1, (x*dx + z*dz)/(lengthSq || 1)));
    if ((x - t*dx)**2 + (z - t*dz)**2 <= c.r*c.r) {
      if (!chew || !c.chew) return false;
      chew.push(c);
    }
  }
  return true;
}

// A roll is a timed sidestep, not immunity for its entire animation. The
// exposed launch/landing frames remain vulnerable. Times use the game's
// paused simulation clock so menu time cannot grant a dodge.
export const EVADE_WINDOW = { start: 0.08, end: 0.38 };
export function rollEvadesAt(start, end, clock) {
  if(!Number.isFinite(start)||!Number.isFinite(end)||!Number.isFinite(clock)||end<=start)return false;
  const elapsed=clock-start;
  return clock<end && elapsed>=EVADE_WINDOW.start-1e-8 && elapsed<=EVADE_WINDOW.end+1e-8;
}

// Resolve the swing only on the frame crossing contact. Even a miss
// spends the swing. Facing is locked from the first wind-up frame.
export function advanceSwing(a, profile, dt, ctx, recovery, margin = .15) {
  const before = a.atkT;
  a.atkT = Math.max(0, before - dt);
  if (before <= recovery || a.atkT > recovery || a.cool > 0) return;
  const p = ctx.P;
  const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx,dz);
  const jaw = a.kind === 'jawie';
  const len = Math.hypot(a.hx,a.hz) || 1;
  if (jaw) {
    // Chew along the committed line even if the Drifter dodges.
    const end = {x:a.x + a.hx/len*profile.attackRange,z:a.z + a.hz/len*profile.attackRange};
    const props = [];
    if (clearContact(a,end,ctx,props)) for (const prop of props) {
      prop.chew();
      ctx.circles.splice(ctx.circles.indexOf(prop),1);
    }
  }
  const hit = (!jaw || Math.abs(dx*a.hz-dz*a.hx)/len < .69) && d < profile.attackRange + margin &&
    dx*a.hx + dz*a.hz >= .5*d*Math.hypot(a.hx,a.hz) && clearContact(a,p,ctx);
  // Interpolate the contact clock inside this frame. Roll launch and recovery
  // are vulnerable even at a slow frame rate. A well-timed evade spends the
  // creature's full committed attack cooldown, opening a genuine escape gap.
  const secondsAgo=Math.max(0,dt-(before-recovery));
  const evaded=hit && !!ctx.isPlayerEvading?.(secondsAgo,a);
  a.cool = hit ? profile.attackCool : profile.attackCool * .65;
  if(evaded)ctx.onPlayerEvade?.(a);
  else if(hit)ctx.onPlayerHit?.(a);
}
