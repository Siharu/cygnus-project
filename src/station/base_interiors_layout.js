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

// Named art from the existing location kit, with its published ground anchors
// and pixels/metre in assets/game/locations/sprites/anchors.json. Match the
// Drifter's indoor scale (1.4); the native kit is a 2.5m square grid.
const native=(w,h,ax,ay,ppm)=>({w,h,ax:ax/w,c:1-ay/h,W:w/ppm*1.4});
export const BASE_LOCATION_DEFS={
  army_floor:native(146,93,73,44,37.540942),
  army_wall:native(84,147,42,119,37.688206),
  army_window:native(86,148,43,120,37.944588),
  camp_floor:native(146,93,73,44,37.540942),
  camp_wall:native(84,147,42,119,37.688206),
  camp_window:native(86,148,43,120,37.944588),
  bunk:native(96,118,48,88,38.387647),
  mess_table:native(99,89,50,59,38.923309),
  kit_lockers:native(60,99,30,80,39.437223),
  log_bench:native(66,65,33,47,42.661042),
  aid_chest:native(72,68,36,47,41.696715),
};
export const BASE_RELAY_TEXTURES=['desk_phone','filing_cabinet','shelf_archive','wall_clock','paper_stack','trash_can','crate_blanket'];
const S=3.5,H=S/2;
function shell(cols,rows,style,backWindows=[],leftWindows=[]){
  const out=[],w=cols*S/2,d=rows*S/2;
  for(let i=0;i<cols;i++){
    const x=(i-(cols-1)/2)*S;
    for(let j=0;j<rows;j++)out.push({k:style+'_floor',x,z:(j-(rows-1)/2)*S,layer:'floor'});
    out.push({k:style+(backWindows.includes(i)?'_window':'_wall'),x,z:-d,layer:'wall'});
  }
  // Same native wall mesh mirrored at exactly the same anchor/pitch.
  // No mismatched corner, free-floating partition, or fake side door.
  for(let j=0;j<rows;j++)out.push({k:style+(leftWindows.includes(j)?'_window':'_wall'),x:-w,z:(j-(rows-1)/2)*S,layer:'wall',flip:true});
  return out;
}
const prop=(k,x,z,solid,o={})=>({k,x,z,solid,...o});
const read=(dx,dz,n,note)=>({dx,dz,n,note,t:'n'});
const room=(cols,rows,config)=>({
  flatFloor:S,icx:2.86,icz:2.86,irx:cols*S/2-.40,irz:rows*S/2-.40,
  zm:cols===4?.60:cols===3?.58:.49,exitLabel:'Step out into the yard',glows:[],...config
});

