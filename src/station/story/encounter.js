// ===== THE FIGURE — the unknown man, first met in the city: a blank, black cut-out of the Drifter's own frames, taller and thinner.
export function createEncounter({ T, sc, story, frames, say }) {
  const mat = new T.SpriteMaterial({ alphaTest: .5, transparent: false, fog: false });
  const s = new T.Sprite(mat); s.scale.set(1.5, 2.65, 1); s.center.set(.5, 0); s.visible = false; sc.add(s);
  const f = { x: 0, z: 0, state: 'idle', t: 0, watch: 0, hits: 0, hurt: 0, cool: 0, swung: false, warned: 0 };
  const tex = new Map();
  const frame = (an, dir, i) => { const cv = frames[an][dir][i % frames[an][dir].length].image; if (!tex.has(cv)) { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const q = c.getContext('2d');
    q.drawImage(cv, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#030406'; q.fillRect(0, 0, c.width, c.height); const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; tex.set(cv, t); } return tex.get(cv); };
  const done = () => !!story.S.flags.encounter;

  function resolve(how) {
    const text = {
      avoided: 'I saw a figure and did not make contact. At that distance I could not establish whether it was a survivor.',
      observed: 'I watched the figure and withdrew. It held the same posture and repeated one motion for as long as I watched. I did not establish what it is.',
      driven: 'The figure rushed me. I drove it off. It was not behaving as a survivor: it was an Infected presenting as one.',
      escaped: 'The figure rushed me and I got away. It was not behaving as a survivor: it was an Infected presenting as one.',
      hurt: 'The figure reached me before I got clear. It was an Infected presenting as a survivor. I withdrew hurt.',
    }[how];
    const sure = how !== 'avoided' && how !== 'observed';
    story.record({ id: 'figure', cat: 'People', title: sure ? 'Infected presenting as a survivor' : 'Unidentified figure', text, source: 'My own observation', status: sure ? 'field-verified' : 'unverified', location: 'city', threads: ['m2'] });
    story.S.flags.encounterResult = how; story.flag('encounter'); say(text);
    f.state = 'gone';
  }

  return {
    f, get active() { return s.visible; }, get danger() { return f.state === 'charge'; },
    // ctx: { here, spawn, P, sneak, swinging, t }; returns 'retreat' when the player is overrun
    update(dt, ctx) {
      if (done() || !ctx.here || !('OP-09' in story.S.done)) { s.visible = false; if (!done()) { // leaving after seeing it is a legitimate way out
          if (f.state === 'charge') resolve('escaped'); else if (f.state === 'wait' && story.S.flags.sighted) resolve(f.watch > 5 ? 'observed' : 'avoided'); else f.state = 'idle'; } return; }
      const P = ctx.P;
      if (f.state === 'idle') { f.x = ctx.spawn.x; f.z = ctx.spawn.z; f.state = 'wait'; f.watch = 0; f.hits = 0; f.hurt = 0; }
      const dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz), speed = Math.hypot(P.vx, P.vz);
      s.visible = true; f.t += dt; f.cool -= dt;
      let an = 'idle', i = Math.floor(f.t * 3);
      const mood = ctx.rain?.mood;
      if (mood === 'calm') { // black rain: it stops where it is and looks up
        if (f.state === 'charge') { f.state = 'wait'; f.watch = 0; say('It has stopped. It is looking up.'); }
        f.t = 0;
      } else if (f.state === 'wait') {
        if (d < 24 && !story.S.flags.sighted) { story.flag('sighted'); say('Someone is standing further up the street. A survivor?'); }
        if (d > 7 && d < 22 && speed < 3) f.watch += dt;
        if (f.watch > 5 && !f.warned) { f.warned = 1; say('It has not shifted its weight once. One hand keeps making the same small motion.'); }
        const notice = (ctx.sneak ? 4.5 : speed > 5 ? 13 : 8) * (ctx.rain?.notice ?? 1);
        if (d < notice) { f.state = 'charge'; f.t = 0; say('It turns and comes at me.'); }
        else if (story.S.flags.sighted && d > 34) { resolve(f.watch > 5 ? 'observed' : 'avoided'); s.visible = false; return; }
      } else if (f.state === 'charge') {
        an = 'running'; i = Math.floor(f.t * 10);
        if (f.t > .8 && d > .1) { const v = f.stun > 0 ? -2.5 : 5.4 * (ctx.rain?.haste ?? 1); f.x += dx / d * v * dt; f.z += dz / d * v * dt; ctx.col?.(f, .4); }
        f.stun = (f.stun || 0) - dt;
        if (ctx.swinging && !f.swung && d < 2.6) { f.swung = true; f.hits++; f.stun = .55; say(f.hits < 3 ? 'The blow lands. It staggers.' : 'It breaks off.'); }
        if (!ctx.swinging) f.swung = false;
        if (f.hits >= 3) { resolve('driven'); s.visible = false; return; }
        if (d < 1.2 && f.stun <= 0 && f.cool <= 0) { f.cool = 1.4; f.hurt++; say(f.hurt < 3 ? 'It catches me. Get clear.' : 'Too close. Fall back.'); if (f.hurt >= 3) { resolve('hurt'); s.visible = false; return 'retreat'; } }
        if (d > 24) { resolve('escaped'); s.visible = false; return; }
      }
      const sx = dx - dz, sy = -(dx + dz) * .577, dir = (Math.round(Math.atan2(sx, sy) / (Math.PI / 4)) + 8) % 8;
      const m = frame(an, f.state === 'wait' ? (dir + (Math.sin(f.t * 2.2) > .93 ? 1 : 0)) % 8 : dir, i); if (mat.map !== m) { mat.map = m; mat.needsUpdate = true; }
      s.position.set(f.x, 0, f.z);
    },
  };
}
