// The encounter uses only the two user-supplied recordings. HTML media
// elements stream directly through the existing music bus, never decode the
// full MP3 into a WebAudio buffer. Keep narration/SFX routing independent.
export const SECRET_MUSIC_TRACKS=Object.freeze([
  '/assets/game/audio/boss/throne_of_black_iron.mp3',
  '/assets/game/audio/boss/last_rites_of_a_titan.mp3',
]);
const LEVEL=.5,FADE=.85,RETRY=1.5;
const activeStage=s=>s&&!s.defeated&&['omen','fall','combat','transition'].includes(s.stage);

export function createSecretMusic({ac,output,createAudio=url=>{const el=new Audio();el.preload='none';el.src=url;return el;},document:doc=globalThis.document}={}){
  if(!ac||!output)throw new TypeError('Secret music requires the existing audio context and music bus');
  const tracks=[null,null];
  let selected=-1,target=-1,fade=0,disposed=false,fadeStartedAt=null,lastState=null,lastOptions={};
  const now=()=>Number.isFinite(ac.currentTime)?ac.currentTime:0;
  const level=(t,value,force=false)=>{if(!t||!force&&t.level===value)return;t.level=value;const p=t.gain.gain;if(force)p.cancelScheduledValues?.(now());if(p.setValueAtTime)p.setValueAtTime(value,now());else p.value=value;};
  const elapsedFade=()=>Math.min(FADE,fade+(fadeStartedAt===null?0:Math.max(0,now()-fadeStartedAt)));
  function captureFade(){
    if(fadeStartedAt===null)return;
    fade=elapsedFade();fadeStartedAt=null;
    level(tracks[selected],LEVEL*(1-fade/FADE),true);level(tracks[target],LEVEL*fade/FADE,true);
  }
  function startFade(){
    fadeStartedAt=now();const end=fadeStartedAt+FADE-fade;
    for(const [t,value,final] of [[tracks[selected],LEVEL*(1-fade/FADE),0],[tracks[target],LEVEL*fade/FADE,LEVEL]]){
      level(t,value,true);t.gain.gain.linearRampToValueAtTime?.(final,end);
    }
  }
  function ensure(index){
    if(tracks[index])return tracks[index];
    const element=createAudio(SECRET_MUSIC_TRACKS[index]);
    if(!element.src)element.src=SECRET_MUSIC_TRACKS[index];
    element.preload='none';element.loop=true;element.playsInline=true;
    const source=ac.createMediaElementSource(element),gain=ac.createGain();
    const t={element,source,gain,level:0,wanted:false,pending:false,playing:false,hasPlayed:false,epoch:0,retryAt:0};
    level(t,0,true);source.connect(gain);gain.connect(output);tracks[index]=t;return t;
  }
  function pause(t,{rewind=false}={}){
    if(!t)return;
    if(t.wanted||t.pending||t.playing||!t.element.paused){
      t.epoch++;t.wanted=false;t.pending=false;t.playing=false;t.retryAt=0;
      try{t.element.pause();}catch{}
    }
    if(rewind){try{t.element.currentTime=0;}catch{}level(t,0,true);}
  }
  function play(t){
    t.wanted=true;
    if(t.pending||t.playing&&!t.element.paused||now()<t.retryAt||ac.state&&ac.state!=='running')return;
    const token=++t.epoch;
    t.pending=true;t.playing=false;
    const success=()=>{
      if(token!==t.epoch){if(!t.wanted)try{t.element.pause();}catch{}return;}
      t.pending=false;t.playing=!t.element.paused;if(t.playing)t.hasPlayed=true;
      if(!t.playing)t.retryAt=now()+RETRY;
      // Audio fade starts as soon as media playback actually succeeds, not
      // on the next (possibly very late) render frame.
      else if(lastState&&target!==selected&&tracks[target]===t)update(lastState,lastOptions);
    };
    const failure=()=>{
      if(token!==t.epoch)return;
      t.pending=false;t.playing=false;t.retryAt=now()+RETRY;
    };
    try{const result=t.element.play();if(result&&typeof result.then==='function')result.then(success,failure);else success();}
    catch{failure();}
  }
  function halt(){
    if(selected>=0||target>=0){captureFade();tracks.forEach(t=>{pause(t,{rewind:true});if(t)t.hasPlayed=false;});}selected=target=-1;fade=0;fadeStartedAt=null;
  }
  function stop(){lastState=null;lastOptions={};halt();}
  function update(state,{paused=false,enabled=true}={}){
    if(disposed)return;
    lastState=state;lastOptions={paused,enabled};
    if(!activeStage(state)){halt();return;}
    const wanted=state.phase>=3?1:0;
    if(selected<0){selected=target=wanted;fade=0;}
    // This encounter moves only forward through phases. A reset is a scenic
    // state/stop, not an in-place reverse crossfade to a stale I/II recording.
    if(wanted>target){
      if(!tracks[selected]?.hasPlayed){pause(tracks[selected],{rewind:true});selected=wanted;}
      target=wanted;fade=0;fadeStartedAt=null;
    }
    const running=enabled&&!paused&&!doc?.hidden&&(!ac.state||ac.state==='running');
    if(!running){captureFade();tracks.forEach(t=>pause(t));return;}
    const primary=ensure(selected);play(primary);
    if(target===selected){level(primary,LEVEL);return;}
    const incoming=ensure(target);play(incoming);
    // The AudioParam ramps run on the actual AudioContext clock, independent
    // of render frame rate. Keep the primary audible until the new stream
    // plays; explicit pause captures both paired gains and remaining duration.
    if(!incoming.playing){captureFade();return;}
    if(fadeStartedAt===null)startFade();
    const current=elapsedFade();
    // Minimal fake/legacy AudioParam fallback still uses uncapped audio time.
    if(!primary.gain.gain.linearRampToValueAtTime){
      level(primary,LEVEL*(1-current/FADE));level(incoming,LEVEL*current/FADE);
    }
    if(current>=FADE-1e-8){captureFade();pause(primary,{rewind:true});selected=target;fade=0;fadeStartedAt=null;level(incoming,LEVEL,true);}

  }
  function retry(){
    if(disposed||!lastState)return;
    for(const t of tracks)if(t)t.retryAt=0;
    update(lastState,lastOptions);
  }
  function visibility(){if(lastState&&!disposed)update(lastState,lastOptions);}
  doc?.addEventListener?.('visibilitychange',visibility);
  function dispose(){
    if(disposed)return;stop();disposed=true;doc?.removeEventListener?.('visibilitychange',visibility);
    for(const t of tracks)if(t){
      try{t.source.disconnect();}catch{}try{t.gain.disconnect();}catch{}
      try{t.element.removeAttribute?.('src');t.element.load?.();}catch{}
    }
  }
  function inspect(){const current=elapsedFade();return {selected,target,fade:current,disposed,tracks:tracks.map((t,index)=>t?{url:t.element.src,offset:t.element.currentTime,level:target!==selected&&fadeStartedAt!==null?(index===selected?LEVEL*(1-current/FADE):index===target?LEVEL*current/FADE:t.level):t.level,playing:t.playing,pending:t.pending,wanted:t.wanted,paused:t.element.paused}:null)};}
  return {update,retry,stop,dispose,inspect};
}