export const BASE_INTERIORS={
  // Plain, aligned concrete administration wing. A dead duty office;
  // neither the old cottage nor a functioning WNCORE operations room.
  army_command:room(4,3,{
    name:'Abandoned command post',spawn:[.4,3.55],exit:[.4,4.55],
    tint:0xc0c0b4,key:[0xc4c2b5,.76,2.6,4.5,.5],acc:[0x8296ab,.51,-4.5,2.6,-3.5],
    items:[
      ...shell(4,3,'army',[1,3],[1]),
      prop('booth_p_guard_desk',-4.45,-2.1,[1,1.87],{wash:0xbfbba9}),
      prop('booth_p_swivel_stool',-2.6,-.95,[.54,.54],{W:1.95,wash:0xb9ada0}),
      prop('filing_cabinet',-6.22,-4.35,[.65,.59],{W:1.58,wash:0xc1c4b6}),
      prop('desk_phone',3.40,-2.8,[1.88,.92],{W:3.58,wash:0xa9ac9e}),
      prop('crate_wood_closed',5.1,2.65,[.72,.72],{W:2.2,wash:0xa9a699}),
      prop('shelf_archive',-5.76,2.75,[.72,.68],{W:1.85,wash:0xc4c4b8}),
      prop('trash_can',5.85,-.40,[.37,.37],{W:.86,wash:0xbabeb1}),
      {k:'wall_clock',x:1.75,z:-5.17,y:3.08,W:.78,layer:'wallart',wash:0xc3c0b0},
      {k:'paper_stack',x:2.15,z:-1.44,W:.85,layer:'decal',wash:0xbcb9ab},
    ],
    io:[
      read(-2.75,-2.35,'Old duty desk','The drawer sticks. Rain marks have spread through the blank pages.'),
      read(4.58,-1.48,'Dead field telephone','The cable ends in a cut, tarnished wire. Nothing answers.'),
      read(2.15,-1.44,'Weathered chart','The ink has run beyond the paper. Only a corner of the grid survives.'),
      read(3.8,2.65,'Empty transit crate','The wood still bears an old stencil, too worn to read.'),
    ],
  }),
  // Stripped iron frame, blanket crate, a shared wooden bench and
  // plain field table. Empty aisle kept deliberately wide.
  army_mess:room(3,3,{
    name:'Abandoned mess and sleeping hut',spawn:[.1,3.6],exit:[.1,4.55],
    tint:0xc4bca9,key:[0xc9b494,.70,2.7,4.2,1.6],acc:[0x849aaf,.45,-3.4,2.2,-3.5],
    items:[
      ...shell(3,3,'camp',[0,2],[1]),
      prop('ruin_p_rusted_bed',-3.35,-3.15,[.76,1.46],{W:3.25,wash:0xb4b4a0}),
      prop('crate_blanket',-1,-3.15,[.60,.62],{W:1.56,wash:0xc4bdaa}),
      prop('cabinet_wood_sw_closed',-3.85,.2,[.88,.46],{W:2.10,wash:0xb6bca8}),
      prop('mess_table',2.18,-1.35,[1.63,.71],{wash:0xb5a890}),
      prop('bench_wood_se',2.18,.90,[1.04,.39],{W:2.15,wash:0xb5a890}),
      {k:'papers_loose',x:-1.7,z:1.5,W:.68,layer:'decal',wash:0xbcb69f},
    ],
    io:[
      read(-2.15,-1.1,'Rusted camp bed','Only the iron frame remains. Someone folded a blanket on the crate nearby.'),
      read(2.17,-.15,'Mess table','The rain-swollen boards are rough. Nobody has set a place for a long time.'),
      read(-2.4,.30,'Empty kit cupboard','The swollen wooden doors no longer close. The hinges have rusted through.'),
    ],
  }),
  // Separate storage hut. Containers line the wall, not the walking
  // aisle. Nothing is usable; no new rations or inventory objects.
  army_stores:room(2,2,{
    name:'Abandoned stores hut',spawn:[.8,1.85],exit:[.8,2.85],
    tint:0xbdbdac,key:[0xb9b79b,.60,1.4,4.3,1.8],acc:[0x84989b,.36,-1.2,2.3,-2.4],
    items:[
      ...shell(2,2,'camp',[],[0]),
      prop('depot_p_relay_parts',-1.85,-2.05,[.65,.75],{W:2.72,wash:0xa0a698}),
      prop('crate_stack',-2.03,.05,[.70,.72],{W:2.18,wash:0xa9a592}),
      prop('barrel_metal_olive',1.4,-2.12,[.39,.39],{W:1.05,wash:0xa4a797}),
      prop('crate_wood_closed',-1.95,1.93,[.78,.60],{W:2.12,wash:0xb7b5a4}),
      {k:'lamp_wall_back_off',x:.1,z:-3.43,y:2.92,W:.56,layer:'wallart',wash:0xb9bcac},
    ],
    io:[
      read(-.72,-2.05,'Collapsed store shelf','Loose bolts and spent cable. No useful supplies remain.'),
      read(-.9,.05,'Waterlogged cases','The insides have turned to grey pulp.'),
      read(.85,-1.55,'Dry metal drum','It sounds hollow when I tap it.'),
    ],
  }),
};

const door=(x,z)=>({pos:[x,0,z],facing:[0,0,1],exterior:true,ajar:.78});
// Match the actual four-pane native window opening (1.38×1.17m at
// 1.12m floor height), scaled with the room, not a card on the wall.
const win=(x,z,axis)=>({pos:[x,2.39,z],size:[1.93,1.64],facing:axis==='x'?[-1,0,0]:[0,0,-1],kind:'glass',hasGlass:true,nativeGlazing:true,card:false});
export const BASE_INTERIOR_ENV=[
  {id:'army_command',name:BASE_INTERIORS.army_command.name,roofKind:'concrete',baseOpenness:.32,
   windows:[win(-H,-1.5*S,'z'),win(3*H,-1.5*S,'z'),win(-2*S,0,'x')],
   leaks:[{pos:[.4,-2.5],rate:.24},{pos:[-4.6,2.3],rate:.14}],door:door(.4,1.5*S)},
  {id:'army_mess',name:BASE_INTERIORS.army_mess.name,roofKind:'tin',baseOpenness:.24,
   windows:[win(-S,-1.5*S,'z'),win(S,-1.5*S,'z'),win(-1.5*S,0,'x')],
   leaks:[{pos:[.57,1.9],rate:.24},{pos:[-4.1,2.4],rate:.19}],door:door(.1,1.5*S)},
  {id:'army_stores',name:BASE_INTERIORS.army_stores.name,roofKind:'tin',baseOpenness:.16,
   windows:[win(-S,-H,'x')],leaks:[{pos:[.2,-.85],rate:.26},{pos:[1.7,1.4],rate:.16}],door:door(.8,S)},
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
