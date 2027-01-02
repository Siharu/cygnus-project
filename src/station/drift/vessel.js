import {panels,names} from './panels.js'
import {rects,size,weatherPlans,weatherPlanUV} from './ship_5d_atlas.js'
import {createWallView,WALL_CUT_HEIGHT} from './ship_wall_cutaway.js'
import {marineRects} from './ship_maritime_atlas.js'
import {deckGeometry} from './deck_geometry.js'
import {createExhaustFans} from './exhaust_fans.js'
import {fitShapedShipProp,fitEngineWallDetails} from './ship_prop_geometry.js'
const {abs,min,max,ceil}=Math
export const beam=x=>min(11,6+(x+58)*.52,1+(60-x)*.43)
// Y is the foot plane. Static faces use one batch per lighting channel.
export function vessel(T,inside=false,makeCanvas,atlas,fitted,marine=null,deck=null){
 const tex=atlas||new T.CanvasTexture(panels(makeCanvas))
 tex.magFilter=T.NearestFilter;tex.minFilter=T.NearestMipmapLinearFilter
 const group=new T.Group(),solid=[],batches=[0,1].map(()=>({p:[],uv:[],c:[]}))
 // One additional batch for the new five-direction artwork. The world-space
 // coordinates and UVs remain independent: nothing is a screen-facing billboard.
 const art={p:[],uv:[],c:[]},marineArt={p:[],uv:[],c:[]},walls={p:[],uv:[],c:[],info:[],cap:[]},wallDetails={p:[],uv:[],c:[],info:[],cap:[]}
 const wallView=inside&&fitted?createWallView(T):null
 const fans=createExhaustFans(T,group,marine)
 const fan=(x,z,y,w,d,h,block=false,opts={})=>{fans.add(x,z,y,w,d,h,opts);if(block)solid.push([x,z,w/2,d/2])}
 let wallContext=null
 function context(x,z,w,d,fn,cap=0){
  const old=wallContext;wallContext={info:[x,z,w/2,d/2],cap};fn();wallContext=old
 }
 function wallVertices(target){if(wallContext){target.info.push(...wallContext.info);target.cap.push(wallContext.cap)}}

 function fitFace(key,q,shade=1,coords=[[0,1],[1,1],[1,0],[0,0]]){
  if(weatherPlans[key])coords=q.map(([x,y,z])=>weatherPlanUV(key,x,z))
  const r=rects[key]??marineRects[key];if(!r)throw Error('Missing ship art '+key);const isMarine=!rects[key]
  const [x,y,w,h]=r
  for(const j of [0,1,2,2,3,0]){
   const v=q[j],[u,t]=coords[j],target=wallContext?walls:isMarine?marineArt:art;target.p.push(...v)
   target.uv.push((x+.5+u*(w-1))/size,1-(y+.5+t*(h-1))/size);wallVertices(target)
   const glow=inside?.89+.12*Math.cos(v[0]*.42)+.10*Math.cos(v[2]*.72):1
   target.c.push(shade*glow*(inside?1.10:1),shade*glow,shade*glow*(inside?.88:1.03))
  }
 }
 function fitBox(x,z,y,w,d,h,id,block=false,turn=false,faceKeys=null,topY=h){
  const f=faceKeys??{front:id+'_front',back:id+'_back',left:id+'_left',right:id+'_right',top:id+'_top'}
  const l=-w/2,r=w/2,a=-d/2,b=d/2
  const q=(u,v,t)=>turn?[x+t,y+v,z-u]:[x+u,y+v,z+t]
  // Hero furniture and equipment use sprite-cropped physical component geometry.
  // Architectural panels retain their original axial fit. Collision stays identical.
  const shaped=inside&&!wallContext&&!faceKeys&&fitShapedShipProp(T,fitFace,{x,z,y,w,d,h,id,turn,topY})
  if(!shaped){
  // Four authored faces and direct overhead face; hull/bridge blocks may supply custom crops.
  fitFace(f.front,[q(l,0,b),q(r,0,b),q(r,h,b),q(l,h,b)],.90)
  fitFace(f.back,[q(r,0,a),q(l,0,a),q(l,h,a),q(r,h,a)],.72)
  fitFace(f.left,[q(l,0,a),q(l,0,b),q(l,h,b),q(l,h,a)],.79)
  fitFace(f.right,[q(r,0,b),q(r,0,a),q(r,h,a),q(r,h,b)],.83)
  fitFace(f.top,[q(l,topY,b),q(r,topY,b),q(r,topY,a),q(l,topY,a)],1.03)
  }
  if(block){const ww=turn?d:w,dd=turn?w:d;solid.push([x,z,ww/2,dd/2]);if(inside&&y>=0&&!shaped)plane('iron',x-ww/2-.1,.008,z-dd/2-.1,ww+.2,dd+.2,.58)}
 }
 function fitBeam(a,b,w,d,key='crane_metal'){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start),len=dir.length()
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
  const corner=(u,v,t)=>new T.Vector3(u,v,t).applyQuaternion(rot).add(start).toArray()
  for(const [u,v,k,l] of [[-w/2,-d/2,w/2,-d/2],[w/2,-d/2,w/2,d/2],[w/2,d/2,-w/2,d/2],[-w/2,d/2,-w/2,-d/2]])
   fitFace(key,[corner(u,0,v),corner(k,0,l),corner(k,len,l),corner(u,len,v)],.85)
 }
 function bridge(x,z,y,w,d,h,key,block=false){
  fitBox(x,z,y,w,d,h,key,block,false,{front:key+'_starboard',back:key+'_port',left:key+'_stern',right:key+'_bow',top:'bridge_flat'})
 }

 function face(key,q,shade=1){
  const k=names.indexOf(key),light=key==='lamp',target=wallContext?wallDetails:batches[+light],{p,uv,c}=target
  if(k<0)throw Error(key)
  for(const j of [0,1,2,2,3,0]){
   const [x,y,z]=q[j]
   p.push(x,y,z);uv.push(((k%8)+([1,2].includes(j)?.99:.01))/8,1-((k>>3)+(j<2?.99:.01))/4);wallVertices(target)
   const glow=inside&&!light?.87+.16*Math.cos(x*.42)+.12*Math.cos(z*.72):1
   const s=light?1:shade*glow
   c.push(s*(inside?1.11:1),s,s*(inside?.86:1.04))
  }
 }
 function plane(k,x,y,z,w,h,s=1){
  face(k,[[x,y,z+h],[x+w,y,z+h],[x+w,y,z],[x,y,z]],s)
 }
 function box(x,z,y,w,d,h,k,top=k,block=false,tile=4){
  const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2,t=y+h
  const m=max(1,Math.round(w/tile)),n=max(1,Math.round(d/tile))
  for(let i=0;i<m;i++){
   let u=l+i*w/m,v=l+(i+1)*w/m
   for(let q of [a,b])face(k,[[u,y,q],[v,y,q],[v,t,q],[u,t,q]],.83)
   for(let j=0;j<n;j++)plane(top,u,t,a+j*d/n,w/m,d/n,1.15)
  }
  for(let j=0;j<n;j++){
   let u=a+j*d/n,v=a+(j+1)*d/n
   for(let q of [l,r])face(k,[[q,y,v],[q,y,u],[q,t,u],[q,t,v]],.61)
  }
  if(block){
   solid.push([x,z,w/2,d/2])
   plane('iron',l-.13,.008,a-.13,w+.46,d+.46,.55)
  }
 }
 function pipe(a,b,s,k='rail'){
  const dir=new T.Vector3(...b).sub(new T.Vector3(...a)),len=dir.length()
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
  const p=(u,y,v)=>new T.Vector3(s*u,y,s*v).applyQuaternion(rot).add(new T.Vector3(...a)).toArray()
  for(let i=0;i<6;i++){
   let j=i*Math.PI/3,f=(t,y)=>p(Math.cos(t),y,Math.sin(t))
   face(k,[f(j,0),f(j+1.048,0),f(j+1.048,len),f(j,len)],.75+.25*Math.cos(j))
  }
 }
 const post=(x,z,y,h,w,k)=>box(x,z,y,w,w,h,k)
 function rail(x,z,u,v,y){
  const N=ceil(Math.hypot(x-u,z-v)/3.7)
  for(let j=0;j<N;j++)post(x+(u-x)*j/N,z+(v-z)*j/N,y,1,.097,'cream')
  for(let h of [.43,.96])pipe([x,y+h,z],[u,y+h,v],.047,'cream')
 }
 function fullWall(x,z,w,d,h,type='bulkhead_plain'){
  const along=w>=d,count=Math.max(1,Math.ceil(Math.max(w,d)/5.6))
  for(let i=0;i<count;i++){
   const ww=along?w/count:w,dd=along?d:d/count
   const xx=along?x-w/2+(i+.5)*ww:x,zz=along?z:z-d/2+(i+.5)*dd
   context(xx,zz,ww,dd,()=>{
    fitBox(xx,zz,0,along?ww:dd,along?dd:ww,h,type,false,!along)
    if(type==='bulkhead_engine')fitEngineWallDetails(T,fitFace,{x:xx,z:zz,w:along?ww:dd,d:along?dd:ww,h,turn:!along})
   })
   context(xx,zz,ww,dd,()=>fitFace(type+'_top',[[xx-ww/2,WALL_CUT_HEIGHT,zz+dd/2],[xx+ww/2,WALL_CUT_HEIGHT,zz+dd/2],[xx+ww/2,WALL_CUT_HEIGHT,zz-dd/2],[xx-ww/2,WALL_CUT_HEIGHT,zz-dd/2]],.9),1)
  }
  solid.push([x,z,w/2,d/2])
 }
 const glass=(x,z,w,d,h,y=0)=>{
  const mat=new T.MeshBasicMaterial({color:0x64858e,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide,fog:false})
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y+h/2,z);mesh.name='Wheelhouse transparent window';group.add(mesh)
 }
 if(deck){deckGeometry(deck,{box,plane,fitBox,fitFace,wall:fullWall,rail,pipe,post,solid,context,glass,fan})}
 else if(!inside){
  for(let x=-58;x<60;x+=2){
   let a=beam(x),b=beam(x+2)
   for(let j=0;j<8;j++){
    let u=j/4-1,v=u+.25
    const q=[[x,0,v*a],[x+2,0,v*b],[x+2,0,u*b],[x,0,u*a]]
    if(fitted){const i=(60-x)/118,k=(58-x)/118;fitFace('deck_plan',q,.96,[[i,(v+1)/2],[k,(v+1)/2],[k,(u+1)/2],[i,(u+1)/2]])}
    else face('deck',q,j===1||j===6?1.12:.92)
   }
   for(let side of [-1,1]){
    const A=side*a,B=side*b
    const q=[[x+.55,-6,A*.84],[x+2.55,-6,B*.84],[x+2,0,B],[x,0,A]]
    if(fitted){const i=side===1?(x+58)/118:(60-x)/118,k=side===1?(x+60)/118:(58-x)/118
     fitFace(side===1?'hull_starboard':'hull_port',q,side===1?.88:.73,[[i,1],[k,1],[k,0],[i,0]])}
    else face('hull',q,side===1?.85:.61)
    if(x!==-46||side<0)rail(x,A,x+2,B,0)
   }
  }
  for(let x of [-58,60]){
   let a=beam(x)
   const q=[[x+.55,-6,a*.84],[x+.55,-6,-a*.84],[x,0,-a],[x,0,a]]
   if(fitted)fitFace(x===60?'hull_bow':'hull_stern',q,.8);else face('hull',q,.68)
   rail(x,a,x,-a,0)
  }
  if(fitted){
   // The deck plan points towards +X. The bridge is aft, with an uninterrupted
   // starboard gangway between tender, lower hatch and the bow.
   bridge(-38,-1.5,0,27,12,4.5,'bridge_base',true)
   bridge(-36,-1.5,4.5,18,10.6,3.0,'bridge_mid')
   bridge(-30,-1.5,7.5,10.6,12.6,2.8,'bridge_windows')
   for(const [x,y,w,d] of [[-38,4.5,27.2,12.2],[-36,7.5,18.2,10.8],[-30,10.3,10.8,12.8]]){
    const l=x-w/2,r=x+w/2,a=-1.5-d/2,b=-1.5+d/2
    fitBox(x,-1.5,y,w+.12,d+.12,.10,'roof',false,false,{front:'bridge_flat',back:'bridge_flat',left:'bridge_flat',right:'bridge_flat',top:y===10.3?'weather_roof_plan':y===7.5?'weather_bridge_plan':'weather_officers_plan'})
    rail(l,b,r,b,y+.1);rail(l,a,r,a,y+.1)
   }
   fitBox(-47,-2,4.6,4.5,4.4,10,'stack',false,false,{front:'stack',back:'stack',left:'stack',right:'stack',top:'bridge_flat'})
   box(-47,-2,14.6,4.7,4.6,.32,'iron','vent')
   // Antenna, mast, radar and roof ventilation are physical geometry, not painted-on silhouettes.
   post(-30,-1.1,10.4,9.9,.31,'rail');post(-30,-1.1,20.3,.35,.48,'lamp')
   for(let h of [13.4,16.9,19]){pipe([-33.1,h,-1.1],[-26.9,h,-1.1],.08,'rail');pipe([-30,h,-3.7],[-30,h,1.5],.055,'rail')}
   for(const [i,x] of [-32.5,-27.2].entries())fan(x,-4.3,10.4,2.1,1.1,1.1,false,{seed:i})
   box(-26,4.54,.03,1.6,.17,2.45,'door')
   box(-30,4.56,1.5,2.0,.16,1.45,'paw')
   post(-26,4.81,0,2.8,.17,'rail');post(-26,4.81,2.8,.3,.37,'lamp')
   // External stair tread and rails, overlaid on the painted companionway.
   for(let i=0;i<15;i++)box(-38+i*.48,4.74,.19+i*.29,.54,.72,.11,'rail','plate')
   pipe([-38,.9,5.17],[-31,5.15,5.17],.06,'rail')
   // Two physical cranes and winches laid over matching motifs in top artwork.
   for(let x of [31,-.75]){
    fitBox(x,0,0,3.1,4,1.7,'marine_pump',true)
    fitBeam([x,1.7,0],[x,7.5,0],1.05,1.05);fitBeam([x,6,0],[x-11,10.7,.1],.75,.55)
    for(let side of [-1,1])pipe([x,7.5,.31*side],[x-11,10.7,.1+.31*side],.055,'rail')
    for(let i=0;i<6;i++)pipe([x-1.6*i,6+.69*i,-.28],[x-1.6*(i+1),6+.69*(i+1)+.45,.29],.055,'rail')
    pipe([x-11,10.7,.1],[x-11,3.4,.1],.045,'iron')
    post(x-11,.1,3.05,.45,.42,'rail')
   }
   for(const [x,z,w,d] of [[19,-5.3,5.8,3.7],[13,-5.3,6.4,3.7],[-19,-5.3,6.2,3.6],[19,5.3,5.8,3.5],[-19,5.3,6.2,3.5]]){
    fitBox(x,z,0,w,d,2.65,'container',true,false,{front:'container',back:'container',left:'container',right:'container',top:'container_top'})
   }
   for(let z of [-3.8,3.8])fitBox(48,z,0,3.25,2,1.42,'deck_winch',true)
   for(let z of [-4.6,4.6])fitBox(-53,z,0,2.1,1.35,1.08,'deck_winch',true)
   for(const [x,z] of [[36,4.2],[3,5.5],[-10,-5.5],[42,-4.2],[6,-4.8]])box(x,z,0,1.6,1.5,1.3,'crate','crate',true)
   for(const [x,z] of [[43,0],[8,-2.5],[-22,0]]){fitBox(x,z,0,3.7,2.05,.35,'hatch',true,false,{front:'container',back:'container',left:'container',right:'container',top:'hatch_top'})}
   // Tender boarding gap and hatch remain accessible at the original route positions.
   box(-45,10,0,2.4,1,.11,'rail','red');post(-46.6,10,0,1.8,.21,'rail');post(-46.6,10,1.8,.36,.43,'lamp')
   box(52,-1.95,0,1.25,1.4,1.2,'dial','console',true)
   if(marine){
    // New prop art on the actual weather deck and elevated boat stations.
    fitBox(-14,0,0,12,8.5,.70,'hydraulic_folding_cargo_hatch')
    fitBox(13,0,0,12,8.5,.70,'hydraulic_folding_cargo_hatch')
    fitBox(44.5,-.5,0,3.6,2.9,1.60,'anchor_chain_windlass',true)
    for(let sz of [-1,1]){
     const zz=sz<0?-8.3:6.1
     box(-39,zz,4.48,15,2.30,.20,'iron','deck')
     rail(-46,zz+sz,-32,zz+sz,4.7)
     fitBox(-40,zz,4.7,7.0,1.65,2.75,'enclosed_lifeboat_davit')
     fitBox(-33.3,zz,4.7,2.1,.9,1.25,'liferaft_canister_cradle')
    }
    fitBox(-21.4,1.95,0,1.45,1.1,1.18,'open_personnel_hatch')
    fitBox(-30,-1.1,13.2,3.7,1.1,2.5,'radar_scanner_mast')
    fan(36,-3.0,0,2.0,1,1.25,true,{seed:3})
    fitBox(-35,4.64,.62,.79,.23,.78,'fire_hose_cabinet')
    // The painted entrance is mounted on the real base bulkhead.
    fitFace('deckhouse_access_vestibule_front',[[-27.2,.04,4.635],[-24.8,.04,4.635],[-24.8,2.45,4.635],[-27.2,2.45,4.635]],.93)
    // Skin only the existing open steel stair silhouette on its outer side.
    fitFace('grated_companionway_stairs_left',[[-38.1,.06,5.19],[-30.8,.06,5.19],[-30.8,4.66,5.19],[-38.1,4.66,5.19]],.78,[[1,1],[0,1],[0,0],[1,0]])
    // Use only the operator-cab crop of the five-face crane concept, while
    // retaining the native rotating-boom lattice and real cable geometry.
    for(const x of [31,-.75]){
     fitFace('pedestal_cargo_crane_front',[[x-.65,1.74,1.98],[x+.65,1.74,1.98],[x+.65,3.05,1.98],[x-.65,3.05,1.98]],.92,[[.19,.69],[.48,.69],[.48,.28],[.19,.28]])
    }
   }
  }else{
  for(let z of [-8.3,8.3])for(let x=-48;x<43;x+=3)plane('rail',x,.005,z,2,.14,1.32)
  box(-26,-2,0,23,13,4.5,'cream','deck',true)
  box(-24,-2,4.5,18,11,3.6,'cabin','deck')
  box(-19,-2,8.1,9,14,3.1,'glass','deck')
  for(let y of [4.5,8.1,11.2]){let x=y===4.5?-26:y===8.1?-24:-19,w=y===4.5?23:y===8.1?18:9,d=y===4.5?13:y===8.1?11:14
   box(x,-2,y,w+.36,d+.35,.22,'rail','deck');rail(x-w/2,d/2-2,x+w/2,d/2-2,y+.2)}
  for(const z of [-8.53,4.53])for(const x of [-37,-33,-24,-16]){
   post(x,z,0,4.5,.19,'rail')
   for(let h of [.7,2.8,4.15])box(x,z,h,.29,.29,.18,'iron')
  }
  for(let i=0;i<14;i++)box(-28.8,4.81,.29+i*.32,1.05,.14,.092,'rail')
  for(let x of [-29.3,-28.3])post(x,4.81,0,5.1,.084,'cream')
  for(let j=0;j<3;j++)box(-32.8,1+j,8.1,2.15,.86,.86,'vent','iron')
  box(-26,4.56,.04,2.65,.15,3.8,'door');box(-26,4.7,3.96,1,.28,.22,'lamp')
  for(let x of [-36,-32,-21,-17]){box(x,4.55,1.7,2.7,.12,1.6,'glass');box(x,4.62,1.45,3,.28,.2,'rail')}
  box(-30,-3,8.1,4.6,5.6,8.9,'stack','iron',false,6)
  box(-30,-.15,9.3,4,.12,4,'paw')
  for(let j of [-1,1])box(-30+j,-3,17,1.6,3.4,.7,'vent','iron')
  for(let x of [-19,47]){
   const y=x<0?11.4:0
   post(x,-2,y,9,.37,'cream');post(x,-2,y+9,.42,.45,'lamp')
   for(let i=0;i<3;i++)box(x,-2,y+3+i*2,5-i,.27,.24,'rail')
   for(let j of [-1,1])pipe([x,y+7,-2],[x+5*j,y,-2+j*3],.041,'iron')
   if(x>0)solid.push([x,-2,.27,.27])
  }
  for(let x of [-9,17]){
   box(x,-5,0,3.4,3.4,2,'vent','iron',true)
   post(x,-5,2,7,1.3,'rail')
   pipe([x,5,-5],[x+10,13,-6],.39);pipe([x,9,-5],[x+10,13,-6],.061,'iron')
   pipe([x+10,13,-6],[x+10,5.3,-6],.054,'iron');post(x+10,-6,4.9,.6,.51,'red')
  }
  for(let x of [-4,5,26,35])for(let z of [-5.8,-2.4]){
   box(x,z,0,8.5,3.18,2.94,z<-4?'ocean':'cargo','vent',true)
   if(z<-4&&x!==5)box(x,z,2.95,8.5,3.18,2.94,'cargo','plate')
  }
  for(let x of [-50,13,31])box(x,3.7,0,6.6,3,.68,'iron','vent',true)
  for(let x of [-53,-42,41,49])for(let j of [-1,1]){box(x,j*4,0,1.6,1.5,1.4,'crate','crate',true);post(x,j*4,1.4,.3,.36,'lamp')}
  box(52,0,0,1.3,2,1.45,'dial','console',true)
  box(52,-1.3,0,.35,.35,2,'rail');post(52,-1.3,2,.45,.36,'lamp')
  box(-45,10,0,2.4,1,.11,'rail','red');post(-46.6,10,0,1.8,.21,'rail');post(-46.6,10,1.8,.36,.43,'lamp')
  }
 }else{
  // Open at the camera-facing sides. The edge of each cutaway is also solid.
  box(0,0,-.47,45,26,.46,'hull','floor')
  if(fitted)for(let x=-22.5;x<22.5;x+=3)for(let z=-13;z<13;z+=3){
   let u=Math.min(22.5,x+3),v=Math.min(13,z+3)
   fitFace('interior_floor',[[x,-.006,v],[u,-.006,v],[u,-.006,z],[x,-.006,z]],.84)
  }
  plane('rug',-22,.001,-1.34,44,2.68)
  const FULL=3.55
  const wall=(x,z,w,d,h=3.7,k='cabin',type='bulkhead_plain')=>{
   if(fitted){
    const along=w>=d,count=Math.max(1,Math.round(Math.max(w,d)/5.6))
    for(let i=0;i<count;i++){
     const ww=along?w/count:w,dd=along?d:d/count
     const xx=along?x-w/2+(i+.5)*ww:x,zz=along?z:z-d/2+(i+.5)*dd
     // Point windows and pipe art into the occupied rooms; the matching painted back faces
     // remain distinct. One data entry per physical module follows the camera cutaway.
     context(xx,zz,ww,dd,()=>fitBox(xx,zz,0,along?ww:dd,along?dd:ww,FULL,type,false,!along))
     context(xx,zz,ww,dd,()=>fitFace(type+'_top',[[xx-ww/2,WALL_CUT_HEIGHT,zz+dd/2],[xx+ww/2,WALL_CUT_HEIGHT,zz+dd/2],[xx+ww/2,WALL_CUT_HEIGHT,zz-dd/2],[xx-ww/2,WALL_CUT_HEIGHT,zz-dd/2]],.9),1)
    }
    solid.push([x,z,w/2,d/2])
   }else{box(x,z,0,w,d,h,k,'iron',true);box(x,z,h,w+.08,d+.08,.11,'rail')}
  }
  for(let j of [-1,1]){
   const north=j===-1
   if(fitted)for(let x of [-15,0,15])wall(x,12.8*j,15,.37,FULL,'cabin',x===15&&!north?'bulkhead_engine':'bulkhead_porthole')
   else wall(0,12.8*j,45,.37,north?4:.68)
   for(let x of [-22.27,-7.5,7.5,22.27])wall(x,7.54*j,.35,10.4,x<0?2.4:.79,'plate',x>=7.5&&!north?'bulkhead_engine':'bulkhead_plain')
   for(let x of [-15,0,15]){
    for(let side of [-1,1])wall(x+4.61*side,2.23*j,5.77,.37,north?.78:2.38,north?'plate':'cabin')
    if(fitted){
     // The existing 3.45m entrance now has a real open marine frame. Its transparent
     // center follows the same walkable opening, with jamb collision only on the edges.
     const z=2.23*j,w=3.45,h=FULL,d=.38
     context(x,z,w,d,()=>{
      fitFace('portal_frame_front',[[x-w/2,0,z+d/2],[x+w/2,0,z+d/2],[x+w/2,h,z+d/2],[x-w/2,h,z+d/2]],.94)
      fitFace('portal_frame_back',[[x+w/2,0,z-d/2],[x-w/2,0,z-d/2],[x-w/2,h,z-d/2],[x+w/2,h,z-d/2]],.83)
      // Thickness at each edge and header is a real beam, not a filled doorway.
      for(let q of [-1,1])fitBox(x+q*1.48,z,0,.38,d,h,'bulkhead_plain')
      fitBox(x,z,2.81,3.08,d,.74,'bulkhead_plain')
     })
     for(const q of [-1,1])solid.push([x+q*1.48,z,.21,d/2])
    }else{
     post(x-1.63,2.23*j,0,2.66,.22,'rail');post(x-1.63,2.23*j,2.66,.29,.32,'lamp')
     if(!north)wall(x,12.44,14.5,.18,.5,'plate')
    }
   }
  }
  if(fitted)context(-22,0,.24,3.9,()=>{box(-22,0,0,.24,3.9,3.55,'door','plate');post(-22,0,3.55,.24,.39,'lamp')})
  else {box(-22,0,0,.24,3.9,3.76,'door','plate');post(-22,0,3.76,.36,.39,'lamp')}
  function mount(x,z,w,d,fn){if(fitted)context(x,z,w,d,fn);else fn()}
  function prop(x,z,w,d,h,k,top=k,tile=4){box(x,z,0,w,d,h,k,top,true,tile)}
  function stool(x,z){prop(x,z,1.1,1,.84,'wood','bench')}
  // Captain, chart room and bridge.
  plane('rug',-20,.002,-11,10,6.5)
  if(fitted){fitBox(-19.7,-10,0,3.0,1.65,1.48,'captain_bunk',true,false,null,.76);fitBox(-20.8,-6.7,0,2.5,1.05,2.8,'crew_lockers',true,true)}else{prop(-20,-10,3.8,2.45,.9,'wood','linen');prop(-20.8,-6,1.8,3,3.2,'locker')}
  if(fitted)fitBox(-14,-10,0,4.2,2.0,1.85,'captain_desk',true,false,null,1.17);else prop(-14,-10,5,2.2,1.21,'wood','desk');stool(-14,-8)
  if(fitted)fitBox(-9,-11.7,0,1.83,1.18,2.7,'crew_lockers',true);else prop(-9,-11.7,2.1,1.48,3,'locker');mount(-14,-12.8,4.4,.37,()=>box(-14,-12.48,1.68,3.9,.18,1.57,'chart'))
  for(let x of [-4,0,4]){if(fitted)fitBox(x,-10.8,0,3.55,1.95,1.73,'bridge_console',true);else prop(x,-10.8,3.92,2.2,1.73,'dial','console');if(!fitted)box(x,-12.47,1.8,3.98,.3,2,'glass')}
  if(fitted)fitBox(-4,-6,0,3.75,2.35,1.8,'captain_desk',true,false,null,1.14);else prop(-4,-6,4,2.4,1.25,'wood','chart');stool(0,-8);if(fitted)fitBox(4,-6,0,2.1,1.4,1.25,'marine_pump',true);else prop(4,-6,2,2,1.6,'vent','dial')
  // Brass binnacle, wheel and chart lamp.
  post(-.04,-9.35,0,1.55,.27,'rail')
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,b=a+Math.PI/6
   const p=(v,r)=>[Math.cos(v)*r,1.5+Math.sin(v)*r,-9.35]
   pipe(p(a,.79),p(b,.79),.087,'wood');pipe(p(a,0),p(a,1.03),.052,'rail')
  }
  if(!fitted){post(-16,-10.3,1.21,.79,.14,'rail');box(-16,-10.3,2,.64,.38,.25,'lamp')}
  mount(-20.5,-12.8,3.2,.37,()=>box(-20.5,-12.32,1.9,2.38,.4,1.4,'paw'))
  for(let x of [-19,-12,-4,4,12,19])mount(x,-12.8,3.2,.37,()=>box(x,-12.32,3.17,1.26,.19,.19,'lamp'))
  // Galley, mess, provisions and machinery.
  for(let x of [10,13,16,19]){if(fitted&&x===13)fitBox(x,-11.34,0,2.8,1.75,1.55,'galley_stove',true);else prop(x,-11.34,2.97,2.04,1.4,'locker',x===13?'stove':'plate');mount(x,-12.8,3.2,.37,()=>box(x,-12,1.6,2.97,.9,1.9,'food'))}
  if(fitted)fitBox(11,-6,0,3.6,1.85,1.4,'mess_table',true,false,null,1.12);else prop(11,-6,4,2,1.29,'wood','table');if(fitted)fitBox(20.8,-7,0,3.2,1.5,2.7,'crew_lockers',true,true);else prop(20.8,-7,2,4,3.4,'locker')
  for(let z of [5.35,9.87])for(let x of [-18.4,-11.6]){
   if(fitted)fitBox(x,z,0,4.7,1.95,1.4,'mess_table',true,false,null,1.14);else prop(x,z,4.7,1.95,1.2,'wood','table')
   for(let j of [-1,1]){if(fitted)fitBox(x,z+j*1.65,0,4.5,.75,.72,'mess_bench',true);else prop(x,z+j*1.65,4.5,.75,.66,'wood','bench')}
  }
  for(let x of [-5,5])for(let z of [4,7,10]){if(fitted)fitBox(x,z,0,2.72,1.31,2.45,'provisions_rack',true);else prop(x,z,3,1.75,2.61,'food','wood')}
  for(let x of [-1.6,.4,2.4])prop(x,11,1.85,2,1.86,'crate')
  for(let x of [11.4,18.8]){
   if(fitted){
    fitBox(x,7.8,0,6.25,3.5,2.65,'diesel_generator',true,true)
    for(let y of [1.34,1.9])pipe([x+1.94,y,4],[x+1.94,y,11.8],.16,'red')
   }else{
    prop(x,7.8,3.8,6.62,2.72,'motor','vent')
    for(let z of [5.6,7.8,10])box(x,z,2.74,2.7,1.42,.58,'plate','dial')
    for(let y of [1.34,1.9])pipe([x+1.94,y,4],[x+1.94,y,11.8],.19,'red')
   }
  }
  if(fitted){fitBox(15,11.67,0,2.0,1.45,1.68,'bridge_console',true);fitBox(20.75,4.2,0,1.7,1.25,1.42,'marine_pump',true)}else prop(15,11.67,2,1.5,2,'dial','console')
 }
 const mats=[]
 for(const {p,uv,c} of batches){
  const geo=new T.BufferGeometry()
  for(const [key,data,n] of [['position',p,3],['color',c,3],['uv',uv,2]])geo.setAttribute(key,new T.Float32BufferAttribute(data,n))
  const mat=new T.MeshBasicMaterial({vertexColors:true,map:tex,side:T.DoubleSide,fog:false})
  mats.push(mat);group.add(new T.Mesh(geo,mat))
 }
 let artPaint=null
 if(fitted&&art.p.length){
  fitted.magFilter=T.NearestFilter;fitted.minFilter=T.NearestFilter;fitted.generateMipmaps=false
  const geo=new T.BufferGeometry()
  for(const [key,data,n] of [['position',art.p,3],['color',art.c,3],['uv',art.uv,2]])geo.setAttribute(key,new T.Float32BufferAttribute(data,n))
  geo.computeBoundingSphere();artPaint=new T.MeshBasicMaterial({vertexColors:true,map:fitted,alphaTest:.5,side:T.DoubleSide,fog:false})
  const mesh=new T.Mesh(geo,artPaint);mesh.name='Five-direction painted ship surfaces';group.add(mesh)
 }
 let marinePaint=null
 if(marine&&marineArt.p.length){
  marine.magFilter=T.NearestFilter;marine.minFilter=T.NearestFilter;marine.generateMipmaps=false
  const geo=new T.BufferGeometry()
  for(const [key,data,n] of [['position',marineArt.p,3],['color',marineArt.c,3],['uv',marineArt.uv,2]])geo.setAttribute(key,new T.Float32BufferAttribute(data,n))
  marinePaint=new T.MeshBasicMaterial({vertexColors:true,map:marine,alphaTest:.5,side:T.DoubleSide,fog:false})
  const mesh=new T.Mesh(geo,marinePaint);mesh.name='Maritime fitted equipment';group.add(mesh)
 }
 if(wallView){
  for(const [data,map,label] of [[walls,fitted,'Full height bulkheads'],[wallDetails,tex,'Wall-mounted furnishings']]){
   if(!data.p.length)continue
   const geo=new T.BufferGeometry()
   for(const [key,values,n] of [['position',data.p,3],['uv',data.uv,2],['color',data.c,3],['wallInfo',data.info,4],['wallCap',data.cap,1]])geo.setAttribute(key,new T.Float32BufferAttribute(values,n))
   geo.computeBoundingSphere()
   const mat=new T.MeshBasicMaterial({vertexColors:true,map,alphaTest:.5,side:T.DoubleSide,fog:false})
   mat.color.setRGB(.98,.91,.88);wallView.bind(mat)
   const mesh=new T.Mesh(geo,mat);mesh.name=label;group.add(mesh)
  }
 }
 return {group,solid,paint:mats[0],artPaint,marinePaint,wallView,fans}

}
