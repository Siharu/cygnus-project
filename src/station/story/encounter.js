import {cityMissionReady} from './chapter.js';
// ===== THE FIGURE — the unknown man, first met in the city: a blank, black cut-out of the Drifter's own frames, taller and thinner.
// He is asked one question, walks away round a corner, and is gone once the building really is between him and the camera.
// Nothing here says who he is.

// route, in the city's own coordinates: where he stands, the pavement, the corner of the shop row, then behind it
export const ROUTE = [[-5, 25], [-6.9, 20.5], [-7, 13.7], [-14, 13.7], [-18, 15.6]];
const PACE = 2.5;
const FIGURE_WIDTH=1.5,FIGURE_HEIGHT=2.65;

// A world-space line of sight is not necessarily within the actual camera.
// Match the renderer's camera-facing sprite (center .5,0). In particular,
// short/zoomed viewports must not open the choice while the figure is cropped.
// This only defers the choice; it does not change movement, discovery or LOS.
export function figureChoiceFramed(T,camera,figure,margin=.04){
  if(!camera||!Number.isFinite(figure?.x)||!Number.isFinite(figure?.z))return false;
  const anchor=new T.Vector3(figure.x,0,figure.z).applyMatrix4(camera.matrixWorldInverse);
  const corner=new T.Vector3();
  for(const dx of [-FIGURE_WIDTH/2,FIGURE_WIDTH/2])for(const dy of [0,FIGURE_HEIGHT]){
    corner.set(anchor.x+dx,anchor.y+dy,anchor.z).applyMatrix4(camera.projectionMatrix);
    if(!Number.isFinite(corner.x)||!Number.isFinite(corner.y)||!Number.isFinite(corner.z)||
      Math.abs(corner.x)>1-margin||Math.abs(corner.y)>1-margin||corner.z< -1||corner.z>1)return false;
  }
  return true;
}

// Does a building stand between a point and the isometric camera? The view ray climbs .707 for each unit it travels
// toward (+x, +z), so it is walked until it is higher than the lowest building art (9 units).
export function hidden(x, z, boxes) {
  const covered = (px, pz, y) => { for (let t = 0; y + t * .707 < 9; t += .25) { const qx = px + t * .7071, qz = pz + t * .7071;
    if (boxes.some(s => s.rx > 1.5 && s.rz > 1.5 && Math.abs(qx - s.x) < s.rx && Math.abs(qz - s.z) < s.rz)) return true; } return false; };
  return [-.55, 0, .55].every(side => [.1, 1.3, 2.6].every(y => covered(x + side * .7071, z - side * .7071, y)));
}
// In Chapter 1 the encounter is a witnessed event, not a timer running off-screen.
export function canVanish(f, player, boxes, chapterOne) {
  return f.leg >= 3 && (!chapterOne || Math.hypot(player.x-f.x, player.z-f.z) <= 18) &&
    hidden(f.x, f.z, boxes);
}
// Conservative visibility gate: no dialogue through a solid building or
// when the camera itself hides the actor.
export function figureVisible(player,figure,boxes,maxDistance=24){
  const dx=figure.x-player.x,dz=figure.z-player.z,d=Math.hypot(dx,dz);
  if(!Number.isFinite(d)||d>maxDistance||hidden(figure.x,figure.z,boxes))return false;
  for(let s=.5;s<d-.5;s+=.5){
    const x=player.x+dx*s/d,z=player.z+dz*s/d;
    if(boxes.some(b=>b.rx>1.5&&b.rz>1.5&&Math.abs(x-b.x)<b.rx&&Math.abs(z-b.z)<b.rz))return false;
  }
  return true;
}
// Two short flashes and a long one on the coat as he turns to answer.
export function radioBlink(t) {
  return (t >= .25 && t < .41) || (t >= .55 && t < .71) || (t >= .85 && t < 1.42);
}

