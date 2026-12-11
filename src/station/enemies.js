// ===== CYGNUS — LIVE 8D ENEMY SYSTEM (Ruined City Husks) =====
// Renders Blender-generated 8-direction enemy sprite sheets (N, NE, E, SE, S, SW, W, NW)
// with zero per-frame allocations, creature-specific AI, ground shadows, and crowbar knockback.
// Keeps well clear of The Figure's Act One route in encounter.js.

const SHEETS = {
  skoth: {
    idle:           { file: 'husks/husk_skoth_idle_8d.png',           cols: 6, cw: 64, ch: 96, fps: 4.5 },
    walk:           { file: 'husks/husk_skoth_walk_8d.png',           cols: 8, cw: 64, ch: 96, fps: 6.5 },
    attack_primary: { file: 'husks/husk_skoth_attack_primary_8d.png', cols: 6, cw: 64, ch: 96, fps: 9.0 },
  },
  glowbub: {
    idle:           { file: 'husks/husk_glowbub_idle_8d.png',           cols: 6, cw: 96, ch: 96, fps: 4.0 },
    walk:           { file: 'husks/husk_glowbub_walk_8d.png',           cols: 6, cw: 96, ch: 96, fps: 6.5 },
    attack_primary: { file: 'husks/husk_glowbub_attack_primary_8d.png', cols: 6, cw: 96, ch: 96, fps: 9.5 },
    special:        { file: 'husks/husk_glowbub_special_8d.png',        cols: 6, cw: 96, ch: 96, fps: 5.5 },
  },
  // Wave 2 — outer city blocks
  noire: {
    idle:           { file: 'husks/husk_noire_idle_8d.png',           cols: 6, cw: 96, ch: 80, fps: 4.0 },
    walk:           { file: 'husks/husk_noire_walk_8d.png',           cols: 6, cw: 96, ch: 80, fps: 7.0 },
    run:            { file: 'husks/husk_noire_run_8d.png',            cols: 6, cw: 96, ch: 80, fps: 12.0 },
    attack_primary: { file: 'husks/husk_noire_attack_primary_8d.png', cols: 6, cw: 96, ch: 80, fps: 10.0 },
  },
  bloater: {
    idle:           { file: 'husks/husk_bloater_idle_8d.png',           cols: 6, cw: 96, ch: 112, fps: 3.5 },
    walk:           { file: 'husks/husk_bloater_walk_8d.png',           cols: 6, cw: 96, ch: 112, fps: 4.5 },
    attack_primary: { file: 'husks/husk_bloater_attack_primary_8d.png', cols: 8, cw: 96, ch: 112, fps: 9.0 },
    special:        { file: 'husks/husk_bloater_special_8d.png',        cols: 6, cw: 96, ch: 112, fps: 2.6 },
  },
};
const HP = { skoth: 3, glowbub: 2, noire: 2, bloater: 4 };

