// Physical deck geometry and real opening collision generated from the room plan.
// The two texture atlases are original fitted pixel-art families, not screenshot billboards.
export function deckGeometry(D,A){
 const {box,plane,fitBox,fitFace,wall,rail,pipe,post,solid,context,glass,fan}=A
 const [x,z,w,d]=D.rect, x1=x+w,z1=z+d
 const floor=(a,b,c,e,y=0)=>{box(a+c/2,b+e/2,y-.26,c,e,.25,'hull','floor')
 // Radar deck is one metre-aligned weathered steel plan, not stretched
 // repeating 32×80 artwork. The backing slab and its collision are unchanged.
 if(D.roof)fitFace('weather_roof_plan',[[a,y-.006,b+e],[a+c,y-.006,b+e],[a+c,y-.006,b],[a,y-.006,b]],.95)
 else for(let i=a;i<a+c;i+=2.8)for(let j=b;j<b+e;j+=2.8)fitFace((D.engine||D.hold||D.catwalk)?'deck_flat':'interior_floor',[[i,y-.006,Math.min(j+2.8,b+e)],[Math.min(i+2.8,a+c),y-.006,Math.min(j+2.8,b+e)],[Math.min(i+2.8,a+c),y-.006,j],[i,y-.006,j]],.95)}
 if(D.engine){
  // Actual recessed engine foundation; no solid floor plane across the pit.
  const px=-44.8+6.6, pz=-6.5+3.2, a=px-3.82,b=px+3.82,c=pz-1.67,e=pz+1.67
  floor(x,z,a-x,d);floor(b,z,x1-b,d);floor(a,z,b-a,c-z);floor(a,e,b-a,z1-e);floor(a,c,b-a,e-c,-1.32)
  box(a,(c+e)/2,-1.3,.1,e-c,1.3,'iron');box(b,(c+e)/2,-1.3,.1,e-c,1.3,'iron')
  box((a+b)/2,c,-1.3,b-a,.1,1.3,'iron');box((a+b)/2,e,-1.3,b-a,.1,1.3,'iron')
 }else if(!D.catwalk)floor(x,z,w,d)
 if(D.id===18||D.id===19)for(const [a,b,c,e] of D.outside){
  fitFace(D.id===18?'weather_officers_plan':'weather_bridge_plan',[[a,.006,b+e],[a+c,.006,b+e],[a+c,.006,b],[a,.006,b]],.96)
 }
 const markedStair=(px,pz,label)=>{
   // Small visible opening and descending/ascending treads. Runtime transition
   // occurs on the landing in front of the staircase, not inside a solid box.
   const xx=px+.52,zz=pz+.24
   plane('iron',xx-.5,.009,zz-.6,1.0,1.2,.72)
   for(let i=0;i<5;i++)box(xx,zz+(i-2)*.16,.03+i*.08,.86,.14,.08,'rail','plate')
   for(let j of [-1,1]){post(xx+j*.45,zz-.4,0,.95,.07,'cream');post(xx+j*.45,zz+.4,0,.95,.07,'cream');pipe([xx+j*.45,.93,zz-.4],[xx+j*.45,.93,zz+.4],.046,'cream')}
   post(xx-.53,zz,0,1.66,.10,'rail');box(xx-.53,zz,1.58,.19,.18,.25,'lamp')
 }
 function around(a,b,c,e,door,label){
  const h=D.id===19?2.7:D.id===18?2.9:D.engine?4.1:3.55,th=.16,type=D.engine?'bulkhead_engine':'bulkhead_plain'
  function side(which,coord,len,start,along){
   // All portals have a solid jamb; upper header remains above the body.
   let opens=door.includes(which),q=start+len*.5;
   if(D.id===19&&label==='Wheelhouse'&&which==='E'){
    wall(coord,start+len/2,th,len,.96,'bulkhead_plain')
    for(let i=0;i<6;i++){
     const z=start+(i+.5)*len/6;
     glass(coord,z,.075,len/6-.095,1.48,1.04)
     post(coord,start+i*len/6,0,2.70,.10,'cream')
    }
    post(coord,start+len,0,2.70,.10,'cream')
    box(coord,start+len/2,2.55,th,len,.15,'cream');return
   }
   if(D.id===19&&label==='Wheelhouse'&&which==='W')q=start+len*.86
   // Bridge wing access: opening to weather on the outer edges, not blind walls.
   const add=(s,t)=>{if(t-s>.055){const mid=(s+t)/2;wall(along?mid:coord,along?coord:mid,along?t-s:th,along?th:t-s,h,type)}}
   if(!opens){add(start,start+len);return}
   const width=Math.min(1.72,len-.30),lo=q-width/2,hi=q+width/2
   add(start,lo);add(hi,start+len)
   const cx=along?q:coord,cz=along?coord:q
   context(cx,cz,along?width:th,along?th:width,()=>{
     fitBox(cx,cz,2.24,width,th,h-2.24,'bulkhead_plain',false,!along)
   })
  }
  side('N',b,c,a,true);side('S',b+e,c,a,true);side('W',a,e,b,false);side('E',a+c,e,b,false)
 }
 if(D.roof){
  rail(x,z,x1,z,0);rail(x,z1,x1,z1,0);rail(x,z,x,z1,0);rail(x1,z,x1,z1,0)
  post(-30,-1.1,0,8.9,.28,'rail');fitBox(-30,-1.1,3.1,3.7,1.1,2.5,'radar_scanner_mast')
  for(const [i,xx] of [-32.5,-27.2].entries())fan(xx,-4.3,0,2.1,1.1,1.1,true,{seed:i})
 }else if(D.hold){
  for(let a=x+2;a<x1-2;a+=5.0){
   for(let s of [-1,1]){fitBox(a,s*7.65,0,4.95,.30,4.7,'cargo_hold_ribbed_wall_bay',true);post(a,s*7.4,0,4.7,.18,'iron')}
  }
  wall(x+.14,0,.28,15.3,4.7,'bulkhead_engine');wall(x1-.14,0,.28,15.3,4.7,'bulkhead_engine')
  // Continuous actual bulkhead separating the two hold compartments,
  // with a usable central opening. Cargo is sparse and sides remain open.
  for(const s of [-1,1])wall(-1.9,s*5.1,.28,5.3,4.7,'bulkhead_engine')
  fitBox(-1.9,0,3.7,6.4,.35,.85,'sliding_cargo_bulkhead',false,true)
  for(const [a,b] of [[-15,4],[-9,4],[-9,-4],[9,4],[18,4],[27,-4],[31,4]]){
   fitBox(a,b,0,3.0,1.30,1.40,'strapped_cargo_pallet',true)
  }
  for(let a of [-17,-3,9,21,33])for(let s of [-1,1])box(a,s*7.28,3.7,.5,.19,.18,'lamp')
  fitBox(-21.3,-7.25,0,.65,.28,4.6,'caged_maintenance_ladder')
 }else if(D.catwalk){
  // Real solid narrow grating with railing above the open hold, not a fake
  // second full-width floor. Reuse native steel textures and the painted rail.
  rail(x,z,x1,z,0);rail(x,z1,x1,z1,0);rail(x,z,x,z1,0);rail(x1,z,x1,z1,0)
  // Physical open grating with horizontal frame and transverse treads.
  for(const zz of [z+.08,z1-.08])box((x+x1)/2,zz,-.13,w,.15,.14,'iron','plate')
  for(let a=x+.12;a<x1;a+=.34)box(a,(z+z1)/2,-.07,.13,d-.10,.07,'rail','plate')
  for(let a=x+2;a<x1;a+=4.3)pipe([a,-.12,z],[a,-.12,z1],.08,'rail')
  for(let a=x;a<x1;a+=4.4)fitFace('grated_maintenance_catwalk_front',[[a,-.41,z1],[Math.min(a+4.4,x1),-.41,z1],[Math.min(a+4.4,x1),.0,z1],[a,.0,z1]],.89,[[0,1],[1,1],[1,.61],[0,.61]])

  // Distant hold floor and freight visible through the open side. They are
  // cosmetic geometry, not collision on the upper walkway.
  box((x+x1)/2,0,-3.76,w,15,.22,'hull','deck')
  // The catwalk is welded onto actual ribbed hold walls with steel supports,
  // not floating above a detached miniature cargo floor.
  for(let a=x+2.45;a<x1;a+=4.9){
   const span=Math.min(4.9,x1-a+2.45)
   fitBox(a,-7.68,-3.5,span,.28,5.0,'cargo_hold_ribbed_wall_bay')
   fitBox(a,7.48,-3.5,span,.28,3.1,'cargo_hold_ribbed_wall_bay')
   post(a,-7.35,-3.5,3.5,.26,'iron')
   pipe([a,-2.1,-7.35],[a,-.12,-5.45],.105,'rail')
  }
  for(let a of [x+.11,x1-.11])box(a,0,-3.5,.20,15,3.15,'iron','plate')
  for(let a of [-15,-9,9,18,27,31])fitBox(a,3.8,-3.5,3,1.3,1.4,'strapped_cargo_pallet')
 }else{
  for(const r of D.rooms){
    around(...r.rect,r.door,r.label)
    for(const f of r.props){const [rx,rz]=r.rect,px=rx+f.x,pz=rz+f.z
      if(f.id==='deck_crate'){box(px,pz,0,f.w,f.d,f.h,'crate','crate',true);continue}
      // The full-height primary engine physically recesses 1.3m into the
      // base foundation. Its visible shape is not scaled into a tiny motor.
      const y=f.id==='main_propulsion_engine'?-1.3:0
      fitBox(px,pz,y,f.w,f.d,f.h,f.id,true,f.turn)
    }
    const [a,b,c,e]=r.rect
    if(/Crew cabin/.test(r.label)){
     // Two upper bunk frames and mattresses echo the accepted berth art.
     for(const f of r.props.filter(p=>p.id==='crew_single_berth')){
      fitBox(a+f.x,b+f.z,1.05,f.w,f.d,1.10,'crew_single_berth')
     }
     box(a+c-.20,b+e*.5,1.55,.11,.6,.85,'chart','wood')
    }
    if(r.label==='Galley'){
      // A small wall-mounted extractor hood and working counter; separate old texture faces.
      box(a+1.28,b+.65,2.25,2.1,.75,.34,'vent','plate')
      box(a+3.18,b+.58,0,1.02,.65,.89,'plate','iron',true)
    }
    if(r.label==='Infirmary')context(a+.2,b+1.1,.22,.68,()=>box(a+.2,b+1.1,1.7,.22,.65,.56,'cream','plate'))
    if(r.label==='Captain’s cabin'){
      context(a+c-.13,b+e*.5,.22,1.16,()=>box(a+c-.20,b+e*.5,1.55,.14,1.16,.83,'chart','wood'))
      context(a+c*.5,b,.9,.22,()=>box(a+c*.5,b+.17,1.6,.95,.17,.78,'paw','wood'))
    }
    // One painted warm lamp at the wall, batched with cutaway-aware walls.
    context(a+c/2,b,.4,.2,()=>box(a+c/2,b+.14,2.35,.65,.20,.18,'lamp'))
  }
  if(D.id===18||D.id===19){
    rail(x,z,x1,z,0);rail(x,z1,x1,z1,0);rail(x,z,x,z1,0);rail(x1,z,x1,z1,0)
    if(D.id===18)for(let s of [-1,1]){
      const zz=s<0?-8.6:6.25
      // Real deck and rail support: davit boat sits at the outboard edge.
      fitBox(-39,zz,0,7.0,1.1,2.35,'enclosed_lifeboat_davit',true)
      fitBox(-31,zz,0,2.0,.72,.9,'liferaft_canister_cradle',true)
      fitBox(-43.2,zz,0,.8,.38,1.2,'lifebuoy_rope_stand')
    }
    if(D.id===19){for(let a of [-34,-29,-25.5])post(a,-7.6,0,1.1,.10,'rail')}
  }
 }
 for(const [to,px,pz,label] of D.exits)markedStair(px,pz,label)
}
