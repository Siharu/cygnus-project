import { createPhysicalAudio } from './physical_audio.js';
import { SECRET_EFFECT_CUES, SECRET_MUSIC_CUES } from './secret_audio.js';
// Procedural sound effects: one-shot calls (SFX table), footsteps by surface, breath, drips.
// Split out of main.js (Wave 3). Pure Web Audio; nothing here knows about the map or the player.
//   const S = createSfx({ ctx: () => AC, out: () => bus, amb: () => ambBus, live: () => playing, quiet: () => !muted });
//   S.sfx('scream', .8); S.footstep(run, sneak, { surface: 'wood', indoor: true, wet: false });

// each surface: [band centre Hz, Q, length s, level, body] — body adds a low resonant thump (floorboards, hollow stairs)
export const STEP={wood:[640,1.4,.06,1,190],board:[760,1.2,.055,.9,240],concrete:[820,1.7,.04,.85,0],metal:[1250,3.2,.05,.7,0],
 asphalt:[1750,.85,.06,1,0],paving:[1450,1.5,.045,.95,0],earth:[1850,.68,.11,.75,0],sand:[2750,.56,.14,.62,0],grass:[2600,.6,.08,.7,0],gravel:[3000,.55,.09,.95,0],rock:[1300,1.1,.05,.9,0],wet:[1500,.9,.075,1,0]};
export const ROOM_FLOOR={cottage:'wood',rain_cabin:'wood',booth:'board',wtch:'board',shed:'board',depot:'concrete',wtower:'metal',ruin:'concrete',army_command:'concrete',army_mess:'wood',army_stores:'board',village_hall:'wood',village_gardener:'wood',village_east_house:'wood'};

// The receiver repeats the cottage rhythm, thinned by its small speaker.
const knocks=(at,base)=>[[at,.12,base,base*.64],[at,.042,860],
  [at+.23,.15,base*.92,base*.58],[at+.23,.046,780]];
export const SFX={
 cottageKnock:knocks(0,178),
 receiverKnock:[[0,.1,1750],...knocks(.18,310),...knocks(1.12,310)],
 static:[[0,.13,1600],[.16,.045,3100],[.24,.21,2200]], // Ghuul radio interference
 croak:[[0,.07,210,150],[.11,.09,230,140]],splash:[[0,.28,1300]],flutter:[[0,.05,2600],[.08,.05,2300],[.16,.05,2800],[.25,.05,2400]],rustle:[[0,.12,3400],[.1,.14,2900]],page:[[0,.06,1650],[.04,.08,2250]],swing:[[0,.09,620],[.03,.11,340]],pry:[[0,.08,420,180],[.09,.12,1150],[.15,.16,320,120]],impact:[[0,.07,260,95],[.02,.12,1480]],click:[[0,.025,3300],[.11,.025,2900],[.19,.025,3100],[.42,.03,2700]],swell:[[0,1.5,70,118],[.25,1.3,460]],scream:[[0,1.6,210,95],[.05,1.5,640],[.12,1.4,330,150],[.3,1.2,1150],[.5,1,880,240]]};

// Quiet, diegetic chapter detail cues. Each physical action has distinct parts
// and a short decay. They are intentionally separate from scary music.
const band=(at,len,hz,q,level,attack=.008)=>({at,len,hz,q,level,attack});
const ring=(at,len,hz,to,level,shape='sine',attack=.01)=>({at,len,hz,to,level,shape,attack});
export const DETAIL_SFX={
 // From around a corner: latch, dragging hinge, heavy steel panel, muted
 // cabinet resonance and two progressively darker reflections.
 distantDoor:[
  band(0,.055,1260,1.8,.022),band(.035,.13,725,2.2,.019),
  ring(.18,.30,105,67,.039,'sine',.009),band(.18,.22,365,.95,.031,.007),
  ring(.193,.28,397,362,.012,'triangle',.011),band(.203,.075,1010,2.7,.014),
  band(.29,.19,495,1.3,.009,.016),band(.44,.15,310,1.1,.0045,.019)
 ],
 // Coat material shifts; a very small hardware tick. No electronic alarm,
 // musical note or unexplained effect announces what the figure is.
 strangerDetail:[
  band(0,.15,825,.9,.018,.024),band(.095,.085,1550,3.0,.009,.009),
  ring(.17,.07,244,228,.005,'triangle',.007),band(.26,.10,580,1.2,.008,.019)
 ],
 // A tired electromechanical relay closes: toggle, contact bounce and the
 // cabinet answering briefly. No permanent machine hum is added.
 relayCheck:[
  band(0,.033,1740,1.6,.024,.006),band(.041,.026,1220,2.2,.010,.004),
  ring(.055,.12,238,219,.010,'triangle',.009),band(.055,.13,485,1.3,.013,.011),
  band(.19,.03,1420,2.0,.013,.006),ring(.196,.15,132,120,.007,'sine',.012)
 ],
 // Two intermittent friction arcs, folded edge and a last finger tap.
 paperInspect:[
  band(0,.115,1950,.9,.016,.025),band(.085,.17,2920,1.2,.018,.028),
  band(.205,.13,1430,1.0,.012,.018),band(.325,.042,900,1.7,.010,.007)
 ]
};

