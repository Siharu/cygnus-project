// These are abandoned, finite stores. The seed and taken slots travel with
// the save, not with a runtime prop or the current game day.
import { PANTRY, TOWER } from './resources.js';

export const CITY_SEARCH_SITES = Object.freeze({
  shop: {name:'Shop stock drawer',note:'The lowest drawer still slides. Everything on the counter got soaked, but the drawer liner is dry.',weights:[3,4,2,3],count:2},
  yard: {name:'Freight dispatch box',note:'In the dispatch box the delivery slips have swollen into one sheet. Someone kept the cabinet above the flood line.',weights:[5,2,2,5],count:2},
  housing: {name:'Landing cupboard',note:'The lower landing smells of river mud. The cupboard on the upper step has a dry shelf and its door is still latched.',weights:[2,3,5,4],count:1},
  market: {name:'Vendor’s storage chest',note:'The tarpaulin has slumped over the stall. Only the chest under the intact corner stayed out of the rain.',weights:[2,4,5,2],count:2},
});
const ITEMS=[...PANTRY,TOWER[0]];
const seedKey='citySearch:seed';
const used=(id,i)=>'citySearch:'+id+':'+i;
const hash=(seed,id,i)=>{
 let x=(seed^Math.imul(i+1,0x9e3779b1))>>>0;
 for(let k=0;k<id.length;k++)x=Math.imul(x^id.charCodeAt(k),16777619)>>>0;
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
 return (x^(x>>>16))>>>0;
};
export function citySearchPoint(id,x,z){
 const def=CITY_SEARCH_SITES[id];
 if(!def||!Number.isFinite(x)||!Number.isFinite(z))return null;
 return {id:'city-search-'+id,searchId:id,x,z,n:def.name,kind:'resource',t:'resource',resource:'city_cache'};
}
export function cityCacheRemaining(state,id){
 const def=CITY_SEARCH_SITES[id];
 return def?Array.from({length:def.count},(_,i)=>i).filter(i=>!state.flags[used(id,i)]).length:0;
}
export function claimCityCache(state,id,add,rng=Math.random){
 const def=CITY_SEARCH_SITES[id];
 if(!def)return {status:'unknown',items:[],left:0,changed:false};
 if(!cityCacheRemaining(state,id))return {status:'empty',items:[],left:0,changed:false};
 let changed=false;
 if(!Number.isInteger(state.flags[seedKey])){
   state.flags[seedKey]=Math.floor(rng()*4294967296)>>>0;changed=true;
 }
 const total=def.weights.reduce((a,b)=>a+b,0);
 const items=[];
 for(let i=0;i<def.count;i++){
   const key=used(id,i);
   if(state.flags[key])continue;
   let pick=hash(state.flags[seedKey],id,i)%total;
   let j=0;while(pick>=def.weights[j])pick-=def.weights[j++];
   const row=ITEMS[j];
   if(!add(row.id,row.def))continue;
   state.flags[key]=1;items.push(row);changed=true;
 }
 return {status:items.length?'taken':'full',items,left:cityCacheRemaining(state,id),changed};
}

// Navigation uses actual discovered markers, not unvisited seed table entries.
// Pass the story's current city place state so the list cannot expose the city
// before its normal Chapter 1 discovery.
export function citySearchDestinations(placeState,state,objects){
 if(placeState==='unknown'||!placeState||!state?.notes||!Array.isArray(objects))return [];
 const seen=new Set(state.notes.filter(n=>n.location==='city').map(n=>n.id));
 return objects.filter(o=>o?.resource==='city_cache'&&CITY_SEARCH_SITES[o.searchId]&&seen.has(o.id)
  && Number.isFinite(o.x)&&Number.isFinite(o.z)).map(o=>({id:o.id,group:'CITY · FIELD FINDS',name:o.n,map:2,x:o.x,z:o.z}));
}
