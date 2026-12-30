import {isAssistiveClick} from './touch.js';
import {createSecretParasites} from './secret_parasites.js';
import {createSecretToxin,noteSecretToxinBite,stepSecretToxin,getSecretToxinEffects,resetSecretToxin} from './secret_toxin.js';
// Local encounter adapter. Deliberately lazy and map-scoped; no chapter state
// or normal enemy registry is modified here.
import {
  SECRET_BOSS_CFG,SECRET_BOSS_SCALE,createSecretBoss, resetSecretBoss, stepSecretBoss, strikeSecretBoss,
  interactSecretAnchor, secretAnchorPrompt, recordSecretDodge, phaseOneContactPose, secretAnchorStatus, engageSecretBoss,
} from './secret_boss_fsm.js';
import {createSecretCreature} from './secret_creature_model.js';
import {createSecretVfx} from './secret_vfx.js';
import {createSecretCreatureShadow} from './secret_creature_shadow.js';

const clamp01=n=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
const ACTIVE_STAGES=new Set(['omen','fall','combat','transition','victory']);
const HUD_STAGES=new Set(['combat','transition']);
// Spoken equivalents of visible body motion, not tactical instructions.
const bodyTells={
  'ground-pound':'Both arms rise.', 'root-ring':'Both arms rise.',
  sweep:'One arm draws back.', 'fold-sweep':'One arm draws back.',
  lunge:'Claws coil by its shoulders.', 'false-lane':'Claws coil by its shoulders.',
  'phantom-leap':'Its body crouches, hands spread.',
};

export function secretHealthSegments(health,maxHealth=SECRET_BOSS_CFG.maxHealth,
  thresholds=maxHealth===SECRET_BOSS_CFG.maxHealth?SECRET_BOSS_CFG.phaseThresholds:[maxHealth*2/3,maxHealth/3,0]){
  if(!Number.isFinite(maxHealth)||maxHealth<=0||thresholds?.length!==3)return [0,0,0];
  return thresholds.map((low,i)=>{
    const high=i===0?maxHealth:thresholds[i-1];
    return high>low?clamp01((health-low)/(high-low)):0;
  });
}

// Pure FSM counts one exact damaging contact. Translate the token to actual
// survival HP here; the game's ordinary 2.4s wound protection is authoritative.
export function secretBossDamage(event){
  if(event?.type!=='hurt')return 0;
  const kind=event.attack?.kind;
  const base={sweep:15,lunge:18,'ground-pound':19,'false-lane':20,'root-ring':18,'phantom-leap':25,'fold-sweep':22,'pond-leap':19}[kind]??17;
  return Math.max(base,event.phase===3?21:event.phase===2?18:15);
}

// Pure presentation adapter: no DOM writes or side effects while paused.
// Legacy scenic framing helper retained for composition tests. The actual
// admission and locked pond-to-player leap are now owned by the FSM.
export function secretLandingPoint(center,player,radius=15){
  let dx=center.x-player.x,dz=center.z-player.z,d=Math.hypot(dx,dz);
  if(d<1e-4){dx=0;dz=-1;d=1;}
  const x=player.x+dx/d*(4.5*SECRET_BOSS_SCALE),z=player.z+dz/d*(4.5*SECRET_BOSS_SCALE);
  const rx=x-center.x,rz=z-center.z,r=Math.hypot(rx,rz);
  const k=r>radius?radius/r:1;
  return {x:center.x+rx*k,z:center.z+rz*k};
}
export function secretBossStatus(s){
  if(!HUD_STAGES.has(s.stage))return '';
  if(s.stage==='transition')return 'Its shape changes.';
  // A pose is conveyed only once motion is perceptible. Do not reveal
  // the attack name, feint certainty, counter window, link or intended target.
  if(s.mode==='tell'||s.mode==='feint'){
    if(Number.isFinite(s.progress)&&s.progress<.18)return '';
    // A false movement shares the same spoken clue as the corresponding
    // committed windup. Never identify a feint ahead of its outcome.
    return bodyTells[s.attack?.kind]||'Its shoulders shift.';
  }
  if(s.mode==='active')return 'Its limbs move sharply.';
  if(s.mode==='recovery')return 'Its body draws back.';
  if(s.mode==='orient')return 'It turns.';
  if(s.mode==='pond-retreat')return 'It turns toward the water.';
  if(s.mode==='pond-drink')return 'Its head sinks toward the pond.';
  if(s.mode==='reposition')return 'It moves.';
  return '';
}

