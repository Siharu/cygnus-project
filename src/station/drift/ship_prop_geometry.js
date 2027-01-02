// Shaped equipment using the accepted axial sprite atlas, cropped onto individual
// volumes rather than baking an orthographic silhouette onto a rectangular box.
// Geometry coordinates are normalized to the old footprint and collision dimensions.
const crop=(u0=0,v0=0,u1=1,v1=1)=>[[u0,v1],[u1,v1],[u1,v0],[u0,v0]]
const part=(key,u0,v0,u1,v1)=>({key,uv:crop(u0,v0,u1,v1)})
export const SHAPED_SHIP_PROPS=Object.freeze([
 'mess_table','mess_bench','captain_desk','crew_single_berth','captain_bunk','crew_lockers',
 'provisions_rack','galley_stove','marine_pump','diesel_generator','main_propulsion_engine',
 'steering_gear_assembly','workshop_repair_bench'
])
const supported=new Set(SHAPED_SHIP_PROPS)
export function fitShapedShipProp(T,fitFace,{x,z,y,w,d,h,id,turn=false,topY=h}){
 if(!supported.has(id))return false
 // Parent footprint, physical height and rotation are exactly those of fitBox.
 const q=(u,v,t)=>turn?[x+t*d,y+v*h,z-u*w]:[x+u*w,y+v*h,z+t*d]
 const P=(s,u=0,v=0,a=1,b=1)=>part(id+'_'+s,u,v,a,b)
 const metal=part('bulkhead_plain_front',.32,.30,.44,.47)
 const dark=part('bulkhead_engine_front',.09,.28,.17,.39)
 const brass=part('bulkhead_engine_front',.39,.095,.62,.166)
 const wood=part('mess_bench_top',.15,.25,.54,.75)
 const contrast=id.startsWith('mess_')?1.55:1.11
 const cap=(key,vertices,shade=1)=>fitFace(key.key,vertices,shade*contrast,key.uv)
 const box=(cx,cy,cz,sw,sh,sd,f,shade=1)=>{
  const l=cx-sw/2,r=cx+sw/2,a=cz-sd/2,b=cz+sd/2,t=cy+sh
  const F=f.front??f,B=f.back??F,L=f.left??F,R=f.right??L,U=f.top??F
  cap(F,[q(l,cy,b),q(r,cy,b),q(r,t,b),q(l,t,b)],shade*.92)
  cap(B,[q(r,cy,a),q(l,cy,a),q(l,t,a),q(r,t,a)],shade*.76)
  cap(L,[q(l,cy,a),q(l,cy,b),q(l,t,b),q(l,t,a)],shade*.83)
  cap(R,[q(r,cy,b),q(r,cy,a),q(r,t,a),q(r,t,b)],shade*.86)
  cap(U,[q(l,t,b),q(r,t,b),q(r,t,a),q(l,t,a)],shade*1.06)
 }
 // Circular sections are actual extruded/polygonal tube volumes, not billboards.
 // Radius is specified in metres to keep circular openings circular when an asset
 // footprint is stretched. Ends of cylinders use a radial mapping of source art.
 const tube=(a,b,r,side=metal,end=side,segments=12,r2=r)=>{
  const va=new T.Vector3(...q(...a)),vb=new T.Vector3(...q(...b)),dir=vb.clone().sub(va).normalize()
  const ref=Math.abs(dir.y)>.9?new T.Vector3(1,0,0):new T.Vector3(0,1,0)
  const u=new T.Vector3().crossVectors(dir,ref).normalize(),v=new T.Vector3().crossVectors(dir,u).normalize()
  const C=(base,angle,radius)=>base.clone().addScaledVector(u,Math.cos(angle)*radius).addScaledVector(v,Math.sin(angle)*radius).toArray()
  const lerpUV=(s,t,p)=>[p.uv[3][0]+(p.uv[2][0]-p.uv[3][0])*s,p.uv[3][1]+(p.uv[0][1]-p.uv[3][1])*t]
  const UV=(ang)=>lerpUV(.5+.49*Math.cos(ang),.5+.49*Math.sin(ang),end)
  for(let i=0;i<segments;i++){
   const A=i*2*Math.PI/segments,B=(i+1)*2*Math.PI/segments
   const p=C(va,A,r),q1=C(va,B,r),p2=C(vb,A,r2),q2=C(vb,B,r2)
   cap(side,[p,q1,q2,p2],.81+.17*Math.sin(A+.6))
   // Quad with doubled centre is a valid degenerate second triangle.
   fitFace(end.key,[va.toArray(),p,q1,va.toArray()],.76*contrast,[lerpUV(.5,.5,end),UV(A),UV(B),lerpUV(.5,.5,end)])
   fitFace(end.key,[vb.toArray(),q2,p2,vb.toArray()],1.02*contrast,[lerpUV(.5,.5,end),UV(B),UV(A),lerpUV(.5,.5,end)])
  }
 }
 const small=Math.min(w,d,h)
 const leg=(cx,cz,height,r=.045,style=metal)=>{
  tube([cx,0,cz],[cx,height,cz],small*r,style,style,8)
  tube([cx,0,cz],[cx,.055,cz],small*r*1.38,style,style,8)
  tube([cx,height-.04,cz],[cx,height,cz],small*r*1.25,style,style,8)
 }
 const span=(a,b,r,style=metal)=>tube(a,b,small*r,style,style,8)
 const slab=(cy,thick,sw=1,sd=1,texture=wood)=>box(0,cy,0,sw,thick,sd,texture)
 const axisWheel=(cx,cy,cz,r)=>{
  const center=[cx,cy,cz],N=12,pts=[]
  for(let j=0;j<N;j++){
   const a=j*2*Math.PI/N;pts.push([cx+Math.cos(a)*r/w,cy+Math.sin(a)*r/h,cz])
  }
  for(let j=0;j<N;j++)span(pts[j],pts[(j+1)%N],.024,brass)
  for(let j=0;j<N;j+=2)span(center,pts[j],.013,brass)
  tube([cx,cy,cz-.027],[cx,cy,cz+.027],r*.19,metal,metal,10)
 }
 if(id==='mess_table'||id==='mess_bench'){
  const table=id==='mess_table',surface=table?Math.min(topY/h,.81):1,edge=table?.09:.18,under=surface-edge
  const top=table?part('mess_bench_top',.025,.04,.975,.96):P('top',.01,.01,.99,.99)
  const side=table?P('front',.04,.24,.96,.34):P('front',.025,.04,.97,.25)
  box(0,under,0,1,edge,1,{front:side,back:side,left:side,right:side,top})
  const legTex=table?P('front',.045,.38,.12,.87):P('front',.05,.32,.12,.85)
  for(const xx of [-.415,.415])for(const zz of [-.36,.36])leg(xx,zz,under,.07,legTex)
  const mid=table?.26:.39
  for(const zz of [-.36,.36])span([-.415,mid,zz],[.415,mid,zz],.038,legTex)
  for(const xx of [-.415,.415])span([xx,mid,-.36],[xx,mid,.36],.038,legTex)
  if(table){
   // Four low crockery dishes plus four raised cylindrical metal mugs.
   // Their placement exactly follows the hand-authored overhead table artwork.
   const xs=[24,55,86,117].map(px=>px/140-.5)
   for(let i=0;i<xs.length;i++){
    const xx=xs[i],u=.5+xx,rr=Math.min(w*.061,d*.165)
    const plate=P('top',u-.073,.385,u+.073,.745), cup=P('top',.185,.175,.274,.355)
    tube([xx,surface,.10],[xx,surface+.018,.10],rr,plate,plate,16)
    tube([xx,surface+.018,.10],[xx,surface+.035,.10],rr*.85,plate,plate,16)
    const cupr=Math.min(w*.032,d*.089)
    tube([xx,surface,-.23],[xx,Math.min(.998,surface+.15),-.23],cupr,P('front',.20,.027,.26,.132),cup,12)
    for(let j=0;j<6;j++){
      const a=Math.PI*.2+j*Math.PI*1.6/6,b=a+Math.PI*1.6/6
      span([xx+cupr/w+Math.sin(a)*cupr*.5/w,surface+.08+Math.cos(a)*.043,-.23],
           [xx+cupr/w+Math.sin(b)*cupr*.5/w,surface+.08+Math.cos(b)*.043,-.23],.011,legTex)
    }
   }
  }
 }else if(id==='captain_desk'){
  const surf=Math.min(.75,topY/h),side=P('front',.04,.36,.97,.43)
  box(0,surf-.07,0,1,.07,1,{front:side,top:P('top')})
  const drawer={front:P('front',.60,.44,.92,.91),back:P('back',.14,.44,.46,.94),left:P('left',.05,.44,.93,.94),top:metal}
  box(.29,.08,0,.35,surf-.15,.84,drawer)
  box(0,.25,-.405,.87,surf-.33,.09,P('back',.1,.44,.9,.74))
  for(const xx of [-.43,.43])for(const zz of [-.39,.39])leg(xx,zz,surf-.07,.055,metal)
  box(-.29,surf,0,.24,.025,.44,P('top',.07,.25,.32,.80))
  tube([.29,surf,-.20],[.29,surf+.08,-.20],small*.075,brass,brass)
  tube([.29,surf+.08,-.20],[.29,Math.min(.98,surf+.22),-.20],small*.045,P('front',.76,.08,.82,.28),brass,10)
 }else if(id==='crew_single_berth'||id==='captain_bunk'){
  const high=id==='crew_single_berth',deck=Math.min(topY/h,high?.48:.54)
  // Drawer pedestal and mattress stay separate from the head/side frames.
  const ped={front:P('front',.07,.66,.94,.96),back:P('back',.06,.68,.94,.96),left:P('left',.05,.66,.95,.96),right:P('right',.05,.66,.95,.96),top:metal}
  box(0,.04,0,.88,deck-.04,.83,ped)
  box(0,deck,0,.88,.14,.88,{front:P('front',.09,.39,.92,.65),back:P('back',.06,.30,.94,.62),left:P('left',.07,.29,.93,.63),right:P('right',.07,.29,.93,.63),top:P('top',.02,.03,.98,.97)})
  box(-.32,deck+.14,-.04,.24,.035,.64,P('top',.035,.12,.27,.86))
  for(const xx of [-.46,.46])for(const zz of [-.44,.44])leg(xx,zz,high?1:.94,.037,metal)
  for(const xx of [-.46,.46]){
   span([xx,.83,-.44],[xx,.83,.44],.037)
   for(const zz of [-.22,0,.22])span([xx,.24,zz],[xx,.83,zz],.023)
  }
  if(high){box(0,.58,-.45,.90,.40,.045,P('back',.04,.06,.96,.46))}
 }else if(id==='crew_lockers'){
  box(0,.045,0,.91,.92,.93,{front:P('front',.07,.06,.94,.96),back:P('back'),left:P('left'),right:P('right'),top:P('top')})
  for(const xx of [-.46,.46])for(const zz of [-.43,.43])box(xx,0,zz,.08,.06,.08,metal)
  for(const xx of [-.245,.245]){
   box(xx,.075,.477,.426,.875,.045,{front:P('front',xx<0?.06:.52,.07,xx<0?.48:.94,.94),top:metal})
   span([xx+.11,.47,.51],[xx+.11,.56,.51],.025,brass)
  }
 }else if(id==='provisions_rack'||id==='workshop_repair_bench'){
  const rack=id==='provisions_rack'
  box(0,0,-.46,.90,.98,.055,P('back'))
  for(const xx of [-.46,.46])for(const zz of [-.43,.43])leg(xx,zz,.99,.045,metal)
  if(rack){
   for(const a of [.09,.36,.65,.94])slab(a,.04,.93,.88,metal)
   // Separate crates, sacks and cans in each open shelf. No painted voids.
   for(let i=0;i<3;i++)box(-.30+i*.30,.13,.01,.25,.20,.72,P('front',.06+i*.30,.69,.29+i*.30,.92))
   for(let i=0;i<2;i++)box(-.23+i*.45,.40,.01,.39,.17,.70,P('front',.05+i*.40,.40,.41+i*.40,.59))
   for(let i=0;i<5;i++)tube([-.35+i*.175,.69,.08],[-.35+i*.175,.86,.08],Math.min(w*.066,d*.19),P('front',.11,.13,.21,.31),brass,10)
  }else{
   box(0,.09,0,.9,.42,.87,{front:P('front',.05,.63,.95,.93),top:metal})
   slab(.51,.055,.99,.99,P('top'))
   box(0,.57,-.45,.92,.39,.10,P('front',.05,.06,.95,.49))
   for(let j=0;j<7;j++)span([-.34+j*.11,.66,-.38],[-.34+j*.11,.85,-.38],.017,metal)
  }
 }else if(id==='galley_stove'){
  box(0,.04,0,.92,.67,.91,{front:P('front',.025,.36,.975,.96),back:P('back',.05,.29,.95,.96),left:P('left',.02,.33,.98,.96),right:P('right',.02,.33,.98,.96),top:metal})
  box(0,.71,0,1,.08,1,{front:P('front',.02,.28,.98,.36),top:P('top')})
  box(0,.79,-.43,.98,.15,.10,P('back',.025,.08,.975,.28))
  for(let xx of [-.37,-.14])for(let zz of [-.22,.22]){
   const r=Math.min(w*.09,d*.17)
   tube([xx,.79,zz],[xx,.83,zz],r,dark,P('top',.10,.15,.30,.48),12)
   for(let i of [-1,1])span([xx+i*r*.7/w,.84,zz-r*.7/d],[xx+i*r*.7/w,.84,zz+r*.7/d],.018,metal)
  }
  span([.31,.80,-.29],[.31,.98,-.29],.028,brass)
  span([.31,.98,-.29],[.31,.98,-.06],.028,brass)
 }else if(id==='main_propulsion_engine'){
  // Massive recessed engine block, six individual cylinder heads,
  // raised exhaust manifold, real flywheel and open maintenance rails.
  const frame=metal
  slab(0,.10,.98,.96,frame)
  box(-.05,.10,0,.70,.39,.60,{front:P('front',.16,.43,.77,.80),back:P('back',.18,.44,.81,.80),left:frame,right:frame,top:frame})
  box(-.05,.49,0,.70,.12,.62,{front:P('front',.16,.39,.77,.46),top:frame})
  for(let i=0;i<6;i++){
   const xx=-.34+i*.1175,u=(52+i*24)/266
   box(xx,.35,.32,.093,.12,.045,{front:P('front',u,.53,u+.072,.73),top:frame})
   box(xx,.61,0,.09,.17,.46,{front:P('front',u,.16,u+.075,.38),back:P('back',u,.16,u+.075,.38),left:frame,right:frame,top:P('top',u,.49,u+.075,.73)})
   tube([xx,.78,0],[xx,.90,0],small*.038,brass,frame,10)
   span([xx,.86,0],[xx,.86,.21],.033,brass)
  }
  for(let zz of [-.22,.22]){
   const r=small*.042
   tube([-.40,.92,zz],[.33,.92,zz],r,frame,brass,12)
   for(let xx of [-.39,.33])tube([xx,.17,zz],[xx,.92,zz],r,frame,brass,12)
   for(let i=0;i<6;i++)tube([-.34+i*.1175,.85,zz],[-.34+i*.1175,.95,zz],r*1.18,frame,brass,10)
  }
  const wheelRadius=Math.min(d*.40,h*.28)
  tube([.31,.39,0],[.48,.39,0],wheelRadius,P('right',.13,.48,.19,.78),P('right',.19,.35,.87,.91),20)
  tube([.49,.39,0],[.50,.39,0],wheelRadius*.28,frame,brass,12)
  for(const zz of [-.44,.44]){
   box(-.05,.53,zz,.72,.04,.13,P('top',.22,.02,.72,.13))
   for(let xx of [-.40,-.17,.07,.30])span([xx,.57,zz],[xx,.72,zz],.014,brass)
   span([-.40,.72,zz],[.30,.72,zz],.014,brass)
  }
  for(const zz of [.275,.425])span([-.47,.045,zz],[-.47,.73,zz],.023,brass)
  for(let j=0;j<7;j++)box(-.47,.09+j*.073,.35,.055,.021,.16,frame)
 }else if(id==='diesel_generator'){
  slab(0,.09,1,.99,metal)
  box(-.07,.09,0,.63,.44,.72,{front:P('front',.22,.34,.72,.85),back:P('back',.18,.35,.68,.86),left:metal,right:metal,top:metal})
  for(let i=0;i<4;i++){
   const xx=-.27+i*.145,u=.25+i*.109
   box(xx,.53,0,.115,.19,.68,{front:P('front',u,.29,u+.10,.49),top:P('top',u,.35,u+.10,.65)})
   box(xx,.30,.37,.105,.19,.055,P('front',u,.53,u+.10,.71))
  }
  const flyR=Math.min(d*.38,h*.30)
  tube([-.47,.40,0],[-.34,.40,0],flyR,metal,P('left',.13,.29,.87,.94),20)
  tube([-.48,.40,0],[-.47,.40,0],flyR*.33,metal,brass,12)
  box(.38,.10,0,.22,.72,.92,{front:P('front',.78,.17,.97,.98),back:P('back',.78,.17,.97,.98),left:metal,right:P('right',.04,.14,.96,.97),top:P('top',.79,.04,.98,.96)})
  for(let j=0;j<9;j++)box(.50,.17+j*.068,0,.025,.021,.80,metal,.72)
  for(const zz of [-.30,.30]){
   span([-.33,.84,zz],[.29,.84,zz],.042,brass)
   for(const xx of [-.31,.26])span([xx,.15,zz],[xx,.84,zz],.042,metal)
  }
 }else if(id==='marine_pump'||id==='steering_gear_assembly'){
  const pump=id==='marine_pump',r=Math.min(d*.33,h*.26)
  slab(0,.13,.98,.99,metal)
  if(pump){
   tube([-.24,.43,0],[.07,.43,0],r,metal,P('right',.12,.34,.84,.91),16)
   tube([-.12,.43,-.31],[-.12,.43,.31],r*1.17,metal,P('front',.21,.27,.57,.86),16)
   tube([-.12,.43,.32],[-.12,.43,.38],r*.50,brass,P('front',.33,.42,.46,.67),12)
   tube([.08,.41,0],[.44,.41,0],r*.84,dark,P('right',.15,.33,.84,.85),14)
   for(let i=0;i<6;i++)tube([.11+i*.05,.41,0],[.13+i*.05,.41,0],r*.90,metal,dark,14)
   tube([.24,.13,.24],[.24,.79,.24],r*.50,metal,brass,12)
  }else{
   for(const xx of [-.27,.27]){
    tube([xx-.18,.37,0],[xx+.18,.37,0],r,metal,P('left',.18,.28,.82,.82),16)
    tube([xx,.13,.31],[xx,.57,.31],r*.54,metal,brass,12)
   }
   tube([0,.12,0],[0,.96,0],r*.9,metal,P('top',.35,.24,.66,.76),16)
  }
  // Shaped curved discharge pipe and flanged joints on either side.
  for(let zz of [-.27,.27]){
   const pts=[[-.38,.12,zz],[-.38,.65,zz],[-.34,.78,zz],[-.27,.86,zz],[.19,.86,zz],[.29,.80,zz],[.32,.66,zz],[.32,.17,zz]]
   for(let i=1;i<pts.length;i++)span(pts[i-1],pts[i],.059,brass)
   for(let xx of [-.38,.32])tube([xx,.55,zz],[xx,.60,zz],small*.075,metal,brass,12)
  }
  axisWheel(-.37,.76,.34,r*.51)
 }
 return true
}

