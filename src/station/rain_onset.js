// Continuous precipitation event. A drizzle -> downpour -> storm is one
// event, and even a short dry lull cannot retrigger Drifter's rain warning.
const MAX_AGE=1200, DRY_RESET=6, FIRST_DROPS=2.4, RAMP_END=6.5;
export function rainOnsetState(saved=null,alreadyWet=false){
 if(saved&&typeof saved==='object'&&typeof saved.active==='boolean'){
   return {active:saved.active,age:Math.max(0,Math.min(MAX_AGE,+saved.age||0)),
     dry:Math.max(0,Math.min(DRY_RESET,+saved.dry||0)),normal:!!saved.normal,spoken:!!saved.spoken};
 }
 // Legacy wet saves/forced weather start in an established shower, not onset.
 return {active:alreadyWet,age:alreadyWet?RAMP_END:0,dry:0,normal:false,spoken:alreadyWet};
}
export function stepRainOnset(event,dt,{rain=0,targetRain=0,black=0,targetBlack=0}={}){
 const t=Math.max(0,Math.min(1,dt||0)),wet=targetRain>.01||rain>.028;
 if(!wet){
   event.dry=Math.min(DRY_RESET,event.dry+t);
   if(event.dry>=DRY_RESET){event.active=false;event.age=0;event.normal=false;event.spoken=false;}
   return event;
 }
 event.dry=0;
 if(!event.active){
   event.active=true;event.age=0;
   event.normal=rain<.04&&targetRain>.01&&black<.05&&targetBlack<.05;
   event.spoken=!event.normal;
 }
 if(black>.05||targetBlack>.05){event.normal=false;event.spoken=true;}
 event.age=Math.min(MAX_AGE,event.age+t);
 return event;
}
// The first few actual drops are sparse, then the existing weather easing
// builds naturally; no sudden full-density particle layer at event start.
export function rainOnsetCap(event){
 if(!event.active||!event.normal||event.age>=RAMP_END)return 1;
 const a=event.age;
 if(a<=FIRST_DROPS)return .012+.014*a;
 const x=(a-FIRST_DROPS)/(RAMP_END-FIRST_DROPS),q=x*x*(3-2*x);
 return (.012+.014*FIRST_DROPS)*(1-q)+q;
}
export function canRainOnsetCue(event,{rain=0,black=0,sheltered=false,available=true}={}){
 return !!(event.active&&event.normal&&!event.spoken&&event.age>=.65&&event.age<=RAMP_END&&rain>=.009&&black<.05&&!sheltered&&available);
}
export function takeRainOnsetCue(event,context,play){
 if(!canRainOnsetCue(event,context)||play?.()===false)return false;
 event.spoken=true;
 return true;
}

// The character observes this weather only while standing safely. This is
// an optional visual reaction, not a cutscene: moving interrupts it at once.
export const RAIN_GLANCE_LINE='I need to find shelter, or I might catch a cold.';
export function canRainGlance({speed=0,moveInput=false,blocked=false,roofed=0,rain=0,black=0}={}){
 return !blocked&&!moveInput&&speed<.4&&roofed<.65&&rain>=.009&&black<.05;
}
export function rainGlanceCue(age,spoken,ctx){
 if(!Number.isFinite(age)||age<0||age>=1||!canRainGlance(ctx))return 'cancel';
 // The head-tip reaches its held keyframe at .25 seconds. Don't speak
 // until that pose is visible; canceled gestures never create a late bark.
 return age>=.32&&!spoken?'speak':'pose';
}
