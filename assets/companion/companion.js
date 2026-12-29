// ===== DRIFTER — COMPANION: SHU (tuxedo cat that follows the Drifter) =====
// Shu trails the player through every map (station, Silvan, the city) and every interior.
//
//  moving    walk / run cycles in all 8 directions (shu/walk, shu/run). She breaks into a run when the
//            player runs or when she has fallen behind, and walks when she is keeping pace.
//  settling  when you stop she sits, and turns on the spot to keep facing you (sitting rows 4, 1, 7, 8, 2).
//  idle      every few seconds she picks something to do:
//              groom (row 5) · stretch (row 3) · crouch and pounce (row 9) · change how she sits
//            and when you stand still for long enough (or rest with R) she curls up and sleeps (row 6).
//            Move away and she wakes (row 6 played backwards) and follows.
//  startled  swing near her (Space) and she arches her back and hops away (row 9).
//  stuck     if scenery boxes her in, she tries to sidestep; if that fails or you are far away she
//            reappears next to you. She also reappears next to you after any map / interior change.
//
// API:  const C = await createCompanion({ T, sc, pmat })          loads the frames in the background
//       C.update(t, dt, ctx)       once per frame, after the player's position is final
//       C.state                    { mode, act, x, z, dir }  (debugging)
//
// ctx = { P, mv, swing, resting, zone, col(o,r), clamp(o), elev(x,z), scale, shade, quat }
//   P         player {x,z,...}            mv     player speed
//   swing     true while the player swings, resting: player pressed R
//   zone      string that changes whenever the player changes map or interior (Shu then joins them)
//   col       the game's collision push-out for {x,z}     clamp   keeps {x,z} inside the current map
//   elev      ground height at x,z (forest hills)         scale   1, or 1.4 inside rooms
//   shade     0..1 daylight on the ground shadow          quat    camera quaternion (billboard)
//   the game's own player material is passed as `pmat` so Shu gets the same night / interior tint

import {reactionFrames} from './reactions.js';
import { loadShuFrames } from './companion_assets.js';
import {affectionPetFrame,shuPickupReaction,SHU_BELLY_ANCHORS} from '../../src/station/companion_affection.js';
import {nativePetHead} from '../../src/station/interaction_contact.js';
import { createBrainDriver } from './brain_driver.js';
import { PERSONALITIES } from './brain.js';
import { separate, moveAlong } from './nav.js';
import { USE_3D, loadGLB, stubFrames, createRig, yawOfDir } from './model3d.js';

const MODEL_URL = new URL('./final/shu.glb', import.meta.url).href;
const MODEL_HEIGHT = 0.66;   // standing height of the 3D Shu in world units (matches the sprite Shu)
// ground speed each clip's paws were animated for, so the feet do not skate
const MODEL_SPEEDS = { walk: 1.6, trot: 3.4, run: 5.6 };

const PPU = 120;          // source pixels per world unit: raise it and Shu gets smaller
const RADIUS = 0.28;      // collision radius
const FOLLOW_GAP = 1.5;   // she aims to stop about this far from you
const START_GAP = 2.9;    // you are this far away and standing still: she comes over
const TRAIL_GAP = 2.2;    // you are walking and she is this far behind: she follows
const MAX_SPEED = PERSONALITIES.shu.maxSpeed;
const RUN_ON = 4.9, RUN_OFF = 4.2; // switch to a faster gait while catching up

const SIT_ROWS = [4, 7];                      // 5-angle sitting-pose rows (row 8 is animated purr/pet)
const LOOK_ROWS = [1, 2];                     // two complete stand/turn/look sequences
const ROW_FACES_RIGHT = { 1: true, 2: true, 3: true, 5: false, 6: true, 9: true };
// direction -> [frame index in a sitting row (-1 = last frame, facing us), mirrored]
const SIT_VIEW = [[0, 0], [1, 0], [2, 0], [3, 0], [-1, 0], [3, 1], [2, 1], [1, 1]];

const dirOf = (dx, dz) => { // same screen-space direction maths the player uses: 0 = up, 2 = right, 4 = down ...
  const sx = dx - dz, sy = -(dx + dz) * 0.577;
  return (Math.round(Math.atan2(sx, sy) / (Math.PI / 4)) + 8) % 8;
};

export async function createCompanion(opts) {
  if (USE_3D) {
    try {
      const gltf = await loadGLB(opts.T, MODEL_URL);
      const rig = createRig({ T: opts.T, sc: opts.sc, gltf, height: MODEL_HEIGHT, pmat: opts.pmat, speeds: MODEL_SPEEDS });
      return createShu({ ...opts, frames: stubFrames(), rig });
    } catch (e) { console.warn('3D Shu unavailable, using sprites', e); }
  }
  const frames = await loadShuFrames(opts.T, opts.onProgress);
  return createShu({ ...opts, frames, warningFrame:reactionFrames(opts.T,true) });
}

