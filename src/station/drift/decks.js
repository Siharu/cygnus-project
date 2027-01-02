// Physically linked ship deck plans. Local coordinates match the original hull:
// +X bow, -X stern, +Z starboard, Y physical offsets relative to weather deck.
// Runtime map spaces remain flat for the established player / camera / collision model.
export const SHIP_DECK_LAYOUT='east-passage-decks-v1'
export const SHIP_DECK_IDS=Object.freeze([15,18,19,20,21,22,23])
export const isShipDeck=id=>SHIP_DECK_IDS.includes(id)
export const shipDeckCovered=(id,x,z)=>id===15||id===21||id===22||id===23||
 (id===18&&z>=-6.8&&z<=3.8)||(id===19&&z>=-6.2&&z<=3)
export const SHIP_NAMES={14:'Outer deck',15:'Crew quarters',18:'Officers’ deck',19:'Bridge',20:'Radar roof',21:'Machinery deck',22:'Cargo holds',23:'Hold catwalk'}
export const SHIP_PASSAGES={14:[2,15,17,23],15:[14,18,21],18:[15,19],19:[18,20],20:[19],21:[15],22:[23],23:[14,22]}
export const SHIP_RETURN={14:2,15:14,18:15,19:18,20:19,21:15,22:23,23:14}
export const SHIP_ORIGINS={15:16000,18:19000,19:20000,20:21000,21:22000,22:23000,23:24000}
// room=[label, x0,z0,w,d, door (N=min Z/S=max Z/W=min X/E=max X/none), fixtures]
const R=(label,x,z,w,d,door,props=[])=>({label,rect:[x,z,w,d],door,props})
// Fixtures: [asset, x-offset within room, z-offset, width, depth, height, rotate90?]
// Small dressing uses direct source kit; reused assets are never described as freshly drawn.
const F=(id,x,z,w,d,h,turn=false)=>({id,x,z,w,d,h,turn})
const bed=(x,z)=>F('crew_single_berth',x,z,2.05,.85,1.17)
const locker=(x,z)=>F('crew_lockers',x,z,.9,.51,1.75)
const desk=(x,z)=>F('captain_desk',x,z,1.45,.65,.96)
const rack=(x,z)=>F('provisions_rack',x,z,1.55,.54,1.8)
export const SHIP_DECKS={
 15:{id:15,y:0,rect:[-51.5,-7.5,27,12],spawn:[-26.6,-1.66],exits:[
  [14,-26.0,-1.66,'Step onto the weather deck',[-27.4,-1.66]],
  [18,-26.0,1.3,'Stairs to the officers’ deck',[-27.1,.3]],
  [21,-28.0,2.9,'Stairs down to machinery',[-27.3,1.5]]
 ],rooms:[
  R('Crew cabin A',-51.2,-7.2,5,4.4,'S',[bed(1.25,.7),bed(3.75,.7),locker(.65,2.6)]),
  R('Crew cabin B',-46,-7.2,5,4.4,'S',[bed(1.25,.7),bed(3.75,.7),locker(.65,2.6)]),
  R('Crew cabin C',-40.8,-7.2,5,4.4,'S',[bed(1.25,.7),bed(3.75,.7),locker(.65,2.6)]),
  R('Galley',-35.6,-7.2,6,4.4,'S',[F('galley_stove',1.28,.72,2.1,1.05,1.25),F('marine_pump',4.8,.67,1.5,.85,1.05)]),
  R('Provisions',-29.4,-7.2,4.5,4.4,'S',[rack(1.1,.48),rack(3.35,.48),F('deck_crate',.65,2.0,.75,.75,.8)]),
  R('Washroom',-51.2,-.5,5,4.7,'N',[F('compact_washroom_module',1.35,3.8,2.1,1.16,1.9),F('compact_washroom_module',3.65,3.8,2.1,1.16,1.9)]),
  R('Laundry',-46,-.5,3.5,4.7,'N',[F('laundry_washer_dryer',.74,3.95,.78,.75,1.6),F('laundry_washer_dryer',2.72,3.95,.78,.75,1.6)]),
  R('Infirmary',-42.3,-.5,4.8,4.7,'N',[F('infirmary_treatment_cot',2.8,3.84,2.16,.95,1.08),F('crew_lockers',.7,3.9,.9,.55,1.75)]),
  R('Mess',-37.3,-.5,8,4.7,'N',[F('mess_table',2,3.1,2.45,.94,.94),F('mess_table',6,3.1,2.45,.94,.94),F('mess_bench',2,4.13,2.4,.48,.55),F('mess_bench',6,4.13,2.4,.48,.55)]),
  R('Stair lobby',-29.1,-.5,4.2,4.7,'N',[])
 ],clues:[[-32.8,-4.65,'Galley · lift the lid','kpGalley','The soup has gone cold. The spoon is still turning.'],[-27.15,-4.65,'Food store · read the labels','kpStores','The tins are sealed. Something inside one of them taps back.'],[-33.3,1.4,'Mess · count the settings','kpMess','Eight plates. Eight clean forks. Every cup has the same chip.']]},
 18:{id:18,y:4.5,rect:[-45,-9.4,18,16.6],spawn:[-29.25,1],exits:[
  [15,-29.6,2.8,'Down to crew quarters',[-29.4,1.25]],[19,-29.6,-1.52,'Up to the bridge',[-29.2,-1.2]]
 ],rooms:[
  R('Captain’s cabin',-44.8,-6.5,7.2,3.9,'S',[F('captain_bunk',1.52,.72,2.3,1.08,1.25),desk(5.85,.57),locker(.75,2.14)]),
  R('Chief officer',-37.4,-6.5,5,3.9,'SN',[F('crew_single_berth',.7,1.65,2.05,.85,1.17,true),F('captain_desk',4.05,2.0,1.35,.65,.96)]),
  R('Officer cabin',-32.2,-6.5,5,3.9,'S',[bed(1.25,.7),desk(3.7,.55),locker(.65,2.08)]),
  R('Ship office',-44.8,-.4,5.2,4,'N',[desk(1.4,3.4),desk(3.75,3.4),locker(.65,1.75)]),
  R('Officers’ washroom',-39.4,-.4,3.2,4,'N',[F('compact_washroom_module',1.6,3.15,2.1,1.16,1.9)]),
  R('Linen store',-36,-.4,4.8,4,'N',[rack(1.05,3.45),rack(3.75,3.45)]),
  R('Stair lobby',-31,-.4,3.8,4,'NS',[])
 ],outside:[[-44.8,-9.15,17.6,2.6],[-44.8,3.65,17.6,3.35]],clues:[[-41.2,-4.25,'Captain’s cabin · open the log','kpLog','“All hands aboard.” Signed twice. The second entry is in the same hand, six years later.']]},
 19:{id:19,y:7.5,rect:[-35.3,-7.8,10.6,12.6],spawn:[-33.65,1.82],exits:[
  [18,-34.1,1.8,'Down to the officers’ deck',[-32.65,1.8]],[20,-34.05,2.75,'Ladder to the radar roof',[-32.65,2.55]]
 ],rooms:[
  R('Wheelhouse',-31.7,-6.1,6.82,9,'WNS',[F('bridge_console',5.57,1.45,1.8,1.1,1.36),F('bridge_console',5.57,4.45,1.8,1.1,1.36),F('bridge_console',5.57,7.4,1.8,1.1,1.36),F('helm_gyro_pedestal',3.6,4.45,.72,.58,1.32)]),
  R('Chart and radio bay',-35,-6.1,3.05,6.5,'S',[F('chart_plotting_table',1.45,1.0,2.18,1.05,1.12),F('marine_radio_rack',.66,3.15,.83,.62,1.8)])
 ],outside:[[-35,-7.7,10.1,1.6],[-35,3.0,10.1,1.6]],clues:[[-33.45,-2.45,'Bridge · check the watch','kpWatch','Operator — KRAKEN’S PAW. Crew on watch — 0. The last approach was automatic.']]},
 20:{id:20,y:10.4,rect:[-35.4,-7.9,10.8,12.8],spawn:[-32.8,2.7],exits:[[19,-34.12,2.75,'Down to the bridge',[-32.8,2.7]]],rooms:[],clues:[],roof:true},
 21:{id:21,y:-4.2,rect:[-52,-7,28,14],spawn:[-27.3,4.1],exits:[[15,-27.1,4.5,'Up to crew quarters',[-28.2,4.1]]],rooms:[
  R('Steering gear',-51.5,-6.5,6.5,13,'E',[F('steering_gear_assembly',2.5,3.3,4.3,2.8,1.65)]),
  R('Main engine bay',-44.8,-6.5,13.5,6,'S',[F('main_propulsion_engine',6.6,3.2,7.5,3.2,5.3),F('marine_pump',1.35,1.1,1.75,1.3,1.35),F('marine_pump',11.95,1.1,1.75,1.3,1.35)]),
  R('Engine control',-44.8,1.7,7,4.8,'N',[F('engine_electrical_switchboard',3.5,4.0,3.5,.8,2.4)]),
  R('Workshop',-37.6,1.7,6.3,4.8,'N',[F('workshop_repair_bench',1.85,4.03,2.6,.85,1.2),rack(4.85,4.1)]),
  R('Auxiliary bay',-31.1,-6.5,6.7,6,'S',[F('diesel_generator',3.35,2.2,5.15,2.65,2.35),F('marine_pump',1.35,4.8,1.75,1.3,1.35)])
 ],clues:[[-41.3,4.3,'Engine room · check the counter','kpMotor','The shafts are still. The distance counter just added another mile.']],engine:true},
 22:{id:22,y:-5.1,rect:[-23,-8,61,16],spawn:[-20.8,-5.8],exits:[[23,-21,-6.1,'Climb to the inspection catwalk',[-19.6,-5.8]]],rooms:[],clues:[],hold:true},
 23:{id:23,y:-1.6,rect:[-23,-7.7,61,2.4],spawn:[-20.7,-6.4],exits:[[14,-21.65,-6.45,'Climb to the weather deck',[-19.9,-6.45]],[22,-16.9,-6.45,'Climb down to the cargo hold',[-18.1,-6.45]]],rooms:[],clues:[],catwalk:true}
}
// Shared local envelope and transitions; collision and weather use these same numbers.
export function shipDeckBounds(id){const d=SHIP_DECKS[id];if(!d)return null;const O=SHIP_ORIGINS[id],[x,z,w,h]=d.rect;return {x0:O+x,x1:O+x+w,z0:O+z,z1:O+z+h}}
export function shipDeckSpawn(id){const d=SHIP_DECKS[id],O=SHIP_ORIGINS[id];return{x:O+d.spawn[0],z:O+d.spawn[1]}}
export function shipNextHop(from,to){
 if(from===to)return null
 const q=[[from,null]],seen=new Set([from])
 for(let i=0;i<q.length;i++){const [id,first]=q[i];for(const n of SHIP_PASSAGES[id]||[]){if(seen.has(n))continue;const next=first??n;if(n===to)return next;seen.add(n);q.push([n,next])}}
 return SHIP_RETURN[from]??null
}
