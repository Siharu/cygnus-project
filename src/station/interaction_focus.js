// One focus for the nearby world. Keep reach and story eligibility unchanged;
// only resolve ambiguous contacts more intentionally. Explicit cycling stays
// locked while the Drifter stands still, never across doors or map changes.
const RANGE=3, HYSTERESIS=.18, RELEASE_DISTANCE=.85;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const empty=()=>({target:null,count:0,index:0,distance:Infinity,manual:false});
// A named, already displayed room objective may win automatic focus from
// the ordinary eligible candidates. An exact scene match prevents a similarly
// named object in a different building, or an exterior waypoint, becoming a hint.
export function roomObjectiveProp(target,objects,{map,room,building}={}){
 if(!target?.prop||target.map!==map||target.room!==room||target.building!==building)return null;
 return objects.find(q=>q?.n===target.prop)||null;
}
export function createInteractionFocus(){
 let context=null,current=null,manual=null,manualAt=null,entries=[],last=empty(),position={x:0,z:0};
 function result(entry){
  current=entry?.q??null;
  last=entry?{target:entry.q,count:entries.length,index:entries.indexOf(entry)+1,distance:entry.d,manual:manual===entry.q}:empty();
  return last;
 }
 function clear(){context=null;current=manual=manualAt=null;entries=[];last=empty();return last;}
 function update(objects,player,{scene='',eligible=()=>true,range=RANGE,preferred=null}={}){
  if(scene!==context){clear();context=scene;}
  position={x:player.x,z:player.z};
  if(manualAt&&dist(position,manualAt)>RELEASE_DISTANCE){manual=manualAt=null;}
  const hx=player.hx??0,hz=player.hz??0,len=Math.hypot(hx,hz)||1;
  entries=[];
  for(let i=0;i<objects.length;i++){
   const q=objects[i];if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.z)||!eligible(q))continue;
   const d=dist(q,player);if(!(d<range))continue;
   const facing=d>.14?((q.x-player.x)*hx+(q.z-player.z)*hz)/(d*len):0;
   // At most ~0.2m advantage: a much closer item still wins even behind us.
   const score=d-.22*facing*Math.min(1,d/.7);
   entries.push({q,d,score,i});
  }
  if(!entries.length){manual=manualAt=null;return result(null);}
  entries.sort((a,b)=>a.score-b.score||a.d-b.d||a.i-b.i);
  if(manual){const pinned=entries.find(e=>e.q===manual);if(pinned)return result(pinned);manual=manualAt=null;}
  // Never extend reach or bypass eligibility. Explicit X/tap-next/captured
  // selection wins above; without a pin, focus the displayed objective.
  const wanted=preferred&&entries.find(e=>e.q===preferred);
  if(wanted)return result(wanted);
  const best=entries[0],previous=entries.find(e=>e.q===current);
  return result(previous&&previous.score<=best.score+HYSTERESIS?previous:best);
 }
 function cycle(){
  if(!entries.length)return last;
  const at=entries.findIndex(e=>e.q===current),entry=entries[(at+1)%entries.length];
  manual=entry.q;manualAt={...position};return result(entry);
 }
 // A nearby companion may have temporarily taken automatic focus. A manual
 // choice pins the winning object even when it is the sole item nearby.
 function pin(){if(!entries.length)return last;const entry=entries.find(e=>e.q===current)||entries[0];manual=entry.q;manualAt={...position};return result(entry);}
 // Explicitly select a captured candidate only if it still belongs to the
 // latest eligible/range-filtered entries; never revive a stale room object.
 function select(target){const entry=entries.find(e=>e.q===target);if(!entry)return null;manual=entry.q;manualAt={...position};return result(entry);}
 return {update,cycle,pin,select,clear,get state(){return last;}};
}
