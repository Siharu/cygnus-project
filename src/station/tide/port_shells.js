import {frames} from './port_atlas.js'
import {tagStaticShadow} from '../../env/shadow_casters.js'
import {SURFACE_OCCLUSION_GLSL,surfaceOcclusionUniforms} from '../../env/surface_occlusion.js'

// Local +Z is the public frontage. Faces follow the same winding and yaw as city_modular.
const sides=['front','right','back','left'],pi=Math.PI
const metal='diamond_plate',wood='cedar',iron='navy_metal'
// All reusable surface swatches obey the world texel grid, unlike authored
// facade crops. Fine rods/bolts select a few texels, not a whole 64px image.
export const PORT_TEXELS_PER_METRE=16
// Actual occupied core only; the terminal's raised open canopy does not block
// actor/receiver rays as if it were an opaque building extension.
export const PORT_SOLIDS={
 ferry_office:[2.94,2.94,5.85],net_house:[2.925,2.925,6],boatworks:[5.93,3.14,5.75],
 terminal_ruin:[4.95,4.45,8.5],brine_tank:[2.32,2.32,10.62],harbour_beacon:[2.17,2.17,12.72]
}
const tileKeys=new Set(['oak','panelling','navy_metal','steel','stone','green_siding','cedar','red_brick','dock_planks','concrete','diamond_plate','timber_wall','terracotta','white_brick'])
export function portGeometry(T,id){
 const xyz=[],st=[],colors=[]
 function tri(a,b,c,t,uv,shade=1){
  const [u,v,w,h]=frames[t]
  xyz.push(...a,...b,...c)
  for(const [s,q] of uv){st.push((u+s*w)/1024,1-(v+q*h)/1024);colors.push(shade,shade,shade)}
 }
 function quad(a,b,c,d,t,rect,shade){
  const [l,y,r,f]=rect,A=[l,f],B=[r,f],C=[r,y],D=[l,y]
  tri(a,b,c,t,[A,B,C],shade);tri(a,c,d,t,[A,C,D],shade)
 }
 function face(a,b,c,d,t,rect,shade){
  if(rect||!tileKeys.has(t)){quad(a,b,c,d,t,rect??[0,0,1,1],shade);return}
  const [, ,tw,th]=frames[t],aw=Math.hypot(...a.map((v,i)=>b[i]-v)),ah=Math.hypot(...a.map((v,i)=>d[i]-v))
  // Split only swatches larger than their physical tile, not the hand-painted
  // building panels. Keep integer pixel-centre UV limits and padded borders.
  const cols=Math.max(1,Math.ceil(aw*PORT_TEXELS_PER_METRE/(tw+1))),rows=Math.max(1,Math.ceil(ah*PORT_TEXELS_PER_METRE/(th+1)))
  const blend=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f)
  const point=(u,v)=>blend(blend(a,b,u),blend(d,c,u),v)
  const w=Math.max(1,Math.min(tw+1,Math.round(aw*PORT_TEXELS_PER_METRE/cols)))
  const h=Math.max(1,Math.min(th+1,Math.round(ah*PORT_TEXELS_PER_METRE/rows)))
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const U=i/cols,V=j/rows,R=(i+1)/cols,F=(j+1)/rows
    const x=Math.floor((tw+1-w)*.5),y=Math.floor((th+1-h)*.5)
    quad(point(U,V),point(R,V),point(R,F),point(U,F),t,[x/tw,y/th,(x+w-1)/tw,(y+h-1)/th],shade)
  }
 }
 function panel(i,W,D,y,Y,t,uv,k,x=0,z=0){
  const a=i&1?D:W,b=i&1?W:D,p=[1,0,-1,0][i],q=[0,1,0,-1][i]
  const P=(s,h)=>[x+(p*s*a+q*b)/2,h,z+(p*b-q*s*a)/2]
  face(P(-1,y),P(1,y),P(1,Y),P(-1,Y),t,uv,k)
 }
 function lid(w,d,y,t,uv,x=0,z=0,k=1){
  const a=w/2,b=d/2
  face([x-a,y,z+b],[x+a,y,z+b],[x+a,y,z-b],[x-a,y,z-b],t,uv,k)
 }
 function box(x,y,z,w,h,d,t,k=1){
  for(let i=0;i<4;i++)panel(i,w,d,y,y+h,t,undefined,k,x,z)
  lid(w,d,y+h,t,undefined,x,z,k)
  face([x+w/2,y,z+d/2],[x-w/2,y,z+d/2],[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],t,undefined,k)
 }
 function tube(x,z,y,Y,r,R,t,uv=null,n=16,k=1){
  const [l,b,f,d]=uv??[0,0,1,1]
  for(let j=0;j<n;j++){
   const a=2*pi*j/n,B=2*pi*(j+1)/n
   const at=(q,h,s)=>[x+Math.sin(q)*s,h,z+Math.cos(q)*s]
   const tex=typeof t==='function'?t(Math.floor(j/(n/4))):t
   const s=typeof t==='function'?(j%(n/4))/(n/4):j/n,step=typeof t==='function'?4/n:1/n
   face(at(a,y,r),at(B,y,r),at(B,Y,R),at(a,Y,R),tex,!uv&&tileKeys.has(tex)?undefined:[l+(f-l)*s,b,l+(f-l)*(s+step),d],k)
   const radiusUV=Math.min(.49,Math.max(.5,R*PORT_TEXELS_PER_METRE)/frames[metal][2])
   tri([x,Y,z],at(a,Y,R),at(B,Y,R),metal,[[.5,.5],[.5+radiusUV*Math.sin(a),.5+radiusUV*Math.cos(a)],[.5+radiusUV*Math.sin(B),.5+radiusUV*Math.cos(B)]],k)
  }
 }
 const side=i=>id+'_'+sides[i],top=id+'_roof'
 function cap(h,r,rise,rad){
  for(let i=0;i<24;i++){
   const p=j=>[Math.sin(j*pi/12),Math.cos(j*pi/12)],a=p(i),b=p(i+1)
   tri([0,h+rise,0],[a[0]*r,h,a[1]*r],[b[0]*r,h,b[1]*r],top,
    [[.5,.5],[.5+a[0]*rad,.5+a[1]*rad],[.5+b[0]*rad,.5+b[1]*rad]])
  }
 }
 const rail=(r,y)=>{
  for(let j=0;j<12;j++)box(r*Math.sin(j*pi/6),y,r*Math.cos(j*pi/6),.055,.67,.055,metal)
  for(const dy of [.3,.65])for(let j=0;j<24;j++){
   const p=(a,h)=>[Math.sin(a*pi/12)*r,y+dy+h,Math.cos(a*pi/12)*r]
   face(p(j,0),p(j+1,0),p(j+1,.055),p(j,.055),metal)
  }
 }
 if(['ferry_office','net_house','boatworks','terminal_ruin'].includes(id)){
  let [W,D,H,base,front,flank]={
   ferry_office:[5.88,5.88,3.85,0,[.09,.36,.91,.97],[.10,.38,.9,.97]],
   net_house:[5.85,5.85,4.35,.78,[.08,.30,.92,.81],[.10,.34,.85,.8]],
   boatworks:[11.86,6.28,4.1,0,[.035,.38,.965,.97],[.055,.33,.945,.96]],
   terminal_ruin:[9.9,8.9,6.92,0,[.086,.273,.92,.98],[.12,.25,.72,.98]]
  }[id]
  for(let i=0;i<4;i++)panel(i,W,D,base,H,side(i),i===1&&id==='terminal_ruin'?[.28,.25,.87,.98]:i%2?flank:front)
  box(0,base-.055,0,W+.1,.15,D+.1,metal)
  if(id==='ferry_office'){
   box(0,H-.1,0,6.48,.16,6.48,wood)
   const p=[[-1,1],[1,1],[1,-1],[-1,-1]]
   for(let i=0;i<4;i++){
    const a=p[i],b=p[(i+1)%4]
    tri([0,H+1.45,0],[3.25*a[0],H+.06,3.25*a[1]],[3.25*b[0],H+.06,3.25*b[1]],top,[[.5,.5],a.map(v=>.5+v*.47),b.map(v=>.5+v*.47)])
   }
   tube(1.58,-1.38,H+.35,H+1.89,.22,.19,metal);tube(1.58,-1.38,H+1.89,H+2,.3,.3,iron)
   box(-.61,1.11,3.04,4.1,.11,.37,wood)
  }
  if(id==='net_house'){
   for(const x of [-2.8,0,2.8])for(const z of [-2.8,2.8])box(x,-.12,z,.33,.95,.33,wood)
   for(let j=0;j<3;j++)box(-.92,.24*j,3.62-j*.26,1.67,.26,.33,'dock_planks')
   for(const i of [0,2])tri([0,5.93,i?-2.925:2.925],[i?2.925:-2.925,H,i?-2.925:2.925],[i?-2.925:2.925,H,i?-2.925:2.925],side(i),[[.5,.06],[.08,.30],[.92,.30]])
   for(let j=0;j<2;j++){
    const a=j?0:-3.24,b=a+3.24,y=j?6:4.26,Y=j?4.26:6
    face([a,y,3.29],[b,Y,3.29],[b,Y,-3.29],[a,y,-3.29],top,[.04+j*.46,.035,.5+j*.46,.732])
   }
  }
  if(id==='boatworks'){
   const y=x=>H+1.65*(1-(x/6)**2)
   for(let j=0;j<16;j++){
    const a=-6+j*.75,b=a+.75
    face([a,y(a),3.38],[b,y(b),3.38],[b,y(b),-3.38],[a,y(a),-3.38],top,[.045+j*.91/16,.06,.045+(j+1)*.91/16,.9])
    for(const s of [1,-1]){
     const l=s>0?a:-b,r=l+.75
     face([l,H,3.14*s],[r,H,3.14*s],[r,y(b),3.14*s],[l,y(a),3.14*s],side(s===1?0:2),[.035+j*.93/16,.19,.035+(j+1)*.93/16,.38])
    }
   }
   for(const x of [-2.85,2.85])box(x,0,3.22,.2,4.15,.22,metal)
   box(0,4,3.32,6,.21,.62,iron)
  }
  if(id==='terminal_ruin'){
   lid(W,D,H,top,[.055,.03,.95,.56])
   for(const s of [-1,1])box(4.87*s,H,-.07,.2,.34,8.74,'stone')
   box(0,H,-4.35,W,.31,.2,'stone')
   for(const [w,y,h] of [[6.7,H,.38],[5,H+.38,.38],[3.42,H+.76,.82]])box(0,y,4.35,w,h,.23,'concrete')
   panel(0,3.46,.08,H-.73,H+1.58,side(0),[.34,.025,.66,.354],1,0,4.48)
   box(0,2.85,5.12,4.9,.19,1.55,iron)
   for(const x of [-2.3,2.3])box(x,0,5.72,.105,2.87,.105,iron)
   for(let i=0;i<4;i++)box(1.1+i*.9,H,-2.2,.13,.22,4.3-i*.5,wood)
  }
 }else if(id==='harbour_beacon'||id==='brine_tank'){
  // Four 90-degree sectors on each drum, centred on the matching elevation.
  const ring=(y,Y,r,R,rect,tint=1)=>{
   const [l,v,u,b]=rect
   for(let j=0;j<32;j++){
    const at=(i,h,s)=>[Math.sin((i-4)*pi/16)*s,h,Math.cos((i-4)*pi/16)*s]
    const a=j%8/8
    face(at(j,y,r),at(j+1,y,r),at(j+1,Y,R),at(j,Y,R),side(j>>3),[l+a*(u-l),v,l+(a+.125)*(u-l),b],tint)
   }
  }
  if(id==='harbour_beacon'){
   ring(0,3.8,2.17,1.74,[.14,.61,.86,.978]);ring(3.8,8.64,1.74,1.21,[.26,.366,.74,.61])
   tube(0,0,8.56,8.86,1.39,1.98,metal);rail(1.88,8.86)
   ring(8.86,9.35,1.19,1.17,[.28,.275,.72,.348]);ring(9.35,10.77,1.17,1.17,[.325,.171,.675,.27],1.34)
   cap(10.77,1.64,1.42,.41);tube(0,0,12.16,12.72,.091,.05,iron)
  }else{
   for(let i=0;i<4;i++)panel(i,3.26,3.26,0,5.69,side(i),[.20,.52,.8,.97])
   tube(0,0,5.6,5.87,2.13,2.32,metal);rail(2.18,5.87)
   ring(5.87,10.13,1.82,1.82,[.20,.09,.71,.436]);cap(10.13,1.87,.18,.38)
   tube(1.51,1.37,.48,9,.23,.23,'terracotta');tube(-.5,-.46,10.24,10.62,.37,.37,metal)
   for(let i=0;i<17;i++)box(-1.89,.3+i*.57,0,.09,.065,.76,iron)
   for(let s of [-1,1])box(-1.89,0,s*.34,.073,9.77,.067,metal)
  }
 }else prop(id,{box,tube,panel,face})
 const geo=new T.BufferGeometry()
 for(const [n,a,k] of [['position',xyz,3],['color',colors,3],['uv',st,2]])geo.setAttribute(n,new T.Float32BufferAttribute(a,k))
 geo.computeVertexNormals();geo.computeBoundingBox();return geo
}
function prop(id,{box,tube,panel,face}){
 const red='panelling'
 function posts(x,h){for(const s of [-1,1])box(s*x,0,0,.085,h,.085,iron)}
 function board(w,h,y,map,uv){
  box(0,y,0,w,h,.105,wood)
  panel(0,w,.115,y,y+h,map,uv)
 }
 if(id==='crate_stack'||id==='crate_wood_closed'||id==='pallet'){
  if(id==='pallet'){
   for(let i=-2;i<=2;i++)box(0,.07,i*.24,1.33,.06,.2,wood)
   for(const x of [-.5,.5])box(x,0,0,.16,.08,1.18,metal)
  }else for(let i=0;i<(id==='crate_stack'?2:1);i++){
   const y=(id==='crate_stack'?0:.14)+i*.62
   box(0,y,0,.88,.6,.85,'oak')
   for(let j of [-1,1])box(j*.35,y-.005,0,.055,.62,.88,metal)
  }
 }else if(id==='barrel_metal_rust'){
  tube(0,0,0,1,.352,.365,'terracotta')
  for(let y of [.02,.25,.73,.95])tube(0,0,y,y+.041,.375,.375,metal)
 }else if(id==='transmitter_cabinet'){
  box(0,0,0,1.31,1.94,.98,iron)
  panel(0,1.29,1,0,1.93,'steel_door',[.20,.08,.8,.99])
  box(0,1.9,0,1.47,.14,1.1,metal)
 }else if(id==='lw_bench'){
  for(const x of [-.81,.81]){
   for(const z of [-.23,.23])box(x,0,z,.075,.49,.075,metal)
   box(x,.41,-.28,.075,.67,.081,metal)
   box(x,.39,0,.08,.07,.65,iron)
  }
  for(let j=0;j<3;j++){
   box(0,.46,j*.19-.19,2.04,.075,.174,red,1.44)
   box(0,.61+j*.16,-.26,2.04,.144,.065,red,1.5)
  }
 }else if(id==='lw_timetable'){
  posts(.79,2.02);board(1.74,1.24,.64,'timetable',[.13,.235,.86,.636])
  box(0,1.95,0,1.94,.09,.26,metal)
 }else if(id==='lw_ring'){
  posts(.49,1.51);box(0,.35,0,1.18,.12,.1,wood)
  for(let j=0;j<20;j++){
   const p=(a,r,z)=>[Math.cos(a*pi/10)*r,.99+Math.sin(a*pi/10)*r,z],t=j%5===0?'white_brick':'terracotta'
   for(let k=0;k<8;k++){
    const q=(a,b)=>p(a,.46+.115*Math.cos(b*pi/4),.125+.115*Math.sin(b*pi/4))
    face(q(j,k),q(j+1,k),q(j+1,k+1),q(j,k+1),t)
   }
  }
 }else if(id==='lw_scale'){
  box(0,0,.08,.76,.15,.79,'green_siding');box(0,.13,-.23,.16,.88,.13,iron)
  box(0,.16,.18,.67,.07,.49,metal)
  board(.53,.54,.98,'scale',[.43,.09,.8,.36])
 }else if(id==='lw_winch'){
  box(0,0,0,1.45,.16,.86,metal)
  for(const x of [-.51,.51])box(x,.15,0,.14,.79,.63,'green_siding')
  const p=(x,i)=>[x,.64+.36*Math.sin(i*pi/8),.36*Math.cos(i*pi/8)]
  for(let i=0;i<16;i++)face(p(-.45,i),p(.45,i),p(.45,i+1),p(-.45,i+1),'oak')
  box(.7,.64,0,.08,.46,.078,'terracotta');box(.78,1.08,0,.23,.058,.06,metal)
 }else if(id==='lw_control'){
  box(0,0,0,1.03,1.74,.67,'navy_metal')
  panel(0,1.02,.69,.07,1.69,'control',[.08,.18,.62,.86])
 }else if(id==='lw_traps'){
  for(let i=0;i<2;i++){
   box(0,i*.54,0,1.25,.5,.92,wood)
   for(let j=0;j<4;j++)panel(j,1.27,.93,i*.54+.05,i*.54+.48,'traps',[.49,.57,.89,.78])
   for(let x of [-.53,.53])box(x,i*.54,0,.058,.54,.96,'oak')
  }
 }else if(id==='lw_bollard'){
  box(0,0,0,.6,.09,.6,metal);tube(0,0,.08,.63,.14,.18,metal);box(0,.58,0,.74,.16,.27,iron)
 }else if(id==='lw_rope'){
  for(let j=0;j<3;j++)tube(0,0,j*.11,.11+j*.11,.43,.41,'rope',[.37,.42,.62,.66])
  box(0,.34,0,.64,.012,.64,'oak')
 }else throw Error('Missing geometry '+id)
}
// Yaw is in quarters of a turn. Entry benches face the aisle. The
// signs face their respective approaches, independent of the camera.
function direction(key,x,z){
 if(key==='lw_bench')return x<0?1:-1
 if(key==='lw_ring')return x<0?1:-1
 if(key==='lw_control')return -.5
 if(key==='lw_traps')return 1
 return 0
}
export function addPortShells(T,group,L,IM,batches,u,focus){
 const keys=new Set(),pieces=new Map()
 if(!L.port||!IM.lw_shells)return keys
 const tex=new T.Texture(IM.lw_shells)
 tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;tex.colorSpace=T.NoColorSpace;tex.needsUpdate=true
 const mat=new T.MeshLambertMaterial({map:tex,side:T.DoubleSide,vertexColors:true,alphaTest:.36})
 mat.customProgramCacheKey=()=> 'low-water-pixel-shell-v2'
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,surfaceOcclusionUniforms(T,u.surfaceShadowUniforms),{
   portHero:{value:focus},portLamps:u.uLamps,portSun:u.uSunWorld,portSunActive:u.uSunActive,
   portOrigin:{value:new T.Vector3(L.O,0,L.O)}
  })
  s.vertexShader='varying vec3 portWorld;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nportWorld=(modelMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader=SURFACE_OCCLUSION_GLSL+'\nvarying vec3 portWorld;uniform vec2 portHero;uniform vec3 portOrigin,portSun;uniform float portLamps,portSunActive;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
   vec3 hero=portOrigin+vec3(portHero.x,1.,portHero.y),ray=portWorld-hero;
   vec3 viewAxis=normalize(cameraPosition-hero);float ahead=dot(ray,viewAxis);
   float cover=length(ray-viewAxis*ahead);
   if(ahead>.0&&cover<1.65&&fract(dot(floor(gl_FragCoord.xy),vec2(.754877,.56984)))>.17+.83*smoothstep(.79,1.65,cover))discard;
   vec3 glass=diffuseColor.rgb;
   totalEmissiveRadiance+=glass*portLamps*smoothstep(.72,.96,glass.r)*smoothstep(.19,.42,glass.r-glass.b);
   `)
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   vec3 portNormal=normalize(transpose(mat3(viewMatrix))*normal);
   float portCoverage=portSunActive*surfaceCoverage(portWorld);
   if(portCoverage>.001&&dot(portNormal,normalize(portSun))>.002){
     float portShadow=surfaceOcclusion(portWorld+portNormal*.10,1.-smoothstep(.12,.58,portSun.y));
     reflectedLight.directDiffuse*=1.-.83*portShadow*portCoverage;
   }`)
   .replace('#include <opaque_fragment>',`#include <opaque_fragment>
   gl_FragColor.a=mix(1.,.125,step(.001,portCoverage));`)
 }
 for(const [key,rows] of Object.entries(batches)){
  if(!key.startsWith('bld_lw_')&&!key.startsWith('lw_')&&!['crate_stack','crate_wood_closed','pallet','barrel_metal_rust','transmitter_cabinet'].includes(key))continue
  keys.add(key)
  const id=key.replace(/^bld_lw_/,'')
  if(!pieces.has(id))pieces.set(id,portGeometry(T,id))
  for(const row of rows){
   const mesh=new T.Mesh(pieces.get(id),mat)
   mesh.position.set(row.x,row.y,row.z);mesh.rotation.y=direction(key,row.x,row.z)*pi/2
   mesh.name=key;mesh.receiveShadow=true
   pieces.get(id).computeBoundingSphere();tagStaticShadow(mesh,{solid:true,range:48,extent:pieces.get(id).boundingSphere.radius})
   mesh.userData.shadowStatic.center=pieces.get(id).boundingSphere.center.toArray()
   mesh.updateMatrix();mesh.matrixAutoUpdate=false
   group.add(mesh);row.shell=mesh
  }
 }
 return keys
}
// Use a light-space outline of the actual vertices for the fixed shore
// shadow atlas. The water layer still samples the painted reflection cards.
export function projectShell(g,mesh,k,dx,dz,size){
 const m=mesh.matrix.elements
 const p=mesh.userData.outline??=uniqueVertices(mesh.geometry.attributes.position.array)
 const pts=[]
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1]+m[13],z=p[i+2]
  pts.push([x*m[0]+z*m[8]+m[12]+dx*y,x*m[2]+z*m[10]+m[14]+dz*y])
 }
 pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 const hull=[]
 for(let j=0;j<2;j++){
  const start=hull.length
  for(const pt of pts){
   while(hull.length>start+1&&turn(hull.at(-2),hull.at(-1),pt)<=0)hull.pop()
   hull.push(pt)
  }
  hull.pop();pts.reverse()
 }
 g.setTransform(k,0,0,k,size*.5,size*.5);g.beginPath()
 for(const p of hull)g.lineTo(...p)
 g.fillStyle='#000';g.fill()
}

function uniqueVertices(p){
 const seen=new Set(),out=[]
 for(let i=0;i<p.length;i+=3){const key=p[i]+","+p[i+1]+","+p[i+2];if(!seen.has(key)){seen.add(key);out.push(p[i],p[i+1],p[i+2])}}
 return out
}
