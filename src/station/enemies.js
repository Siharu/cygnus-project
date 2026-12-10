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
};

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

  function mkActor({ id, kind, x, z, h, w, lamp, patrol }) {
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
      state: 'idle',
      t: Math.random() * 4,
      atkT: 0,
      cool: 0,
      stun: 0,
      flash: 0,
      hp: kind === 'skoth' ? 3 : 2,
      retreat: 0,
      warned: false,
      mesh, mat, sh,
    };
  }

  function ensureSpawned(origin) {
    if (spawnedFor === origin) return;
    spawnedFor = origin;
    if (!loading) { loading = true; loadKind('skoth'); loadKind('glowbub'); }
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
        a.hp = a.kind === 'skoth' ? 3 : 2;
        if (say) say(a.kind === 'glowbub'
          ? 'The steel rings off its shell. It scrambles back beneath the lamp.'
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

    for (const a of list) {
      const pack = loaded[a.kind];
      if (!pack || !pack.ready) { a.mesh.visible = false; a.sh.visible = false; continue; }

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
        a.mat.color.setRGB(tone * 0.96, tone * 0.98, tone * 1.02);
        a.mat.emissive.setHex(0x252a32);
        a.mat.emissiveIntensity = 0.62 * Math.max(0.75, tone);
      }

      a.mesh.position.set(a.x, a.h * 0.5, a.z);
      if (ctx.quat) a.mesh.quaternion.copy(ctx.quat);
      a.sh.position.set(a.x, 0.04, a.z);
    }
  }

  return { update, onPlayerSwing, nearestTo, hideAll, get actors() { return list; } };
}
