// Accurate boot phases. Count settled field image requests (including fallback),
// never pretend request count is bytes or an ETA. Throttle UI/live-region updates.
export function createBootProgress(element,total,now=()=>performance.now()){
 const max=Number.isSafeInteger(total)&&total>=0?total:0;let settled=0,last=-Infinity,shown=-1,active=true;
 const write=message=>{if(element)element.textContent=message;};
 const update=force=>{const t=now();if(force||(settled-shown>=10&&t-last>=120)||t-last>=400){write(`Acquiring signal · Field assets ${settled}/${max}`);shown=settled;last=t;}};
 update(true);
 return {settled(){if(!active)return;settled=Math.min(max,settled+1);update(settled===max);},phase(name){active=false;write(`Acquiring signal · ${name}`);},inspect(){return {settled,total:max,active};}};
}