// Is a point inside a working light pool? (lights: the scene's LT list; k: lamp factor 0..1)
export function litAt(x, z, lights, k = 1, r = 4.6) {
  if (!lights || k < 0.25) return false;
  for (const l of lights) {
    if ((l.I ?? 1) < 0.5) continue;
    const dx = l.x - x, dz = l.z - z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

// How far the player can be heard: rain softens everything (hearing radius from the enemies design note)
export function hearR(base, { moving, run, sneak, rain = 0 }) {
  if (!moving) return 0;
  const r = sneak ? base.sneak : run ? base.run : base.walk;
  return r * (1 - 0.4 * Math.min(1, rain));
}

const assetUrl = rel => new URL('../../assets/enemies/spritesheets/' + rel, import.meta.url).href;

// Same isometric 8-direction index mapping as the Drifter (0=N,1=NE,2=E,3=SE,4=S,5=SW,6=W,7=NW)
export function dir8(hx, hz) {
  return (Math.round(Math.atan2(hx - hz, -(hx + hz) * 0.577) / (Math.PI / 4)) + 8) % 8;
}

function makeShadowTex(T) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 3, 32, 32, 30);
  gr.addColorStop(0, 'rgba(2,4,9,.58)');
  gr.addColorStop(0.55, 'rgba(2,4,9,.28)');
  gr.addColorStop(1, 'rgba(2,4,9,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

export function createEnemies({ T, sc, say, sfx }) {
  const loaded = {};
  let loading = false;
  const shTex = makeShadowTex(T);
  const shGeo = new T.PlaneGeometry(1.9, 1.15);

  function loadKind(kind) {
    if (loaded[kind]) return;
    const pack = loaded[kind] = { ready: false, frames: {} };
    const spec = SHEETS[kind];
    const keys = Object.keys(spec);
    let left = keys.length;
    for (const ak of keys) {
      const s = spec[ak];
      const img = new Image();
      img.onload = () => {
        const fw = Math.round(img.width / s.cols) || s.cw;
        const fh = Math.round(img.height / 8) || s.ch;
        const rows = [];
        for (let r = 0; r < 8; r++) {
          const row = [];
          for (let c = 0; c < s.cols; c++) {
            const cv = document.createElement('canvas');
            cv.width = fw; cv.height = fh;
            const g = cv.getContext('2d');
            g.imageSmoothingEnabled = false;
            g.drawImage(img, c * fw, r * fh, fw, fh, 0, 0, fw, fh);
            const t = new T.CanvasTexture(cv);
            t.magFilter = t.minFilter = T.NearestFilter;
            t.generateMipmaps = false;
            row.push(t);
          }
          rows.push(row);
        }
        pack.frames[ak] = { rows, fps: s.fps };
        if (--left === 0) pack.ready = true;
      };
      img.onerror = () => { if (--left === 0) pack.ready = false; };
      img.src = assetUrl(s.file);
    }
  }

  const list = [];
  let spawnedFor = null;

  function mkActor({ id, kind, x, z, h, w, lamp, patrol, pack }) {
    const mat = new T.MeshLambertMaterial({
      color: 0xd8dce4,
      emissive: 0x161920,
      emissiveIntensity: 0.48,
      alphaTest: 0.45,
      transparent: false,
      depthWrite: true,
      side: T.DoubleSide,
      fog: false,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.visible = false;
    sc.add(mesh);

    const sh = new T.Mesh(shGeo, new T.MeshBasicMaterial({
      map: shTex, transparent: true, opacity: 0.75, depthWrite: false, fog: true,
    }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.04;
    sh.renderOrder = 1;
    sh.visible = false;
    sc.add(sh);

    return {
      id, kind,
      homeX: x, homeZ: z, x, z, vx: 0, vz: 0,
      hx: 0, hz: 1, h, w,
      lamp: lamp || null,
      patrol: patrol || null,
      patrolIdx: 0,
      state: kind === 'noire' ? 'fold' : 'idle',
      t: Math.random() * 4,
      atkT: 0,
      cool: 0,
      stun: 0,
      flash: 0,
      hp: HP[kind],
      retreat: 0,
      warned: false,
      pack: pack || null,
      inv: null,        // { x, z, t }: a point it was called to by a Bloater's scream
      timer: 0,
      litT: 0,
      scream: 0,
      mesh, mat, sh,
    };
  }

  function ensureSpawned(origin) {
    if (spawnedFor === origin) return;
    spawnedFor = origin;
    if (!loading) { loading = true; for (const k in SHEETS) loadKind(k); }
    if (list.length) {
      for (const a of list) { a.mesh.visible = false; a.sh.visible = false; }
      return;
    }
    const ox = origin.x, oz = origin.z;
    // 1. Glowbub fixated under the lit east cross-street lamp [20, 14.6]
    list.push(mkActor({
      id: 'city_glowbub_east',
      kind: 'glowbub',
      x: ox + 18.8, z: oz + 12.2,
      w: 2.45, h: 2.45,
      lamp: { x: ox + 20.0, z: oz + 14.6 },
    }));
    // 2. Skoth staggering along the west cross street (well clear of The Figure's route)
    list.push(mkActor({
      id: 'city_skoth_west',
      kind: 'skoth',
      x: ox - 20.5, z: oz + 9.2,
      w: 1.52, h: 2.28,
      patrol: [
        [ox - 18.5, oz + 9.2],
        [ox - 29.5, oz + 9.6],
      ],
    }));
    // 3. Noire pack folded in the unlit middle of the east outer crossing (54, -62). Night only.
    for (const [i, px, pz] of [[0, 51.6, -59.4], [1, 56.6, -64.2], [2, 52.4, -65.6]]) {
      list.push(mkActor({ id: 'city_noire_' + i, kind: 'noire', x: ox + px, z: oz + pz, w: 2.3, h: 1.92, pack: 'east' }));
    }
    // 4. Bloater wandering the west outer crossing (-54, -106), with two Skoth on the streets its scream reaches
    list.push(mkActor({
      id: 'city_bloater_west', kind: 'bloater', x: ox - 56, z: oz - 110, w: 2.5, h: 2.92,
      patrol: [[ox - 56, oz - 110], [ox - 62, oz - 112], [ox - 55, oz - 116]],
    }));
    list.push(mkActor({
      id: 'city_skoth_outer_n', kind: 'skoth', x: ox - 55.5, z: oz - 82, w: 1.52, h: 2.28,
      patrol: [[ox - 55.5, oz - 79], [ox - 55, oz - 92]],
    }));
    list.push(mkActor({
      id: 'city_skoth_outer_w', kind: 'skoth', x: ox - 72, z: oz - 104.5, w: 1.52, h: 2.28,
      patrol: [[ox - 68, oz - 104.5], [ox - 80, oz - 105]],
    }));
  }

  // A Bloater's scream: every other Husk within reach walks to where the Drifter was standing
  function alert(src, x, z, R) {
    for (const a of list) {
      if (a === src || a.kind === 'glowbub' || a.kind === 'bloater') continue;
      if (Math.hypot(a.x - src.x, a.z - src.z) > R) continue;
      a.inv = { x: x + (Math.random() - 0.5) * 3, z: z + (Math.random() - 0.5) * 3, t: 9 };
      if (a.kind === 'noire' && a.state === 'fold') a.state = 'lose';
    }
  }

  // walk an actor toward a point; returns the remaining distance
  function step(a, tx, tz, sp, dt, ctx, avoidLight) {
    const rx = tx - a.x, rz = tz - a.z, rl = Math.hypot(rx, rz);
    if (rl < 0.05) return rl;
    const m = Math.min(rl, sp * dt), nx = a.x + (rx / rl) * m, nz = a.z + (rz / rl) * m;
    a.hx = rx; a.hz = rz;
    if (avoidLight && litAt(nx, nz, ctx.lights, ctx.lampFactor ?? 1)) return -1;   // Noire never steps into a lamp pool
    a.x = nx; a.z = nz;
    if (ctx.col) ctx.col(a, 0.45);
    return rl;
  }

  function hideAll() {
    for (const a of list) { a.mesh.visible = false; a.sh.visible = false; }
  }

  // Called when player swings Space (crowbar gives wider reach & stronger knockback/stun)
  function onPlayerSwing({ P, hasCrowbar }) {
    let hitAny = false;
    const reach = hasCrowbar ? 3.2 : 2.1;
    const push = hasCrowbar ? 5.8 : 2.8;
    const stunDur = hasCrowbar ? 1.55 : 0.7;
    const dmg = hasCrowbar ? 1 : 0;
    for (const a of list) {
      if (!a.mesh.visible) continue;
      const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz);
      if (d > reach || d < 0.001) continue;
      const nx = dx / d, nz = dz / d;
      a.vx = nx * push;
      a.vz = nz * push;
      a.stun = stunDur;
      a.flash = 0.28;
      a.atkT = 0;
      a.hp = Math.max(0, a.hp - dmg);
      if (a.hp <= 0) {
        a.retreat = 9.0; // backs off into the shadows rather than dying arcadey
        a.hp = HP[a.kind];
        if (a.kind === 'noire') { a.state = 'lose'; a.inv = null; }
        if (say) say(a.kind === 'glowbub'
          ? 'The steel rings off its shell. It scrambles back beneath the lamp.'
          : a.kind === 'noire' ? 'The bar passes half through it. It flattens and slides back into the dark.'
          : a.kind === 'bloater' ? 'The iron sinks into the swollen chest. It sags back to the crossing.'
          : 'The iron bar catches it squarely. It reels back down the street.');
      } else if (say && !hitAny) {
        say(hasCrowbar ? 'Solid iron impact. It staggers back.' : 'Bare hands barely push it back. Need something heavy.');
      }
      hitAny = true;
    }
    if (hitAny && sfx) sfx('impact', hasCrowbar ? 0.9 : 0.45);
    return hitAny;
  }

  function nearestTo(px, pz) {
    let best = null, bd = 1e9;
    for (const a of list) {
      if (!a.mesh.visible) continue;
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < bd) { bd = d; best = a; }
    }
    return best ? { x: best.x, z: best.z, d: bd, kind: best.kind } : null;
  }

  function update(dt, ctx) {
    if (!ctx.here || !ctx.origin) { hideAll(); return; }
    ensureSpawned(ctx.origin);
    const P = ctx.P;
    const tone = ctx.tone ?? 0.85;
    const lampOn = (ctx.lampFactor ?? 1) > 0.25;
    const sneak = !!ctx.sneak;
    const sprint = !!ctx.run;
    const night = (ctx.daylight ?? 0) < 0.4;
    const ear = { moving: ctx.moving ?? true, run: sprint, sneak, rain: ctx.rain || 0 };
    const pLit = litAt(P.x, P.z, ctx.lights, ctx.lampFactor ?? 1);

    for (const a of list) {
      const pack = loaded[a.kind];
      if (!pack || !pack.ready) { a.mesh.visible = false; a.sh.visible = false; continue; }
      // Noire is never out in daylight; it only goes (or comes) while the Drifter is far enough not to see it happen
      if (a.kind === 'noire' && !night && a.state !== 'hunt' && Math.hypot(P.x - a.x, P.z - a.z) > 24) {
        a.mesh.visible = false; a.sh.visible = false;
        a.x = a.homeX; a.z = a.homeZ; a.state = 'fold'; a.inv = null; a.stun = a.retreat = 0;
        continue;
      }
      a.sh.scale.set(1, 1, 1); a.sh.rotation.z = 0; a.sh.material.opacity = 0.75;

      a.mesh.visible = true;
      a.sh.visible = true;
      a.t += dt;
      a.cool = Math.max(0, a.cool - dt);
      a.flash = Math.max(0, a.flash - dt);

      const dx = P.x - a.x, dz = P.z - a.z, d = Math.hypot(dx, dz);
      let anim = 'idle';

      if (a.stun > 0) {
        a.stun = Math.max(0, a.stun - dt);
        a.x += a.vx * dt; a.z += a.vz * dt;
        a.vx *= Math.exp(-6 * dt); a.vz *= Math.exp(-6 * dt);
        if (ctx.col) ctx.col(a, 0.45);
        anim = 'idle';
      } else if (a.retreat > 0) {
        a.retreat = Math.max(0, a.retreat - dt);
        const rx = a.homeX - a.x, rz = a.homeZ - a.z, rl = Math.hypot(rx, rz);
        if (rl > 0.6) {
          const sp = 2.6;
          a.x += (rx / rl) * sp * dt; a.z += (rz / rl) * sp * dt;
          a.hx = rx; a.hz = rz;
          if (ctx.col) ctx.col(a, 0.45);
          anim = 'walk';
        }
      } else if (a.kind === 'glowbub') {
        // Glowbub: stares obsessively at its lamp; only lunges if player enters close range (<6.2m, or <4.0m sneaking)
        const triggerR = sneak ? 4.0 : (sprint ? 7.8 : 6.0);
        if (a.atkT > 0) {
          a.atkT = Math.max(0, a.atkT - dt);
          anim = 'attack_primary';
          a.hx = dx; a.hz = dz;
          if (a.atkT < 0.25 && a.cool <= 0 && d < 2.2) {
            a.cool = 1.6;
            if (ctx.onPlayerHit) ctx.onPlayerHit(a);
          }
        } else if (d < triggerR && a.cool <= 0) {
          if (!a.warned) {
            a.warned = true;
            if (say) say('Something folded beneath the streetlamp snaps its head toward you.');
            if (ctx.onSight) ctx.onSight('glowbub');
          }
          a.hx = dx; a.hz = dz;
          if (d < 2.1) {
            a.atkT = 0.65; a.t = 0; anim = 'attack_primary';
          } else {
            const sp = 3.1;
            a.x += (dx / d) * sp * dt; a.z += (dz / d) * sp * dt;
            if (ctx.col) ctx.col(a, 0.45);
            anim = 'walk';
          }
        } else {
          // Drift back under its lamp and lock gaze upward at the light
          const rx = a.homeX - a.x, rz = a.homeZ - a.z, rl = Math.hypot(rx, rz);
          if (rl > 0.5) {
            const sp = 1.6;
            a.x += (rx / rl) * sp * dt; a.z += (rz / rl) * sp * dt;
            a.hx = rx; a.hz = rz;
            if (ctx.col) ctx.col(a, 0.45);
            anim = 'walk';
          } else {
            if (a.lamp) { a.hx = a.lamp.x - a.x; a.hz = a.lamp.z - a.z; }
            anim = lampOn ? 'idle' : 'special';
          }
        }
      } else if (a.kind === 'noire') {
        // Noire: absolute stillness, folded, in the unlit middle of a crossing. Its shadow is the tell: it stretches the
        // wrong way, toward you, for 1.6 s before the pack moves. It never steps into a lamp pool, so light is the answer.
        const hr = Math.max(3.2, hearR({ run: 10, walk: 6, sneak: 2.2 }, ear));
        if (a.atkT > 0) {
          a.atkT = Math.max(0, a.atkT - dt);
          anim = 'attack_primary';
          a.hx = dx; a.hz = dz;
          if (a.atkT < 0.22 && a.cool <= 0 && d < 2.2) {
            a.cool = 1.7;
            if (ctx.onPlayerHit) ctx.onPlayerHit(a);
          }
        } else if (a.state === 'fold') {
          a.t = 0;                                     // frame 0, held: it does not breathe
          if (night && d < hr && !pLit) {
            let i = 0;
            for (const b of list) if (b.kind === 'noire' && b.pack === a.pack && b.state === 'fold') { b.state = 'notice'; b.timer = 1.6 + 0.18 * i++; }
            if (!a.warned) {
              for (const b of list) if (b.pack === a.pack) b.warned = true;
              if (say) say('A shadow on the street points the wrong way. Toward you.');
              if (ctx.onSight) ctx.onSight('noire');
            }
            if (sfx) sfx('click', 0.6);
          }
          anim = 'idle';
        } else if (a.state === 'notice') {
          a.t = 0; a.timer -= dt; a.hx = dx; a.hz = dz;
          const k = Math.min(1, (1.6 - a.timer) / 1.2);
          a.sh.rotation.z = Math.atan2(-dz, dx); a.sh.scale.set(1 + 2.2 * k, 0.8, 1); a.sh.material.opacity = 0.75 + 0.25 * k;
          if (pLit && a.timer > 0.4) a.state = 'fold';
          else if (a.timer <= 0) { a.state = 'hunt'; a.litT = 0; }
          anim = 'idle';
        } else if (a.state === 'hunt') {
          a.litT = pLit ? a.litT + dt : 0;
          a.sh.rotation.z = Math.atan2(-dz, dx); a.sh.scale.set(2.4, 0.8, 1); a.sh.material.opacity = 1;
          if (a.litT > 1.2 || d > 18 || !night && d > 10) { a.state = 'lose'; anim = 'walk'; }
          else if (d < 2.05 && a.cool <= 0) { a.atkT = 0.62; a.t = 0; anim = 'attack_primary'; }
          else if (d > 1.6) {
            const r = step(a, P.x, P.z, 6.0, dt, ctx, true);
            anim = r < 0 ? 'idle' : 'run';               // held at the edge of the light, facing you
            if (r < 0) a.hx = dx, a.hz = dz;
          }
        } else {
          // 'lose': back to its place, then fold again. A scream's call point comes first.
          if (a.inv) {
            a.inv.t -= dt;
            const r = step(a, a.inv.x, a.inv.z, 4.4, dt, ctx, true);
            anim = r > 0.6 ? 'run' : 'idle';
            if (a.inv.t <= 0 || r < 0) a.inv = null;
            if (d < hr && !pLit) { a.state = 'hunt'; a.inv = null; }
          } else {
            const r = step(a, a.homeX, a.homeZ, 2.4, dt, ctx, true);
            anim = 'walk';
            if (r < 0.6) { a.state = 'fold'; a.hx = a.homeX - a.x || 0.3; a.hz = 1; anim = 'idle'; }
          }
        }
      } else if (a.kind === 'bloater') {
        // Bloater: slow, half-blind, hears a long way. Tell: it stops and swells for 1.8 s. Then it screams, and every
        // Husk within 48 m walks to where you were. It only hurts you if you stand next to it.
        const hr = Math.max(4.5, hearR({ run: 18, walk: 10.5, sneak: 4 }, ear));
        a.scream = Math.max(0, a.scream - dt);
        if (a.atkT > 0) {
          a.atkT = Math.max(0, a.atkT - dt);
          anim = 'attack_primary';
          a.hx = dx; a.hz = dz;
          if (a.atkT < 0.3 && a.cool <= 0 && d < 2.6) {
            a.cool = 2.2;
            if (ctx.onPlayerHit) ctx.onPlayerHit(a);
          }
        } else if (a.state === 'notice') {
          a.timer -= dt; a.hx = dx; a.hz = dz; anim = 'idle';
          if (a.timer <= 0) { a.state = 'scream'; a.timer = 2.4; a.t = 0; a.screamed = false; }
        } else if (a.state === 'scream') {
          a.timer -= dt; anim = 'special';
          if (!a.screamed && a.timer < 1.8) {
            a.screamed = true; a.scream = 24;
            alert(a, P.x, P.z, 48);
            if (sfx) sfx('scream', Math.max(0.25, 1 - d / 40));
            if (say) say('The thing at the crossing opens its chest and screams. Somewhere down the street, something answers.');
            if (ctx.onScream) ctx.onScream(a);
          }
          if (a.timer <= 0) { a.state = 'idle'; a.t = 0; }
        } else if (d < 2.4 && a.cool <= 0) {
          a.atkT = 0.9; a.t = 0; anim = 'attack_primary';
        } else if (d < hr && a.scream <= 0) {
          a.state = 'notice'; a.timer = 1.8; a.hx = dx; a.hz = dz; anim = 'idle';
          if (!a.warned) {
            a.warned = true;
            if (say) say('Something heavy at the crossing stops. Its chest starts to swell.');
            if (ctx.onSight) ctx.onSight('bloater');
          }
          if (sfx) sfx('swell', Math.max(0.25, 1 - d / 30));
        } else if (d < 8 && a.scream > 0 && Math.hypot(a.x - a.homeX, a.z - a.homeZ) < 12) {
          const r = step(a, P.x, P.z, 1.1, dt, ctx);
          anim = r > 0.05 ? 'walk' : 'idle';
        } else if (a.patrol && a.patrol.length) {
          const tgt = a.patrol[a.patrolIdx];
          const r = step(a, tgt[0], tgt[1], 0.85, dt, ctx);
          if (r < 0.6) { a.patrolIdx = (a.patrolIdx + 1) % a.patrol.length; a.timer = 2.5; }
          anim = r < 0.6 ? 'idle' : 'walk';
        }
      } else {
        // Skoth: unstable patrol along side street; reacts to proximity and sprint footsteps
        const detectR = sneak ? 5.2 : (sprint ? 13.5 : 9.2);
        const leash = Math.hypot(a.x - a.homeX, a.z - a.homeZ);
        if (a.atkT > 0) {
          a.atkT = Math.max(0, a.atkT - dt);
          anim = 'attack_primary';
          a.hx = dx; a.hz = dz;
          if (a.atkT < 0.26 && a.cool <= 0 && d < 2.15) {
            a.cool = 1.5;
            if (ctx.onPlayerHit) ctx.onPlayerHit(a);
          }
        } else if (d < detectR && leash < 18) {
          if (!a.warned) {
            a.warned = true;
            if (say) say('A staggering silhouette turns off the side street. Keep your distance—or keep quiet (C).');
            if (ctx.onSight) ctx.onSight('skoth');
          }
          a.hx = dx; a.hz = dz;
          if (d < 2.05 && a.cool <= 0) {
            a.atkT = 0.68; a.t = 0; anim = 'attack_primary';
          } else if (d > 1.7) {
            const sp = 2.75;
            a.x += (dx / d) * sp * dt; a.z += (dz / d) * sp * dt;
            if (ctx.col) ctx.col(a, 0.45);
            anim = 'walk';
          }
        } else if (a.inv) {
          // called by a scream: shamble to the spot, look around, give up
          a.inv.t -= dt;
          const r = step(a, a.inv.x, a.inv.z, 2.4, dt, ctx);
          if (r > 0.6) anim = 'walk';
          else { a.hx = Math.sin(a.t * 0.8); a.hz = Math.cos(a.t * 0.8); anim = 'idle'; }
          if (a.inv.t <= 0) a.inv = null;
        } else if (a.patrol && a.patrol.length) {
          const tgt = a.patrol[a.patrolIdx];
          const tx = tgt[0] - a.x, tz = tgt[1] - a.z, tl = Math.hypot(tx, tz);
          if (tl < 0.6) {
            a.patrolIdx = (a.patrolIdx + 1) % a.patrol.length;
            anim = 'idle';
          } else {
            const sp = 1.35;
            a.x += (tx / tl) * sp * dt; a.z += (tz / tl) * sp * dt;
            a.hx = tx; a.hz = tz;
            if (ctx.col) ctx.col(a, 0.45);
            anim = 'walk';
          }
        }
      }

      const clip = pack.frames[anim] || pack.frames.idle;
      const dIdx = dir8(a.hx, a.hz);
      const row = clip.rows[dIdx];
      const fi = Math.floor(a.t * clip.fps) % row.length;
      const tex = row[fi];
      if (a.mat.map !== tex) { a.mat.map = a.mat.emissiveMap = tex; a.mat.needsUpdate = true; }

      // Subtle atmospheric tint + crisp white hit-flash on crowbar strike
      if (a.flash > 0) {
        a.mat.color.setRGB(1.4, 1.32, 1.25);
        a.mat.emissive.setHex(0x6a5c52);
        a.mat.emissiveIntensity = 0.85;
      } else {
        if (a.kind === 'noire') { a.mat.color.setRGB(tone * 0.62, tone * 0.64, tone * 0.72); a.mat.emissive.setHex(0x07080c); a.mat.emissiveIntensity = 0.5; }
        else a.mat.color.setRGB(tone * 0.96, tone * 0.98, tone * 1.02);
        if (a.kind !== 'noire') { a.mat.emissive.setHex(0x252a32); a.mat.emissiveIntensity = 0.62 * Math.max(0.75, tone); }
      }

      a.mesh.position.set(a.x, a.h * 0.5, a.z);
      if (ctx.quat) a.mesh.quaternion.copy(ctx.quat);
      const sx = a.sh.scale.x;
      if (sx > 1.01) { const l = (sx - 1) * 0.95, an = a.sh.rotation.z; a.sh.position.set(a.x + Math.cos(an) * l, 0.04, a.z - Math.sin(an) * l); }
      else a.sh.position.set(a.x, 0.04, a.z);
    }
  }

  return { update, onPlayerSwing, nearestTo, hideAll, alert, get actors() { return list; } };
}