// split out from createCompanion so the behaviour can be driven without loading any images
export function createShu({ warningFrame=null, T, sc, pmat, frames, rig = null, rnd = Math.random }) {
  // start with a blank texture (like the player) so the material compiles with a map slot
  const blank = document.createElement('canvas'); blank.width = blank.height = 1;
  const blankTex = new T.CanvasTexture(blank); blankTex.magFilter = blankTex.minFilter = T.NearestFilter;
  const mat = new T.MeshLambertMaterial({ map: blankTex, color: 0xffffff, emissive: 0x1c1814, emissiveIntensity: 0.55, alphaTest: 0.5, transparent: false, depthWrite: true, side: T.DoubleSide, fog: false });
  mat.stencilWrite = true; mat.stencilRef = 1; mat.stencilZPass = T.ReplaceStencilOp;
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false;

  const sh = makeShadow(T);
  sh.rotation.x = -Math.PI / 2; sh.renderOrder = 1; sh.visible = false;
  const castGeo = new T.PlaneGeometry(1, 1).translate(0, .45, 0).rotateX(-Math.PI / 2);
  const castSh = new T.Mesh(castGeo, new T.MeshBasicMaterial({ map: blankTex, color: 0x040712, alphaTest: .08, transparent: true, opacity: 0, depthWrite: false, fog: true }));
  castSh.material.stencilWrite = true; castSh.material.stencilRef = 1; castSh.material.stencilFunc = T.NotEqualStencilFunc; castSh.material.stencilZPass = T.ReplaceStencilOp;
  castSh.frustumCulled = false; castSh.renderOrder = 1; castSh.visible = false;
  sc.add(sh, castSh, mesh);

  const c = { x: 0, z: 0 };            // position
  const tmp = { x: 0, z: 0 };
  const right = new T.Vector3();
  let mode = 'act', act = 'sit', actT = 0, actDur = 3, lastAct = 'sit';
  let variant = SIT_ROWS[0], lookRow = LOOK_ROWS[0], lookRowIndex = 0, dir = 4, viewDir = 4, turnAcc = 0;
  let sp = 0, running = false, phase = 0, hx = 0, hz = 1;
  let idleT = 0, placed = false, zone = null, appear = 0;
  let blockedT = 0, stuckT = 0, detour = null, detourSign = 1;
  let faceRight = true, swingSeen = false, startleX = 0, startleZ = 0, pounceX = 0, pounceZ = 0;
  let curFrame = null, paired = false, greeting = false, petAge=0, settleAge=Infinity;
  const carryCrops=new Map();
  const driver = createBrainDriver({ kind: 'shu', radius: RADIUS, maxSpeed: MAX_SPEED, rnd });

  const row = r => frames.row[r];
  const playerRight = P => (P.x - c.x) - (P.z - c.z) > 0;

  function place(ctx) {
    const P = ctx.P;
    const offs = [[1.2, -1.2], [-1.2, 1.2], [1.8, 0.5], [-0.5, -1.8], [2.4, -2.4], [-2.4, 2.4], [0, -2.6], [2.6, 0]];
    let best = null;
    for (const o of offs) {
      tmp.x = P.x + o[0]; tmp.z = P.z + o[1];
      const bx = tmp.x, bz = tmp.z;
      ctx.col(tmp, RADIUS); ctx.clamp(tmp);
      if (Math.hypot(tmp.x - bx, tmp.z - bz) < 0.05) { best = { x: tmp.x, z: tmp.z }; break; }
    }
    if (ctx.pinned) {
      best = { x: P.x, z: P.z };
      ctx.col(best, RADIUS);
      ctx.clamp(best);
    }
    if (!best) { tmp.x = P.x + 1.2; tmp.z = P.z - 1.2; ctx.col(tmp, RADIUS); ctx.clamp(tmp); best = { x: tmp.x, z: tmp.z }; }
    c.x = best.x; c.z = best.z; sp = 0; detour = null; blockedT = stuckT = 0;
    dir = viewDir = dirOf(P.x - c.x, P.z - c.z);
    setAct('sit'); idleT = 0; appear = 0; placed = true;
  }

  function setAct(a) {
    mode = 'act'; act = a; actT = 0;
    if (a === 'sit') { variant = pickVariant(); actDur = 2.6 + rnd() * 4; }
    else if (a === 'look') { lookRow = LOOK_ROWS[lookRowIndex++ % LOOK_ROWS.length]; actDur = 1.9 + rnd() * .5; }
    else if (a === 'groom') actDur = 3.4 + rnd() * 2;
    else if (a === 'stretch') actDur = 1.9;
    else if (a === 'crouch') actDur = 0.9 + rnd() * 0.7;
    else if (a === 'pounce') actDur = 0.42;
    else if (a === 'startle') actDur = 1.3;
    else if (a === 'scent') actDur = 2.4;
    else if (a === 'purr') actDur = 3.8;
    else if (a === 'wake') actDur = 0.95;
    else if (a === 'sleep') actDur = 1e9;
    if (a !== 'sit') lastAct = a;
  }

  function pickVariant() {
    let v; do { v = SIT_ROWS[(rnd() * SIT_ROWS.length) | 0]; } while (v === variant && SIT_ROWS.length > 1);
    return v;
  }

  function startMove() { mode = 'move'; act = ''; actT = 0; phase = 0; idleT = 0; }

  function nextIdle(ctx) {
    if (idleT > 24 || (ctx.resting && idleT > 5)) return setAct('sleep');
    const r = rnd();
    let a = r < 0.24 ? 'groom' : r < 0.43 ? 'stretch' : r < 0.64 ? 'look' : r < 0.79 ? 'crouch' : 'sit';
    if (a === lastAct && a !== 'sit') a = 'sit';
    faceRight = playerRight(ctx.P);
    setAct(a);
  }

  function beginStartle(ctx) {
    const dx = c.x - ctx.P.x, dz = c.z - ctx.P.z, d = Math.hypot(dx, dz) || 1;
    startleX = dx / d; startleZ = dz / d;
    faceRight = playerRight(ctx.P);
    setAct('startle');
  }

  // Called when the player chooses Pet after clicking Shu. She stops, turns toward them and settles.
  // This uses the existing sitting poses; there is no separate petting animation in the source pack.
  function pet(P) {
    const dx = P.x - c.x, dz = P.z - c.z;
    if (Math.hypot(dx, dz) > 4.6) return false;
    faceRight = playerRight(P);
    viewDir = dir = dirOf(dx, dz);
    turnAcc = 0;
    detour = null;
    blockedT = stuckT = 0;
    sp = 0;
    running = false;
    setAct('purr');
    actDur = 3.8;
    idleT = 0;
    driver.onPet();
    return true;
  }

  // one collision-aware step; returns how far we actually got along (ux,uz)
  function step(ctx, ux, uz, speed, dt) {
    return moveAlong(c, tmp, ux, uz, speed * dt, RADIUS, ctx);
  }

  // when blocked, find which sidestep gets us furthest
  function chooseDetour(ctx, ux, uz) {
    let best = null, bestScore = -1;
    for (const deg of [50, -50, 95, -95, 140, -140]) {
      const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
      const vx = ux * cs - uz * sn, vz = ux * sn + uz * cs;
      tmp.x = c.x + vx * 1.1; tmp.z = c.z + vz * 1.1;
      ctx.col(tmp, RADIUS); ctx.clamp(tmp);
      const got = (tmp.x - c.x) * vx + (tmp.z - c.z) * vz + (Math.sign(deg) === detourSign ? 0.05 : 0);
      if (got > bestScore) { bestScore = got; best = a; }
    }
    detourSign = best >= 0 ? 1 : -1;
    return { a: best, t: 0.55 };
  }

  // The native crouched body (row 6, fourth frame) is a low, horizontal
  // silhouette with tucked paws. Crop only transparent margins; never stretch
  // a standing cat into a carry pose. Main's rig draws this between support arms.
  function carryArt(reaction={row:6,frame:3}) {
    const r=reaction?.row??6,i=reaction?.frame??3,key='r'+r+'f'+(i+1);
    if (carryCrops.has(key)) return carryCrops.get(key);
    const frame=row(r)?.[i], image=frame?.tex?.image;
    if (!image) return null;
    const w=image.width,h=image.height;
    const source=document.createElement('canvas');source.width=w;source.height=h;
    const sourceCtx=source.getContext('2d',{willReadFrequently:true});
    sourceCtx.drawImage(image,0,0);
    const data=sourceCtx.getImageData(0,0,w,h).data;
    let x0=w,x1=-1,y0=h,y1=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>12){
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    if(x1<x0)return null;
    const crop=document.createElement('canvas');crop.width=x1-x0+1;crop.height=y1-y0+1;
    const g=crop.getContext('2d');g.imageSmoothingEnabled=false;
    g.drawImage(source,x0,y0,crop.width,crop.height,0,0,crop.width,crop.height);
    const tex=new T.CanvasTexture(crop);tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;
    const [bellyX,bellyY]=SHU_BELLY_ANCHORS[key]||[.5,crop.height*.5];
    const result={image:crop,tex,width:crop.width/PPU,height:crop.height/PPU,
      groundFrameY:(frame.by-h/2)/PPU,planeOffsetY:(h/2-(y0+y1+1)/2)/PPU,
      // Signed image-center offset from belly. Flip x when the sprite mirrors.
      bellyOffsetX:(.5-bellyX)*crop.width/PPU,
      bellyOffsetY:(bellyY-crop.height/2)/PPU};
    carryCrops.set(key,result);
    return result;
  }

  function finishPair(ctx,t,dt) {
    const q=ctx.pairContact;
    paired=true;greeting=false;settleAge=Infinity;
    // Feet and the AI position remain at the valid original floor contact. The
    // carried cat belongs to Drifter's posed texture until put down; navigation
    // never advances underneath the carrying animation.
    c.x=q.ground.x;c.z=q.ground.z;
    sp=0;running=false;detour=null;blockedT=stuckT=0;
    mode='paired';act=q.airborne?'carried':'brace';appear=1;
    if(q.composited){
      mesh.visible=sh.visible=castSh.visible=false;if(rig)rig.hide();
      return;
    }
    if(q.airborne){
      const art=carryArt(q.reaction),K=ctx.scale||1;
      if(art){
        mesh.visible=true;curFrame=null;mat.map=art.tex;
        if(pmat){mat.emissive.copy(pmat.emissive);mat.emissiveIntensity=pmat.emissiveIntensity;mat.color.copy(pmat.color);}
        mesh.scale.set((q.mirror?-1:1)*art.width*K,art.height*K,1);
        mesh.quaternion.copy(ctx.quat);mesh.position.set(q.world.x,q.world.y,q.world.z);
        castSh.visible=false;sh.visible=q.weight<.85;
        sh.position.set(c.x,q.ground.y+.035,c.z);sh.scale.set(1.15*K,.62*K,1);
        sh.material.opacity=.82*(ctx.shade??1)*(1-q.weight);
        return;
      }
    }
    const reaction=q.reaction||{row:6,frame:3};
    finish(ctx,t,dt,0,1,{f:row(reaction.row)?.[reaction.frame]||row(6)[3],mirror:!!q.mirror});
  }

  let braceAge=0, release=0, callAge=0, called=false, side=false;
  function update(t, dt, ctx) {
    dt = Math.min(dt, 0.05);
    if (!(dt > 0)) return;
    const P = ctx.P;
    if (!placed || ctx.zone !== zone) { zone = ctx.zone; braceAge=release=0;called=false;paired=false;settleAge=Infinity;place(ctx); }
    if(!ctx.brace){
      if(braceAge>.25)release=.55;
      braceAge=0;called=false;
      if(ctx.mv>.25||ctx.scene||ctx.petContact||ctx.pairContact||ctx.greeting||ctx.swing)release=0;
    }
    if(ctx.pairContact){finishPair(ctx,t,dt);return;}
    if(paired){paired=false;settleAge=0;viewDir=dir=dirOf((ctx.drifter||P).x-c.x,(ctx.drifter||P).z-c.z);setAct('sit');appear=1;idleT=0;}
    if(!rig && ctx.greeting?.active && ctx.greeting.composited && !ctx.petContact){
      greeting=true;petAge=0;settleAge=Infinity;sp=0;running=false;appear=1;
      finish(ctx,t,dt,0,1,{f:row(8)[0],mirror:viewDir>=5});
      mesh.visible=castSh.visible=false;
      return;
    }
    greeting=false;
    // Genuine contact stroke freezes the companion's ground footprint while
    // Drifter's reaching fingers follow the head. AI resumes on release.
    if(ctx.petContact && !rig){
      sp=0;running=false;detour=null;appear=1;mode='act';act='purr';
      viewDir=dir=dirOf((ctx.drifter||P).x-c.x,(ctx.drifter||P).z-c.z);
      const age=Number.isFinite(ctx.petAge)?ctx.petAge:petAge;
      const a=affectionPetFrame('Shu',age),facing=(viewDir+(ctx.turn||0)+16)%8;
      petAge+=dt;actT+=dt;settleAge=Infinity;
      return finish(ctx,t,dt,0,1,{f:row(a.row)[a.frame],mirror:a.row===5?facing<5:facing>=5});
    }

    petAge=0;
    if(warningFrame&&(ctx.brace||release>0)){
      const target=ctx.brace;
      if(target){
        release=0;
        if(!braceAge)side=target.x-c.x<target.z-c.z;
        braceAge+=dt;
        if(!called&&braceAge>=1.6&&target.dist<5){ctx.yowl?.();called=true;callAge=braceAge;}
      }else release=Math.max(0,release-dt);
      const index=!target?Math.min(143,117+Math.floor((.55-release)*48)):
        !called?Math.min(59,15+Math.floor(braceAge*36)):
        Math.min(115,61+Math.floor((braceAge-callAge)*24));
      const f=warningFrame(index);
      if(f){sp=0;running=false;appear=1;settleAge=Infinity;
        return finish(ctx,t,dt,0,1,{f,mirror:side});}
    }
    if (ctx.scene || (ctx.brain && !ctx.pinned)) {
      const res = driver.stepNav({ pos: c, heading: { x: hx, z: hz }, dt, ctx });
      if (res.teleport) { place(ctx); return finish(ctx, t, dt, 0, 1, null); }
      if (res.sep.x || res.sep.z) { tmp.x = c.x + res.sep.x; tmp.z = c.z + res.sep.z; ctx.col(tmp, RADIUS); ctx.clamp(tmp); c.x = tmp.x; c.z = tmp.z; }
      const intent = res.intent, actMap = { pet: 'purr', feed:'scent', sit: 'sit', groom: 'groom', stretch: 'stretch', look: 'look', stalk_pounce: 'crouch', startle: 'startle', sleep: 'sleep', wait: 'sit', shelter: 'sit', investigate: 'look', approach_pet: 'sit', follow: 'sit', avoid_bimo: 'look', scent_husk: 'scent' };
      appear = Math.min(1, appear + dt / 0.45);
      let hop = 0, breathe = 1, pick = null;
      if (res.moveDir && res.wantSpeed > 0.2) {
        mode = 'move'; sp += (res.wantSpeed - sp) * Math.min(1, dt * 8);
        if (res.path.length > 1) sp = Math.min(sp, res.wantSpeed);
        step(ctx, res.moveDir.x, res.moveDir.z, sp, dt);
        hx += (res.moveDir.x - hx) * Math.min(1, dt * 10); hz += (res.moveDir.z - hz) * Math.min(1, dt * 10);
        dir = dirOf(hx, hz);
        if (!running && sp > RUN_ON) running = true; else if (running && sp < RUN_OFF) running = false;
        phase += dt * (running ? 16 : 11);
        pick = { f: (running ? frames.run : frames.walk)[(dir + (ctx.turn || 0) + 16) % 8][Math.floor(phase) % 8], mirror: false };
      } else {
        const mapped = actMap[intent.action] || 'sit';
        if (mode !== 'act' || (act !== mapped && act !== 'pounce' && act !== 'wake')) {
          faceRight = intent.face ? (intent.face.x - c.x) - (intent.face.z - c.z) > 0 : playerRight(P);
          if (mapped === 'startle') beginStartle(ctx); else setAct(mapped);
        }
        actT += dt; sp = 0; running = false;
        const lookAt = intent.lookAt || P;
        const dx = lookAt.x - c.x, dz = lookAt.z - c.z, d = Math.hypot(dx, dz);
        const lookingRight = faceRight;
        if (act === 'sit') {
          const gaze = d > 0.25 ? dirOf(dx, dz) : viewDir;
          turnAcc += dt * 10; while (turnAcc >= 1) { turnAcc -= 1; if (viewDir !== gaze) { const diff = (gaze - viewDir + 8) % 8; viewDir = (viewDir + (diff <= 4 ? 1 : 7)) % 8; } }
          const R = row(variant), v = SIT_VIEW[(viewDir + (ctx.turn || 0) + 16) % 8];
          pick = { f: R[v[0] < 0 ? R.length - 1 : Math.min(v[0], R.length - 1)], mirror: !!v[1] };
        } else if (act === 'look') { const R = row(lookRow); pick = { f: R[Math.min(R.length - 1, Math.floor((actT % actDur) / actDur * R.length))], mirror: lookingRight !== ROW_FACES_RIGHT[lookRow] }; }
        else if (act === 'scent') { const R = row(2); pick = { f: R[Math.min(R.length - 1, Math.floor((actT % actDur) / actDur * R.length))], mirror: lookingRight !== ROW_FACES_RIGHT[2] }; }
        else if (act === 'purr') { const R = row(8); breathe = 1 + 0.015 * Math.sin(actT * 4.5); pick = { f: R[Math.floor(actT * 2.4) % R.length], mirror: !lookingRight }; }
        else if (act === 'groom') { const R = row(5); pick = { f: R[actT < 0.35 ? 0 : 1 + (Math.floor((actT - 0.35) * 5) % 4)], mirror: lookingRight !== ROW_FACES_RIGHT[5] }; }
        else if (act === 'stretch') { const R = row(3); pick = { f: R[Math.min(R.length - 1, Math.floor(actT * 5.2))], mirror: lookingRight !== ROW_FACES_RIGHT[3] }; }
        else if (act === 'crouch') { const R = row(9); pick = { f: R[Math.min(2, Math.floor((actT / Math.max(0.5, actDur)) * 3))], mirror: lookingRight !== ROW_FACES_RIGHT[9] }; if (actT > actDur) { pounceX = d > 0.1 ? dx / d : 0; pounceZ = d > 0.1 ? dz / d : 1; setAct('pounce'); } }
        else if (act === 'pounce') { const k = Math.max(0, 1 - actT / actDur); step(ctx, pounceX, pounceZ, 7.5 * k, dt); hop = Math.sin(Math.min(1, actT / actDur) * Math.PI) * 0.18; const R = row(9); pick = { f: R[Math.min(R.length - 1, Math.floor(actT / actDur * R.length))], mirror: lookingRight !== ROW_FACES_RIGHT[9] }; if (actT > actDur) setAct('sit'); }
        else if (act === 'startle') { const R = row(9), k = Math.exp(-5 * actT); step(ctx, startleX, startleZ, 3.2 * k, dt); hop = actT < 0.5 ? Math.sin(actT / 0.5 * Math.PI) * 0.22 : 0; pick = { f: R[actT < 0.12 ? 0 : actT < 0.35 ? 1 : 2], mirror: lookingRight !== ROW_FACES_RIGHT[9] }; }
        else if (act === 'sleep') { const R = row(6); breathe = 1 + 0.018 * Math.sin(actT * 2.3); pick = { f: R[Math.min(R.length - 1, Math.floor(actT * 2.8))], mirror: lookingRight !== ROW_FACES_RIGHT[6] }; }
      }
      return finish(ctx, t, dt, hop, breathe, pick);
    }
    if (ctx.others && ctx.others.length && !ctx.pinned) {
      const sep = separate(c, ctx.others, 0.9, dt);
      if (sep.x || sep.z) { tmp.x = c.x + sep.x; tmp.z = c.z + sep.z; ctx.col(tmp, RADIUS); ctx.clamp(tmp); c.x = tmp.x; c.z = tmp.z; }
      // Shu dislikes being near Bimo and visibly backs away if he approaches within 3.6 units
      const bimo = ctx.others.find(o => o.kind === 'bimo');
      if (bimo) {
        const bdx = c.x - bimo.x, bdz = c.z - bimo.z, bd = Math.hypot(bdx, bdz);
        if (bd > 0.05 && bd < 3.6) {
          step(ctx, bdx / bd, bdz / bd, 2.8, dt);
        }
      }
    }
    let dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz);
    if (d > 22) { place(ctx); dx = P.x - c.x; dz = P.z - c.z; d = Math.hypot(dx, dz); }
    const pMoving = ctx.mv > 0.5;
    appear = Math.min(1, appear + dt / 0.45);

    // Shu smells the Husk beforehand: stops, bristles, and tests the air (row 2)
    if (ctx.huskNear && act !== 'scent' && act !== 'startle' && act !== 'pounce' && act !== 'wake') {
      faceRight = playerRight(P);
      setAct('scent');
    }

    // the player swings: Shu arches and hops away (if she is close enough to be scared)
    if (ctx.swing && !swingSeen) { swingSeen = true; if (d < 4.5 && act !== 'startle' && act !== 'pounce' && act !== 'wake') beginStartle(ctx); }
    if (!ctx.swing) swingSeen = false;

    // idle -> move
    if (mode === 'act' && act !== 'startle' && act !== 'pounce' && act !== 'wake') {
      const wantsMove = d > START_GAP || (pMoving && d > TRAIL_GAP);
      if (wantsMove) { if (act === 'sleep') setAct('wake'); else startMove(); }
    }

    let hop = 0, breathe = 1;
    let pick = null; // { f, mirror }

    if (mode === 'move') {
      idleT = 0;
      const ux0 = d > 1e-4 ? dx / d : 0, uz0 = d > 1e-4 ? dz / d : 0;
      const want = Math.max(0, Math.min(MAX_SPEED, (d - FOLLOW_GAP) * 2.5));
      sp += (want - sp) * Math.min(1, dt * 7);
      let ux = ux0, uz = uz0;
      if (detour) { const cs = Math.cos(detour.a), sn = Math.sin(detour.a); ux = ux0 * cs - uz0 * sn; uz = ux0 * sn + uz0 * cs; detour.t -= dt; if (detour.t <= 0) detour = null; }
      const got = step(ctx, ux, uz, sp, dt);
      const wanted = sp * dt;
      if (sp > 1.5 && got < wanted * 0.45) blockedT += dt; else blockedT = Math.max(0, blockedT - dt * 2);
      if (blockedT > 0.12 && !detour) { detour = chooseDetour(ctx, ux0, uz0); blockedT = 0.06; }
      stuckT = (blockedT > 0.05 && d > 5.5) ? stuckT + dt : Math.max(0, stuckT - dt);
      if (stuckT > 2.5) { place(ctx); return finish(ctx, t, dt, 0, 1, null); }
      // keep a little room round the player
      if (d < 0.95 && d > 1e-4) { const k = (0.95 - d) * 4 * dt; c.x -= dx / d * k; c.z -= dz / d * k; }

      if (sp > 0.4) { hx += (ux - hx) * Math.min(1, dt * 10); hz += (uz - hz) * Math.min(1, dt * 10); dir = dirOf(hx, hz); }
      if (!running && sp > RUN_ON) running = true; else if (running && sp < RUN_OFF) running = false;
      phase += dt * (running ? 16 : 11); // faster, more readable 8-frame strides
      pick = { f: (running ? frames.run : frames.walk)[(dir + (ctx.turn || 0) + 16) % 8][Math.floor(phase) % 8], mirror: false };

      if (!pMoving && d < TRAIL_GAP + 0.1 && sp < 0.5) { viewDir = dir; turnAcc = 0; setAct('sit'); actDur = 3 + rnd() * 2; }
    } else {
      actT += dt; idleT += dt; sp = 0;
      // gentle push-off if the player walks right into her
      if (d < 0.8 && d > 1e-4) { const k = (0.8 - d) * 3 * dt; tmp.x = c.x - dx / d * k; tmp.z = c.z - dz / d * k; ctx.col(tmp, RADIUS); ctx.clamp(tmp); c.x = tmp.x; c.z = tmp.z; }
      const lookingRight = faceRight;

      if (act === 'sit') {
        const gaze = d > 0.3 ? dirOf(dx, dz) : viewDir;
        turnAcc += dt * 10;
        while (turnAcc >= 1) { turnAcc -= 1; if (viewDir !== gaze) { const diff = (gaze - viewDir + 8) % 8; viewDir = (viewDir + (diff <= 4 ? 1 : 7)) % 8; } }
        const R = row(variant), v = SIT_VIEW[(viewDir + (ctx.turn || 0) + 16) % 8];
        pick = { f: R[v[0] < 0 ? R.length - 1 : Math.min(v[0], R.length - 1)], mirror: !!v[1] };
        if (actT > actDur) nextIdle(ctx);
      } else if (act === 'look') {
        // Rows 1 and 2 are full six-frame standing turn/look sequences, not sitting poses.
        const R = row(lookRow);
        const i = Math.min(R.length - 1, Math.floor(actT / actDur * R.length));
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[lookRow] };
        if (actT > actDur) { viewDir = dirOf(dx, dz); setAct('sit'); }
      } else if (act === 'scent') {
        const R = row(2);
        const i = Math.min(R.length - 1, Math.floor((actT % actDur) / actDur * R.length));
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[2] };
        if (actT > actDur && !ctx.huskNear) { viewDir = dirOf(dx, dz); setAct('sit'); }
      } else if (act === 'purr') {
        const R = row(8);
        breathe = 1 + 0.015 * Math.sin(actT * 4.5);
        pick = { f: R[Math.floor(actT * 2.4) % R.length], mirror: !lookingRight };
        if (actT > actDur) { viewDir = dirOf(dx, dz); setAct('sit'); }
      } else if (act === 'groom') {
        const R = row(5), i = actT < 0.35 ? 0 : 1 + (Math.floor((actT - 0.35) * 5) % 4);
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[5] };
        if (actT > actDur) { viewDir = dir = dirOf(dx, dz); setAct('sit'); }
      } else if (act === 'stretch') {
        const R = row(3), i = Math.min(R.length - 1, Math.floor(actT * 5.2));
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[3] };
        if (actT > actDur) { viewDir = dirOf(dx, dz); setAct('sit'); }
      } else if (act === 'crouch') {
        // The first three source poses build the crouch before the full pounce.
        const R = row(9), i = Math.min(2, Math.floor(actT / actDur * 3));
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[9] };
        if (actT > actDur) { // pick where to pounce: somewhere near the player, never straight into them
          const a = rnd() * Math.PI * 2; pounceX = Math.cos(a); pounceZ = Math.sin(a);
          if (pounceX * dx + pounceZ * dz > 0 && d < 1.8) { pounceX = -pounceX; pounceZ = -pounceZ; }
          dir = dirOf(pounceX, pounceZ); setAct('pounce');
        }
      } else if (act === 'pounce') {
        const k = Math.max(0, 1 - actT / actDur);
        step(ctx, pounceX, pounceZ, 9 * k, dt);
        hop = Math.sin(Math.min(1, actT / actDur) * Math.PI) * 0.18;
        const R = row(9), i = Math.min(R.length - 1, Math.floor(actT / actDur * R.length));
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[9] };
        if (actT > actDur) { viewDir = dir; setAct('sit'); actDur = 2.5 + rnd() * 2; }
      } else if (act === 'startle') {
        const R = row(9), k = Math.exp(-5 * actT);
        step(ctx, startleX, startleZ, 3.2 * k, dt);
        const i = actT < 0.12 ? 0 : actT < 0.35 ? 1 : actT < 0.7 ? 2 : 3 + (Math.floor((actT - 0.7) * 3) % 2);
        hop = actT < 0.5 ? Math.sin(actT / 0.5 * Math.PI) * 0.22 : 0;
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[9] };
        if (actT > actDur) { viewDir = dirOf(dx, dz); setAct('sit'); actDur = 2 + rnd() * 2; }
      } else if (act === 'sleep') {
        const R = row(6), i = Math.min(R.length - 1, Math.floor(actT * 2.8));
        breathe = 1 + 0.018 * Math.sin(actT * 2.3);
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[6] };
      } else if (act === 'wake') {
        const R = row(6), i = Math.max(0, R.length - 1 - Math.floor(actT * 5.5));
        pick = { f: R[i], mirror: lookingRight !== ROW_FACES_RIGHT[6] };
        if (actT > actDur) { viewDir = dirOf(dx, dz); setAct('sit'); actDur = 0.3; }
      }
    }
    finish(ctx, t, dt, hop, breathe, pick);
  }

  // which of the model's six clips shows the current behaviour
  function clipFor() {
    if (mode === 'move' && sp > 0.4) return running ? 'run' : sp > 2.8 ? 'trot' : 'walk';
    if (act === 'startle') return 'meow';
    if (act === 'sit' || act === 'purr' || act === 'groom' || act === 'sleep') return 'sit';
    return 'idle';
  }

  function finish3D(ctx, dt, hop) {
    const K = (ctx.scale || 1) * (0.55 + 0.45 * (1 - Math.pow(1 - appear, 3)));
    const EL = ctx.elev ? ctx.elev(c.x, c.z) : 0;
    const moving = mode === 'move' && sp > 0.4;
    rig.update(dt, {
      x: c.x, z: c.z, y: EL + hop * K, K,
      face: moving ? Math.atan2(hx, hz) : yawOfDir(viewDir),
      clip: clipFor(), once: act === 'startle', speed: moving ? sp : 0, appear,
      castOpacity: ctx.castOpacity, shadowAng: ctx.shadowAng, shadowLen: ctx.shadowLen, indoors: ctx.indoors,
    });
    const sleeping = act === 'sleep' || act === 'wake';
    sh.visible = true;
    sh.position.set(c.x, 0.035 + EL, c.z);
    sh.scale.set((sleeping ? 1.5 : 1.15) * K, 0.62 * K, 1);
    sh.material.opacity = 0.82 * (ctx.shade == null ? 1 : ctx.shade) * appear * Math.max(0.35, 1 - hop * 2.5);
  }

  function finish(ctx, t, dt, hop, breathe, pick) {
    if (rig) return finish3D(ctx, dt, hop);
    if (!pick) return;
    if(settleAge<.75){
      if(mode==='move'||ctx.mv>.45||ctx.swing||ctx.huskNear||ctx.scene||ctx.petContact||ctx.pairContact||greeting)settleAge=Infinity;
      else {
        const a=shuPickupReaction({phase:'done',settleAge});
        pick={f:row(a.row)[a.frame],mirror:(viewDir+(ctx.turn||0)+16)%8>=5};
        settleAge+=dt;hop=0;breathe=1;
      }
    }
    const f = pick.f;
    if (!f) return;
    mesh.visible = sh.visible = true;
    if (curFrame !== f) { curFrame = f; mat.map = f.tex; }
    if (pmat) { mat.emissive.copy(pmat.emissive); mat.emissiveIntensity = pmat.emissiveIntensity; mat.color.copy(pmat.color); }
    const K = (ctx.scale || 1) * (0.55 + 0.45 * (1 - Math.pow(1 - appear, 3)));
    const walking = mode === 'move' && sp > 0.4;
    // The source front/back gaits have subtle paw separation. A restrained body
    // bounce makes each contact/lift phase readable without changing Shu's silhouette.
    const gaitBob = walking
      ? Math.abs(Math.sin(phase * Math.PI / 4)) * (running ? 0.044 : 0.020)
      : 0;
    const w = f.w / PPU * K, h = f.h / PPU * K * breathe;
    mesh.scale.set(pick.mirror ? -w : w, h, 1);
    mesh.quaternion.copy(ctx.quat);
    right.set(1, 0, 0).applyQuaternion(ctx.quat);
    const bx = pick.mirror ? f.w - f.bx : f.bx;
    const off = (f.w / 2 - bx) / PPU * K;
    const EL = ctx.elev ? ctx.elev(c.x, c.z) : 0;
    mesh.position.set(c.x + right.x * off, (f.by - f.h / 2) / PPU * K * breathe + EL + (hop + gaitBob) * K, c.z + right.z * off);
    const sleeping = act === 'sleep' || act === 'wake';
    sh.position.set(c.x, 0.035 + EL, c.z);
    sh.scale.set((sleeping ? 1.5 : 1.15) * K, 0.62 * K, 1);
    sh.material.opacity = 0.82 * (ctx.shade == null ? 1 : ctx.shade) * appear * Math.max(0.35, 1 - hop * 2.5);
    const co = (ctx.castOpacity || 0) * appear;
    castSh.visible = co > .01 && !ctx.indoors;
    if (castSh.visible) {
      castSh.material.map = f.tex;
      castSh.material.opacity = co;
      castSh.position.set(c.x, 0.042 + EL, c.z);
      castSh.rotation.y = (ctx.shadowAng ?? 0) - Math.PI / 2;
      castSh.scale.set(pick.mirror ? -w : w, 1, h * 1.25);
    }
  }

  return {
    update,
    portraitFrame: rig ? null : frames.walk[3][0],
    mesh: rig ? rig.root : mesh,
    sh,
    castSh: rig ? rig.castG : castSh,
    pet, feed:driver.onFeed, carryArt,
    petSocket(P,turn=0,age=0){const facing=(dirOf(P.x-c.x,P.z-c.z)+turn+16)%8;const a=affectionPetFrame('Shu',age);return nativePetHead(row(a.row)[a.frame],1/PPU,a.row===5?facing<5:facing>=5);},
    rig,
    hide() { braceAge=release=0;called=false;greeting=false;petAge=0;settleAge=Infinity;mesh.visible = sh.visible = castSh.visible = false; if (rig) rig.hide(); },
    get state() { return { mode, act, greeting, x: c.x, z: c.z, dir, running, sp, brain: driver.debug }; },
  };
}

// soft round shadow under her paws (same look as the player's)
function makeShadow(T) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(1,3,7,.52)'); gr.addColorStop(0.38, 'rgba(1,3,7,.34)'); gr.addColorStop(0.72, 'rgba(1,3,7,.12)'); gr.addColorStop(1, 'rgba(1,3,7,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new T.Mesh(new T.PlaneGeometry(1.6, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, opacity: 0.82, depthWrite: false, fog: true }));
}
