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
  active:()=>latched,
  // The diagnostic preference belongs to the device, not a save slot.
  // A distinct marker makes the actual sandbox impossible to write/import.
  snapshot:state=>({...state,settings:{...state.settings,dev:false},developerSandbox:latched}),
  enter(settings,started){if(settings?.dev===true&&started)latched=true;return latched;},
  requestFresh(settings){if(settings?.dev!==true)return false;fresh=true;return true;},
  consumeFresh(settings){const yes=fresh&&settings?.dev===true;fresh=false;if(yes)latched=true;return yes;},
  setWeather(id,settings,ready){
   if(settings?.dev!==true||!ready||!validDevWeather(id)||!weather?.set)return false;
   if(!weather.set(id==='auto'?weather.name:id,id!=='auto'))return false;
   if(id!=='auto')latched=true;
   override=id;return true;
  },
  clearWeather(){if(override!=='auto')weather?.set?.(weather.name,false);override='auto';}
 };
}
