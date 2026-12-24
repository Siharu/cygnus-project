// Ephemeral test controls. Never write overrides or spawn settings to a save.
export const DEV_WEATHER=Object.freeze([
 ['auto','Dynamic'],['clear','Clear'],['cloudy','Cloudy'],['overcast','Overcast'],
 ['mist','Mist'],['drizzle','Drizzle'],['rain','Rain'],['storm','Storm'],['black','Black rain']
].map(([id,label])=>Object.freeze({id,label})));
export const validDevWeather=id=>DEV_WEATHER.some(w=>w.id===id);
export function createDevSession(weather){
 let latched=false,override='auto',fresh=false;
 return {
  get override(){return override;},
  get latched(){return latched;},
  active:settings=>latched||settings?.dev===true,
  enter(settings,started){if(settings?.dev===true&&started)latched=true;return latched;},
  requestFresh(settings){if(settings?.dev!==true)return false;fresh=true;return true;},
  consumeFresh(settings){const yes=fresh&&settings?.dev===true;fresh=false;return yes;},
  setWeather(id,settings,ready){
   if(settings?.dev!==true||!ready||!validDevWeather(id)||!weather?.set)return false;
   latched=true;
   if(!weather.set(id==='auto'?weather.name:id,id!=='auto'))return false;
   override=id;return true;
  },
  clearWeather(){if(override!=='auto')weather?.set?.(weather.name,false);override='auto';}
 };
}
