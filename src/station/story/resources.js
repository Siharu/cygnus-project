// Physical survival sources. Counts live in the existing saved story flags.
// A successful bag insertion is required before a ration/catch/refill leaves its source.
export const PANTRY = Object.freeze([
  {id:'tinned_food',qty:12,def:{n:'Tinned ration',cat:'Supplies',d:'From the four operators’ depot stock.',use:{food:.35,water:0}}},
  {id:'oat_crackers',qty:8,def:{n:'Oat crackers',cat:'Supplies',d:'Dry field rations in sealed packets.',use:{food:.28,water:0}}},
  {id:'dried_apples',qty:4,def:{n:'Dried apples',cat:'Supplies',d:'Vacuum-packed fruit from the pantry.',use:{food:.22,water:0}}},
]);
export const TOWER = Object.freeze([
  {id:'water_bottle',qty:48,def:{n:'Water bottle',cat:'Supplies',d:'Clear water from the tower’s drinking-water circuit.',use:{water:.35,food:0}}},
]);
export const RAW_FISH = {id:'raw_river_fish',def:{n:'Fresh river fish',cat:'Supplies',d:'Gut and cook this at the cottage stove before eating.'}};
export const COOKED_FISH = {id:'cooked_river_fish',def:{n:'Cooked river fish',cat:'Supplies',d:'A fish cleaned and cooked at the station.',use:{food:.32,water:0}}};
const pools={pantry:PANTRY,tower:TOWER};
const count=(v,max)=>Math.max(0,Math.min(max,Number.isFinite(v)?Math.floor(v):0));
export function remainingStock(s,source) {
  const rows=pools[source]||[];
  return rows.reduce((sum,r)=>sum+r.qty-count(s.flags['stock:'+source+':'+r.id],r.qty),0);
}
export function claimStock(s,source,add) {
  const left=remainingStock(s,source);
  if(!left) return {status:'empty',left:0};
  for(const row of pools[source]){
    const key='stock:'+source+':'+row.id, n=count(s.flags[key],row.qty);
    if(n>=row.qty) continue;
    if(!add(row.id,row.def)) continue; // another stocked item may have room in a stack
    s.flags[key]=n+1;
    return {status:'taken',id:row.id,def:row.def,left:left-1};
  }
  return {status:'full',left};
}
export function prepareFish(story) {
  const raw=story.S.bag.find(it=>it.id===RAW_FISH.id);
  if(!raw)return 'no-fish';
  if(!story.removeItem(RAW_FISH.id))return 'no-fish';
  if(story.addItem(COOKED_FISH.id,COOKED_FISH.def))return 'cooked';
  story.addItem(RAW_FISH.id,RAW_FISH.def); // no free cooked-fish slot: restore exactly what was removed
  return 'full';
}

export const DAILY_CATCH=2, BITE_SECONDS=5, REEL_SECONDS=6;
export function fishRemaining(s,day) {
  day=Math.max(0,Math.floor(day)||0);
  // one monotonic day record so reverting the clock cannot respawn today's catch
  const last=s.flags['fish:day'];
  if(Number.isFinite(last)&&day<last)return 0;
  return DAILY_CATCH-(last===day?count(s.flags['fish:count'],DAILY_CATCH):0);
}
export function catchFish(s,day,add) {
  day=Math.max(0,Math.floor(day)||0);
  const left=fishRemaining(s,day);
  if(!left)return 'empty';
  if(!add(RAW_FISH.id,RAW_FISH.def))return 'full';
  s.flags['fish:day']=day;s.flags['fish:count']=DAILY_CATCH-left+1;
  return 'caught';
}
// No cast survives save/reload or walking away. Progress advances only in active play.
export function createFishing() {
  let cast=null;
  return {
    get cast(){return cast;},
    begin(point){cast={x:point.x,z:point.z, map:point.map,elapsed:0,bitten:false};return 'cast';},
    cancel(){cast=null;},
    advance(dt,at){
      if(!cast)return '';
      if(at.map!==cast.map||at.room>=0||Math.hypot(at.x-cast.x,at.z-cast.z)>3.2){cast=null;return 'left';}
      cast.elapsed+=Math.max(0,dt||0);
      if(cast.elapsed>BITE_SECONDS+REEL_SECONDS){cast=null;return 'missed';}
      if(cast.elapsed>=BITE_SECONDS&&!cast.bitten){cast.bitten=true;return 'bite';}
      return '';
    },
    reel(){if(!cast)return 'idle';if(!cast.bitten)return 'wait';cast=null;return 'reel';},
  };
}
