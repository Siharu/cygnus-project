import {trustLevel} from './companion_trust.js';

export function fieldSkill(s,name) {
  const bond=s.companions?.[name.toLowerCase()]?.tier || 0;
  const fed=s.flags['care'+name]>=2 ? 1 : 0;
  return Math.min(3,(trustLevel(s.flags.fieldTrips?.[name] ?? s.flags.tripsSurvived)+bond+fed)*.5);
}

export function fieldCue(name,p,threat,skill) {
  if (!threat) return;
  if (name==='Shu') {
    if (threat.dist > (threat.scripted || threat.presenceOnly ? 42 : 20+4*skill)) return;
    return threat.dist<8?'hiss':'freeze';
  }
  if (name==='Bimo' && threat.dist<10+skill*2 &&
      (threat.x-p.x)*p.hx+(threat.z-p.z)*p.hz<0) return 'growl';
}

// Sample only ground Bimo physically reaches. Keep the first find of each kind.
export function sampleTrail(run,dog,enemy,objects,tracks,person) {
  const close=(q,r)=>q && Math.hypot(q.x-dog.x,q.z-dog.z)<r;
  run.covered ||= close(run,7);
  if (enemy) run.danger=true;
  if (close(person,10)) run.human=true;
  if (tracks.some(q=>close(q,5))) run.blood=true;
  if (!run.find) run.find=objects.find(q=>q.t==='c' && close(q,5));
  if (!run.route) run.route=objects.find(q=>!q.hiddenPassage && ['f','d','b'].includes(q.t) && close(q,6));
}

export function scoutReport(r) {
  if (!r) return 'Lost sight of him. I’ll have to try again.';
  const lines=[];
  if (r.danger) lines.push('He went rigid up ahead. Something’s moving there.');
  if (r.human) lines.push('He caught a human scent up the street.');
  if (r.blood) lines.push('He picked up a trail of blood.');
  if (r.find) lines.push('He stopped by '+r.find.n.toLowerCase()+'.');
  if (r.route) lines.push('He led me toward a passage ('+r.route.n+').');
  return lines.join(' ') || (r.covered?'He checked the ground ahead and came back calm.':'He turned back short of the spot.');
}

export function warnSound(audio,cue) {
  if (!audio) return;
  const {ac,out}=audio, t=ac.currentTime, hiss=cue==='hiss';
  const b=ac.createBuffer(1,Math.floor(ac.sampleRate*.68),ac.sampleRate);
  const data=b.getChannelData(0);
  for(let i=0;i<data.length;i++){
    const x=i/ac.sampleRate;
    data[i]=(Math.random()*2-1)*(hiss?1:.7+.3*Math.sin(135*x));
  }
  const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  src.buffer=b; f.type='bandpass'; f.frequency.value=hiss?5200:155; f.Q.value=hiss?1:3;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(hiss ? .14 : 1,t+.09);g.gain.linearRampToValueAtTime(0,t+.68);
  src.connect(f);f.connect(g);g.connect(out);src.start();
}

export function escapeFocus(s,map) {
  const f=s.flags;
  return map===2 && f.chapterOne && !f.escaped && (f.sighted || f.encounter || f.chase);
}

// Only interrupt a close attack. During recovery the dog stays nearby instead
// of treating another defensive command as a request to leave the player.
export function intercept(actors,profiles,p,dog,ready) {
  const a=actors.find(a=>a.mesh.visible && !a.burst && !a.phase &&
    profiles[a.kind].category==='husk' && Math.hypot(p.x-a.x,p.z-a.z)<5 &&
    Math.hypot(dog.x-a.x,dog.z-a.z)<9 && a.atkT>0);
  if(!a) return 'clear';
  if(!ready) return 'recovering';
  a.atkT=0;
  a.cool=Math.max(2,a.cool);
  a.stun=1.2;
  a.vx=a.vz=0;
  a.hx=dog.x-a.x; a.hz=dog.z-a.z;
  return 'distracted';
}

// Both roads leave through the south checkpoint. Visit each bend in order,
// keeping the dog in the same navigation world for the outward and return legs.
export function expeditionLeg(exp,pos,player) {
  const east=exp.area==='city'||exp.area==='overlook';
  const route=[{x:-5,z:13},{x:-5,z:20},east?{x:25,z:20}:{x:-21,z:20},east?{x:32,z:33.5}:{x:-21,z:33.5}];
  exp.leg ??= 0;
  const back=exp.rem<=14;
  if(back && !exp.returning){
    exp.returning=true;
    exp.leg=Math.min(route.length-1,exp.leg-1);
  }
  const target=route[exp.leg] || player;
  const gap=Math.hypot(pos.x-target.x,pos.z-target.z);
  if(gap<1.4 && exp.leg>=0){
    if(back)exp.leg--;
    else if(exp.leg<route.length-1)exp.leg++;
  }
  if(exp.leg<0)return {target:player,sniff:Math.hypot(pos.x-player.x,pos.z-player.z)<1.8};
  return {target:route[exp.leg],sniff:!back && exp.leg===route.length-1 && gap<1.4 && target===route[exp.leg]};
}
