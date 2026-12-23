import {CITY_SEARCH_SITES,cityCacheRemaining} from './city_search.js';

// An optional inspected physical cache is a practical survey lead, never
// evidence of a habitable building, clean long-term water, or a safe route.
// Keep the existing authored site description as the observation itself.
const LIMITS=Object.freeze({
  shop:'Dry enclosed storage is useful. That does not make this room safe to occupy.',
  housing:'A dry shelf is a lead for storing supplies, not proof the flat is habitable.',
  yard:'Raised storage. The surrounding site and flood level still need checking.',
  market:'Some stores were protected. The street is still exposed.',
});

export function cityFieldInspection(state,point) {
  const site=CITY_SEARCH_SITES[point?.searchId];
  if(!site||point.id!=='city-search-'+point.searchId||point.resource!=='city_cache'||
    !Number.isFinite(point.x)||!Number.isFinite(point.z))return null;
  const left=cityCacheRemaining(state,point.searchId);
  const observed=site.note+' '+LIMITS[point.searchId];
  const known=state.notes?.some(n=>n.id===point.id)===true;
  return {
    title:site.name, text:observed+'\n\n'+(left
      ? left+' sealed '+(left===1?'item remains':'items remain')+'. I can leave them here for later.'
      : 'Nothing else left inside.'),
    left,known,
    record:known?null:{id:point.id,title:site.name,text:observed,cat:'Field notes',
      location:'city',source:'My own observation',status:'observed'},
  };
}

// A delayed menu confirmation is not permission to collect after restarting,
// arriving at another place or going down. The caller additionally compares
// the captured save state object to the current one.
export function canClaimInspectedCache(state,point,where) {
  return !!cityFieldInspection(state,point)?.left&&where?.map===2&&where.room<0&&
    !where.busy&&!where.fainted&&Number.isFinite(where.x)&&Number.isFinite(where.z)&&
    Math.hypot(where.x-point.x,where.z-point.z)<=3.25;
}