export function secretCreaturePose(s,{time=0,moving=false,elev=0,reducedMotion=false,impactTime=0,landTime=0,recoil=0,motionX=0,motionZ=0}={}){
  let action='idle';
  if(s.stage==='omen'&&s.visible)action='emerge';
  else if(s.stage==='fall')action='leap';
  else if(s.stage==='transition')action='stagger';
  else if(s.stage==='victory'||s.stage==='defeated')action='death';
  else if(s.mode==='feint')action='feint';
  else if(s.mode==='tell')action='windup';
  else if(s.mode==='recovery'&&!s.attack)action='land';
  else if(s.mode==='active'&&s.attack?.kind==='phantom-leap')action=phaseOneContactPose(s.attack,s.progress)?.leap?.landing?'land':'leap';
  else if(s.mode==='active')action='strike';
  else if(s.mode==='recovery')action=s.link?'chain':'recover';
  else if(s.mode==='pond-retreat')action='pursue';
  else if(s.mode==='pond-drink')action='drink';
  else if(s.mode==='reposition')action='reposition';
  else if(s.mode==='orient')action='pivot';
  else if(moving&&s.mode==='idle')action='pursue';
  // One strike trajectory per committed attack. The impact FX may linger,
  // but cannot replay the swing pose during its recovery window.
  const leap=s.attack?.kind==='phantom-leap'&&s.mode==='active'?phaseOneContactPose(s.attack,s.progress)?.leap:null;
  let progress=leap?(leap.landing?leap.progress:clamp01((s.progress??0)/(s.attack.flightFraction??.78))):action==='land'?clamp01((s.progress??0)*3.8):clamp01(s.progress??0);
  // The ground-pound arms snap down early, while the FSM's independent
  // expanding front still sweeps the entire dry arena at its real speed.
  if(s.mode==='active'&&s.attack?.kind==='ground-pound'&&Number.isFinite(s.modeT))progress=clamp01(s.modeT/.24);
  if(action==='emerge')progress=clamp01(((s.progress??0)-.42)/.58);
  return {x:s.x,z:s.z,y:elev+(s.y||0),heading:s.faceAngle??0,phase:s.phase,
    action,progress,time,moving,attackType:s.stage==='fall'?'pond-leap':s.attack?.kind,side:s.attack?.side??((s.attack?.id??0)%2?1:-1),
    attackRadius:s.attack?.radius,attackHalfAngle:s.attack?.halfAngle,
    attackShape:s.attack?.shape,attackData:s.attack,link:!!s.link,recoil,motionX,motionZ,
    visible:!!s.visible,reducedMotion,transition:s.stage==='transition'};
}