// The machinery-wall axial sprite now has actual projecting conduit and grilles.
// Both faces of each structural segment use its own wall-facing transform and
// inherit the existing wall-context clipping data; no new physical blockers.
export function fitEngineWallDetails(T,fitFace,{x,z,w,d,h,turn=false}){
 if(w<1.2)return
 const pitch=Math.min(1,w/3)
 const pipeR=Math.min(.075,.065*pitch+.01)
 const native=part('bulkhead_engine_front',.39,.095,.61,.166)
 const grille=part('bulkhead_engine_front',.43,.69,.59,.74)
 const frame=part('bulkhead_engine_front',.41,.57,.60,.63)
 const map=(s,u,v,o)=>turn?[x+s*(d/2+o),h*(1-v),z-s*(u-.5)*w]:[x+s*(u-.5)*w,h*(1-v),z+s*(d/2+o)]
 const F=(key,q,shade)=>fitFace(key.key,q,shade,key.uv)
 const conduit=(s,a,b,r=pipeR,tex=native)=>{
  const A=new T.Vector3(...map(s,...a)),B=new T.Vector3(...map(s,...b)),dir=B.clone().sub(A).normalize()
  const u=new T.Vector3().crossVectors(dir,new T.Vector3(0,1,0))
  if(u.lengthSq()<.001)u.crossVectors(dir,new T.Vector3(1,0,0))
  u.normalize();const v=new T.Vector3().crossVectors(dir,u).normalize()
  const point=(q,t)=>q.clone().addScaledVector(u,r*Math.cos(t)).addScaledVector(v,r*Math.sin(t)).toArray()
  for(let j=0;j<10;j++){
   const p=j*Math.PI/5,q=(j+1)*Math.PI/5
   F(tex,[point(A,p),point(A,q),point(B,q),point(B,p)],.82+.18*Math.sin(p+.7))
  }
 }
 const route=(s,points,r=pipeR)=>{for(let j=1;j<points.length;j++)conduit(s,points[j-1],points[j],r)}
 const vent=(s,u0,u1,v0,v1)=>{
   const depth=.048
   // Four proud frame rails and an actual set of individually raised louvers.
   for(const [a,b] of [[[u0,v0,depth],[u1,v0,depth]],[[u0,v1,depth],[u1,v1,depth]],[[u0,v0,depth],[u0,v1,depth]],[[u1,v0,depth],[u1,v1,depth]]])
    conduit(s,a,b,.035*pitch,frame)
   for(let i=1;i<5;i++){
    const v=v0+(v1-v0)*i/5
    conduit(s,[u0+.008,v,depth],[u1-.008,v,depth],.024*pitch,grille)
   }
 }
 for(const s of [-1,1]){
   const o=pipeR+.012
   route(s,[[.285,.86,o],[.285,.21,o],[.301,.155,o],[.34,.127,o],[.39,.115,o],[.72,.115,o]])
   route(s,[[.385,.84,o*.65],[.385,.39,o*.65],[.405,.345,o*.65],[.735,.345,o*.65],[.76,.32,o*.65],[.78,.22,o*.65]],pipeR*.48)
   route(s,[[.70,.49,o*.65],[.83,.49,o*.65],[.85,.45,o*.65],[.85,.18,o*.65]],pipeR*.45)
   const u=.285,v=.508,r=Math.min(.13,.024*w+.04),N=12
   const center=[u,v,o+pipeR+.035]
   const pts=Array.from({length:N},(_,i)=>[u+r*Math.cos(i*2*Math.PI/N)/w,v+r*Math.sin(i*2*Math.PI/N)/h,center[2]])
   for(let i=0;i<N;i++)conduit(s,pts[i],pts[(i+1)%N],pipeR*.20)
   for(let i=0;i<N;i+=3)conduit(s,center,pts[i],pipeR*.12)
   vent(s,.437,.597,.605,.79)
   vent(s,.78,.88,.61,.805)
 }
}
