// Authored rooms for the three surviving roofs at the optional abandoned base.
// Native, already-painted furniture and cutaway walls; no active power,
// replenishing stock, mission gates or lore answers hiding inside.
export const BASE_DOOR_APPROACHES=Object.freeze({
  army_command:Object.freeze([-9,-7.3]),
  army_mess:Object.freeze([17.5,1]),
  army_stores:Object.freeze([-15,6.6]),
});
export function isBaseInterior(id){return typeof id==='string'&&Object.hasOwn(BASE_DOOR_APPROACHES,id);}
export function baseDoorPosition(id,origin=6000){
  if(!isBaseInterior(id))return null;
  const [x,z]=BASE_DOOR_APPROACHES[id];return {x:origin+x,z:origin+z};
}
const names={
  army_command:['Command post','The door is swollen, but the latch no longer catches.'],
  army_mess:['Mess hut','The boards around the entrance are dark from years of rain.'],
  army_stores:['Stores hut','The padlock has rusted apart. The latch is loose.'],
};
export function baseDoorObjects(origin=6000){
  return Object.keys(BASE_DOOR_APPROACHES).map(id=>{
    const at=baseDoorPosition(id,origin),[name,note]=names[id];
    return {...at,n:'Enter '+name.toLowerCase(),src:name,note,t:'b',b:id,returnAt:{...at}};
  });
}

// Same square-tile dimensions as the original HUB cutaway renderer.
const S=5.54,H=S/2;
function shell(cols,rows,floor,backs,lefts){
  const out=[],w=cols*S/2,d=rows*S/2;
  for(let i=0;i<cols;i++){
    const x=(i-(cols-1)/2)*S;
    for(let j=0;j<rows;j++)out.push({k:floor,x,z:(j-(rows-1)/2)*S,layer:'floor'});
    out.push({k:backs[i%backs.length],x,z:-d,layer:'wall'});
  }
  for(let j=0;j<rows;j++)out.push({k:lefts[j%lefts.length],x:-w,z:(j-(rows-1)/2)*S,layer:'wall'});
  return out;
}
const prop=(k,x,z,solid,o={})=>({k,x,z,solid,...o});
const wall=(k,x,z,y,o={})=>({k,x,z,y,layer:'wallart',...o});
const read=(dx,dz,n,note)=>({dx,dz,n,note,t:'n'});
const room=(cols,rows,config)=>({
  flatFloor:S,icx:2.86,icz:2.86,irx:cols*S/2-.40,irz:rows*S/2-.40,
  zm:cols===3?.63:cols===2?.59:.48,exitLabel:'Step out into the yard',glows:[],...config
});