// Nonverbal human sounds (NOT spoken dialogue, recordings or voice acting).
// They're heard only on actual hostile wind-up, never an identity hint during
// a neutral contact, even if a deceptive caller's sprite is visible.
export const DIEGETIC_SOURCE_CUES={
 strayedGruff:[
  band(0,.15,520,1.3,.034,.021),band(.019,.22,1100,1.8,.018,.028),
  ring(.035,.18,112,81,.025,'triangle',.025),
  band(.19,.11,740,1.1,.013,.018)
 ],
 strayedBreath:[
  band(0,.24,950,.95,.028,.075),band(.04,.20,1700,.75,.016,.06),
  ring(.12,.13,138,105,.010,'sine',.036)
 ],
 strayedCloth:[
  band(0,.15,860,.9,.020,.021),band(.065,.15,2100,1.25,.026,.023),
  band(.14,.09,630,.80,.012,.023)
 ],
 // Distant human footfall has a reflected, lower-frequency body. It is
 // deliberately different from the player's (near, surface-specific) step.
 distantFootstep:[
  ring(0,.125,140,82,.025,'sine',.009),band(0,.067,580,1.2,.036,.008),
  band(.019,.086,1350,1.4,.021,.013),band(.098,.16,380,1.0,.009,.016),
  band(.146,.20,740,1.25,.005,.024)
 ],
};

export const hostileWindupCue=kind=>{
 switch(kind){
  case 'infected_think':case 'infected_build':return 'strayedGruff';
  case 'infected_see':return 'strayedBreath';
  case 'infected_trick':return 'strayedCloth';
  // Talk never attacks; Glitch's existing static cue remains physical.
  case 'infected_talk':return null;
  default:return undefined;
 }
};

// Dedicated physical sources (not generic wildlife rustle or enemy clicks).
const PHYSICAL_FALLBACK={
 rustyDoor:[band(0,.045,1300,2,.024),ring(.035,.24,365,220,.027,'triangle',.012),band(.07,.26,940,2.3,.036,.04),ring(.20,.27,137,75,.044,'sine',.015),band(.23,.13,540,1.3,.028,.012),band(.33,.055,1750,2.4,.013)],
 radioClick:[band(0,.035,2500,2.2,.036,.003),ring(.004,.065,590,430,.014,'triangle',.003),band(.043,.03,1500,1.5,.019,.003)],
 clothing:[band(0,.15,960,1.1,.019,.027),band(.07,.11,2400,1.0,.023,.02),band(.16,.11,670,1.2,.016,.02),band(.23,.048,2200,2.1,.009,.008)],
 wetFootstep:[band(0,.085,690,.75,.024,.009),band(.009,.12,2100,.6,.036,.014),band(.064,.07,3600,.85,.014,.01)],
};
const SAMPLE_EVENT={distantDoor:'distant_metal',strangerDetail:'clothing',relayCheck:'radio_click',paperInspect:'paper',page:'paper',rustyDoor:'rusty_door',radioClick:'radio_click',clothing:'clothing'};

// which floor is under the Drifter: s = { room (-1 outside, 9 = a hub building), building, map, zone: [soil, asphalt, paving] weights, cityZ }
export function pickSurface(s){
 if(s.room>=0)return s.room==9?ROOM_FLOOR[s.building]||'concrete':'concrete';      // relay rooms are poured concrete
 if(s.map==0){const w=s.zone||[0,0,0];return w[1]>.25?'asphalt':w[2]>.25?'paving':w[0]>.25?'earth':'grass'}
 if(s.map==1||s.map==4)return'earth';
 if(s.map==2)return s.cityZ!=null&&s.cityZ<-230?'earth':'asphalt';  // the overgrown trail down from the cliff, then streets
 if(s.map==3)return'rock';
 if(s.map==5)return'wet';
 if(s.map==6)return'earth';
 return'asphalt'}

