import {FIELD_LIGHT} from './meadow_light.js';
import {MEADOW_AIR_GLSL} from './meadow_look.js';
// Near-field meadow flora: rooted 3D stem, leaf and cupped-petal geometry.
// Colors follow the native painted 18 meadow/6 rose sprite palette. At a
// distance, the existing sprites take over with a deterministic per-clump
// transition. No new colliders, image cards or camera-facing petal planes.
export const MEADOW_VOLUME_LOD_GLSL=`
float meadowVolumePick(vec2 site,float radius,vec2 eye){
  float jitter=fract(sin(dot(floor(site*16.),vec2(12.9898,78.233)))*43758.5453);
  return step(length(site-eye),radius-2.5+jitter*5.)*step(.01,radius);
}`;
const clamp=(a,l=0,h=1)=>Math.max(l,Math.min(h,a));
const fract=x=>x-Math.floor(x);
const rnd=(n,s=0)=>fract(Math.sin(n*173.43+s*74.91+13.184)*43758.5453123);
const tau=Math.PI*2;
const tint=(c,k)=>c.map(v=>clamp(v*k));
const rgb=k=>[parseInt(k.slice(0,2),16)/255,parseInt(k.slice(2,4),16)/255,parseInt(k.slice(4,6),16)/255];
const PALETTE={
 // Mid-pigment clusters sampled from the existing painted meadow sprite art.
 blue:rgb('6d86b2'),yellow:rgb('be9011'),pink:rgb('d2939d'),white:rgb('dfd8c2'),
 red:rgb('a04632'),lavender:rgb('9b769e'),orange:rgb('ad581c'),lupine:rgb('8281af'),cream:rgb('f1ebc7'),
};
const GREEN=[rgb('465b26'),rgb('31431c'),rgb('687534'),rgb('374a22')];
export function isVolumetricFlower(site){
 return /^fol_(meadow|rose)_/.test(site.key)&&['wildflower_meadow','meadow_recovery','rose_fringe'].includes(site.planting);
}
function description(key){
 const parts=key.split('_'),type=parts[1],species=parts[2],variant=parts[3]??'a';
 return {rose:type==='rose',species,variant,color:PALETTE[species]??PALETTE.cream};
}
// A single family mesh: non-indexed triangles give petal facets and leaf
// midribs an individual physical normal, with clustered palette variations.
export function buildFlowerClusterGeometry(T,key){
 const {rose,species,variant,color}=description(key);
 const seed=[...key].reduce((a,c)=>a*1.051+c.charCodeAt(0),0);
 const pos=[],col=[],kind=[];
 const tri=(a,b,c,paint,k=0)=>{pos.push(...a,...b,...c);for(let j=0;j<3;j++){col.push(...paint);kind.push(k);}};
 const quad=(a,b,c,d,paint,k=0)=>{tri(a,b,c,paint,k);tri(a,c,d,paint,k);};
 const stem=(a,b,w,paint)=>{
  for(let i=0;i<3;i++){
   const f=i*tau/3,g=(i+1)*tau/3;
   const at=(p,t,r)=>[p[0]+Math.cos(t)*r,p[1],p[2]+Math.sin(t)*r];
   quad(at(a,f,w),at(a,g,w),at(b,g,w*.70),at(b,f,w*.70),tint(paint,.82+i*.13));
  }
 };
 const leaf=(root,angle,len,w,lift,paint)=>{
  const dx=Math.cos(angle),dz=Math.sin(angle),sx=-dz,sz=dx;
  const mid=[root[0]+dx*len*.46,root[1]+lift*.65,root[2]+dz*len*.46];
  const tip=[root[0]+dx*len,root[1]+lift,root[2]+dz*len];
  const left=[mid[0]+sx*w,mid[1]-.015,mid[2]+sz*w],right=[mid[0]-sx*w,mid[1]-.015,mid[2]-sz*w];
  const ridge=[mid[0],mid[1]+.025,mid[2]];
  tri(root,left,ridge,tint(paint,.80));tri(left,tip,ridge,tint(paint,.98));
  tri(root,ridge,right,tint(paint,1.08));tri(ridge,tip,right,tint(paint,1.14));
 };
 const head=(p,r,phase,paint,petals,cup,tx,tz)=>{
  const P=(ang,dist,y)=>{let x=Math.cos(ang)*dist,z=Math.sin(ang)*dist;return[p[0]+x,p[1]+y+tx*x+tz*z,p[2]+z];};
  const ring=(size,n,phase2,raise,dark)=>{
   for(let j=0;j<n;j++){
    const a=phase2+j*tau/n,d=tau/n,rr=size*(.88+.19*rnd(j+seed,phase2));
    const root=P(a,rr*.15,raise),ml=P(a-d*.38,rr*.63,raise+cup*rr*.33),mr=P(a+d*.38,rr*.63,raise+cup*rr*.35);
    const ll=P(a-d*.30,rr*.90,raise+cup*rr*.62),tip=P(a,rr,raise+cup*rr*.87),lr=P(a+d*.30,rr*.91,raise+cup*rr*.50);
    const central=P(a,rr*.64,raise+cup*rr*.18);
    const c=tint(paint,dark*(.89+.20*rnd(j,seed)));
    tri(root,ml,central,tint(c,.76),1);tri(root,central,mr,tint(c,.84),1);
    tri(ml,ll,central,tint(c,.96),1);tri(ll,tip,central,tint(c,1.12),1);
    tri(tip,lr,central,tint(c,1.04),1);tri(lr,mr,central,tint(c,.92),1);
   }
  };
  ring(r,petals,phase,0,1);
  if(rose)ring(r*.65,5,phase+.46,r*.16,.88);
  const centre=rose?tint(paint,.58):(species==='blue'||species==='white'||species==='pink'||species==='cream'?rgb('d8ac42'):rgb('77552b'));
  const cr=r*(rose?.22:.27),tip=P(0,0,cr*.47);
  for(let j=0;j<6;j++)tri(P(j*tau/6,cr,0),P((j+1)*tau/6,cr,0),tip,tint(centre,.82+j*.06),1);
 };
 const heads=rose?6:variant==='a'?8:6;
 for(let i=0;i<heads;i++){
  const a=i*2.399963+seed*.61,spread=(.08+.32*Math.sqrt(rnd(i,seed)))*(variant==='a'?1:.69);
  const x=Math.cos(a)*spread,z=Math.sin(a)*spread;
  const h=.50+.45*rnd(i+29,seed),start=[x*.45,.0,z*.45];
  const knee=[x*.74,h*.42,z*.74],top=[x,h,z];
  const green=GREEN[i%4];
  stem(start,knee,.013,green);stem(knee,top,.009,green);
  leaf(start,a+.6,.18+.12*rnd(i,17),.036,.21,green);
  leaf(knee,a+2.2,.20,.038,.12,GREEN[(i+1)%4]);
  leaf([x*.89,h*.68,z*.89],a-1.4,.12,.037,.05,GREEN[(i+2)%4]);
  const r=(rose?.129:.066+.029*rnd(i+14,seed))*(variant==='a'?1:.90);
  const count=rose?8:species==='white'||species==='cream'?8:species==='blue'||species==='pink'?5:6;
  if(species==='lavender'||species==='lupine'){
   // Clusters of small bell-like florets around actual tall stems.
   for(let j=0;j<4;j++){
    const f=a+j*2.1,hh=h-j*.058;
    head([x+Math.cos(f)*.036,hh,z+Math.sin(f)*.036],r*.50,f,color,4,.56,.60*Math.cos(f),.60*Math.sin(f));
   }
  }else{
   // Mix upright, oblique and slightly nodding heads. The petal cup is
   // three-dimensional and still reads in the low scenic camera.
   const lean=.32+.79*rnd(i+45,seed);
   head(top,r,a,color,count,rose?.81:species==='red'||species==='blue'?.48:.28,Math.cos(a+.66)*lean,Math.sin(a+.66)*lean);
  }
 }
 // Basal leaves extend in several directions, not a flat painted tuft.
 for(let j=0;j<11;j++){
  const a=j*tau/11+seed*.11;
  leaf([0,.025,0],a,.29+.12*rnd(j,seed),.053,.16+.15*rnd(j,8),GREEN[j%4]);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('plantColor',new T.Float32BufferAttribute(col,3));
 g.setAttribute('plantPetal',new T.Float32BufferAttribute(kind,1));
 g.computeVertexNormals();g.computeBoundingBox();return g;
}
const VERTEX=`
attribute vec3 aGround,aShape;
attribute vec2 aVariation;
attribute float aRecovery;
attribute vec3 plantColor;
attribute float plantPetal;
uniform vec2 uVolumeEye,uWind,uBlightCenter;
uniform float uVolumeRadius,uTime,uSway,uSpeed,uBloom,uBlightRadius,uBlightStrength;
uniform vec3 uSolar;
varying vec2 vRootXZ;varying float vRootY;varying vec3 vNormal,vColor,vLocal;
varying float vPetal,vBlight,vDepth,vLife,vTip;
${MEADOW_VOLUME_LOD_GLSL}
void main(){
 vec2 local=aGround.xz;vRootXZ=local;vRootY=aGround.y;
 float grow=aRecovery<=0.?1.:smoothstep(aRecovery-.045,aRecovery+.045,uBloom);
 vLife=grow*meadowVolumePick(local,uVolumeRadius,uVolumeEye);
 if(vLife<.012){gl_Position=vec4(2.,2.,2.,1.);return;}
 float cs=cos(aShape.z),sn=sin(aShape.z);
 mat2 rot=mat2(cs,sn,-sn,cs);
 vec3 p=position*vec3(aShape.x,aShape.y,aShape.x)*grow;
 p.xz=rot*p.xz;
 float along=dot(local,uWind),across=dot(local,vec2(-uWind.y,uWind.x));
 float wave=sin(along*.38-uTime*(1.25+uSpeed*.65)+sin(across*.13)*.7);
 float gust=.42+.36*wave+.17*sin(along*.86-uTime*2.3+across*.28);
 float tip=clamp(position.y,0.,1.);
 p.xz+=uWind*gust*uSway*.25*aShape.y*tip*tip*grow;
 vec3 n=normal/vec3(max(.01,aShape.x),max(.01,aShape.y),max(.01,aShape.x));
 n.xz=rot*n.xz;vNormal=normalize(n);vColor=plantColor*aVariation.x;
 vLocal=position+vec3(aGround.x*.017,0.,aGround.z*.017);vPetal=plantPetal;vTip=tip;
 float rd=max(.001,uBlightRadius);
 vBlight=uBlightStrength*(1.-smoothstep(rd*.58,rd,length(local-uBlightCenter)));
 vec4 eye=modelViewMatrix*vec4(p+aGround,1.);
 vDepth=-eye.z;gl_Position=projectionMatrix*eye;
}`;
const FRAGMENT=`
${FIELD_LIGHT}
${MEADOW_AIR_GLSL}
uniform vec3 uSolar,uFogColor;
uniform float uDirect,uWarm,uDay,uNight,uBlood,uBloom,uFogDensity;
varying vec2 vRootXZ;varying float vRootY;varying vec3 vNormal,vColor,vLocal;
varying float vPetal,vBlight,vDepth,vLife,vTip;
float grain(vec3 p){return fract(sin(dot(floor(p*123.),vec3(12.9898,78.233,37.719)))*43758.5453);}
void main(){
 if(vLife<.012)discard;
 vec3 n=normalize(vNormal);
 if(!gl_FrontFacing)n=-n;
 vec3 sun=normalize(uSolar);
 float lambert=max(dot(n,sun),0.),back=max(dot(-n,sun),0.);
 float g=grain(vLocal);
 // Deliberately palette-clustered detail instead of smooth plastic highlights.
 vec3 pigment=vColor*(.86+.18*step(.38,g)+.065*step(.83,g))*mix(.57,1.,smoothstep(.0,.39,vTip));
 vec3 c=pigment*fieldLight(rootNormal(vRootXZ),vec3(vRootXZ.x,vRootY+vTip*.3,vRootXZ.y));
 c*=.79+.21*max(0.,n.y)+uDirect*(.22*lambert+.12*back*vPetal)*fieldVisibility(vec3(vRootXZ.x,vRootY+vTip*.3,vRootXZ.y));
 vec3 hue=pigment/max(.18,max(max(pigment.r,pigment.g),pigment.b));
 c+=mix(hue,vec3(.45,.82,1.),.18)*vPetal*uNight*(.90+.23*g);
 float dead=dot(c,vec3(.3,.59,.11));
 c=mix(c,vec3(dead*.072),clamp(vBlight,0.,1.));
 c=mix(c,vec3(dead*.29+.035,dead*.024,dead*.039),uBlood*.84);
 float fog=1.-exp(-pow(max(0.,vDepth)*uFogDensity,2.));
 gl_FragColor=vec4(meadowAerial(mix(c,uFogColor,fog),vDepth,uDay,uBlood),mix(1.,.125,fieldReceiver()));
}`;
export function buildMeadowVolumetricFlowers({T,group,sites,uniforms}){
 const byKey=new Map();
 for(const s of sites.filter(isVolumetricFlower)){
  if(!byKey.has(s.key))byKey.set(s.key,[]);
  byKey.get(s.key).push(s);
 }
 const meshes=[],records=[];
 let triangles=0,count=0,lastX=Infinity,lastZ=Infinity,lastRadius=-1,lastBloom=-1,activeCount=0,activeTriangles=0;
 for(const [key,plants] of byKey){
  const src=buildFlowerClusterGeometry(T,key),g=new T.InstancedBufferGeometry();
  for(const name of Object.keys(src.attributes))g.setAttribute(name,src.getAttribute(name).clone());
  src.dispose();
  const anc=[],shape=[],variation=[],recovery=[];
  for(const [i,p] of plants.entries()){
   anc.push(p.x,p.groundY,p.z);
   shape.push(p.w*.92,p.h, rnd(p.x*13+p.z*23,i)*tau);
   variation.push(p.shade,0);recovery.push(p.recovery??0);
  }
  g.setAttribute('aGround',new T.InstancedBufferAttribute(new Float32Array(anc),3));
  g.setAttribute('aShape',new T.InstancedBufferAttribute(new Float32Array(shape),3));
  g.setAttribute('aVariation',new T.InstancedBufferAttribute(new Float32Array(variation),2));
  g.setAttribute('aRecovery',new T.InstancedBufferAttribute(new Float32Array(recovery),1));
  g.instanceCount=plants.length;
  const mat=new T.ShaderMaterial({uniforms,vertexShader:VERTEX,fragmentShader:FRAGMENT,side:T.DoubleSide,depthTest:true,depthWrite:true,fog:false});
  const mesh=new T.Mesh(g,mat);mesh.name='Rooted 3D meadow flowers '+key;mesh.userData.meadowVolume=true;mesh.frustumCulled=false;group.add(mesh);
  meshes.push(mesh);records.push({mesh,plants,anc,shape,variation,recovery});count+=plants.length;triangles+=plants.length*g.attributes.position.count/3;
 }
 return {meshes,count,triangles,getState:()=>({activeCount,activeTriangles,radius:uniforms.uVolumeRadius.value}),update({enabled,radius,x,z}){
  uniforms.uVolumeRadius.value=enabled?radius:0;uniforms.uVolumeEye.value.set(x,z);
  for(const m of meshes)m.visible=enabled;
  if(!enabled){lastRadius=-1;activeCount=activeTriangles=0;return;}
  // Update only when the player changes 2m cells. A safety skirt keeps
  // every clump selected by the GPU LOD present through the next refill.
  const bloom=uniforms.uBloom?.value??0;
  if(lastRadius===radius&&Math.abs(bloom-lastBloom)<.022&&Math.hypot(x-lastX,z-lastZ)<2)return;
  lastRadius=radius;lastBloom=bloom;lastX=x;lastZ=z;activeCount=activeTriangles=0;
  for(const r of records){
    const g=r.mesh.geometry,attrs=g.attributes;let k=0;
    for(let i=0;i<r.plants.length;i++){
      const p=r.plants[i];
      if(Math.hypot(p.x-x,p.z-z)>radius+5.5||(p.recovery>0&&p.recovery-.075>bloom))continue;
      attrs.aGround.setXYZ(k,r.anc[i*3],r.anc[i*3+1],r.anc[i*3+2]);
      attrs.aShape.setXYZ(k,r.shape[i*3],r.shape[i*3+1],r.shape[i*3+2]);
      attrs.aVariation.setXY(k,r.variation[i*2],r.variation[i*2+1]);
      attrs.aRecovery.setX(k,r.recovery[i]);k++;
    }
    g.instanceCount=k;
    for(const a of ['aGround','aShape','aVariation','aRecovery'])attrs[a].needsUpdate=true;
    activeCount+=k;activeTriangles+=k*attrs.position.count/3;
  }
 },dispose(){for(const m of meshes){m.removeFromParent();m.geometry.dispose();m.material.dispose();}}};
}