export const BASE_INTERIORS={
  // Concrete administration wing: no WNCORE terminal, only a dead wired
  // telephone and a ruined local duty desk, long stripped of useful records.
  army_command:room(3,2,{
    name:'Abandoned command post',spawn:[.4,3.45],exit:[.4,4.85],
    tint:0xb9b8ae,key:[0xc4c2b5,.66,2.6,5,.5],acc:[0x8296ab,.48,-4.5,2.6,-3.5],
    items:[
      ...shell(3,2,'depot_s_floor_panel',['booth_s_right_wall_bulletin','booth_s_right_wall_ajar','booth_s_right_wall_bulletin'],['booth_s_left_wall_service']),
      prop('booth_p_guard_desk',-5.3,-.9,[1,1.87],{wash:0xb3af9a}),
      prop('booth_p_swivel_stool',-2.85,-.2,[.54,.54],{W:1.95,wash:0xb9a99b}),
      prop('cabinet_wood_sw_closed',-5.7,-4.35,[.85,.73],{wash:0x969c8b}),
      prop('cottage_p_table',2.65,-2.7,[1.08,1.95],{wash:0x9f9b88}),
      prop('chair_wood_ne',.8,-2.4,[.52,.52],{wash:0xa2a499}),
      prop('drawer_unit_sw_closed',6.35,-3.9,[.66,.66],{wash:0x97988b}),
      prop('box_card_closed',-6.45,2.8,[.54,.54],{wash:0x8e8677}),
      prop('crate_wood_closed',6.25,1.9,[.82,.82],{wash:0x9a998c}),
      wall('booth_p_field_telephone',-8.1,-3.15,2.15,{W:2.5,flip:true,wash:0x999f95}),
      wall('wtch_p_pinned_map',2.75,-5.17,1.9,{W:2.9,wash:0xb7ab8a}),
      {k:'ledger',x:-5.2,z:-1.28,y:1.3,top:1,W:.62,wash:0xaaa69a},
      {k:'papers_loose',x:1.5,z:1.9,W:.66,wash:0x9b9580},
    ],
    io:[
      read(-4.15,-.1,'Old duty desk','The drawer sticks. Rain marks have spread through the blank pages.'),
      read(-6.7,-2.85,'Dead field telephone','The cable ends in a cut, tarnished wire. Nothing answers.'),
      read(2.75,-.75,'Weathered chart','The ink has run beyond the paper. Only a corner of the grid survives.'),
      read(5.5,1.5,'Empty transit crate','The wood still bears an old stencil, too worn to read.'),
    ],
  }),
  // Barracks and mess room: much smaller and mostly empty. The iron
  // camp beds and cracked communal table are not surviving operators' furniture.
  army_mess:room(2,2,{
    name:'Abandoned mess and sleeping hut',spawn:[.65,3.35],exit:[.65,4.85],
    tint:0xc0b9a9,key:[0xc9b494,.64,2.7,4.6,1.6],acc:[0x849aaf,.42,-3.4,2.2,-3.5],
    items:[
      ...shell(2,2,'cottage_s_floor',['cottage_s_right_wall','cottage_s_right_wall'],['cottage_s_left_wall']),
      prop('ruin_p_rusted_bed',-3.35,-3.18,[.9,1.50],{W:3.8,wash:0x969f94}),
      prop('ruin_p_rusted_bed',-.55,-3.18,[.9,1.50],{W:3.8,wash:0xa59c87}),
      prop('cottage_p_table',2.75,-1.32,[.91,1.63],{W:3.55,wash:0xada696}),
      prop('bench_wood_sw',2.67,1.18,[1.12,.34],{W:2.17,wash:0x999181}),
      prop('cottage_p_wardrobe',-4.25,.6,[.65,.84],{W:2.12,wash:0x9d9e90}),
      prop('box_card_open',-3.6,3.5,[.50,.46],{W:1.45,wash:0x9c9788}),
      {k:'cup_tin',x:2.72,z:-1.65,y:1.3,top:1,wash:0xc0b8a2},
      {k:'bowl',x:2.94,z:-.95,y:1.3,top:1,wash:0x988e7c},
      wall('lamp_wall_back_off',3.8,-5.2,2.65,{W:.67,wash:0xb3ac9e}),
    ],
    io:[
      read(-2,-1.05,'Rusted camp beds','The springs have rusted through. They would have been cold even when this place was occupied.'),
      read(2.9,.34,'Mess table','An old cup, an empty bowl. Just dirt in both now.'),
      read(-3.2,.8,'Empty kit cupboard','The shelves are bare, apart from paper stuck to the back.'),
    ],
  }),
  // A narrow roofed store: shelf and containers sized so the central
  // aisle and exterior door cannot be blocked by their art or colliders.
  army_stores:room(1,2,{
    name:'Abandoned stores hut',spawn:[1.25,3.2],exit:[1.25,4.85],
    tint:0xb6b8a7,key:[0xb9b79b,.53,1.6,4.9,2.1],acc:[0x84989b,.32,-1.2,2.3,-3.6],
    items:[
      ...shell(1,2,'shed_s_floor_panel',['shed_s_right_corrugated'],['shed_s_left_corrugated']),
      prop('depot_p_relay_parts',-1.27,-3.55,[.65,.70],{W:2.72,wash:0x929d90}),
      prop('crate_stack',-1.45,-.25,[.64,.72],{W:2.18,wash:0xa4a18e}),
      prop('pallet',-1.30,3.25,[.67,.70],{W:2.05,wash:0xa09c89}),
      prop('barrel_metal_olive',1.25,-3.83,[.39,.39],{W:1.05,wash:0xa4a797}),
      {k:'extension_cord_coil',x:-1.25,z:1.6,W:.83,wash:0x999d91},
    ],
    io:[
      read(-.12,-3.55,'Collapsed store shelf','Loose bolts and spent cable. No useful supplies remain.'),
      read(-.32,-.25,'Waterlogged cases','The insides have turned to grey pulp.'),
      read(.45,-3.92,'Dry metal drum','It sounds hollow when I tap it.'),
    ],
  }),
};

const door=(x,z)=>({pos:[x,0,z],facing:[0,0,1],exterior:true,ajar:.78});
const win=(x,y,z,sx,sy,facing,card=false)=>({pos:[x,y,z],size:[sx,sy],facing,kind:'glass',hasGlass:true,card, ...(card?{cardStyle:'wood',artNote:'Small timber window light card in the painted hut wall.'}:{})});
export const BASE_INTERIOR_ENV=[
  {id:'army_command',name:BASE_INTERIORS.army_command.name,roofKind:'concrete',baseOpenness:.34,
   windows:[win(-3*S/2,2.9,-H,3.8,1.65,[-1,0,0]),win(-3*S/2,2.9,H,3.8,1.65,[-1,0,0])],
   leaks:[{pos:[4.7,-3.9],rate:.13}],door:door(.4,2*H)},
  {id:'army_mess',name:BASE_INTERIORS.army_mess.name,roofKind:'tin',baseOpenness:.24,
   windows:[win(H,2.55,-S,1.75,1.4,[0,0,-1],true)],leaks:[{pos:[3.85,-3.5],rate:.20}],door:door(.65,S)},
  {id:'army_stores',name:BASE_INTERIORS.army_stores.name,roofKind:'tin',baseOpenness:.13,
   windows:[],leaks:[{pos:[-1.2,-1.9],rate:.22}],door:door(1.25,S)},
];

// Resume a recognized Map 7 room at its exact valid local coordinates. If
// dimensions change or an older save lands in a new obstacle, use room spawn.
// Never hand the overworld a location near the shared off-map interiors.
export function baseRoomRestore(q,ix,iz){
  if(q?.map!==7||q.room!==9||!isBaseInterior(q.building))return null;
  const id=q.building,r=BASE_INTERIORS[id],x=q.x-ix,z=q.z-iz;
  const clear=Number.isFinite(q.x)&&Number.isFinite(q.z)&&Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=r.irx&&Math.abs(z)<=r.irz&&
    !r.items.some(it=>it.solid&&Math.abs(x-it.x)<it.solid[0]+.4&&Math.abs(z-it.z)<it.solid[1]+.4);
  return {id,x:ix+(clear?x:r.spawn[0]),z:iz+(clear?z:r.spawn[1])};
}