// Encounter-only controls and HUD. The normal canvas gestures remain available;
// explicit touch buttons remove the need to guess the attack-hold/roll gesture.
const ENCOUNTER_CSS=`
/* A single diegetic-looking health rail: no central card, no on-screen tactics. */
#encounter-status{position:fixed;left:50%;bottom:max(16px,calc(env(safe-area-inset-bottom) + 12px));transform:translateX(-50%);width:min(480px,48vw);max-width:calc(100vw - 28px - env(safe-area-inset-left) - env(safe-area-inset-right));box-sizing:border-box;z-index:5;pointer-events:none;color:var(--hud-ink,#f3f1ec);text-shadow:var(--hud-shadow,0 1px 2px #000,0 2px 7px #000);font:calc(clamp(14px,1.2vw,16px)*max(var(--text,1),var(--hud,1)))/1.2 Pix,monospace}
#encounter-status .encounter-caption{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:0 1px 5px;min-width:0}
#encounter-status .encounter-name{color:#f1dcc5;letter-spacing:.08em;overflow-wrap:anywhere}
#encounter-status .encounter-phase{font-family:Pix,monospace;font-size:.86em;letter-spacing:.05em;color:#ddc7aa;white-space:nowrap;flex:none}
#encounter-status .encounter-rail{position:relative;height:calc(8px * var(--hud,1));min-height:8px;overflow:hidden;background:#1a1519;border:1px solid #9b8274;box-shadow:0 1px 3px #000;image-rendering:pixelated}
#encounter-status .encounter-fill{position:absolute;inset:0 auto 0 0;display:block;width:100%;background:#b76f64;box-shadow:inset 0 1px #d29a88,inset 0 -1px #87453f}
#encounter-status .encounter-notch{position:absolute;top:0;bottom:0;width:2px;background:#24181a;box-shadow:1px 0 #ca9b8166;transform:translateX(-1px)}
#encounter-status .encounter-notch:first-of-type{left:33.333%}
#encounter-status .encounter-notch:last-of-type{left:66.667%}
#encounter-status[hidden],#encounter-actions[hidden],#encounter-vitals[hidden],body:is(.titling,.cine,.radio-on,.on-screen,.on-chart,.on-book,.on-thinkthunk) :is(#encounter-status,#encounter-actions,#encounter-vitals){display:none!important}
/* The existing weather/survival receiver owns player vitals, not the boss. */
#encounter-vitals{display:grid;gap:3px;width:100%;padding:4px 0 1px;margin-top:2px;border-top:1px solid #c9b79f42;box-sizing:border-box;color:var(--hud-dim,#b8b4aa);font:calc(12px * max(var(--text,1),var(--hud,1)))/1.12 Pix,monospace;letter-spacing:0;text-shadow:var(--hud-shadow,0 1px 2px #000);font-variant-numeric:tabular-nums;pointer-events:none}
#encounter-vitals .encounter-value{display:flex;justify-content:space-between;gap:4px;align-items:baseline;white-space:nowrap;text-transform:none}
#encounter-vitals .encounter-number{color:#e8dac6}
#encounter-vitals [data-level="low"] .encounter-number{color:#ffd09b}
#encounter-vitals [data-level="critical"] .encounter-number{color:#ffae95}
#encounter-vitals .encounter-roll{font-size:.89em;line-height:1.1;color:#e7b982;text-align:center}
#encounter-vitals [hidden]{display:none!important}
#h-status:has(> #encounter-vitals:not([hidden])){min-width:calc(72px * max(var(--text,1),var(--hud,1)))}
#h-status>#encounter-vitals{grid-column:1/-1}
#encounter-vitals.encounter-fallback{position:fixed;top:max(10px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));width:calc(78px * max(var(--text,1),var(--hud,1)));z-index:6;padding:5px;background:#111921c9;border:1px solid #8a8071}
#encounter-status .encounter-sr,#encounter-vitals .encounter-sr{position:absolute!important;display:block!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}
#encounter-actions{position:fixed;right:max(8px,env(safe-area-inset-right));bottom:max(140px,calc(env(safe-area-inset-bottom) + 124px));display:flex;flex-direction:column;gap:8px;z-index:7;pointer-events:none;align-items:end}
#encounter-actions button{box-sizing:border-box;pointer-events:auto;touch-action:none;min-height:48px;min-width:66px;padding:5px 9px;max-width:118px;border:1px solid #a78d5e;border-radius:3px;background:#0e171ce8;color:#f6e5d0;font:calc(12px*max(var(--text,1),var(--hud,1)))/1.15 Pix,monospace;text-align:center;user-select:none;-webkit-user-select:none}
#encounter-actions button[data-ready="false"]{border-color:#75664a;color:#b8b4aa}
#encounter-actions button:active{background:#614349;color:#fff}#encounter-actions button:focus-visible{outline:2px solid #ffd49e;outline-offset:2px}
/* Suspend unrelated field guidance only while the encounter rail is active.
   No objective/waypoint state changes; normal HUD resumes after retreat. */
body:has(#encounter-status:not([hidden])) :is(#log-tip,#h-obj,#field-help,#nav-hud){visibility:hidden}
@media(max-width:700px){#encounter-status{width:min(400px,70vw);bottom:max(10px,calc(env(safe-area-inset-bottom) + 8px))}}
@media(max-width:480px) and (orientation:portrait){
 #encounter-status{width:calc(100vw - 32px - env(safe-area-inset-left) - env(safe-area-inset-right))}
}
/* Reserve the bottom rail's own strip, keeping the actual world-use prompt
   above it. Touch controls remain above the prompt on short landscape. */
@media(pointer:coarse){
 body:has(#encounter-status:not([hidden])) #pr.pr-touch{bottom:max(62px,8dvh,calc(env(safe-area-inset-bottom) + 48px))}
}
@media(max-height:480px) and (orientation:landscape){
 #encounter-status{width:min(360px,51vw);bottom:max(8px,calc(env(safe-area-inset-bottom) + 6px))}
 #encounter-actions{bottom:max(118px,calc(env(safe-area-inset-bottom) + 110px))}
 #h-status:is(.warning,.expanded)>#encounter-vitals:has(.encounter-value:nth-child(2):not(.encounter-sr):not([hidden])){grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:9px}
 #encounter-vitals .encounter-roll{grid-column:1/-1}
 body:has(#encounter-status:not([hidden])) #pr.pr-touch{bottom:max(52px,calc(env(safe-area-inset-bottom) + 46px))}
 /* Dock/help can open by the right edge without covering the rail. */
}
body.dock-open #encounter-actions{right:calc(max(8px,env(safe-area-inset-right)) + 58px)}
@media(pointer:coarse) and (orientation:portrait){
 body.dock-open #encounter-actions{right:max(8px,env(safe-area-inset-right))}
 body.dock-open:has(#encounter-status:not([hidden])) #h-dock{max-height:max(48px,calc(100dvh - 280px - max(44px,36px * var(--hud,1)) - var(--hud-top)));overflow-y:auto}
}
@media(pointer:fine){#encounter-actions{display:none!important}}
`;