let NB=null;
const noise=AC=>{if(!NB||NB.sampleRate!==AC.sampleRate){NB=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}return NB};

// Tunable combat feel SFX levels (crowbar iron weight vs bare-hand thump)
export const COMBAT_SFX_CFG = {
  swingJitter: 0.08,
  hitJitter: 0.06,
  crowbarSwingGain: 0.11,
  bareSwingGain: 0.055,
  crowbarThudGain: 0.19,
  crowbarCrunchGain: 0.15,
  crowbarRingGain: 0.085,
  bareHitGain: 0.12,
};

export function createSfx({ctx,out,amb,radio=out,music=out,live,quiet,physical=createPhysicalAudio()}){
// Only private encounter voices are tracked/cancelled. Never stop wildlife,
// weather, player interaction or other score sources when the encounter exits.
const secretVoices=new Set();
function stopSecret(){
 const AC=ctx(),now=AC?.currentTime??0;
 for(const v of secretVoices){
  secretVoices.delete(v);
  try {
   const gain=v.g.gain;
   if(now<v.start){gain.cancelScheduledValues(now);gain.setValueAtTime(0,now);v.source.stop(now);}
   else {
    if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
    else {const level=Math.max(0,gain.value);gain.cancelScheduledValues(now);gain.setValueAtTime(level,now);}
    gain.linearRampToValueAtTime(0,now+.025);v.source.stop(now+.035);
   }
  }catch(_){try{v.source.stop(now);}catch(_){}v.cleanup();}
 }
}
// A detail layer is short and bounded. Noise is off-centred so successive
// inspections do not replay the identical piece of the shared noise buffer.
// All parts use the Effects destination and leave ambience/settings untouched.
function detailSfx(AC,layers,v,dst=out(),pan=0,secret=false){if(!dst||!Number.isFinite(v))return;
 const gainScale=Math.max(0,Math.min(1,v)),sfxBuf=noise(AC),now=AC.currentTime;
 for(const layer of layers){
  const {at,len,hz,q,to,level,shape,attack}=layer;
  const t=now+at,end=t+len,g=AC.createGain(),fl=AC.createBiquadFilter();
  const j=.97+Math.random()*.06,peak=level*gainScale,floor=.00008;
  g.gain.setValueAtTime(floor,t);
  g.gain.linearRampToValueAtTime(Math.max(floor,peak),t+attack);
  g.gain.exponentialRampToValueAtTime(floor,end);
  let source;
  if(shape){
   source=AC.createOscillator();source.type=shape;
   source.frequency.setValueAtTime(hz*j,t);
   source.frequency.exponentialRampToValueAtTime(to*j,end);
   fl.type='lowpass';fl.frequency.value=850;
  }else{
   source=AC.createBufferSource();source.buffer=sfxBuf;
   fl.type='bandpass';fl.frequency.value=hz*j;fl.Q.value=q;
  }
  source.connect(fl);fl.connect(g);
  // Each finite source owns and releases its panner; the Effects slider still
  // controls all channels. Older browsers and test graphs have a safe mono path.
  let p=null;
  if(Number.isFinite(pan)&&Math.abs(pan)>.001&&AC.createStereoPanner){
   p=AC.createStereoPanner();p.pan.value=Math.max(-.8,Math.min(.8,pan));g.connect(p);p.connect(dst);
  }else g.connect(dst);
  let cleaned=false;const voice={source,g,start:t,cleanup:()=>{
   if(cleaned)return;cleaned=true;secretVoices.delete(voice);source.disconnect();fl.disconnect();g.disconnect();p?.disconnect();
  }};source.onended=voice.cleanup;
  try{if(shape)source.start(t);else source.start(t,Math.random()*Math.max(0,1-len-.02));
   source.stop(end+.012);if(secret)secretVoices.add(voice);
  }catch(e){voice.cleanup();throw e;}
 }
}
function sfx(kind,v,opts={}){const AC=ctx();if(!AC||!live()||v<=.02)return;try{
 if(Object.hasOwn(SECRET_MUSIC_CUES,kind)){detailSfx(AC,SECRET_MUSIC_CUES[kind],v,music(),0,true);return;}
 if(Object.hasOwn(SECRET_EFFECT_CUES,kind)){detailSfx(AC,SECRET_EFFECT_CUES[kind],v,out(),0,true);return;}
 const dst=kind==='radioClick'?radio():out();
 const sample=SAMPLE_EVENT[kind];
 if(sample&&physical.play(AC,dst,sample,v,{lp:kind==='distantDoor'?850:undefined,pitch:kind==='page'?1.09:1}))return;
 if(kind==='page'){detailSfx(AC,DETAIL_SFX.paperInspect,v*.82,dst);return;}
 if(Object.hasOwn(PHYSICAL_FALLBACK,kind)){detailSfx(AC,PHYSICAL_FALLBACK[kind],v,dst);return;}
 if(Object.hasOwn(DETAIL_SFX,kind)){detailSfx(AC,DETAIL_SFX[kind],v,dst,opts.pan);return;}
 if(Object.hasOwn(DIEGETIC_SOURCE_CUES,kind)){detailSfx(AC,DIEGETIC_SOURCE_CUES[kind],v,dst,opts.pan);return;}
 const sfxBuf=noise(AC);
 for(const[at,len,f,f1]of SFX[kind]){const t=AC.currentTime+at,g=AC.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*(f1?.05:.07),t+.012);g.gain.exponentialRampToValueAtTime(.0005,t+len);
  const fl=AC.createBiquadFilter();let s;if(f1){s=AC.createOscillator();s.type='square';s.frequency.setValueAtTime(f,t);s.frequency.linearRampToValueAtTime(f1,t+len);fl.type='lowpass';fl.frequency.value=900}
  else{s=AC.createBufferSource();s.buffer=sfxBuf;fl.type='bandpass';fl.frequency.value=f;fl.Q.value=.9}
  s.connect(fl);fl.connect(g);g.connect(out());s.start(t);s.stop(t+len+.02)}}catch(e){/* audio is optional */}}
