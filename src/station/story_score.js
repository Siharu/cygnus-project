// Chapter 1's sparse, non-diegetic score. Original four-note motif: D–F–E–B-flat.
// It belongs to the narrative, not a location loop or proof of a lore connection.
export const MOTIF = Object.freeze([62,65,64,58]);
const n=(at,note,dur,level,kind='felt')=>({at,note,dur,level,kind});
const phrase=(at,octave,spacing,level)=>MOTIF.map((note,i)=>n(at+[0,.85,1.80,3.12][i]*spacing,note+octave,[1.9,1.8,2.1,3.6][i]*spacing,level*(i===3?.83:1)));
export const SCORE_CUES = Object.freeze({
  // The skyline is a discovery, not an attack; let the natural sound remain audible.
  overlook: [n(0,38,9.5,.025,'pad'),n(.3,45,8.7,.013,'pad'),
    ...phrase(1.25,0,1,.035),n(6.5,57,2.9,.012,'felt')],
  // The same phrase becomes closer, thinner and unresolved around the stranger.
  stranger: [n(0,38,5.9,.019,'pad'),n(.4,49,5.2,.010,'pad'),
    ...phrase(.6,-12,.72,.028)],
  // A quiet reprise as the Drifter leaves the headset on the empty chair.
  emptyChair: [n(0,38,10.2,.023,'pad'),n(.35,44,9.3,.012,'pad'),
    ...phrase(1.15,0,1.24,.030),n(7.1,57,2.5,.012,'felt')]
});
export const midiHz = midi => 440*Math.pow(2,(midi-69)/12);
const pulseNotes=[38,38,39,38,33,38,39,37];
export const PULSE_SECS=.74;

// Only the score bus is touched. Existing ambient/radio/effects volumes and their
// weather-dependent mixing remain unchanged. All generated notes are finite.
export function createStoryScore({ac,output}) {
  let pursuing=false,nextPulse=0,pulse=0;
  const active=new Set();
  const ready=()=>ac?.state==='running'&&!!output;

  function release(v,now,seconds=.22) {
    if(v.released)return;
    v.released=true;
    try {
      const p=v.g.gain;
      // If a delayed note has not started, silence it before its scheduled onset.
      if(now<v.start){p.cancelScheduledValues(now);p.setValueAtTime(.0001,now);}
      else if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(now);
      else {const level=Math.max(.0001,p.value);p.cancelScheduledValues(now);p.setValueAtTime(level,now);}
      p.exponentialRampToValueAtTime(.0001,now+seconds);
      v.o.stop(now+seconds+.02);
    }catch(_){}
  }
  function releaseGroup(group,now=ac?.currentTime??0) {
    for(const v of active)if(!group||v.group===group)release(v,now);
  }
  function voice(spec,group,base) {
    if(!ready())return;
    const at=base+spec.at,end=at+spec.dur;
    const attack=spec.kind==='pad'?Math.min(1.05,spec.dur*.22):spec.kind==='pulse'? .08:.055;
    const hold=spec.kind==='pad'?.78:spec.kind==='pulse'?.55:.36;
    // A mellow fundamental, with a very quiet overtone and slightly differing tuning.
    for(const [ratio,type,mul,detune] of [[1,spec.kind==='felt'?'triangle':'sine',1,0],[2,'sine',spec.kind==='pad'?.12:.18,4]]) {
      const o=ac.createOscillator(),g=ac.createGain(),filter=ac.createBiquadFilter(),level=spec.level*mul;
      o.type=type;o.frequency.value=midiHz(spec.note)*ratio*Math.pow(2,detune/1200);
      filter.type='lowpass';filter.frequency.value=spec.kind==='pulse'?260:spec.kind==='pad'?520:920;
      g.gain.setValueAtTime(.0001,at);
      g.gain.linearRampToValueAtTime(level,at+attack);
      g.gain.exponentialRampToValueAtTime(Math.max(.00011,level*hold),at+Math.max(attack+.01,spec.dur*.56));
      g.gain.exponentialRampToValueAtTime(.0001,end);
      o.connect(filter);filter.connect(g);g.connect(output);
      const v={o,g,filter,start:at,group,released:false};active.add(v);
      o.onended=()=>{active.delete(v);o.disconnect();filter.disconnect();g.disconnect();};
      o.start(at);o.stop(end+.02);
    }
  }
  function cue(name) {
    const notes=SCORE_CUES[name];
    if(!notes||!ready()||pursuing)return false;
    const now=ac.currentTime;
    releaseGroup('phrase',now);
    try{for(const spec of notes)voice(spec,'phrase',now+.02);return true;}catch(_){releaseGroup('phrase',now);return false;}
  }
  function update(activePursuit,enabled=true) {
    const on=!!activePursuit&&enabled&&ready(),now=ac?.currentTime??0;
    if(!on) {
      if(pursuing)releaseGroup('pursuit',now);
      pursuing=false;
      if(!enabled)releaseGroup('phrase',now);
      return;
    }
    if(!pursuing){pursuing=true;pulse=0;nextPulse=now+.025;releaseGroup('phrase',now);}
    // A hidden tab or stalled frame must not schedule a backlog of loud notes.
    if(nextPulse<now-.12)nextPulse=now+.025;
    try {
      while(nextPulse<=now+.12) {
        const i=pulse++%pulseNotes.length;
        voice(n(0,pulseNotes[i],.52,i%4===0?.047:.032,'pulse'),'pursuit',nextPulse);
        if(i===3||i===7)voice(n(.1,52,.43,.009,'felt'),'pursuit',nextPulse);
        nextPulse+=PULSE_SECS;
      }
    }catch(_){releaseGroup('pursuit',now);pursuing=false;}
  }
  return {cue,update,stop(){releaseGroup();pursuing=false;},get pursuing(){return pursuing;}};
}
