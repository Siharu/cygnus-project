import { ENEMY_PROFILES } from './enemy_roster.js';
import { clearContact } from './enemy_contact.js';

const flight = .84, gather = 4.6, finish = 6.4;

export function burst(a) {
  const count = a.variant ? 20 : 14;
  const aim = Math.atan2(a.hz, a.hx);
  a.burst = {time:0, hit:false, parts:Array.from({length:count}, (_,i)=>{
    const angle = aim + i * 2*Math.PI/count;
    const range = (a.variant ? 6 : 8) + Math.sin(i*4.1);
    return {x:a.x,z:a.z,y:1.2,angle,dx:Math.cos(angle)*range,dz:Math.sin(angle)*range};
  })};
  a.state = 'scattered';
  a.mem.alert = 'idle';
  a.atkT = 0;
}

// Sweep each shard's whole step, including the last fraction on slow frames.
// Only one wound per burst. A downed Drifter ends this Bloater's cycle.
export function advanceBurst(a,dt,ctx) {
  const b = a.burst;
  if (!b || dt <= 0) return;
  const flying = b.time < flight;
  b.time += dt;
  const f = Math.min(1,b.time/flight);
  const pull = Math.max(0,Math.min(1,(b.time-gather)/(finish-gather)));
  const p = ctx.P;
  for (const s of b.parts) {
    if (flying && !s.stuck) {
      const next = {x:a.x+s.dx*f,z:a.z+s.dz*f};
      if (!clearContact(s,next,ctx)) s.stuck = true;
      else {
        const dx=next.x-s.x, dz=next.z-s.z;
        const u=Math.max(0,Math.min(1,((p.x-s.x)*dx+(p.z-s.z)*dz)/(dx*dx+dz*dz || 1)));
        if (!b.hit && Math.hypot(p.x-s.x-u*dx,p.z-s.z-u*dz)<.62 && clearContact(a,p,ctx)) {
          b.hit=true;
          b.fatal=ctx.onPlayerHit?.(a)==='down';
        }
        Object.assign(s,next);
      }
      s.landX=s.x; s.landZ=s.z;
    }
    s.y=.09 + (1-f)*(1.16+2*f);
    if (pull && !b.fatal) {
      const k=pull*pull*(3-2*pull);
      s.x=s.landX+(a.x-s.landX)*k;
      s.z=s.landZ+(a.z-s.landZ)*k;
      s.y+=k*(.6+.6*Math.sin(s.angle));
    }
  }
  if (b.time < finish) return;
  a.burst=null;
  if (b.fatal) { a.state='spent'; return; }
  a.variant=!a.variant;
  a.state='idle';
  a.scream=12;
  a.cool=2;
  a.t=0;
  a.hp=ENEMY_PROFILES.bloater.hp;
  a.growth=1;
}