function dripSfx(o){const AC=ctx();if(!AC||!quiet())return;try{const t=AC.currentTime,osc=AC.createOscillator(),g=AC.createGain(),f=(o&&Number.isFinite(o.pitch)?o.pitch:900+Math.random()*700),lv=o&&Number.isFinite(o.gain)?o.gain:.012;osc.type='sine';
 osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f*1.9,t+.05);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(lv,t+.004);g.gain.exponentialRampToValueAtTime(.0002,t+.16);
 let dst=amb();if(o&&Number.isFinite(o.pan)&&AC.createStereoPanner){const p=AC.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,o.pan));p.connect(dst);dst=p}
 osc.connect(g);g.connect(dst);osc.start(t);osc.stop(t+.18)}catch(e){}}
function footstep(run,sneak,o){const AC=ctx();if(!AC||!live())return;try{
 const sfxBuf=noise(AC);
 const sf=o.surface,[f,q,len,lv,body]=STEP[sf]||STEP.concrete,amp=(run?.048:sneak?.014:.03)*lv,dst=out();
 const t=AC.currentTime,s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();
 s.buffer=sfxBuf;fl.type='bandpass';fl.frequency.value=f*(.9+Math.random()*.2);fl.Q.value=q;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+.008);g.gain.exponentialRampToValueAtTime(.0004,t+len);
 s.connect(fl);fl.connect(g);g.connect(dst);s.start(t,Math.random()*.5);s.stop(t+len+.02);
 if(body){const o=AC.createOscillator(),og=AC.createGain();o.type='sine';o.frequency.setValueAtTime(body*(.92+Math.random()*.16),t);o.frequency.exponentialRampToValueAtTime(body*.62,t+.09);
  og.gain.setValueAtTime(.0001,t);og.gain.linearRampToValueAtTime(amp*(run?1.1:.8),t+.006);og.gain.exponentialRampToValueAtTime(.0003,t+.11);o.connect(og);og.connect(dst);o.start(t);o.stop(t+.13);
  if(!sneak&&Math.random()<.1){const c=AC.createOscillator(),cf=AC.createBiquadFilter(),cg=AC.createGain(),c0=t+.05;c.type='sawtooth';c.frequency.setValueAtTime(330+Math.random()*80,c0);c.frequency.linearRampToValueAtTime(250,c0+.22);  // an old board gives
   cf.type='bandpass';cf.frequency.value=900;cf.Q.value=6;cg.gain.setValueAtTime(.0001,c0);cg.gain.linearRampToValueAtTime(amp*.22,c0+.04);cg.gain.exponentialRampToValueAtTime(.0003,c0+.24);c.connect(cf);cf.connect(cg);cg.connect(dst);c.start(c0);c.stop(c0+.26)}}
 if(sf==='earth'||sf==='sand'){
  // Loose fines disperse in a short, quiet brush rather than ringing on contact.
  const s2=AC.createBufferSource(),f2=AC.createBiquadFilter(),g2=AC.createGain(),t2=t+.027+Math.random()*.017,dur=sf==='sand'?.115:.083;
  s2.buffer=sfxBuf;f2.type='bandpass';f2.frequency.value=sf==='sand'?3200:1350;f2.Q.value=.55;
  g2.gain.setValueAtTime(.0001,t2);g2.gain.linearRampToValueAtTime(amp*(sf==='sand'?.38:.30),t2+.015);g2.gain.exponentialRampToValueAtTime(.0004,t2+dur);
  s2.connect(f2);f2.connect(g2);g2.connect(dst);s2.start(t2,Math.random()*.5);s2.stop(t2+dur+.015);
 }
 if(sf=='gravel'){const s2=AC.createBufferSource(),f2=AC.createBiquadFilter(),g2=AC.createGain(),t2=t+.03+Math.random()*.02;   // a second scatter of stones
  s2.buffer=sfxBuf;f2.type='bandpass';f2.frequency.value=3600;f2.Q.value=.8;g2.gain.setValueAtTime(.0001,t2);g2.gain.linearRampToValueAtTime(amp*.6,t2+.006);g2.gain.exponentialRampToValueAtTime(.0004,t2+.06);
  s2.connect(f2);f2.connect(g2);g2.connect(dst);s2.start(t2,Math.random()*.5);s2.stop(t2+.08)}
 if(o.indoor&&!body){const s3=AC.createBufferSource(),f3=AC.createBiquadFilter(),g3=AC.createGain(),t3=t+.07;   // hard rooms answer back
  s3.buffer=sfxBuf;f3.type='bandpass';f3.frequency.value=f*.8;f3.Q.value=q;g3.gain.setValueAtTime(.0001,t3);g3.gain.linearRampToValueAtTime(amp*.28,t3+.01);g3.gain.exponentialRampToValueAtTime(.0003,t3+len*1.6);
  s3.connect(f3);f3.connect(g3);g3.connect(dst);s3.start(t3,Math.random()*.5);s3.stop(t3+len*1.6+.02)}
 // Preserve the actual ground contact; replace only the wet surface layer.
 // Sneak remains much quieter, while standing in wet grass/soil still sounds wet.
 if(!o.indoor&&(o.wet||sf==='wet')){
  const wetV=(sneak?.18:run?.82:.52)*(sf==='grass'?.72:1);
  if(!physical.play(AC,dst,'wet_footstep',wetV,{pitch:run?1.12:sneak?.9:1,lp:sf==='earth'||sf==='sand'?2500:undefined}))
    detailSfx(AC,PHYSICAL_FALLBACK.wetFootstep,wetV,dst);
 }
}catch(e){/* optional */}}
// soft exhausted breath at zero vitals (never intrusive)
function breathSfx(){const AC=ctx();if(!AC||!live())return;try{
 const sfxBuf=noise(AC);
 const t=AC.currentTime,s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();
 s.buffer=sfxBuf;fl.type='bandpass';fl.frequency.value=620;fl.Q.value=1.8;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.018,t+.18);g.gain.exponentialRampToValueAtTime(.0004,t+.72);
 s.connect(fl);fl.connect(g);g.connect(out());s.start(t,Math.random()*.4);s.stop(t+.78);
}catch(e){/* optional */}}

