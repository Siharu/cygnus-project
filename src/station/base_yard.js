// Local metres. Positive Z points toward the embankment.
export const yardKit=[
 ['command_post',-9,-14],['mess_hut',11,-2,3],['mess_hut',-15,3,1,true,.78],
 ...[9,16].flatMap(x=>[['ridge_tent',x,-14,0]]),
 ['log_bench',17,-4,1],['log_bench',21,-4,1],['fire_ring',19,-4],
 ['sandbags',-13,-7],['sandbags',-5.6,-7],['sandbags',-15,-8,1],
 ['kit_lockers',-15,7.2],['aid_chest',-12.9,7.2],['munitions_case',-11,7.2],
 ['fuel_drums',-20,10],['fuel_drums',-18.5,10],['fuel_drums',-20,11.5],
 ['kit_lockers',-19,-11,1],['fuel_drums',-19,-13],
 ['aid_chest',-7,11],['munitions_case',-7,12.3,1],
 ['sandbags',-5,16,1],['sandbags',5,16,1],
 ['sandbags',-16,15],['sandbags',-13,15],['sandbags',16,15],['sandbags',19,12.7]
];
export const BASE_PERIMETER_RUNS=[[-24,19,13,0,-3,[6]],[24,19,13,0,-3,[10]],[-24,-20,16,3,0,[13]],[-24,19,7,3,0],[3,19,7,3,0]];
export function buildYard(T,add,solid,model=()=>null){
 const olive=0x515344,iron=0x303433,rust=0x764f38,canvas=0x626350,black=0x202321,
 glass=0x304046,cream=0xb6aa80,grey=0x79766a;
 // One draw per structure, including the small trim and corrosion chips.
 function assembly(key,x,z,turn,make){
  const replacement=model(key,x,z,turn);
  if(replacement){replacement.position.set(x,0,z);replacement.rotation.y=turn;replacement.userData.collisionOwner='army:'+key+':'+x+':'+z;add(replacement);return;}
  const vertices=[],colors=[],normals=[],unit=new T.BoxGeometry().toNonIndexed();
  const v=new T.Vector3(),c=new T.Color(),rot=new T.Euler();
  function part(a,b,d,w,h,l,color,tilt=0,roll=0){
   rot.set(tilt,0,roll);
   c.setHex(color);
   for(let i=0;i<36;i++){
    v.fromBufferAttribute(unit.attributes.position,i).multiply(new T.Vector3(w,h,l)).applyEuler(rot);
    vertices.push(v.x+a,v.y+b,v.z+d);
    v.fromBufferAttribute(unit.attributes.normal,i).applyEuler(rot);
    normals.push(v.x,v.y,v.z);
    const t=.94+.06*Math.sin(Math.floor(vertices.length/18)*7);
    colors.push(c.r*t,c.g*t,c.b*t);
   }
  }
  make(part);unit.dispose();
  const g=new T.BufferGeometry();
  for(const [k,arr] of Object.entries({position:vertices,normal:normals,color:colors}))g.setAttribute(k,new T.Float32BufferAttribute(arr,3));
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.93}));
  m.position.set(x,0,z);m.rotation.y=turn;m.name='army_'+key;m.userData.collisionOwner='army:'+key+':'+x+':'+z;add(m);
 }
 function truck(x,z,angle,covered){
  solid(x,z,1.23,3.05,covered?2.8:2.46,covered?'truck_covered':'truck_open');
  assembly(covered?'truck_covered':'truck_open',x,z,angle,p=>{
   p(0,.68,0,1.94,.36,5.98,iron);
   p(0,1.24,2.31,1.95,.75,1.37,olive);p(0,1.34,1,2.04,.93,1.35,olive);
   p(0,2,1,1.94,.64,1.23,glass);p(0,2.39,1,2.15,.15,1.47,olive);
   for(const s of [-1,1]){
    for(const a of [.43,1.58])p(s*.97,2,a,.095,.72,.1,olive);
    p(s*1.02,1.41,-1.34,.1,.92,3.25,olive);
    for(let j=0;j<6;j++)p(s*1.08,1.4,-2.85+j*.59,.05,1,.074,j%2?iron:rust);
    for(const a of [-2,-1,2.1]){
     for(let i=0;i<4;i++)p(s*1.01,.51,a,.38,.96,.4,black,i*Math.PI/4);
     p(s*1.22,.51,a,.07,.44,.44,iron);
    }
    p(s*.77,1.25,3.01,.28,.21,.06,cream);
    p(s*.85,.78,-3.02,.23,.15,.08,0x7e3021);
   }
   p(0,.98,-1.33,2,.15,3.26,rust);p(0,1.35,-2.96,2,.82,.12,olive);
   p(0,.8,3,2.25,.23,.2,iron);
   for(let i=-4;i<=4;i++)p(i*.13,1.25,3.01,.065,.54,.04,black);
   if(covered){
    p(0,2.17,-1.31,2.05,1.05,3.29,canvas);
    for(const s of [-1,1])p(s*.52,2.73,-1.31,1.11,.14,3.4,canvas,0,-s*.2);
    for(let i=-2;i<=2;i++)p(0,2.86,-1.31+i*.74,.12,.045,.055,iron);
   }else for(let i=0;i<3;i++)p(i%2?.44:-.46,1.35,-2.3+i*.82,.78,.6,.68,i===1?rust:canvas);
  });
 }
 truck(8,9.7,0,true);truck(12,9.5,Math.PI-.055,false);
 function post(x,z,y){
  solid(x,z,1.3,1.3,y+2.45,y<1?'guard_post':'watchtower');
  assembly(y<1?'guard_post':'watchtower',x,z,0,p=>{
   for(const i of [-1,1])for(const j of [-1,1])p(i*1.16,(y+2.3)/2,j*1.16,.15,y+2.3,.15,iron);
   for(const i of [-1,1]){
    p(i*1.2,y+.6,0,.12,1.2,2.46,olive);p(0,y+.6,i*1.2,2.4,1.2,.12,olive);
    if(y>1){
     p(i*1.16,y*.5,0,.1,y*1.18,.1,rust,.55);
     p(0,y*.5,i*1.16,.1,y*1.18,.1,rust,0,-.55);
    }
   }
   p(0,y,0,2.66,.19,2.66,iron);p(0,y+2.33,0,3.04,.18,3.04,olive);
   for(let i=-6;i<=6;i++)p(i*.23,y+2.44,0,.04,.045,3,iron);
   if(y<1){p(0,y+1.73,0,2.31,1.06,2.31,glass);p(0,y+.62,1.27,1.1,.44,.04,cream);}
  });
 }
 post(-6.9,15,.12);post(-20,-17,3.65);post(20,15,3.65);
 for(const [x,z] of [[-2.1,17],[2.1,13.8]]){
  solid(x,z,1.83,.38,1,'barrier');
  assembly('barrier',x,z,0,p=>{
   p(0,.2,0,3.65,.4,.76,grey);p(0,.68,0,3.6,.61,.41,grey);
   for(let i=-3;i<=3;i++)p(i*.48,.7,0,.21,.57,.43,i%2?cream:iron,0,-.34);
  });
 }
 solid(-17,-15,.54,.54,8,'signal_mast');
 assembly('signal_mast',-17,-15,0,p=>{
  for(const s of [-1,1])p(.37*s,4,0,.09,8,.09,iron);
  for(let j=0;j<13;j++)p(0,.36+j*.59,0,.058,.95,.058,j%3?iron:rust,0,j%2?.89:-.89);
  p(0,8.1,0,2.3,.12,.12,iron);p(0,8.85,0,.06,2.3,.06,iron);
 });
 solid(-16.9,-11,1.1,.71,1.5,'generator');
 assembly('generator',-16.9,-11,0,p=>{
  p(0,.75,0,2.2,1.5,1.4,olive);p(0,1.55,0,2.29,.1,1.48,rust);
  for(let j=0;j<7;j++)p(.4,.36+.13*j,.71,1,.06,.045,black);
  p(-.78,1.83,0,.16,.8,.16,iron);
 });
}