export function createEncounterHud(doc,input={}){
  if(!doc?.body?.appendChild)return {update(){},hide(){},dispose(){}};
  const style=doc.createElement('style');style.textContent=ENCOUNTER_CSS;(doc.head||doc.body).appendChild(style);
  const root=doc.createElement('div');
  root.id='encounter-status';root.hidden=true;
  const label=doc.createElement('div');label.className='encounter-caption';
  const name=doc.createElement('span');name.className='encounter-name';name.textContent='THE UNSAINTED';
  const phase=doc.createElement('span');phase.className='encounter-phase';label.append(name,phase);
  const bar=doc.createElement('div');bar.className='encounter-rail';bar.setAttribute('role','progressbar');
  bar.setAttribute('aria-label','The Unsainted health');
  const fill=doc.createElement('span');fill.className='encounter-fill';fill.setAttribute('aria-hidden','true');bar.appendChild(fill);
  const notches=[];
  for(let i=0;i<2;i++){const notch=doc.createElement('i');notch.className='encounter-notch';notch.setAttribute('aria-hidden','true');bar.appendChild(notch);notches.push(notch);}
  // Visual players learn timing from the creature/ground/world prompts.
  // Screen-reader players retain the exact contextual verbal cue.
  const hint=doc.createElement('div');hint.className='encounter-sr';hint.setAttribute('role','status');hint.setAttribute('aria-live','polite');hint.setAttribute('aria-atomic','true');
  root.append(label,bar,hint);doc.body.appendChild(root);

  const vitals=doc.createElement('div');vitals.id='encounter-vitals';vitals.hidden=true;
  vitals.setAttribute('role','group');vitals.setAttribute('aria-label','Combat vitals');
  const mkValue=(short,full)=>{
    const row=doc.createElement('div');row.className='encounter-value';row.setAttribute('role','meter');row.setAttribute('aria-label',full);row.setAttribute('aria-valuemin','0');row.setAttribute('aria-valuemax','100');
    const title=doc.createElement('span');title.textContent=short;title.setAttribute('aria-hidden','true');
    const value=doc.createElement('span');value.className='encounter-number';value.setAttribute('aria-hidden','true');row.append(title,value);vitals.appendChild(row);
    return {row,value};
  };
  const hpValue=mkValue('HP','Player health'),staminaValue=mkValue('STA','Player stamina');
  const readiness=doc.createElement('span');readiness.className='encounter-roll encounter-sr';readiness.hidden=true;
  readiness.setAttribute('role','status');readiness.setAttribute('aria-live','polite');vitals.appendChild(readiness);
  const cluster=doc.getElementById?.('h-status');
  if(cluster)cluster.appendChild(vitals);else{vitals.className='encounter-fallback';}
  const actions=doc.createElement('div');actions.id='encounter-actions';actions.hidden=true;actions.setAttribute('role','group');actions.setAttribute('aria-label','Combat controls');
  const mkButton=(text,description)=>{const button=doc.createElement('button');button.type='button';button.textContent=text;button.setAttribute('aria-label',description);actions.appendChild(button);return button;};
  const attack=mkButton('Strike','Strike, hold for a heavier attack');const roll=mkButton('Roll','Defensive roll');
  doc.body.appendChild(actions);if(!cluster)doc.body.appendChild(vitals);
  let cache='',staminaCache=-1,hpCache=-1,rollCache=null,activePointer=null,rollPointer=null,canUse=false;
  const release=(button,id)=>{try{if(button.hasPointerCapture?.(id))button.releasePointerCapture(id);}catch{}};
  const capture=(button,id)=>{try{button.setPointerCapture?.(id);}catch{}};
  const cancelAttack=()=>{if(activePointer!==null){const id=activePointer;activePointer=null;release(attack,id);input.cancelSwing?.();}};
  const cancelRoll=()=>{if(rollPointer!==null){const id=rollPointer;rollPointer=null;release(roll,id);}};
  const cancel=()=>{cancelAttack();cancelRoll();};
  attack.addEventListener('pointerdown',e=>{if(!canUse||activePointer!==null||e.button>0)return;e.preventDefault?.();activePointer=e.pointerId;capture(attack,activePointer);input.swing?.();});
  attack.addEventListener('pointerup',e=>{if(activePointer!==e.pointerId)return;e.preventDefault?.();activePointer=null;release(attack,e.pointerId);if(canUse)input.releaseSwing?.();else input.cancelSwing?.();});
  for(const type of ['pointercancel','lostpointercapture'])attack.addEventListener(type,e=>{if(activePointer===e.pointerId)cancelAttack();});
  roll.addEventListener('pointerdown',e=>{if(!canUse||rollPointer!==null||e.button>0)return;e.preventDefault?.();rollPointer=e.pointerId;capture(roll,rollPointer);input.roll?.();});
  roll.addEventListener('pointerup',e=>{if(rollPointer!==e.pointerId)return;e.preventDefault?.();rollPointer=null;release(roll,e.pointerId);});
  for(const type of ['pointercancel','lostpointercapture'])roll.addEventListener(type,e=>{if(rollPointer===e.pointerId)cancelRoll();});
  // Native assistive/keyboard click activation (detail===0) is not a duplicate
  // pointer click. Stop global Space handlers only when this button has focus.
  for(const b of [attack,roll])for(const type of ['keydown','keyup'])b.addEventListener(type,e=>{if(e.code==='Space'||e.code==='Enter')e.stopPropagation?.();});
  attack.addEventListener('click',e=>{if(canUse&&isAssistiveClick(e)){input.swing?.();input.releaseSwing?.();}});
  roll.addEventListener('click',e=>{if(canUse&&isAssistiveClick(e))input.roll?.();});
  const win=doc.defaultView;
  win?.addEventListener?.('blur',cancel);doc.addEventListener?.('visibilitychange',cancel);
  function hide(){canUse=false;cancel();root.hidden=actions.hidden=vitals.hidden=true;cache='';rollCache=null;}
  function update(s,{show,armed,stamina:energy=1,hp,rollReady,showStamina=false}){
    if(!show){hide();return}
    root.hidden=vitals.hidden=false;
    const coarse=win?.matchMedia?.('(pointer: coarse)').matches??!!win?.navigator?.maxTouchPoints;
    canUse=!!coarse&&s.stage==='combat'&&typeof input.swing==='function'&&typeof input.roll==='function';
    if(!canUse)cancel();actions.hidden=!canUse;
    const attackLabel=armed?'Strike':'Defend';if(attack.textContent!==attackLabel)attack.textContent=attackLabel;
    attack.setAttribute('aria-label',armed?'Strike, hold for a heavier attack':'Defend without a weapon');
    const paintValue=(v,n)=>{v.row.setAttribute('aria-valuenow',String(n));v.row.setAttribute('aria-valuetext',n+' percent');v.row.setAttribute('data-level',n<30?'critical':n<45?'low':'normal');v.value.textContent=String(n);};
    // The mechanic stays authoritative; only presentation is optional.
    const universalStamina=doc.getElementById?.('h-stamina');
    staminaValue.row.hidden=!!universalStamina;
    staminaValue.row.className='encounter-value'+(showStamina?'':' encounter-sr');
    const energyPct=Math.round(clamp01(energy)*100);
    if(energyPct!==staminaCache){staminaCache=energyPct;paintValue(staminaValue,energyPct);}
    hpValue.row.hidden=!Number.isFinite(hp);
    if(!hpValue.row.hidden){const health=Math.round(clamp01(hp/100)*100);if(health!==hpCache){hpCache=health;paintValue(hpValue,health);}}
    readiness.hidden=typeof rollReady!=='boolean';
    readiness.className='encounter-roll'+(showStamina&&!rollReady?'':' encounter-sr');
    if(!readiness.hidden&&rollReady!==rollCache){
      rollCache=rollReady;
      readiness.textContent=rollReady?'Roll ready':'Roll wait';
      readiness.setAttribute('aria-label',rollReady?'Roll available':'Roll recharging');
      roll.setAttribute('data-ready',String(rollReady));
      roll.setAttribute('aria-description',rollReady?'Roll available':'Roll recharging');
    }else if(readiness.hidden){rollCache=null;roll.setAttribute('data-ready','unknown');roll.setAttribute('aria-description','');}

    const status=secretBossStatus(s,armed),phaseIndex=Math.max(0,Math.min(2,(s.phase||1)-1));
    const key=[s.health,s.maxHealth,phaseIndex,status].join('|');
    if(key===cache)return;cache=key;
    // Continuous, right-to-left health depletion with thin permanent phase marks.
    phase.textContent=['I','II','III'][phaseIndex]+' / III';
    phase.setAttribute('aria-label','Phase '+(phaseIndex+1)+' of 3');
    const max=Number.isFinite(s.maxHealth)&&s.maxHealth>0?s.maxHealth:SECRET_BOSS_CFG.maxHealth;
    const value=Math.max(0,Math.min(max,Number.isFinite(s.health)?s.health:0));
    bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(max));
    bar.setAttribute('aria-valuenow',String(value));
    bar.setAttribute('aria-valuetext',Math.round(value/max*100)+' percent, phase '+(phaseIndex+1)+' of 3');
    fill.style.width=(value/max*100)+'%';
    const thresholds=max===SECRET_BOSS_CFG.maxHealth?SECRET_BOSS_CFG.phaseThresholds:[max*2/3,max/3,0];
    notches[0].style.left=(thresholds[1]/max*100)+'%';notches[1].style.left=(thresholds[0]/max*100)+'%';
    if(hint.textContent!==status)hint.textContent=status;
  }
  return {update,hide,dispose(){hide();win?.removeEventListener?.('blur',cancel);doc.removeEventListener?.('visibilitychange',cancel);root.remove();actions.remove();vitals.remove();style.remove();}};
}