// Layered melee swing whoosh (heavier iron air-cut for crowbar, lighter snap for bare hand)
function swingSfx(hasCrowbar){const AC=ctx();if(!AC||!live())return;try{
 const sfxBuf=noise(AC),t=AC.currentTime,dst=out();
 const j=1+(Math.random()*2-1)*COMBAT_SFX_CFG.swingJitter;
 const len=hasCrowbar?.19:.13;
 const s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();
 s.buffer=sfxBuf;fl.type='bandpass';fl.Q.value=hasCrowbar?1.35:1.1;
 fl.frequency.setValueAtTime((hasCrowbar?960:1280)*j,t);
 fl.frequency.exponentialRampToValueAtTime((hasCrowbar?240:440)*j,t+len);
 const lv=hasCrowbar?COMBAT_SFX_CFG.crowbarSwingGain:COMBAT_SFX_CFG.bareSwingGain;
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(lv,t+.032);g.gain.exponentialRampToValueAtTime(.0004,t+len);
 s.connect(fl);fl.connect(g);g.connect(dst);s.start(t,Math.random()*.4);s.stop(t+len+.03);
 if(hasCrowbar){
  const o=AC.createOscillator(),og=AC.createGain();o.type='triangle';
  o.frequency.setValueAtTime(195*j,t);o.frequency.exponentialRampToValueAtTime(78*j,t+.14);
  og.gain.setValueAtTime(.0001,t);og.gain.linearRampToValueAtTime(lv*.55,t+.022);og.gain.exponentialRampToValueAtTime(.0004,t+.15);
  o.connect(og);og.connect(dst);o.start(t);o.stop(t+.17);
 }
}catch(e){/* optional */}}

