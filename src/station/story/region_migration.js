export {SHIP_DECK_LAYOUT,shipDeckSpawn} from '../drift/decks.js';
// Old parallel experimental branches both used 10/9000. Never guess from
// overlapping coordinates. The new roster keeps village 10 and reserves 11;
// Codex's shore regions become 12/11000 and 13/12000.
export const REGION_LAYOUT='village-tide-separated-v1';
export const REGION_IDS=Object.freeze([0,1,2,3,4,5,6,7,8,9,10,12,13,14,15,16,17,18,19,20,21,22,23,26]);
const OLD_LOW={x0:8960,x1:9040,z0:8949,z1:9051};
const OLD_FIELD={x0:9960,x1:10040,z0:9949,z1:10051};
const same=(a,b)=>a&&Object.keys(b).every(k=>a[k]===b[k]);
const shifted=b=>Object.fromEntries(Object.entries(b).map(([k,v])=>[k,v+2000]));
const villageRoom=q=>q.room===9&&['village_hall','village_gardener','village_east_house'].includes(q.building);
export function migrateRegionLayout(s){
 const p=s.player;if(!p||typeof p!=='object'||!Number.isInteger(p.map)||!Number.isFinite(p.x)||!Number.isFinite(p.z)||(p.room!==undefined&&(!Number.isInteger(p.room)||p.room< -1)))return s;
 if(s.regionLayout===REGION_LAYOUT)return s;
 const exploration={...s.exploration};
 const low=exploration[10],field=exploration[11];
 const lowKnown=same(low?.bounds,OLD_LOW),fieldKnown=same(field?.bounds,OLD_FIELD);
 if(lowKnown){exploration[12]={...low,bounds:shifted(low.bounds)};delete exploration[10];}
 if(fieldKnown){exploration[13]={...field,bounds:shifted(field.bounds)};}
 delete exploration[11];
 let player={...p};
 let regionRelocated=false;
 if(p.map===11&&!(p.room>=0)){player={...p,map:13,x:p.x+2000,z:p.z+2000};}
 else if(p.map===10&&!villageRoom(p)){
  if(!(p.room>=0)&&lowKnown){player={...p,map:12,x:p.x+2000,z:p.z+2000};}
  else if(!(p.room>=0)&&same(low?.bounds,{x0:8958,x1:9042,z0:8958,z1:9042})){/* explicit village survey */}
  else if(Number.isFinite(p.x)&&Number.isFinite(p.z)&&!(p.room>=0)){
   // A pre-merge outdoor save without survey provenance is genuinely
   // ambiguous. Preserve all progression and resume at a neutral safe place.
   player={map:0,room:-1,x:-6.5,z:13.5};regionRelocated=true;
  }
 }
 return {...s,player,...(s.exploration==null?{}:{exploration}),regionLayout:REGION_LAYOUT,...(regionRelocated?{regionRelocated:true}:{})};
}
