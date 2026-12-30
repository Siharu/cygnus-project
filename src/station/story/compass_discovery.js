import {positionSurveyed} from './chart_exploration.js';

// The compass is a field record, not an all-knowing list of scene nodes.
// Traversal/evidence unlock only optional markers; the story's independent
// objective route remains available, and the relay is known from assignment.
export function fieldMarkerKnown(state,map,q) {
  if(!state||!q||!Number.isFinite(q.x)||!Number.isFinite(q.z))return false;
  if(positionSurveyed(state,map,q.x,q.z))return true;
  return !!state.notes?.some(n=>(typeof q.id==='string'&&n.id===q.id)||
    (typeof q.n==='string'&&n.title===q.n)||(typeof q.src==='string'&&n.title===q.src));
}
export function stationCompassDestinations(state,objects) {
  const f=state?.flags||{},out=[];
  if(!state||!Array.isArray(objects))return out;
  objects.forEach((q,i)=>{
    if(!q||q.t==='x'||q.t==='f'||!Number.isFinite(q.x)||!Number.isFinite(q.z))return;
    const relay=q.t==='d';
    const blockade=q.n==='Road blockade';
    const place=blockade?state.places?.[q.x<0?'block_w':'block_e']:null;
    // Do not mark individual objects from merely entering a map. Older saves
    // retain verified story locations even if they lack a traversal grid.
    const storyKnown=relay||(q.b==='cottage'&&f.searched?.cottage)||
      (q.b==='shed'&&f.bimoOut)||(q.b==='depot'&&(f.bimoOutside||f.shuMet))||
      (q.b==='wtower'&&f.wtower)||(q.b==='wtch'&&f.wtch)||
      (q.kind==='perimeterTracks'&&f.perimeterTracksObserved)||
      (blockade&&(f.mapSeen||place?.state==='verified'||place?.state==='visited'));
    if(!storyKnown&&!fieldMarkerKnown(state,0,q))return;
    const name=relay?'Relay station':blockade?(q.x<0?'West':'East')+' road blockade':q.src||q.n;
    out.push({id:'s'+i,group:'WNCORE STATION 01',name,map:0,x:q.x,z:q.z});
  });
  return out;
}