// Weighty layered melee hit: sub-bass body punch + mid crunch + metallic crowbar ring
function hitSfx(hasCrowbar,heavy=false){const AC=ctx();if(!AC||!live())return;try{
 const sfxBuf=noise(AC),t=AC.currentTime,dst=out();
 const j=1+(Math.random()*2-1)*COMBAT_SFX_CFG.hitJitter;
 const boost=heavy?1.25:1.0;
 // 1. Low body thud
 const sub=AC.createOscillator(),subG=AC.createGain();sub.type='sine';
 sub.frequency.setValueAtTime((hasCrowbar?155:118)*j,t);
 sub.frequency.exponentialRampToValueAtTime((hasCrowbar?40:46)*j,t+(hasCrowbar?.125:.09));
 const subLv=(hasCrowbar?COMBAT_SFX_CFG.crowbarThudGain:COMBAT_SFX_CFG.bareHitGain)*boost;
 subG.gain.setValueAtTime(.0001,t);subG.gain.linearRampToValueAtTime(subLv,t+.006);subG.gain.exponentialRampToValueAtTime(.0004,t+(hasCrowbar?.14:.1));
 sub.connect(subG);subG.connect(dst);sub.start(t);sub.stop(t+.16);
 // 2. Mid impact crunch / slap
 const n=AC.createBufferSource(),nf=AC.createBiquadFilter(),ng=AC.createGain();
 n.buffer=sfxBuf;nf.type='bandpass';nf.frequency.setValueAtTime((hasCrowbar?820:540)*j,t);nf.Q.value=hasCrowbar?1.15:.9;
 const nLv=(hasCrowbar?COMBAT_SFX_CFG.crowbarCrunchGain:COMBAT_SFX_CFG.bareHitGain*.75)*boost;
 ng.gain.setValueAtTime(.0001,t);ng.gain.linearRampToValueAtTime(nLv,t+.005);ng.gain.exponentialRampToValueAtTime(.0004,t+(hasCrowbar?.105:.075));
 n.connect(nf);nf.connect(ng);ng.connect(dst);n.start(t,Math.random()*.4);n.stop(t+.13);
 // 3. Iron crowbar metallic ring (two slightly detuned partials)
 if(hasCrowbar){
  for(const [f0,f1,dur,mul] of [[1160,1040,heavy?.22:.16,1],[1730,1580,heavy?.18:.12,.62]]){
   const m=AC.createOscillator(),mf=AC.createBiquadFilter(),mg=AC.createGain();
   m.type='triangle';m.frequency.setValueAtTime(f0*j,t+.004);m.frequency.exponentialRampToValueAtTime(f1*j,t+dur);
   mf.type='bandpass';mf.frequency.value=f0*j;mf.Q.value=4.5;
   mg.gain.setValueAtTime(.0001,t);mg.gain.linearRampToValueAtTime(COMBAT_SFX_CFG.crowbarRingGain*mul*boost,t+.008);mg.gain.exponentialRampToValueAtTime(.0003,t+dur);
   m.connect(mf);mf.connect(mg);mg.connect(dst);m.start(t+.004);m.stop(t+dur+.02);
  }
 }
}catch(e){/* optional */}}

sfx.stopSecret=stopSecret;
return{sfx,footstep,breathSfx,dripSfx,swingSfx,hitSfx,prepare:()=>physical.prepare(ctx())}}
