// Survey history is cartographic evidence, not story progression. The bounded
// grid records where the real, exterior player has stood; it never samples
// secret encounters, room-local coordinates, cutscenes or developer travel.
export const SURVEY_GRID = 32;
export const CHART_REGION_IDS = Object.freeze({
  0: 'station', 1: 'silvan', 2: 'city', 3: 'overlook', 4: 'meadow',
  5: 'wetroad', 6: 'embankment', 7: 'base', 8: 'deepwood', 10:'village', 12:'lowwater', 13:'listening',14:'kpdeck',15:'kphold',16:'siding',17:'offshore',18:'kpofficers',19:'kpbridge',20:'kproof',21:'kpmachinery',22:'kpcargo',23:'kpcatwalk',26:'lanternreef',
});
export const EXTRA_CHART_PLACES = Object.freeze({
  wetroad: {n:'Rain Road',map:5,optional:true},
  embankment: {n:'Embankment',map:6,optional:true},
  base: {n:'Abandoned military base',map:7,optional:true},
  village:{n:'Overgrown Village',map:10,optional:true},
  lowwater:{n:'Low Water',map:12,optional:true},
  listening:{n:'The Listening Field',map:13,optional:true},
  siding:{n:'East Siding',map:16,optional:true},
  offshore:{n:'Uncharted island',map:17,optional:true},
  kpdeck:{n:'Outer deck',map:14,optional:true},
  kphold:{n:'Crew quarters',map:15,optional:true},
  kpofficers:{n:'Officers’ deck',map:18,optional:true},
  kpbridge:{n:'Bridge',map:19,optional:true},
  kproof:{n:'Radar roof',map:20,optional:true},
  kpmachinery:{n:'Machinery deck',map:21,optional:true},
  kpcargo:{n:'Cargo holds',map:22,optional:true},
  lanternreef:{n:'Lantern Reef',map:26,optional:true},
  kpcatwalk:{n:'Hold catwalk',map:23,optional:true},
  deepwood: {n:'Deepwood',map:8,optional:true},
});
const STATION_BOUNDS = Object.freeze({x0:-49,x1:49,z0:-49,z1:49});
const validMap = m => Number.isInteger(m) && Object.hasOwn(CHART_REGION_IDS,m);
const ownVisit = p => p && (p.state==='visited'||p.state==='verified');
const row = n => Number.isInteger(n) && n>=0 && n<=0xffffffff ? n>>>0 : 0;
const validBounds = b => b && [b.x0,b.x1,b.z0,b.z1].every(v=>Number.isFinite(v)&&Math.abs(v)<1e6) &&
  b.x1-b.x0>.1 && b.z1-b.z0>.1;