// The semantic station preparation gate and guide agree. A stale OP-09 cache
// must not suppress the encounter; a genuinely unfinished station assignment
// has a real recovery route instead.
export function canStartFigure(S,here){
  return !!(here&&!S.flags.encounter&&!S.flags.escaped&&!S.flags.cityCall&&!S.flags.signalTraced&&(S.flags.chapterOne?cityMissionReady(S):'OP-09' in S.done));
}

export function createEncounter({ T, sc, story, frames, say, onBeat }) {
  const mat = new T.SpriteMaterial({ alphaTest: .5, transparent: false, fog: false });
  const s = new T.Sprite(mat); s.scale.set(FIGURE_WIDTH, FIGURE_HEIGHT, 1); s.center.set(.5, 0); s.visible = false; sc.add(s);
  const f = { x: 0, z: 0, state: 'idle', t: 0, watch: 0, hits: 0, hurt: 0, cool: 0, swung: false, warned: 0 };
  const ground = document.createElement('canvas');
  ground.width = ground.height = 32;
  const g = ground.getContext('2d');
  const shade = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  shade.addColorStop(0, 'rgba(5,8,12,.75)');
  shade.addColorStop(1, 'rgba(5,8,12,0)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 32, 32);
  const shadow = new T.Mesh(new T.PlaneGeometry(1.5, .85),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(ground), transparent:true, depthWrite:false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.visible = false;
  sc.add(shadow);

  const dark = new Map(), lit = new Map();
  const frame = (an, dir, i, blink) => {
    const cv = frames[an][dir][i % frames[an][dir].length].image;
    const tex = blink ? lit : dark;
    if (!tex.has(cv)) {
      const c = document.createElement('canvas');
      c.width = cv.width; c.height = cv.height;
      const q = c.getContext('2d');
      q.drawImage(cv, 0, 0);
      q.globalCompositeOperation = 'source-in';
      q.fillStyle = '#030406'; q.fillRect(0, 0, c.width, c.height);
      if (blink) {
        const unit = Math.max(1, Math.round(cv.width / 30));
        const x = Math.floor(cv.width * .57), y = Math.floor(cv.height * .4);
        q.globalCompositeOperation = 'source-atop';
        q.fillStyle = '#833c25'; q.fillRect(x-unit, y-unit, unit*4, unit*3);
        q.fillStyle = '#ffd085'; q.fillRect(x, y, unit*2, unit);
      }
      const t = new T.CanvasTexture(c);
      t.magFilter = t.minFilter = T.NearestFilter;
      tex.set(cv, t);
    }
    return tex.get(cv);
  };

  const done = () => !!story.S.flags.encounter;
  let lines = [];
  const reset = () => { f.state = 'idle'; f.choiceReady=false; f.seenDeparture=false; lines = []; s.visible = shadow.visible = false; };

  function choose(mode){
    if(!f.choiceReady||f.state!=='wait'||!['hail','watch'].includes(mode))return false;
    f.choiceReady=false;f.choice=mode;f.state='asked';f.t=0;story.flag('figureApproach',mode);
    say(mode==='hail'?'Hey! You there! Are you one of the operators?':'I’ll watch from here.');
    return true;
  }

  function vanish() {
    s.visible = shadow.visible = false; f.state = 'gone';
    story.record({ id: 'figure', cat: 'People', title: 'Unidentified man', source: 'My own observation', status: 'observed', location: 'city', threads: ['m3', 'm2'],
      text: story.S.flags.chapterExpanded && story.S.flags.figureApproach==='watch'
        ? 'I watched a person-sized figure from a distance. I did not speak to him or identify him. '+(f.seenDeparture?'He walked away and I lost visual contact.':'I lost visual contact.')
        : 'I hailed a man in the city and asked if he was an operator. There was no answer. '+(story.S.flags.chapterExpanded&&!f.seenDeparture?'I lost visual contact.':'He walked away and I lost visual contact.') });
    story.S.flags.encounterResult = 'vanished'; story.flag('encounter'); // set now, so no reload can replay it
    if (story.S.flags.chapterOne) {
      story.flag('cityRecorded');
      story.flag('cornerTime', 5);
    } else lines = [[1.4, 'Where did he go?'], [4.6, 'There was nowhere to go. My hands will not stop shaking.'], [8.4, 'I need to report this. Now.']];
    f.t = 0;
  }

  return {
    f, choose, get choiceReady(){return f.choiceReady===true&&f.state==='wait';}, get active() { return s.visible; }, get danger() { return false; },
    // ctx: { here, origin (the city's offset), boxes (solid footprints), P, t }
    update(dt, ctx) {
      if (lines.length) { f.t += dt; if (f.t >= lines[0][0]) say(lines.shift()[1]); }
      if (!canStartFigure(story.S,ctx.here)) { if (!done() && f.state !== 'idle') reset(); else s.visible = shadow.visible = false; return; }
      if (!dt) return;
      const o = ctx.origin, P = ctx.P;
      if (f.state === 'idle') { f.x = o.x + ROUTE[0][0]; f.z = o.z + ROUTE[0][1]; f.state = 'wait'; f.leg = 1; f.t = 0; }
      const dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz);
      let an = 'idle', hx = dx, hz = dz, i;
      s.visible = true; f.t += dt;
      if (f.state === 'wait') {
        hx = -1; hz = 1;                                   // looking away until spoken to
        if(story.S.flags.chapterExpanded){
          const visible=figureVisible(P,f,ctx.boxes,23);
          f.choiceReady=visible;
          if(visible&&!story.S.flags.sighted){story.flag('sighted');say('Someone up ahead.');}
          if(visible&&story.S.flags.figureApproach){f.choice=story.S.flags.figureApproach;f.choiceReady=false;f.state='asked';f.t=0;}
        }else{
          if (d < 24 && d >= 11 && !story.S.flags.sighted) { story.flag('sighted'); say('Someone up ahead.'); }
          if (d < 11) { story.flag('sighted'); f.state = 'asked'; f.t = 0; say('"Hey! You there! Are you one of the operators?"'); }
        }
      } else if (f.state === 'asked') {                    // he turns his head to me, holds, and decides to go
        const chapter = story.S.flags.chapterOne;
        if (f.t > (chapter ? 3.1 : 2.2)) {
          f.state = 'leave'; f.t = 0;
          const shown=!story.S.flags.chapterExpanded||figureVisible(P,f,ctx.boxes,23);
          if(shown)say(chapter ? 'He’s moving around the corner.' : 'He turns away without a word.');
          if(chapter&&shown) onBeat?.();
        }
      } else if (f.state === 'leave') {
        const to = ROUTE[Math.min(f.leg, ROUTE.length - 1)], tx = o.x + to[0] - f.x, tz = o.z + to[1] - f.z, l = Math.hypot(tx, tz);
        hx = tx; hz = tz;
        if (l > .1) { const k = Math.min(l, PACE * dt); f.x += tx / l * k; f.z += tz / l * k; an = 'walking'; }
        else if (f.leg < ROUTE.length - 1) f.leg++;
        else { hx = -1; hz = 0; }
        if(story.S.flags.chapterExpanded){
          if(figureVisible(P,f,ctx.boxes,32))f.seenDeparture=true;
          if(f.leg>=3&&(f.seenDeparture||story.S.flags.sighted)&&d<=32&&hidden(f.x,f.z,ctx.boxes)){vanish();return;}
        }else if (canVanish(f, P, ctx.boxes, story.S.flags.chapterOne)) { vanish(); return; }

      }
      if (!frames[an]) an = 'running';
      i = Math.floor(f.t * (an === 'idle' ? 3 : 7));
      const dir = (Math.round(Math.atan2(hx - hz, -(hx + hz) * .577) / (Math.PI / 4)) + 8) % 8;
      const m = frame(an, dir, i, story.S.flags.chapterOne && f.state === 'asked' && radioBlink(f.t)); if (mat.map !== m) { mat.map = m; mat.needsUpdate = true; }
      s.position.set(f.x, 0, f.z);
      shadow.visible = true;
      shadow.position.set(f.x, .03, f.z);
    },
  };
}
