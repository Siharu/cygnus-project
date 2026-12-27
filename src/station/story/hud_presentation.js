// Presentation-only state. No game flags, unlocks, saves or input actions here.
// A changing title gets a brief reading window; details remain available at
// any time without movement continuously waking every HUD component.
export function createObjectivePresentation({readingMs=6500,pulseMs=320}={}){
 let content=null,until=-Infinity,pulseUntil=-Infinity,manual=null;
 return {
  update(next,now){
   if(next!==content){content=next;until=now+readingMs;pulseUntil=now+pulseMs;manual=null;}
   return this.state(now);
  },
  toggle(now){manual=!this.state(now).expanded;return this.state(now);},
  state(now){return {expanded:!!content&&(manual??now<until),manual:manual===true,pulse:!!content&&now<pulseUntil};},
 };
}
export function createAutosavePulse({intervalMs=12000,durationMs=940}={}){
 let previous=-Infinity;
 return {durationMs,shouldShow(now){if(now-previous<intervalMs)return false;previous=now;return true;}};
}
export function fieldTipDuration({touch=false,largeText=false}={}){
 return touch?(largeText?12500:9000):(largeText?25000:18000);
}
