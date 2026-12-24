// The renderer, collision solver and route tests share the actual authored
// river, bridge frames, and trail. The painted path extends into the woods;
// the navigable spine ends at the playable edge.
export const SILVAN_WALK_BOUNDS=Object.freeze({px:116,pz:40});
export function createSilvanTerrain(){
  const zc = x => 9 * Math.sin(x * .034 + .6) + 5 * Math.sin(x * .071 + 2.1) + 2.2 * Math.sin(x * .15 + .4);
  const dzc = x => 9 * .034 * Math.cos(x * .034 + .6) + 5 * .071 * Math.cos(x * .071 + 2.1) + 2.2 * .15 * Math.cos(x * .15 + .4);
  const hw = x => 3.2 + .75 * Math.sin(x * .05 + 1) + 2.8 * Math.exp(-(((x - 34) / 15) ** 2)) + .35 * Math.sin(x * .31);
  const cs = x => 1 / Math.sqrt(1 + dzc(x) ** 2);
  const riverD = (x, z) => Math.abs(z - zc(x)) * cs(x) - hw(x);   // signed distance to the water edge (<0 = in water)

  // ---------- bridges: pick the flattest spot near each target ----------
  const BR = [-62, 2, 64].map(t => {
    let bx = t, best = 9; for (let x = t - 9; x <= t + 9; x += .5) { const s = Math.abs(dzc(x)); if (s < best) { best = s; bx = x; } }
    const l = Math.hypot(1, dzc(bx)), h = hw(bx);
    return { bx, cx: bx, cz: zc(bx), tx: 1 / l, tz: dzc(bx) / l, nx: -dzc(bx) / l, nz: 1 / l, hw: h, half: h + 2.6 };
  });
  const bridgeFrame = (b, x, z) => { const dx = x - b.cx, dz = z - b.cz; return [dx * b.tx + dz * b.tz, dx * b.nx + dz * b.nz]; }; // [u across deck width, v along crossing]
  const onDeck = (x, z, pad = 0) => { for (const b of BR) { const [u, v] = bridgeFrame(b, x, z); if (Math.abs(u) < 1.5 + pad && Math.abs(v) < b.half + 1.2 + pad) return b; } return null; };

  // ---------- trail: follows alternating banks, crossing at each bridge ----------
  const sides = [-1, 1, -1, 1];   // -1 = north bank (smaller z), +1 = south bank
  const trailSide = (x, s) => [x + Math.sin(x * .2) * 1.6, zc(x) + s * (hw(x) + 6.5 + 2.2 * Math.sin(x * .11 + s))];
  const trail = [];
  {
    let a = -124;
    for (let k = 0; k < 4; k++) {
      const b = k < 3 ? BR[k].bx - 11 : 124;
      for (let x = a; x <= b; x += 5) trail.push(trailSide(x, sides[k]));
      if (k < 3) {
        const B = BR[k], e = B.half + 1.8;
        trail.push([B.cx + B.nx * sides[k] * e, B.cz + B.nz * sides[k] * e], [B.cx, B.cz], [B.cx + B.nx * sides[k + 1] * e, B.cz + B.nz * sides[k + 1] * e]);
        a = B.bx + 11;
      }
    }
  }
  const trailD = (x, z) => { let m = 1e9; for (let i = 0; i < trail.length - 1; i++) { const [ax, az] = trail[i], [bx, bz] = trail[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return m; };
  const trailAtX = (x) => { let bi = 0, bd = 1e9; trail.forEach((p, i) => { const d = Math.abs(p[0] - x); if (d < bd) { bd = d; bi = i; } }); return [...trail[bi]]; };


  const {px,pz}=SILVAN_WALK_BOUNDS;
  const clip=([x,z])=>[Math.max(-px+.45,Math.min(px-.45,x)),Math.max(-pz+.45,Math.min(pz-.45,z))];
  const walkTrail=trail.map(clip).filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>.001);
  return {zc,dzc,hw,cs,riverD,BR,bridgeFrame,onDeck,trail,trailD,trailAtX,walkTrail};
}

// Pure, per-point projection: collision probes must never overwrite another
// actor's 'previous position'. Within the river choose the nearer safe bank
// OR bridge deck edge. A step sideways off a bridge returns to the deck,
// not to a distant shore. The center-only river collision matches existing
// water rendering and allows the original 3m planked walk width.
export function createSilvanBankCollision(terrain,origin={x:1000,z:0}){
  const {riverD,zc,hw,cs,BR,bridgeFrame,onDeck}=terrain;
  const blocked=(x,z)=>riverD(x,z)<-.2&&!onDeck(x,z);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function project(p){
    const x=p.x-origin.x,z=p.z-origin.z;
    if(!blocked(x,z))return p;
    // Bank candidates at this x have exact signed clearance, with a tiny
    // dry margin so repeated solves cannot jitter on the numerical boundary.
    const h=(hw(x)-.18)/cs(x),center=zc(x);
    let q={x,z:center+(z<center?-1:1)*h},d=Math.abs(q.z-z);
    for(const b of BR){
      // The actual bridge rectangle is oriented with the local river.
      // Project into it, with a small interior margin because onDeck uses
      // strict inequalities.
      const [u,v]=bridgeFrame(b,x,z),cu=clamp(u,-1.48,1.48),cv=clamp(v,-b.half-1.18,b.half+1.18);
      const c={x:b.cx+b.tx*cu+b.nx*cv,z:b.cz+b.tz*cu+b.nz*cv};
      const l=Math.hypot(c.x-x,c.z-z);
      if(l<d&&!blocked(c.x,c.z)){q=c;d=l;}
    }
    p.x=origin.x+q.x;p.z=origin.z+q.z;
    return p;
  }
  return {project,blocked:(x,z)=>blocked(x-origin.x,z-origin.z)};
}

// Find the nearest legal standing point to a physical observation. Prefer the
// trail-facing side of a prop when several positions have equal clearance.
export function resolveSilvanInspectionStand(target,t,circles=[],origin={x:1000,z:0}){
  const {px,pz}=SILVAN_WALK_BOUNDS;
  const ok=p=>{
    const lx=p.x-origin.x,lz=p.z-origin.z;
    return Math.abs(lx)<=px-.05&&Math.abs(lz)<=pz-.05&&
      (t.riverD(lx,lz)>=.30||!!t.onDeck(lx,lz,-.18))&&
      !circles.some(c=>Math.hypot(p.x-c.x,p.z-c.z)<c.r+.46);
  };
  if(ok(target))return {...target};
  let best=null,score=Infinity;
  for(let r=.25;r<=2.55;r+=.25)for(let i=0;i<24;i++){
    const a=i*Math.PI/12,q={x:target.x+Math.cos(a)*r,z:target.z+Math.sin(a)*r};
    if(!ok(q))continue;
    const cost=r+t.trailD(q.x-origin.x,q.z-origin.z)*.12;
    if(cost<score){best=q;score=cost;}
  }
  return best;
}
