// Ordinary abandoned rooms; they use the native HUB floor/wall and prop art.
// Gameplay positions are relative to the existing interior origin.
const shop='city_shop',flat='city_flat',office='city_office';
export function isCityInterior(id){return id===shop||id===flat||id===office;}
// School and clinic architecture share the native location kit's calibrated
// 2.5m module at the Drifter's 1.4× indoor scale. Reuse the plain civilian
// surfaces only (no school/hospital signage, refrigeration or military plant).
const native=(w,h,ax,ay,ppm)=>({w,h,ax:ax/w,c:1-ay/h,W:w/ppm*1.4});
export const CITY_LOCATION_DEFS={
  school_floor:native(146,93,73,44,37.540942),
  school_wall:native(84,147,42,119,37.688206),
  school_window:native(86,148,43,120,37.944588),
  hospital_floor:native(146,93,73,44,37.540942),
  hospital_wall:native(84,147,42,119,37.688206),
  hospital_window:native(86,148,43,120,37.944588),
  bookcase:native(64,106,32,86,38.822654),
};
export const CITY_RELAY_TEXTURES=['filing_cabinet','shelf_archive','wall_clock','paper_stack','rug','trash_can','office_chair'];
const S=3.5;
function shell(cols,rows,floor,wall,backWindows=[]){
  const out=[],w=cols*S/2,d=rows*S/2;
  for(let i=0;i<cols;i++){
    const x=(i-(cols-1)/2)*S;
    for(let j=0;j<rows;j++)out.push({k:floor,x,z:(j-(rows-1)/2)*S,layer:'floor'});
    out.push({k:wall+(backWindows.includes(i)?'_window':'_wall'),x,z:-d,layer:'wall'});
  }
  // Every left return mirrors the same calibrated panel around its ground anchor.
  // Both halves meet at (-w,-d); the front and right are cut away for the camera.
  for(let j=0;j<rows;j++)out.push({k:wall+'_wall',x:-w,z:(j-(rows-1)/2)*S,layer:'wall',flip:true});
  return out;
}
const cottageFloor=(step)=>Array.from({length:4},(_,i)=>({
  k:'cottage_s_floor',x:(i%2-.5)*step,z:(i<2?-.5:.5)*step,layer:'floor',
}));
const wall=(k,x,z,flip=false)=>({k,x,z,flip,layer:'wall'});
const prop=(k,x,z,W,solid,y=0,opts={})=>({k,x,z,...(W?{W}:{}),...(solid?{solid}:{}),...(y?{y}:{}),...opts});
const note=(dx,dz,n,note)=>({dx,dz,n,note,t:'n'});
const supply=(dx,dz,id,n,food,water)=>({
 dx,dz,n,t:'c',propId:'city-supply-'+id,takeKey:'city-room:'+id,
 p:{id,n,food,water,msg:'Still sealed when I found it.'},
});
const base=(name,step,tint,half=step*1.5)=>({
 name,flatFloor:step,icx:2.05,icz:2.05,irx:half-.24,irz:half-.24,zm:.55,
 // The entrance lies on the cutaway front wall. No painted false exit competes.
 spawn:[.05,half-1.65],exit:[.05,half-.55],exitLabel:'Step back onto the street',
 tint,key:[0xb6c9cf,.83,1.4,4.2,-3],acc:[0xb6a288,.23,-3,2.5,2],glows:[],
});
export const CITY_INTERIORS = {
 [shop]:{
  ...base('Abandoned corner shop',S,0xd1c8ba),
  items:[
   ...shell(3,3,'hospital_floor','school',[1]),
   // Back-wall dry goods display. Open cabinets face inward; the smaller
   // footprint of this native shelf leaves space for walking and stock boxes.
   prop('cabinet_wood_sw_open',-3.32,-4.28,2.05,[.94,.73]),
   prop('shelf_archive',3.38,-4.4,2.05,[1.07,.58]),
   prop('drawer_unit_se_closed',-4.37,-1.85,1.54,[.53,.73]),
   // The abandoned till/desk is the counter, with no duplicate tabletop art.
   prop('booth_p_guard_desk',-4.21,1.17,3.38,[.71,1.32]),
   prop('crate_stack',3.78,1.4,1.75,[.66,.66]),
   prop('box_card_open',3.71,3.23,1.24,[.48,.46]),
   prop('wall_clock',-3.50,-5.17,.78,null,3.12,{layer:'wallart'}),
   prop('trash_can',-4.2,3.45,.88,[.35,.35]),
   prop('paper_stack',-1.12,-3.35,.75,null,0,{layer:'decal'}),
   {...prop('tinned_food',2.82,3.26,.55,null),prop:true,id:'city-supply-tinned_food'},
  ],
  io:[
   note(-3.02,1.17,'Shop counter','The laminate has lifted at the corners. There are no coins left in the open drawer.'),
   note(3.38,-3.3,'High shelves','The low shelves are swollen and crooked. Up here the wood stayed dry.'),
   supply(2.82,3.26,'tinned_food','Tinned food',.35,0),
  ],
 },
 [flat]:{
  ...base('Street-level flat',5.54,0xdfcfbd,5.54),
  spawn:[.14,3.6],exit:[.14,4.85],key:[0xe2cf9e,.8,-1.9,4.2,-2.6],acc:[0xa3b1bc,.22,2.5,2.5,-.8],
  items:[
   ...cottageFloor(5.54),
   wall('cottage_s_right_wall',-2.77,-5.54),wall('cottage_s_right_wall',2.77,-5.54),
   wall('cottage_s_left_wall',-5.54,-2.77),wall('cottage_s_left_wall',-5.54,2.77),
   // Beds are anchored by the mattress footprint, with headboard against
   // the far wall. The armchair and its baked side table sit against the wall
   // opposite the cupboard instead of floating in the room centre.
   prop('cottage_p_bed',-3.22,-3.66,3.62,[1.08,1.58]),
   prop('cottage_p_armchair',2.95,-4.34,2.66,[1.10,.74]),
   prop('cottage_p_wardrobe',-4.80,.35,1.86,[.55,.78],0,{flip:true}),
   // This native table already contains chairs, crockery and a book.
   prop('cottage_p_table',3.17,2.35,3.34,[.86,1.55]),
   prop('rug',-.55,-.25,3.85,null,0,{layer:'decal',wash:0xb7aa98}),
   prop('lamp_wall_back_off',-0.65,-5.46,.55,null,2.83,{layer:'wallart'}),
   prop('books_stack',2.77,-2.30,.64,null),
   prop('box_card_open',-4,2.97,1.0,[.42,.38]),
   {...prop('water_bottle',-3.14,3.04,.54,null),prop:true,id:'city-supply-water_bottle'},
  ],
  io:[
   note(-1.69,-3.62,'Folded bedspread','The covers are folded back. A stripe of window dust runs across the fabric.'),
   note(1.54,2.35,'Kitchen table','One bowl is turned up to catch the dust; the others were put away.'),
   supply(-3.14,3.04,'water_bottle','Water bottle',0,.35),
  ],
 },
 [office]:{
  ...base('Downtown records office',S,0xcad1c8),
  key:[0xbac9cc,.84,2.1,4.35,-3.2],acc:[0xb0a48f,.16,-3,2,1.5],
  items:[
   ...shell(3,3,'school_floor','hospital',[1]),
   // desk_phone is a complete authored desk with phone, ledger and shelf,
   // not a tiny loose telephone. Place it at full furniture scale.
   prop('desk_phone',2.77,-3.9,3.86,[2.03,.965]),
   prop('office_chair',2.88,-2.10,1.32,[.41,.43],0,{flip:true}),
   prop('booth_p_guard_desk',-4.17,-.43,3.24,[.675,1.26]),
   prop('filing_cabinet',-4.48,-4.0,1.42,[.55,.58]),
   prop('shelf_archive',-4.45,2.45,1.86,[.64,.76]),
   prop('bench_wood_se',3.24,3.55,2.06,[.82,.47]),
   prop('trash_can',4.44,.30,.88,[.37,.37]),
   prop('paper_stack',-.48,-.92,.90,null,0,{layer:'decal'}),
   prop('lamp_wall_left_off',-5.17,.68,.60,null,2.95,{layer:'wallart'}),
  ],
  io:[
    note(.12,-3.90,'Telephone','The cable runs beneath the desk. It has been pulled out of its socket.'),
    note(-2.95,-.43,'Water-stained files','The top few pages curled in the damp. Most of the writing ran into the paper.'),
    note(-3.45,-4.0,'Filing cabinet','The bottom drawer has rusted shut. There is nothing inside the open one.'),
  ],
 },
};

