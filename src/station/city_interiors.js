// Ordinary abandoned rooms; they use the native HUB floor/wall and prop art.
// Gameplay positions are relative to the existing interior origin.
const shop='city_shop',flat='city_flat',office='city_office';
export function isCityInterior(id){return id===shop||id===flat||id===office;}
const floor=(k,step,cols=2)=>Array.from({length:cols*2},(_,i)=>({
 k,x:(i%cols-(cols-1)/2)*step,z:(i<cols?-.5:.5)*step,layer:'floor',
}));
const wall=(k,x,z,flip=false)=>({k,x,z,flip,layer:'wall'});
const prop=(k,x,z,W,solid,y=0)=>({k,x,z,W,...(solid?{solid}:{}),...(y?{y}:{})});
const note=(dx,dz,n,note)=>({dx,dz,n,note,t:'n'});
const supply=(dx,dz,id,n,food,water)=>({
 dx,dz,n,t:'c',propId:'city-supply-'+id,takeKey:'city-room:'+id,
 p:{id,n,food,water,msg:'Still sealed when I found it.'},
});
const base=(name,step,tint)=>({
 name, flatFloor:step, icx:2.05,icz:2.05,irx:step-.17,irz:step-.17,zm:.55,
 spawn:[.05,3.15],exit:[.05,4.35],exitLabel:'Step back onto the street',
 tint,key:[0xb6c9cf,.83,1.4,4.2,-3],acc:[0xb6a288,.23,-3,2.5,2],glows:[],
});
export const CITY_INTERIORS = {
 [shop]:{
  ...base('Abandoned corner shop',4.94,0xcdd1c2),
  items:[
   ...floor('shed_s_floor_panel',4.94),
   wall('depot_s_open_personnel',-2.47,-4.94,true),
   wall('depot_s_closed_roller',2.47,-4.94,true),
   wall('depot_s_left_wall',-4.94,-2.47,true),wall('depot_s_left_wall',-4.94,2.47,true),
   prop('booth_p_guard_desk',-2.84,1.05,3.28,[1.01,.69]),
   prop('cabinet_wood_se_closed',2.94,-3.7,1.8,[.67,.45]),
   prop('cabinet_wood_se_closed',1.03,-3.7,1.8,[.67,.45]),
   prop('crate_stack',3.48,1.65,1.65,[.6,.66]),
   prop('box_card_open',2.94,2.75,1.16,[.4,.44]),
   prop('drawer_unit_sw_open',-3.67,-2.8,1.54,[.69,.5]),
   prop('ledger',-2.69,1.04,.54,null,.94),
   { ...prop('tinned_food',2.94,2.73,.55,null,.26),prop:true,id:'city-supply-tinned_food' },
  ],
  io:[
   note(-1.46,1.05,'Shop counter','The laminate has lifted at the corners. There are no coins left in the open drawer.'),
   note(2.94,-2.8,'High shelves','The low shelves are swollen and crooked. Up here the wood stayed dry.'),
   supply(2.34,2.72,'tinned_food','Tinned food',.35,0),
  ],
 },
 [flat]:{
  ...base('Street-level flat',5.54,0xdfcfbd),irx:5.36,irz:5.36,
  spawn:[.14,3.6],exit:[.14,4.85],key:[0xe2cf9e,.8,-1.9,4.2,-2.6],acc:[0xa3b1bc,.22,2.5,2.5,-.8],
  items:[
   ...floor('cottage_s_floor',5.54),
   wall('cottage_s_right_wall',-2.77,-5.54),wall('cottage_s_right_wall',2.77,-5.54),
   wall('cottage_s_left_wall',-5.54,-2.77),wall('cottage_s_door_wall',-5.54,2.77,true),
   prop('cottage_p_bed',-3.25,-2.39,3.62,[1.08,1.25]),
   prop('cottage_p_armchair',2.3,-1.3,2.28,[.78,.85]),
   prop('cottage_p_wardrobe',-4.41,.42,1.8,[.64,.58]),
   prop('cottage_p_table',2.86,2.23,2.85,[.84,.77]),
   prop('chair_wood_nw',3.75,2.72,1.0,[.29,.28]),
   prop('crockery_set',3.1,2.23,.67,null,.95),prop('book_open',2.5,2.08,.52,null,.95),
   prop('box_card_open',-3.8,2.3,1.0,[.42,.38]),
   { ...prop('water_bottle',-3.75,2.31,.54,null,.26),prop:true,id:'city-supply-water_bottle' },
  ],
  io:[
   note(-1.74,-2.63,'Folded bedspread','The covers are folded back. A stripe of window dust runs across the fabric.'),
   note(1.61,2.04,'Kitchen table','One bowl is turned up to catch the dust; the others were put away.'),
   supply(-3.14,2.31,'water_bottle','Water bottle',0,.35),
  ],
 },
 [office]:{
  ...base('Downtown records office',5.2,0xc0ccd0),irx:5.0,irz:5.0,
  key:[0xa8c5db,.84,2.1,4.35,-3.2],acc:[0xa49077,.16,-3,2,1.5],
  items:[
   ...floor('depot_s_floor_panel',5.2),
   wall('booth_s_right_wall_bulletin',-2.6,-5.2,true),wall('booth_s_right_wall_ajar',2.6,-5.2,true),
   wall('booth_s_left_wall_service',-5.2,-2.6,true),wall('booth_s_left_wall_service',-5.2,2.6,true),
   prop('booth_p_guard_desk',2.76,-.58,3.38,[1.03,.71]),
   prop('desk_phone',2.8,-.78,.75,null,.88),
   prop('papers_loose',2.48,-.36,.85,null,.89),
   prop('office_chair_ne',3.1,-1.89,1.14,[.38,.39]),
   prop('booth_p_guard_desk',-2.74,-2.36,3.18,[.99,.72]),
   prop('binder_stack',-2.81,-2.24,.64,null,.9),
   prop('cabinet_wood_sw_open',-4.1,.47,1.79,[.58,.60]),
   prop('bench_wood_se',-3.20,3.04,2.02,[.83,.46]),
  ],
  io:[
    note(1.27,-.44,'Telephone','The cable runs beneath the desk. It has been pulled out of its socket.'),
    note(-1.22,-2.24,'Water-stained files','The top few pages curled in the damp. Most of the writing ran into the paper.'),
    note(-3.16,1.08,'Filing cabinet','The bottom drawer has rusted shut. There is nothing inside the open one.'),
  ],
 },
};

export const CITY_INTERIOR_ENV=Object.entries(CITY_INTERIORS).map(([id,r])=>({
 id,name:r.name,roofKind:id===flat?'wood':'concrete',baseOpenness:.18,
 windows:[{pos:[id===flat?-1.8:2.2,2.18,-r.flatFloor+.08],size:[1.65,1.16],facing:[0,0,-1],
 kind:'glass',hasGlass:true,card:id===flat,cardStyle:id===flat?'wood':'industrial'}],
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
