// Reserved animal rations belong to the station, not the player's survival bag.
// Early feeding is an optional human moment; post-city paw/collar care remains separate.
const NAMES=['Bimo','Shu'];
const found=f=>!!(f.chapterOne&&f.bimoOutside&&f.shuMet);
const key=n=>'initialFed'+n;
export function initialMealPending(S,n){
 const f=S.flags;
 return NAMES.includes(n)&&found(f)&&!f.encounter&&!f.cityCall&&!f[key(n)]&&
  !(n==='Bimo'&&S.bimoExp);
}
export function initialMealStatus(S){
 const f=S.flags, eligible=found(f)&&!f.encounter&&!f.cityCall;
 return {eligible,fed:NAMES.filter(n=>!!f[key(n)]).length,pending:NAMES.filter(n=>initialMealPending(S,n))};
}
export function feedInitialMeal(story,name,api){
 if(!initialMealPending(story.S,name))return false;
 // A returned false means the animal is unavailable or has walked away.
 // Do not consume a reserved portion or narrate food that wasn't offered.
 if(api.feedPal?.(name)===false)return false;
 story.flag(key(name));
 api.sfx?.('rustle',.45);
 api.toast?.(name==='Bimo'?'There you go, boy. Easy.':(story.S.flags.shiftFinds||[]).includes('ration')?'Half a cup. No bargaining.':'Here you go, Shu.');
 return true;
}
export function mealReminder(S){
 const f=S.flags;
 if(!found(f))return null;
 if(f.cityCall&&!f.beat_returnMealHint&&NAMES.some(n=>!f['checked'+n]))
  return {key:'returnMealHint',text:'I should check on Bimo and Shu. Neither should go hungry.'};
 if(!f.beat_initialMealHint&&initialMealStatus(S).pending.length)
  return {key:'initialMealHint',text:'Bimo and Shu are still here. I should feed them before I head out.'};
 return null;
}