export const CITY_INTERIOR_ENV=Object.entries(CITY_INTERIORS).map(([id,r])=>({
 id,name:r.name,roofKind:id===flat?'wood':'concrete',baseOpenness:.18,
 // The flat has a card-mounted window on its solid wallpaper; modular
 // shop/office tiles already contain the window and need no duplicate card.
 windows:[{pos:[id===flat?2.2:0,id===flat?2.18:2.39,-(id===flat?5.54:S*1.5)+.08],size:id===flat?[1.65,1.16]:[1.93,1.64],facing:[0,0,-1],
 kind:'glass',hasGlass:true,nativeGlazing:id!==flat,card:id===flat,cardStyle:id===flat?'wood':'industrial'}],
 leaks:[],door:{pos:[r.exit[0],0,r.exit[1]],facing:[0,0,1],exterior:true,ajar:.12},
}));

// Downtown entrances are at the accessible pavement, not the building centre.
export const CITY_INTERIOR_DOORS=Object.freeze({
 city_office:{x:-32,z:885.4,name:'Enter the records office'},
 city_shop:{x:-17.1,z:885.4,name:'Enter the corner shop'},
 city_flat:{x:16.6,z:885.4,name:'Enter the flat'},
});
export function cityInteriorDoor(id){const d=CITY_INTERIOR_DOORS[id];return d?{x:d.x,z:d.z}:null;}
export function cityInteriorRestore(q,ix,iz){
 if(q?.map!==2||q.room!==9||!isCityInterior(q.building))return null;
 const r=CITY_INTERIORS[q.building],x=q.x-ix,z=q.z-iz;
 const safe=Number.isFinite(x+z)&&Math.abs(x)<r.irx-.4&&Math.abs(z)<r.irz-.4&&!r.items.some(i=>i.solid&&Math.abs(x-i.x)<i.solid[0]+.4&&Math.abs(z-i.z)<i.solid[1]+.4);
 return {id:q.building,x:ix+(safe?x:r.spawn[0]),z:iz+(safe?z:r.spawn[1])};
}
