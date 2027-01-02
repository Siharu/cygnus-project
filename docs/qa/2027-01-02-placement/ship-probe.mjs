import {SHIP_DECKS} from '../../../src/station/drift/decks.js';
import {deckGeometry} from '../../../src/station/drift/deck_geometry.js';
import {deriveShipLights,sampleShipField} from '../../../src/station/drift/ship_interior_light.js';
let out={decks:[],holdMismatch:[]};
for(const D of Object.values(SHIP_DECKS)){
 const actual=[],cargos=[];
 const no=()=>{};
 const A={box:(x,z,y,w,d,h,key)=>{if(key==='lamp')actual.push({x,y:y+h*.5,z,w,d,h})},fitBox:(x,z,y,w,d,h,key)=>{if(key==='strapped_cargo_pallet'&&D.hold)cargos.push({x,z,w,d,h})},context:(x,z,w,d,f)=>f(),plane:no,fitFace:no,wall:no,rail:no,pipe:no,post:no,solid:no,glass:no,fan:no};
 deckGeometry(D,A);
 const plan=deriveShipLights(D);
 const rows=plan.lamps.map(l=>({l,dist:Math.min(...actual.map(a=>Math.hypot(l.x-a.x,l.y-a.y,l.z-a.z))) }));
 out.decks.push({id:D.id,actual:actual.length,registered:plan.lamps.length,noFixture:rows.filter(r=>r.dist>1).length,rows});
 if(D.hold){
  const mismatch=plan.props.filter(p=>!cargos.some(a=>a.x===p.x&&a.z===p.z));
  let corrected={...plan,props:cargos},points=[];
  for(let x=24;x<30;x+=.25)for(let z=-6;z<=6;z+=.25){
   const a=sampleShipField(D,plan,x,z),b=sampleShipField(D,corrected,x,z);
   points.push({x,z,existing:a,corrected:b,difference:Math.abs(a.level-b.level)});
  }
  points.sort((a,b)=>b.difference-a.difference)
  out.holdMismatch={mismatch,actual:cargos.filter(p=>!plan.props.some(a=>a.x===p.x&&a.z===p.z)),max:points.slice(0,5)};
 }
}
console.log(JSON.stringify(out,null,2));