// The optional factories allow headless regression checks against the real FSM
// without requiring a WebGL context or DOM. Production uses the native model/FX.
export function createSecretRuntime({
  T,sc,arena,sfx=()=>{},toast=()=>{},onPlayerHit=()=>false,onDefeat=()=>{},onRetry=()=>{},onGroundImpact=()=>{},
  audio, getBindings, input,
  makeCreature=createSecretCreature,makeVfx=createSecretVfx,makeParasites=createSecretParasites,document:doc=globalThis.document,
}={}){
  const center=arena.center, radius=Math.min(15,arena.radius??17);
  const anchors=arena.anchors??[];
  const trigger=arena.trigger, retreat=arena.retreat;
  let state=createSecretBoss({center,radius,dryRadius:arena.radius??17,pond:arena.pond,spawn:{x:center.x,z:center.z+5},anchors});
  const creature=makeCreature(T,{arena,scale:SECRET_BOSS_SCALE});
  if(creature.group)sc?.add(creature.group);
  const fx=makeVfx({T,sc,arena,sfx,audio,getBindings});
  const directionalShadow=T&&fx.group?.add?createSecretCreatureShadow(T,{scene:fx.group,arena}):null;
  const hud=createEncounterHud(doc,input);
  let parasiteKO=false;
  const toxin=createSecretToxin();
  let toxinReduced=false;
  // A single peripheral effect, never a center-screen blur or input blocker.
  const toxinLayer=doc?.body?.appendChild?doc.createElement('div'):null;
  if(toxinLayer){
    toxinLayer.id='secret-toxin-effect';toxinLayer.hidden=true;
    toxinLayer.setAttribute('aria-hidden','true');doc.body.appendChild(toxinLayer);
  }
  const toxinSnapshot=()=>({...getSecretToxinEffects(toxin,{reducedMotion:toxinReduced}),time:toxin.time});
  function paintToxin(show){
    if(!toxinLayer)return;
    const fx=toxinSnapshot();toxinLayer.hidden=!show||!fx.active;
    if(!toxinLayer.hidden){
      const breath=toxinReduced?1:.82+.18*Math.sin(toxin.time*3.4);
      toxinLayer.style.opacity=String(Math.min(1,fx.vignette*3.5*breath));
    }else toxinLayer.style.opacity='0';
  }
  const parasites=makeParasites({T,sc,arena,onPlayerHit:(damage,event)=>{
    const result=onPlayerHit(damage,{...event,x:event.x??event.point?.x,z:event.z??event.point?.z});
    if(result===true){parasiteKO=true;return true;}
    // 'hit' explicitly means HP actually changed. Damage rejected by the
    // shared post-hit invulnerability window must not add poison stacks.
    if(result==='hit'&&event.kind==='bite'){
      const hit=noteSecretToxinBite(toxin);
      if(hit.onset)toast('My head… something in those bites.');
      else if(hit.escalated&&hit.effects.stacks===5)toast('The dizziness is getting worse.');
    }
    return false;
  }});
  const objects=[]; // stable identity, only currently usable interaction is exposed
  let visible=false,previousRolling=false,rollVector=null,latest=null,time=0,impactTime=0,landTime=0,recoilTime=0;
  let defeatedNotified=false,lastX=state.x,lastZ=state.z,previousPlayer=null;
  let retrying=false, noticedPrediction=false, noticedResonance=false, noticedDodge=false;
  const getElev=(x,z)=>arena.elev?.(x,z)||0;
  // An airborne body travels above the water-to-land trajectory, not the
  // terrain directly below each frame. Avoid climbing/descending invisible
  // terrain bumps mid-flight; the root lands at the actual dry floor.
  const visualElev=s=>{
    const a=s.introLeap;if(s.stage!=='fall'||!a)return getElev(s.x,s.z);
    const p=clamp01(s.progress||0),u=p*p*(3-2*p);
    return getElev(a.x,a.z)*(1-u)+getElev(a.tx,a.tz)*u;
  };

  function paint(dt=0,ctx={}){
    const reducedMotion=!!(ctx.calm||ctx.reducedMotion||doc?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    toxinReduced=reducedMotion;paintToxin(visible&&!ctx.paused&&state.stage==='combat');
    const motionX=state.x-lastX,motionZ=state.z-lastZ;
    const moving=Math.hypot(motionX,motionZ)>.007;
    const modelVisible=visible&&!!state.visible;
    if(creature.group)creature.group.visible=modelVisible;
    creature.update({...secretCreaturePose(state,{
      time,moving,elev:visualElev(state),reducedMotion,impactTime,landTime,
      recoil:clamp01(recoilTime/.18),motionX,motionZ,
    }),visible:modelVisible,paused:!!ctx.paused});
    if(!ctx.paused){lastX=state.x;lastZ=state.z;}
    if(visible){
      arena.setThreat?.(clamp01(state.red));
      arena.setAnchorStatus?.(anchors.map((_,i)=>secretAnchorStatus(state,i)));
      const phaseThree=state.phase===3&&state.stage!=='defeated'&&state.stage!=='scenic'
        ? (state.stage==='transition'?clamp01(state.progress):clamp01(state.red)):0;
      arena.setPhase3?.(phaseThree,{calm:reducedMotion,time});
    }
    const shadowStrength=clamp01(ctx.shadowStrength??0),quality=Number.isFinite(ctx.shadowQuality)?ctx.shadowQuality:-1;
    directionalShadow?.update({sources:modelVisible?creature.shadowSources?.()??[]:[],lightDir:ctx.shadowDir??{x:0,y:1,z:0},strength:shadowStrength,dt,visible:modelVisible&&quality>=0,calm:reducedMotion,quality});
    fx.update?.(state,dt,{...ctx,calm:reducedMotion,directionalStrength:quality>=0?shadowStrength:0,bloodSources:modelVisible?creature.bloodSources?.():undefined,groundSources:modelVisible?creature.groundSources?.():undefined});
    hud.update(state,{show:visible&&!ctx.paused&&HUD_STAGES.has(state.stage),armed:ctx.hasCrowbar!==false,stamina:ctx.stamina??1,hp:ctx.hp,rollReady:ctx.rollReady,showStamina:ctx.showCombatStamina===true});
  }

  function reset({defeated=false}={}){
    // Pure FSM retains its identity, but accept a returned replacement too.
    const next=resetSecretBoss(state,{defeated});
    if(next&&next!==state&&typeof next==='object'&&typeof next.stage==='string')state=next;
    defeatedNotified=!!defeated;noticedPrediction=false;noticedResonance=false;noticedDodge=false;
    resetSecretToxin(toxin);paintToxin(false);parasites.clear();parasiteKO=false;previousRolling=false;rollVector=null;latest=null;previousPlayer=null;creature.resetGait?.();time=0;impactTime=0;landTime=0;recoilTime=0;lastX=state.x;lastZ=state.z;
    objects.length=0;
    arena.setThreat?.(0);arena.setPhase3?.(0,{calm:true,time:0});
    directionalShadow?.reset();fx.setVisible?.(false);
    fx.setVisible?.(visible);
    paint(0,{paused:true});
  }
  function setVisible(show){
    visible=!!show;objects.length=0;latest=null;parasites.setVisible(visible);if(!visible){parasites.clear();resetSecretToxin(toxin);paintToxin(false);}
    previousRolling=false;rollVector=null;previousPlayer=null;creature.resetGait?.();
    if(!visible){
      directionalShadow?.reset();
      if(creature.group)creature.group.visible=false;
      hud.hide();arena.setThreat?.(0);arena.setPhase3?.(0,{calm:true,time:0});
    }
    fx.setVisible?.(visible);
  }

  function dispatch(event){
    if(!event||!visible)return;
    if(event.type==='land'){
      const x=event.x??state.x,z=event.z??state.z;
      arena.fractureGround?.({x,z,kind:'landing',seed:1,id:'landing:'+Math.round(x)+':'+Math.round(z)});
      onGroundImpact({x,z,power:.88,kind:'landing'});
    }
    if(event.type==='pound-land'&&['ground-pound','root-ring'].includes(event.attack?.kind)){
      const a=event.attack,pose=phaseOneContactPose(a,0),sin=Math.sin(a.angle),cos=Math.cos(a.angle);
      onGroundImpact({x:a.x,z:a.z,power:.66,kind:'pound'});
      for(const arm of pose?.arms||[]){const w=arm.wrist,k=pose.scale??1,x=a.x+k*(cos*w.x+sin*w.z),z=a.z+k*(-sin*w.x+cos*w.z);arena.fractureGround?.({x,z,kind:'pound',seed:a.id*2+arm.side,id:'pound:'+a.id+':'+arm.side+':'+Math.round(x)+':'+Math.round(z)});}
    }
    if(event.type==='leap-land'){const x=event.x??state.x,z=event.z??state.z;arena.fractureGround?.({x,z,kind:'pound',seed:event.attack?.id??2,id:'leap:'+event.attack?.id});onGroundImpact({x,z,power:.72,kind:'leap'});}
    fx.event?.(event,state);
    if(event.type==='parasite-release'){
      // The event comes only from the real pond channel. The private
      // subsystem staggers the five births and denies overlapping waves.
      parasites.release(Math.min(5,event.count??5),{x:event.x??state.x,z:event.z??state.z,heading:state.faceAngle});
    }
    if(event.type==='pond-drink')toast('It lowers its head to the water.');
    if(event.type==='pond-heal'&&event.amount>0)toast('It’s recovering.');
    if(event.type==='land'){landTime=.46;toast('What…?');}
    if(event.type==='impact'){impactTime=.16;if(!noticedPrediction&&event.attack?.predicted&&event.hit){noticedPrediction=true;toast('It went where I was going, not where I was.');}}
    if(event.type==='hurt'){
      const knockedOut=onPlayerHit(secretBossDamage(event),event);
      if(knockedOut===true&&!retrying){
        retrying=true;
        reset({defeated:false});onRetry();retrying=false;
        return 'retry';
      }
    }
    if(event.type==='strike'||event.type==='anchor'){recoilTime=event.counter?.24:.18;}
    if(event.type==='roll-counter'&&!noticedDodge){noticedDodge=true;toast('Now. Counter while it’s recovering.');}
    if(event.type==='anchor'&&!noticedResonance){noticedResonance=true;toast('The vibration made it recoil.');}
    if(event.type==='block')toast(event.reason==='bare'?'My hands won’t do it. Try those metal plates.':'Not now. It’s guarding itself.');
    if(event.transition&&event.transition!==event.type)
      fx.event?.({type:event.transition,phase:state.phase,x:state.x,z:state.z},state);
    if((event.type==='defeated'||event.transition==='defeated'||state.defeated)&&!defeatedNotified){
      parasites.clear();resetSecretToxin(toxin);paintToxin(false);defeatedNotified=true;onDefeat();toast('It stopped moving.');
    }
    return null;
  }

  // A stale focus prompt cannot activate an anchor after the boss recovered,
  // the player moved away, left the area, or opened another interface.
  function pressAnchor(){
    if(!visible||!latest||latest.paused)return false;
    const player=latest.P;
    if(!secretAnchorPrompt(state,player))return false;
    const event=interactSecretAnchor(state,player);
    if(!event)return false;
    dispatch(event);refreshObjects();return true;
  }
  const anchorObjects=anchors.map((a,i)=>({
    x:a.x,z:a.z,n:'Strike the resonant stone',t:'x',id:'resonator-'+i,fn:pressAnchor,
  }));
  function refreshObjects(){
    objects.length=0;
    if(!visible||!latest||latest.paused||!latest.P)return;
    const a=secretAnchorPrompt(state,latest.P);
    if(!a)return;
    const q=anchorObjects.find(o=>Math.hypot(o.x-a.x,o.z-a.z)<.01);
    if(q){const i=anchorObjects.indexOf(q);q.n=secretAnchorStatus(state,i).nextYield===1?'Strike the faded resonator':'Strike the resonant stone';objects.push(q);}
  }

  function update(dt,ctx={}){
    if(!visible||!ctx.P)return;
    latest=ctx;
    const P=ctx.P,paused=!!ctx.paused;
    if(!paused){
      time+=Math.min(.25,Math.max(0,Number.isFinite(dt)?dt:0));
      impactTime=Math.max(0,impactTime-Math.min(.25,Math.max(0,dt||0)));
      landTime=Math.max(0,landTime-Math.min(.25,Math.max(0,dt||0)));
      recoilTime=Math.max(0,recoilTime-Math.min(.25,Math.max(0,dt||0)));
      if(ctx.dead){
        reset({defeated:state.defeated});onRetry();return;
      }
      // Record only a real completed dodge. Pausing/canceling near the
      // boundary or an aborted roll cannot manufacture training data.
      if(ctx.rolling&&!previousRolling){
        rollVector={dx:P.rollDx??0,dz:P.rollDz??0,x:P.x,z:P.z,start:P.rollStart,end:P.rollUntil};
      }
      if(!ctx.rolling&&previousRolling&&rollVector){
        const r=rollVector,displacement=Math.hypot(P.x-r.x,P.z-r.z);
        if(displacement>.25&&Number.isFinite(r.end)&&ctx.clock>=r.end&&state.stage==='combat')
          recordSecretDodge(state,{dx:P.x-r.x,dz:P.z-r.z});
        rollVector=null;
      }
      previousRolling=!!ctx.rolling;
    }
    const triggerNow=!!trigger&&P.z<=trigger.z&&Math.hypot(P.x-center.x,P.z-center.z)<=radius+.5;
    const retreatZ=typeof retreat==='number'?retreat:retreat?.z;
    const retreatNow=ACTIVE_STAGES.has(state.stage)&&state.stage!=='victory'&&
      Number.isFinite(retreatZ)&&P.z>=retreatZ;
    // The actual FSM starts at the pond, tracks the emergence and locks a
    // landing once on launch. Never snap the body near the player here.
    const events=stepSecretBoss(state,paused?0:dt,{
      player:{...P,evading:ctx.evading??false},previousPlayer:previousPlayer??{x:P.x,z:P.z},active:true,trigger:triggerNow,canMove:arena.canBossMove,withdrawalProgress:P.z,
      retreat:retreatNow,paused,
    })||[];
    if(!paused)previousPlayer={x:P.x,z:P.z};
    for(const ev of events)if(dispatch(ev)==='retry')return;
    if(['scenic','victory','defeated'].includes(state.stage)){
      parasites.clear();resetSecretToxin(toxin);
    }else stepSecretToxin(toxin,dt,{paused:paused||state.stage!=='combat',reducedMotion:toxinReduced});
    if(state.stage==='combat')parasites.update(dt,{P,clock:ctx.clock,paused:paused||state.stage!=='combat',
      evading:ctx.evading??false,boss:{x:state.x,z:state.z,radius:SECRET_BOSS_CFG.bodyRadius}});
    if(parasiteKO){parasiteKO=false;if(!retrying){retrying=true;reset({defeated:false});onRetry();retrying=false;}return;}
    // Defeat is committed by the actual successful hit, never by entering
    // or merely observing the arena. Only one callback per encounter.
    if(state.defeated&&!defeatedNotified&&!paused){
      parasites.clear();resetSecretToxin(toxin);defeatedNotified=true;onDefeat();
    }
    refreshObjects();
    paint(paused?0:dt,ctx);
  }

  function onPlayerSwing({P,tier,spec,hasCrowbar}={}){
    if(!visible||!P||latest?.paused)return null;
    if(['omen','fall','combat'].includes(state.stage))engageSecretBoss(state);
    if(state.stage!=='combat')return null;
    const attack={x:P.x,z:P.z,hx:P.hx,hz:P.hz,heavy:tier==='heavy',hasCrowbar:!!hasCrowbar,
      reach:hasCrowbar?(spec?.reachCrowbar??3):(spec?.reachBare??2.15)};
    // The actual drinking body has an interrupt window: aimed strikes can
    // stop the heal even with parasites nearby. Other swings prioritize an
    // actual reachable parasite rather than being wasted on a guarded boss.
    let event=null;
    if(state.mode==='pond-drink')event=strikeSecretBoss(state,attack);
    if(!event||event.type!=='strike'){
      const smallHit=parasites.onPlayerSwing({P,tier,spec,hasCrowbar});
      if(smallHit?.hit)return smallHit;
      if(!event)event=strikeSecretBoss(state,attack);
    }
    if(!event)return null;
    dispatch(event);refreshObjects();
    const hit=event.type==='strike';
    return {hit,blocked:event.type==='block',point:{x:state.x,y:getElev(state.x,state.z)+1.7,z:state.z},
      shake:hit?(spec?.shake??.16):0,hitStop:hit?(spec?.hitStop??.055):0,event};
  }

  function dispose(){
    setVisible(false);parasites.dispose();toxinLayer?.remove();hud.dispose();directionalShadow?.dispose();fx.dispose?.();
    if(creature.group)sc?.remove(creature.group);
    creature.dispose?.();
  }

  setVisible(false);
  return {get state(){return state},get active(){return visible&&ACTIVE_STAGES.has(state.stage)},get parasiteState(){return parasites.state},get toxinState(){return toxinSnapshot()},objects,
    setVisible,reset,update,onPlayerSwing,dispose};
}