const copyBounds = b => ({x0:b.x0,x1:b.x1,z0:b.z0,z1:b.z1});
const sameBounds = (a,b) => !!a&&!!b&&['x0','x1','z0','z1'].every(k=>a[k]===b[k]);
const zeroRows = () => Array(SURVEY_GRID).fill(0);
const clamp = (v,a,b)=>Math.min(b,Math.max(a,v));
export function normalizeExploration(value, places={},flags={}) {
  const out = {};
  if (value && typeof value==='object' && !Array.isArray(value)) {
    for (const m of Object.keys(CHART_REGION_IDS).map(Number)) {
      const v=value[m];
      if(!v||typeof v!=='object'||Array.isArray(v)) continue;
      const b=validBounds(v.bounds)?copyBounds(v.bounds):null;
      const rows=Array.from({length:SURVEY_GRID},(_,i)=>row(v.rows?.[i]));
      const prior=v.prior===true;
      if(prior||b&&rows.some(Boolean))out[m]={bounds:b,rows:b?rows:zeroRows(),...(prior?{prior:true}:{})};
    }
  } else if (value==null) {
    // Legacy saves do not contain a walking trail. Keep their established
    // broad visit record, without inventing sampled cells or inferring visits
    // from a Bimo scout, a report, or a loaded (but unentered) map.
    for(const m of [1,2,3,4,7,8]){
      if(ownVisit(places?.[CHART_REGION_IDS[m]]) || m===7&&flags?.baseVisited || m===8&&flags?.deepwoodVisited)
        out[m]={bounds:null,rows:zeroRows(),prior:true};
    }
  }
  return out;
}
export function regionSurveyed(exploration,map) {
  const v=exploration?.[map];
  return validMap(map) && !!v && (!!v.prior || !!v.bounds&&v.rows?.some(Boolean));
}
export function explorationBounds(S,map){
  const b=S?.exploration?.[map]?.bounds;
  return validMap(map)&&validBounds(b)?b:null;
}
function cellIndex(b,x,z){
  const u=clamp((x-b.x0)/(b.x1-b.x0),0,1),v=clamp((z-b.z0)/(b.z1-b.z0),0,1);
  return [Math.min(SURVEY_GRID-1,Math.floor(u*SURVEY_GRID)),Math.min(SURVEY_GRID-1,Math.floor(v*SURVEY_GRID))];
}
export function recordExploration(S,a,bounds) {
  if(!a?.started||!validMap(a.map)||!(a.room<0)||a.busy||a.rope||a.fainted||S?.developerSandbox===true||
     !Number.isFinite(a.x)||!Number.isFinite(a.z))return false;
  const m=a.map,b=m===0?STATION_BOUNDS:bounds;
  if(!validBounds(b)||a.x<b.x0-.1||a.x>b.x1+.1||a.z<b.z0-.1||a.z>b.z1+.1)return false;
  if(!S.exploration||typeof S.exploration!=='object') S.exploration=normalizeExploration(S.exploration,S.places,S.flags);
  let v=S.exploration[m],changed=false;
  if(!v||!sameBounds(v.bounds,b)){
    // Preserve earlier walk evidence by reprojecting the old cell centres
    // when authored bounds change between compatible development builds.
    const old=v;
    v={bounds:copyBounds(b),rows:zeroRows(),...(old?.prior?{prior:true}:{})};
    if(old?.bounds) for(const p of surveyCells(old)){
      if(p.x<b.x0||p.x>b.x1||p.z<b.z0||p.z>b.z1)continue;
      const [i,j]=cellIndex(b,p.x,p.z);v.rows[j]=(v.rows[j]|(1<<i))>>>0;
    }
    S.exploration[m]=v;changed=true;
  }
  const [i,j]=cellIndex(b,a.x,a.z),bit=1<<i;
  if((v.rows[j]&bit)!==0)return changed;
  v.rows[j]=(v.rows[j]|bit)>>>0;
  return true;
}
export function surveyCells(v){
  if(!validBounds(v?.bounds)||!Array.isArray(v.rows))return [];
  const b=v.bounds,out=[];
  for(let j=0;j<SURVEY_GRID;j++){
    const bits=row(v.rows[j]);if(!bits)continue;
    for(let i=0;i<SURVEY_GRID;i++)if(bits&(1<<i)){
      out.push({x:b.x0+(i+.5)/SURVEY_GRID*(b.x1-b.x0),z:b.z0+(j+.5)/SURVEY_GRID*(b.z1-b.z0)});
    }
  }
  return out;
}
// Nearby recorded cells are enough to place an ordinary field landmark on
// the compass. A legacy broad visit or scout alone does not reveal exact props.
export function positionSurveyed(S,map,x,z,rangeCells=2){
  const v=S?.exploration?.[map],b=v?.bounds;
  if(!validMap(map)||!validBounds(b)||!Number.isFinite(x)||!Number.isFinite(z)||
     x<b.x0||x>b.x1||z<b.z0||z>b.z1)return false;
  const [i,j]=cellIndex(b,x,z),r=Math.min(4,Math.max(0,Math.floor(rangeCells)));
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    const xx=i+dx,yy=j+dy;
    if(xx>=0&&xx<SURVEY_GRID&&yy>=0&&yy<SURVEY_GRID&&dx*dx+dy*dy<=r*r&&(row(v.rows?.[yy])&(1<<xx)))return true;
  }
  return false;
}
