import {MEADOW_LOOK,MEADOW_AIR_GLSL} from './meadow_look.js';
// Native 3D scenery beyond the walkable meadow. In local village coordinates,
// these mountains have no colliders, trigger regions or interactive entities.
// Three continuous terrain strips create natural parallax; the existing
// terrain apron remains in place beneath them.
export const MEADOW_RIDGE_SPECS=Object.freeze([
  Object.freeze({id:'foothills',start:164,end:235,crest:199,height:14,rough:.46,width:160,stepsX:66,stepsZ:142,color:0x697d52,haze:.0023}),
  Object.freeze({id:'middle-ridge',start:221,end:296,crest:260,height:35,rough:.57,width:180,stepsX:78,stepsZ:164,color:0x667971,haze:.0029}),
  Object.freeze({id:'far-mountains',start:281,end:376,crest:329,height:57,rough:.63,width:200,stepsX:92,stepsZ:182,color:0x717e8b,haze:.0032}),
]);
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
const hash=(x,z,k)=>{
  let h=(Math.imul(x+317,374761393)^Math.imul(z+911,668265263)^Math.imul(k+23,2246822519))|0;
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967295;
};
function field(x,z,k){
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;
  const f=u*u*(3-2*u),g=v*v*(3-2*v);
  return lerp(lerp(hash(i,j,k),hash(i+1,j,k),f),lerp(hash(i,j+1,k),hash(i+1,j+1,k),f),g);
}
function relief(x,z,k){
  return .53*field(x,z,k)+.27*field(x*2.13,z*2.13,k+7)+.14*field(x*4.31,z*4.31,k+19)+.06*field(x*8.63,z*8.63,k+47);
}

// Valley saddle follows the camera's native sunrise direction (+x,-.197z).
// Make actual land geometry, rather than triangular peak cards: unequal crest
// lines, asymmetric slopes, branching buttresses, talus and erosional gullies.
export function meadowRidgeHeight(spec,x,z,elevLocal=()=>0) {
  const k=MEADOW_RIDGE_SPECS.indexOf(spec)+1, u=(x-spec.start)/(spec.end-spec.start);
  if(u<=0||u>=1||Math.abs(z+24)>=spec.width)return elevLocal(x,z)-.035;
  const valleyZ=25-.20*(x-95)+7*Math.sin(k*1.48);
  const side=1-Math.exp(-Math.pow((z-valleyZ)/(20+k*7),2));
  const edge=1-smooth(.76,1,Math.abs(z+24)/spec.width);
  const crestDrift=(relief(z*.025,k*1.31,k)-.5)*22+Math.sin(z*.083+k)*3.5;
  const ridgeX=spec.crest+crestDrift;
  const half=x<ridgeX?ridgeX-spec.start:spec.end-ridgeX;
  const dist=clamp(Math.abs(x-ridgeX)/half);
  const cross=Math.pow(Math.cos(Math.PI*.5*dist),x<ridgeX?1.65:1.17);
  const fold=(relief(z*.037,k*.93,k+3)-.5)*2;
  const jag=Math.abs(field(z*.079,k*4.3,k+10)*2-1);
  const ridge=spec.height*(.09+.91*side)*(1+spec.rough*(fold*.95+jag*.34-.10));
  const seams=smooth(0,.13,u)*(1-smooth(.87,1,u));
  // Channels follow the height-producing folds instead of periodic horizontal
  // stripes. Near crest, short rocky notches break the silhouette; lower down
  // flanking ridges multiply into irregular fans of scree.
  const ravine=1-Math.abs(2*field(z*.11+x*.045, x*.031,k+8)-1);
  const fork=1-Math.abs(2*field(z*.21-x*.092, x*.045,k+37)-1);
  const channels=1-.30*Math.pow(ravine,5)*(.52+.48*dist)-.12*Math.pow(fork,6)*dist;
  const crag=(relief(x*.17,z*.14,k+73)-.48)*spec.height*(k===1?.11:.16)*cross;
  return elevLocal(x,z)-.035+Math.max(0,(ridge*cross*channels+crag)*edge*seams);
}

// One compact height atlas shared by all three ridge shaders. Sampling the
// maximum of their physical heights shadows valleys AND neighbouring ridges.
// Byte encoding is WebGL2-safe on low-end browsers; the .5m ray bias is larger
// than the <.45m quantisation step. No per-frame CPU scans or shadow allocations.
export const MEADOW_RIDGE_ATLAS=Object.freeze({x0:164,z0:-224,x1:376,z1:176,width:192,height:256,maxHeight:110});
function heightAt(x,z,elevLocal){
  let h=0;for(const spec of MEADOW_RIDGE_SPECS)h=Math.max(h,meadowRidgeHeight(spec,x,z,elevLocal));return h;
}
export function buildMeadowRidgeHeightAtlas(T,elevLocal=()=>0){
  const a=MEADOW_RIDGE_ATLAS, data=new Uint8Array(a.width*a.height*4);
  for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){
    const i=(y*a.width+x)*4;
    const h=heightAt(lerp(a.x0,a.x1,x/(a.width-1)),lerp(a.z0,a.z1,y/(a.height-1)),elevLocal);
    data[i]=Math.round(clamp(h/a.maxHeight)*255);data[i+3]=255;
  }
  const tex=new T.DataTexture(data,a.width,a.height,T.RGBAFormat,T.UnsignedByteType);
  tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
  return tex;
}

// Grounded native woodland along the lower/middle slopes. The trees use the
// game's own cutout art, not giant primitive cones or opaque distant postcards.
export const MEADOW_WOODLAND_KEYS=Object.freeze([
  'fol_round_canopy_tree','fol_wide_branching_tree','fol_slim_canopy_tree','fol_young_tree',
  'fol_dense_bush','fol_low_wide_bush','fol_thorny_shrub',
]);
const woodyTree=key=>key.endsWith('_tree');
// Follow the actual ridge mesh's triangle interpolation, not merely its
// continuous source height. Trunks cannot float above a sampled mesh face.
export function meadowRidgeGroundAt(x,z,elevLocal=()=>0){
  let y=elevLocal(x,z)-.025;
  for(const s of MEADOW_RIDGE_SPECS){
    const xMin=s.start,zMin=-24-s.width;
    const fx=(x-xMin)/(s.end-s.start)*s.stepsX,
      fz=(z-zMin)/(s.width*2)*s.stepsZ;
    if(fx<0||fx>s.stepsX||fz<0||fz>s.stepsZ)continue;
    const ix=Math.min(s.stepsX-1,Math.floor(fx)),iz=Math.min(s.stepsZ-1,Math.floor(fz));
    const u=fx-ix,v=fz-iz;
    const dx=(s.end-s.start)/s.stepsX,dz=s.width*2/s.stepsZ;
    const qx=xMin+ix*dx,qz=zMin+iz*dz;
    const h00=meadowRidgeHeight(s,qx,qz,elevLocal),
      h10=meadowRidgeHeight(s,qx+dx,qz,elevLocal),
      h01=meadowRidgeHeight(s,qx,qz+dz,elevLocal),
      h11=meadowRidgeHeight(s,qx+dx,qz+dz,elevLocal);
    const h=u+v<=1?h00+(h10-h00)*u+(h01-h00)*v:h11+(h01-h11)*(1-u)+(h10-h11)*(1-v);
    y=Math.max(y,h);
  }
  return y;
}
export function buildMeadowWoodlandSites(elevLocal=()=>0){
  const sites=[],step=2.50;
  for(let ix=0;ix<66;ix++)for(let iz=0;iz<114;iz++){
    const x=164+(ix+.12+hash(ix,iz,91)*.76)*step;
    const z=-135+(iz+.12+hash(ix,iz,92)*.76)*step;
    const y=meadowRidgeGroundAt(x,z,elevLocal), rise=y-elevLocal(x,z);
    if(rise<.60||rise>30.5)continue;
    const nx=(meadowRidgeGroundAt(x-.55,z,elevLocal)-meadowRidgeGroundAt(x+.55,z,elevLocal))/1.1;
    const nz=(meadowRidgeGroundAt(x,z-.55,elevLocal)-meadowRidgeGroundAt(x,z+.55,elevLocal))/1.1;
    const slope=Math.hypot(nx,nz);
    if(slope>1.42)continue;
    // Unbroken flower valley opens to the dawn saddle; forest collects on the
    // side shoulders and organically follows ravines above it.
    const valley=25-.20*(x-95);
    const meadowClear=absVal(z-25)<47&&x<238&&rise<2.1;
    if(meadowClear)continue;
    const gap=1-smooth(10.5,34,Math.abs(z-valley));
    const patches=relief(x*.044,z*.045,143);
    const brush=relief(x*.12,z*.11,167);
    const upper=1-smooth(14.0,23.8,rise);
    const treeSuit=(1-smooth(.72,1.20,slope))*upper*(1-.78*gap);
    // Tight forest clumps, isolated nearby copses, high scrub and scree
    // openings. Height is species-scaled; no random giant trees.
    const treeP=clamp((.15+.90*smooth(.22,.62,patches))*treeSuit,.0,.92);
    const shrubP=clamp((.22+.56*smooth(.28,.65,brush))*(1-smooth(26,30.5,rise))*(1-.45*gap),.0,.80);
    const r=hash(ix,iz,181);
    let key,h;
    if(r<treeP){
      const pick=hash(ix,iz,182);
      key=MEADOW_WOODLAND_KEYS[pick<.30?0:pick<.52?1:pick<.82?2:3];
      h=(2.7+hash(ix,iz,183)*2.3)*(1-.28*smooth(9,22,rise));
    }else if(hash(ix,iz,184)<shrubP*(1-treeP*.55)){
      key=MEADOW_WOODLAND_KEYS[4+Math.floor(hash(ix,iz,185)*3)];
      h=.68+hash(ix,iz,186)*1.05*(1-smooth(23,31,rise)*.58);
    }else continue;
    const fade=.00265+.00055*smooth(205,310,x);
    sites.push({key,x,y:y-.065,z,h,slope,normal:[nx,1,nz],fade,
      flip:hash(ix,iz,187)>.5,variation:.82+hash(ix,iz,188)*.29});
  }
  // The right-hand foothill previously ended in a straight, bare band
  // below the higher ridges. Extend the treeline only onto its middle
  // shoulders and the open woodland margin; preserve the old tree sites,
  // sunrise saddle and exposed summit rock. Use the same native seven
  // sprite batches, real surface height and terrain-shadow contact mask.
  const occupied=new Set(sites.map(p=>Math.floor((p.x-164)/step)+':'+Math.floor((p.z+135)/step)));
  for(let ix=0;ix<79;ix++)for(let iz=0;iz<114;iz++){
    if(occupied.has(ix+':'+iz))continue;
    const x=164+(ix+.12+hash(ix,iz,91)*.76)*step;
    const z=-135+(iz+.12+hash(ix,iz,92)*.76)*step;
    const valley=25-.20*(x-95),side=z-valley;
    if(side<13||side>162||x>361)continue;
    const y=meadowRidgeGroundAt(x,z,elevLocal),rise=y-elevLocal(x,z);
    if(rise<-.04||rise>47)continue;
    const edge=(1-smooth(193,222,x))*smooth(18,29,z)*(1-smooth(79,102,z))*(1-smooth(4.5,9,rise));
    const belt=smooth(201,226,x)*(1-smooth(337,362,x))*smooth(27,46,side)*(1-smooth(126,162,side))*smooth(3.5,9,rise)*(1-smooth(41,47,rise));
    if(Math.max(edge,belt)<.03)continue;
    const nx=(meadowRidgeGroundAt(x-.55,z,elevLocal)-meadowRidgeGroundAt(x+.55,z,elevLocal))/1.1;
    const nz=(meadowRidgeGroundAt(x,z-.55,elevLocal)-meadowRidgeGroundAt(x,z+.55,elevLocal))/1.1;
    const slope=Math.hypot(nx,nz);
    if(slope>1.55)continue;
    const pockets=relief(x*.082,z*.078,229);
    const cluster=.43+.57*smooth(.23,.68,pockets);
    const treeProb=belt*(1-smooth(27,38,rise))*(1-smooth(.75,1.45,slope))*cluster*1.06;
    const scrubProb=Math.max(edge*.88,belt*1.03)*(1-smooth(1.16,1.55,slope))*cluster;
    let key,h,placement;
    if(hash(ix,iz,231)<treeProb){
      const pick=hash(ix,iz,232);
      key=MEADOW_WOODLAND_KEYS[pick<.18?0:pick<.34?1:pick<.78?2:3];
      h=(2.3+hash(ix,iz,233)*1.75)*(1-.18*smooth(23,38,rise));placement='alpine';
    }else if(hash(ix,iz,234)<scrubProb){
      key=MEADOW_WOODLAND_KEYS[4+Math.floor(hash(ix,iz,235)*3)];
      placement=edge>belt?'margin':'alpine';
      h=placement==='margin'?.42+hash(ix,iz,236)*.56:.80+hash(ix,iz,236)*1.20*(1-smooth(35,47,rise)*.55);
    }else continue;
    // No upper-slope grass is enlarged into giant billboard trees.
    const fade=.00265+.00055*smooth(205,310,x);
    sites.push({key,x,y:y-.065,z,h,slope,normal:[nx,1,nz],fade,
      flip:hash(ix,iz,237)>.5,variation:.78+hash(ix,iz,238)*.27,placement});
  }
  return sites;
}
const absVal=Math.abs;
function forestContactTexture(T,sites){
  const a=MEADOW_RIDGE_ATLAS, data=new Uint8Array(a.width*a.height*4);
  for(let i=3;i<data.length;i+=4)data[i]=255;
  const sx=(a.width-1)/(a.x1-a.x0),sz=(a.height-1)/(a.z1-a.z0);
  for(const p of sites){
    const px=(p.x-a.x0)*sx,pz=(p.z-a.z0)*sz;
    const radius=p.h*(woodyTree(p.key)?.52:.59)+.28;
    for(let j=Math.max(0,Math.floor(pz-radius*sz));j<=Math.min(a.height-1,Math.ceil(pz+radius*sz));j++)
      for(let i=Math.max(0,Math.floor(px-radius*sx));i<=Math.min(a.width-1,Math.ceil(px+radius*sx));i++){
        const d=Math.hypot((i-px)/sx,(j-pz)/sz)/radius;
        const w=(1-smooth(.12,1,d))*(woodyTree(p.key)? .82:.48);
        const k=(j*a.width+i)*4;
        data[k]=Math.max(data[k],Math.round(255*w));
      }
  }
  const t=new T.DataTexture(data,a.width,a.height,T.RGBAFormat,T.UnsignedByteType);
  t.minFilter=T.LinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;
  return t;
}

const WOODLAND_VERTEX=`
attribute vec3 aAnchor,aSlope;
attribute vec2 aSize,aTone;
attribute float aFacing;
attribute vec3 aTint;
attribute float aLean;
uniform vec3 uSun;
uniform float uDay,uTwilight,uCloud,uRain,uShadows,uHeightScale;
uniform sampler2D uRidgeHeight;
uniform vec4 uHeightBounds;
uniform vec2 uHeightTexel;
varying vec2 vUv;
varying float vDepth,vHaze,vTone,vSolar,vBack;
varying vec3 vTint;
float terrainHeight(vec2 p){
 vec2 uv=(p-uHeightBounds.xy)/uHeightBounds.zw;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return -1.;
 uv=uv*(1.-uHeightTexel)+uHeightTexel*.5;
 return texture2D(uRidgeHeight,uv).r*uHeightScale;
}
void main(){
 vec3 world=(modelMatrix*vec4(aAnchor,1.)).xyz;
 vec3 toward=cameraPosition-world;toward.y=0.;
 vec3 side=normalize(cross(vec3(0.,1.,0.),toward));
 vec3 local=aAnchor+vec3(side.x*(position.x+position.y*aLean)*aSize.x,position.y*aSize.y,side.z*(position.x+position.y*aLean)*aSize.x);
 vTint=aTint;
 vec4 eye=modelViewMatrix*vec4(local,1.);
 gl_Position=projectionMatrix*eye;
 vUv=vec2(aFacing<0.?1.-uv.x:uv.x,uv.y);
 vDepth=max(0.,-eye.z);vHaze=aTone.y;vTone=aTone.x;
 vec3 sun=normalize(uSun),nrm=normalize(aSlope);
 float direct=clamp(1.-uCloud*.79-uRain*.72,0.,1.)*smoothstep(.008,.11,sun.y);
 float vis=1.;
 if(uShadows>.5&&direct>.001){
  vec2 axis=normalize(sun.xz);
  float slope=sun.y/max(.001,length(sun.xz)),crest=-100.;
  for(int j=0;j<8;j++){
   float k=float(j),d=3.+k*k*2.9+k*.95;
   float h=terrainHeight(aAnchor.xz+axis*d);
   crest=max(crest,(h-aAnchor.y-aSize.y*.66-slope*d-1.)/(.6+d*.012));
  }
  vis=1.-smoothstep(-.65,1.05,crest);
 }
 vBack=max(0.,dot(normalize(toward),sun));
 vSolar=direct*vis*(.25+.75*max(0.,dot(nrm,sun)))*max(uDay,uTwilight*.72);
}`;
const WOODLAND_FRAGMENT=`
${MEADOW_AIR_GLSL}
uniform vec3 uFogColor,uSun;
uniform float uDay,uTwilight,uCloud,uRain,uBlack,uFlash;
uniform sampler2D uPlantMap;
varying vec2 vUv;
varying float vDepth,vHaze,vTone,vSolar,vBack;
varying vec3 vTint;
void main(){
 vec4 tex=texture2D(uPlantMap,vUv);
 if(tex.a<.47)discard;
 float day=max(uDay,uTwilight*.52);
 vec3 sky=mix(vec3(.30,.44,.60)*.69,vec3(.83,.95,.91),day);
 // Native painted leaves keep their internal detail, while the full canopy
 // receives the ridge's heightfield occlusion and shared solar/weather state.
 vec3 warm=mix(vec3(1.05,1.01,.79),vec3(1.39,1.10,.70),uTwilight);
 float crown=smoothstep(.03,.86,vUv.y);
 float highDay=smoothstep(.35,.68,uSun.y)*uDay;
 // Retain native dark pigment; dampen only the high-day yellow speckle.
 vec3 pigment=mix(tex.rgb,vec3(dot(tex.rgb,vec3(.26,.64,.10))),.095+highDay*.115);
 pigment=mix(pigment,pigment*vec3(.98,.98,.86),highDay*smoothstep(.40,.86,dot(pigment,vec3(.26,.64,.10)))*.45);
 vec3 c=pigment*vTone*vTint*(sky*(.82+.17*crown)+warm*vSolar*(.34+.21*crown+.12*vBack));
 c*=1.-uRain*.17;
 c=mix(c,c*vec3(.47,.29,.34),uBlack*.67);
 float density=vHaze*(1.+.56*uRain+.42*uCloud);
 float air=1.-exp(-pow(vDepth*density,1.24));
 vec3 fog=mix(uFogColor*.82,uFogColor*vec3(1.10,1.034,.99)+vec3(.024,.016,.024),uTwilight*.46);
 fog=mix(fog,fog*vec3(.61,.35,.39),uBlack*.52);
 c=mix(c,fog,clamp(air,.03,.69));
 c=mix(c,meadowAerial(c,vDepth,uDay,uBlack),.72);
 c+=vec3(.21,.24,.28)*uFlash*.57;
 gl_FragColor=vec4(c,1.);
}`;
function createMeadowWoodland({T,scenery,images,shared,elevLocal}){
  if(!images)return {sites:[],meshes:[],textures:[]};
  const sites=buildMeadowWoodlandSites(elevLocal).filter(s=>images[s.key]);
  // Decorative copses bridge the rolling apron into the woodland. They
  // sit beyond the playable boundary and do not alter navigation.
  for(let i=0;i<24;i++)for(let j=0;j<32;j++){
    const x=132+(i+.2+hash(i,j,313)*.6)*2.2,z=-33+(j+.2+hash(i,j,314)*.6)*3.4;
    if(x>182||Math.abs(z-25)<18||hash(i,j,315)>smooth(.47,.73,relief(x*.065,z*.07,317))*.69)continue;
    const tree=hash(i,j,318)<.45,key=tree?MEADOW_WOODLAND_KEYS[Math.floor(hash(i,j,319)*4)]:MEADOW_WOODLAND_KEYS[4+Math.floor(hash(i,j,320)*3)];
    if(images[key])sites.push({key,x,z,y:Math.max(elevLocal(x,z),meadowRidgeGroundAt(x,z,elevLocal))-.065,h:tree?2.0+hash(i,j,321)*3.0:.5+hash(i,j,322)*.8,slope:0,normal:[0,1,0],fade:.00265,variation:.9,flip:hash(i,j,323)>.5,placement:'foothill'});
  }
  // Native boulders scattered under trees, with no collision in scenic areas.
  const rockKeys=['rok_01','rok_08'],pineKeys=['fol_pine_a_tree','fol_pine_b_tree'];
  // Pockets of conifers interleaved with low broadleaf crowns. Vary spacing
  // and size by a low-frequency field so the ridge doesn't resemble a hedge.
  if(pineKeys.every(k=>images[k]))for(const site of sites){
   if(!woodyTree(site.key))continue;
   const patch=relief(site.x*.065,site.z*.065,405);
   const r=hash(Math.floor(site.x*11),Math.floor(site.z*11),411);
   if(site.x>222&&r<.11+.19*smooth(.37,.66,patch)){
    site.key=pineKeys[r<.14?0:1];site.h*=1.30+.22*hash(Math.floor(site.x*9),Math.floor(site.z*9),413);
   }
  }
  for(let i=0;i<48;i++){
   const x=139+hash(i,7,329)*65,z=25+(hash(i,4,331)>.5?1:-1)*(16+hash(i,2,333)*39),key=rockKeys[i%2];
   if(images[key])sites.push({key,x,z,y:Math.max(elevLocal(x,z),meadowRidgeGroundAt(x,z,elevLocal))-.06,h:.7+hash(i,2,336)*1.6,normal:[0,1,0],fade:.0027,variation:.98,flip:hash(i,2,337)>.5,placement:'rock'});
  }
  const meshes=[],textures=[];
  for(const key of [...MEADOW_WOODLAND_KEYS,...pineKeys,...rockKeys]){
    const list=sites.filter(s=>s.key===key),img=images[key];
    if(!list.length||!img)continue;
    const tex=new T.Texture(img);tex.needsUpdate=true;
    tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
    textures.push(tex);
    const aspect=(img.naturalWidth||img.width||1)/(img.naturalHeight||img.height||1);
    const source=new T.PlaneGeometry(1,1).translate(0,.5,0);
    const geo=new T.InstancedBufferGeometry();
    geo.index=source.index.clone();
    for(const name of ['position','uv','normal'])geo.setAttribute(name,source.attributes[name].clone());
    source.dispose();
    const anchor=[],size=[],normal=[],tone=[],facing=[],tint=[],lean=[];
    for(const p of list){
      const a=hash(Math.floor(p.x*9),Math.floor(p.z*9),407),b=hash(Math.floor(p.x*9),Math.floor(p.z*9),409);
      const scale=woodyTree(key)?(.74+.64*a)*(1.+.42*(1-smooth(175,245,p.x))):1;
      anchor.push(p.x,p.y,p.z);size.push(p.h*aspect*scale*(.89+.20*b),p.h*scale);
      tint.push(...(key.startsWith('rok_')?[1,1,1]:a<.34?[.95,1.02,.79]:a<.68?[1.04,1.01,.83]:[.79,.92,.92]));
      lean.push((b-.5)*.13);
      normal.push(...p.normal);tone.push(p.variation,p.fade);facing.push(p.flip?-1:1);
    }
    geo.setAttribute('aAnchor',new T.InstancedBufferAttribute(new Float32Array(anchor),3));
    geo.setAttribute('aSize',new T.InstancedBufferAttribute(new Float32Array(size),2));
    geo.setAttribute('aSlope',new T.InstancedBufferAttribute(new Float32Array(normal),3));
    geo.setAttribute('aTone',new T.InstancedBufferAttribute(new Float32Array(tone),2));
    geo.setAttribute('aTint',new T.InstancedBufferAttribute(new Float32Array(tint),3));geo.setAttribute('aLean',new T.InstancedBufferAttribute(new Float32Array(lean),1));
    geo.setAttribute('aFacing',new T.InstancedBufferAttribute(new Float32Array(facing),1));
    geo.instanceCount=list.length;
    const mat=new T.ShaderMaterial({uniforms:{...shared,uPlantMap:{value:tex}},vertexShader:WOODLAND_VERTEX,fragmentShader:WOODLAND_FRAGMENT,side:T.DoubleSide,depthWrite:true,depthTest:true,fog:false});
    const mesh=new T.Mesh(geo,mat);mesh.name='Native mountain woodland '+key;
    mesh.userData.scenicOnly=true;mesh.userData.landscapeWoodland=key;mesh.userData.instanceCount=list.length;
    mesh.frustumCulled=false;scenery.add(mesh);meshes.push(mesh);
  }
  return {sites,meshes,textures};
}

const VERTEX=`
varying vec3 vSurface,vNormal;
attribute float aRise;
varying float vDepth,vRise;
void main(){
 vSurface=position;vNormal=normal;vRise=aRise;
 vec4 eye=modelViewMatrix*vec4(position,1.);
 vDepth=max(0.,-eye.z);
 gl_Position=projectionMatrix*eye;
}`;
const FRAGMENT=`
${MEADOW_AIR_GLSL}
uniform vec3 uColor,uFogColor,uSun;
uniform float uDay,uTwilight,uCloud,uRain,uBlack,uFlash,uHaze,uRock,uShadows;
uniform sampler2D uRidgeHeight,uForestContact;
uniform vec4 uHeightBounds;
uniform vec2 uHeightTexel;
uniform float uHeightScale,uForestActive;
uniform sampler2D uBaseGrass;
uniform float uBaseEnabled,uBaseFogDensity,uBaseDay,uBaseWet,uBaseSkyLift,uBaseWarm,uBaseDirect;
varying vec3 vSurface,vNormal;
varying float vDepth,vRise;
float rand(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rand(a),rand(a+vec2(1,0)),f.x),mix(rand(a+vec2(0,1)),rand(a+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .56*noise(p)+.28*noise(p*2.09+13.)+.11*noise(p*4.29-7.)+.05*noise(p*8.71+19.);}
float terrainHeight(vec2 p){
 vec2 uv=(p-uHeightBounds.xy)/uHeightBounds.zw;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return -1.;
 uv=uv*(1.-uHeightTexel)+uHeightTexel*.5;
 return texture2D(uRidgeHeight,uv).r*uHeightScale;
}
float forestShade(vec2 p){
 vec2 uv=(p-uHeightBounds.xy)/uHeightBounds.zw;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
 uv=uv*(1.-uHeightTexel)+uHeightTexel*.5;
 return texture2D(uForestContact,uv).r*uForestActive;
}
float sunlightVisibility(vec3 sun){
 if(uShadows<.5||sun.y<=.015)return 1.;
 vec2 axis=normalize(sun.xz);
 float slope=sun.y/max(.001,length(sun.xz));
 float highest=-100.;
 // Quadratically spaced samples catch local crags as well as long mountain
 // shadows without a large dynamic shadow-map in distant scenery.
 for(int j=0;j<12;j++){
  float k=float(j), dist=2.5+k*k*1.30+k*.85;
  float h=terrainHeight(vSurface.xz+axis*dist);
  float soft=.55+dist*.012;
  highest=max(highest,(h-vSurface.y-slope*dist-.85)/soft);
 }
 return 1.-smoothstep(-.8,1.15,highest);
}
// Reuse the existing village horizon's native four-tile artwork and its
// live weather/day/fog uniforms at the mountain toes. This prevents a hard
// material stripe where the valley floor becomes the first gentle slope.
// The higher rock surfaces keep their own aerial perspective and cast shadows.
vec3 baseVariant(vec2 tile,vec2 f){
 float v=floor(rand(tile+vec2(1.,17.))*4.);
 vec2 base=vec2(mod(v,2.),1.-floor(v/2.));
 vec2 px=clamp(vec2(f.x,1.-f.y),vec2(.008),vec2(.992));
 return texture2D(uBaseGrass,(base+px)*.5).rgb;
}
vec3 baseTurf(vec2 p,float occlusion,float cosine){
 vec2 x=p/4.15,tile=floor(x),f=fract(x);
 vec3 b=baseVariant(tile,f);
 float ex=(1.-smoothstep(0.,.095,min(f.x,1.-f.x)))*.5;
 float ez=(1.-smoothstep(0.,.095,min(f.y,1.-f.y)))*.5;
 if(ex>.001)b=mix(b,baseVariant(tile+vec2(f.x<.5?-1.:1.,0.),f),ex);
 if(ez>.001)b=mix(b,baseVariant(tile+vec2(0.,f.y<.5?-1.:1.),f),ez);
 b*=vec3(.86,.95,.84);
 float open=smoothstep(103.,132.,p.x)*(1.-smoothstep(50.,81.,abs(p.y-25.)))*(1.-smoothstep(239.,286.,p.x));
 b=mix(b,b*vec3(.88,1.08,.85),open*.56);
 b=mix(b,b*vec3(.92,1.04,.86),open*.94);
 b*=.88+.16*noise(p*.19);
 b*=1.-uBaseWet*.18;
 b*=mix(vec3(.36,.46,.59),vec3(1.),uBaseDay);
 b+=b*vec3(.40,.39,.25)*open*uBaseSkyLift;
 b*=1.+uBaseDirect*(clamp(cosine-max(0.,uSun.y),-.35,.35)*1.8+.14);
 b+=b*vec3(.38,.17,.035)*uBaseWarm*(.35+cosine);
 // Very low mountain facets blend to the same fog behaviour as the native
 // apron; beyond their toes lighter, layered mountain haze takes over.
 b*=1.-.26*(1.-occlusion)*uBaseDirect;
 float fog=1.-exp(-uBaseFogDensity*uBaseFogDensity*vDepth*vDepth);
 return mix(b,uFogColor,clamp(fog,0.,1.));
}
void main(){
 vec3 nrm=normalize(vNormal);
 // Pixel-resolved texture follows the actual surface, including height.
 // Large exposed formations, shale ledges, irregular faults and talus use
 // a few restrained colours just like native hand-painted ground sprites.
 vec3 pix=floor(vSurface*2.2+.5)/2.2;
 vec2 p=pix.xz;
 float broad=fbm(p*.060+2.), seam=fbm(vec2(p.x*.12,p.y*.21)+4.7);
 float grain=fbm(p*.92+vec2(pix.y*.43,-pix.y*.33));
 float fault=fbm(vec2(p.x*.093,p.y*.16)+vec2(3.,9.));
 float strataWave=pix.y*.57+p.x*.18+p.y*.095+fault*4.9;
 float ledge=1.-smoothstep(.10,.33,abs(fract(strataWave)-.5));
 float layers=smoothstep(.14,.81,fbm(vec2(pix.y*.56+p.x*.15,p.y*.13)+fault*1.8));
 float slope=1.-max(0.,nrm.y);
 float rocky=smoothstep(.11,.55,slope+broad*.34+seam*.18-.15)*uRock;
 float woodland=forestShade(vSurface.xz);
 rocky*=1.-woodland*.89;
 float scrub=smoothstep(.37,.65,fbm(p*.18+vec2(1.8,pix.y*.025)));
 vec3 turf=mix(uColor*.73,uColor*1.19,broad)*(.83+.23*grain);
 turf*=mix(vec3(.71,.84,.68),vec3(1.15,1.06,.87),scrub);
 vec3 stone=mix(vec3(.22,.235,.22),vec3(.49,.45,.39),layers);
 stone=mix(stone,uColor*.90,.28);
 stone*=.84+.32*grain+.11*ledge;
 float crack=1.-smoothstep(.024,.115,abs(seam-.48));
 stone*=1.-crack*.10;
 vec3 talus=stone*vec3(.65,.72,.74);
 stone=mix(stone,talus,smoothstep(.3,.65,fault));
 vec3 c=mix(turf,stone,rocky);
 c=mix(c,c*vec3(.57,.82,.62),woodland*.70);
 // Real surface normals and heightfield ray occlusion. Skies fill sheltered
 // slopes cool; direct sunlight reaches only slopes actually facing the sun.
 vec3 solar=normalize(uSun);
 float cosine=max(0.,dot(nrm,solar));
 float direct=clamp(1.-uCloud*.82-uRain*.80,0.,1.)*smoothstep(.005,.105,solar.y);
 float visibility=1.;
 if(direct>.005&&cosine>.00){
  visibility=sunlightVisibility(solar);
  if(uShadows>.5&&uForestActive>.5){
   vec2 axis=normalize(solar.xz);
   float stretch=min(5.,2.3*length(solar.xz)/max(.16,solar.y));
   float projected=max(forestShade(vSurface.xz+axis*stretch),woodland*.80);
   visibility*=1.-projected*.56;
  }
 }
 float openSky=.60+.40*max(0.,nrm.y);
 float day=max(uDay,uTwilight*.48);
 vec3 ambient=mix(vec3(.29,.40,.58)*.53,vec3(.56,.67,.75),day)*openSky;
 // Mineral ledges slightly bias shading along their faces; dark turf
 // channels and hollows remain readable even in overcast light.
 ambient*=.79+.21*seam;
 vec3 sunColor=mix(vec3(1.14,1.04,.89),vec3(1.65,1.09,.65),uTwilight);
 float highDay=smoothstep(.35,.68,solar.y)*day*(1.-uRain)*(1.-uBlack);
 // Exposed rock slopes pick up a warmer key; shaded crags retain slate
 // skylight, preserving the mountain's three-dimensional form.
 ambient=mix(ambient,ambient*vec3(.85,.92,1.06),highDay*.72);
 sunColor=mix(sunColor,vec3(1.25,1.12,.86),highDay);

 c*=ambient+sunColor*1.23*cosine*visibility*direct*max(uDay,uTwilight*.73);
 c*=1.-uRain*.23;
 c=mix(c,c*vec3(.48,.28,.31),uBlack*.76);
 // Base haze follows the game atmosphere; different depth and altitude give
 // distant ridges their own aerial perspective rather than one flat wash.
 float lowland=1.-smoothstep(6.,39.,vSurface.y);
 float density=uHaze*(1.+.56*uRain+.42*uCloud)*(.77+.34*lowland);
 float air=1.-exp(-pow(vDepth*density,1.27));
 vec3 fog=mix(uFogColor*.82,uFogColor*vec3(1.10,1.034,.99)+vec3(.024,.016,.024),uTwilight*.46);
 fog=mix(fog,fog*vec3(.61,.35,.39),uBlack*.52);
 c=mix(c,fog,clamp(air,.03,.69));
 if(uBaseEnabled>.5&&vRise<6.5){
  float join=smoothstep(.12,5.7+(broad-.5)*1.35,max(vRise,0.));
  c=mix(baseTurf(vSurface.xz,visibility,cosine),c,join);
 }
 c=mix(c,meadowAerial(c,vDepth,day,uBlack),.62);
 c+=vec3(.21,.24,.28)*uFlash*.65;
 gl_FragColor=vec4(c,1.);
}`;

export function buildVillageMeadowLandscape({T,group,elevLocal=()=>0,images=null}) {
  const scenery=new T.Group();
  scenery.name='Scenic meadow landscape (non-playable)';
  scenery.userData.scenicOnly=true;
  group.add(scenery);
  const heightAtlas=buildMeadowRidgeHeightAtlas(T,elevLocal), a=MEADOW_RIDGE_ATLAS;
  // The native apron is built immediately before the scenery by village_terrain.
  const base=group.children.find(c=>c.name==='Village distant grassy sunrise horizon')?.material?.uniforms;
  const shared={
    uMeadowAirColor:base?.uMeadowAirColor??{value:new T.Color(MEADOW_LOOK.fogColor)},uMeadowAirRange:base?.uMeadowAirRange??{value:new T.Vector2(MEADOW_LOOK.fogStart,MEADOW_LOOK.fogEnd)},
    uFogColor:{value:new T.Color(0x899c9a)},uSun:{value:new T.Vector3(1,.1,-.2)},
    uDay:{value:.65},uTwilight:{value:0},uCloud:{value:0},uRain:{value:0},
    uBlack:{value:0},uFlash:{value:0},uShadows:{value:1},
    uRidgeHeight:{value:heightAtlas},uForestContact:{value:heightAtlas},uForestActive:{value:0},uHeightBounds:{value:new T.Vector4(a.x0,a.z0,a.x1-a.x0,a.z1-a.z0)},
    uHeightTexel:{value:new T.Vector2(1/a.width,1/a.height)},uHeightScale:{value:a.maxHeight},
    uBaseEnabled:{value:base?.grassMap?1:0},uBaseGrass:base?.uMeadowGrassMap??base?.grassMap??{value:heightAtlas},
    uBaseFogDensity:base?.fogDensity??{value:.0102},uBaseDay:base?.day??{value:.65},
    uBaseWet:base?.wet??{value:0},uBaseSkyLift:base?.uMeadowSkyLift??{value:0},
    uBaseWarm:base?.uMeadowWarm??{value:0},uBaseDirect:base?.uMeadowDirect??{value:0}
  };
  const ridges=[];
  for(const [i,spec] of MEADOW_RIDGE_SPECS.entries()){
    const geo=new T.PlaneGeometry(spec.end-spec.start,spec.width*2,spec.stepsX,spec.stepsZ)
      .rotateX(-Math.PI/2).translate((spec.start+spec.end)*.5,0,-24);
    const pos=geo.attributes.position;
    const rise=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),h=meadowRidgeHeight(spec,x,z,elevLocal);
      pos.setY(i,h);rise[i]=Math.max(0,h-elevLocal(x,z));
    }
    geo.setAttribute('aRise',new T.BufferAttribute(rise,1));
    pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
    const mat=new T.ShaderMaterial({
      uniforms:{...shared,uColor:{value:new T.Color(spec.color)},uHaze:{value:spec.haze},uRock:{value:.68+i*.15}},
      vertexShader:VERTEX,fragmentShader:FRAGMENT,depthWrite:true,depthTest:true,fog:false,
      side:T.FrontSide,
    });
    const mesh=new T.Mesh(geo,mat);
    mesh.name='Meadow '+spec.id;mesh.userData.scenicOnly=true;mesh.userData.landscapeRidge=spec.id;
    scenery.add(mesh);ridges.push(mesh);
  }
  const woodland=createMeadowWoodland({T,scenery,images,shared,elevLocal});
  const contact=woodland.sites.length?forestContactTexture(T,woodland.sites):null;
  if(contact){shared.uForestContact.value=contact;shared.uForestActive.value=1;}
  function update(t,W,tod,lighting,fogColor){
    const w=W||{};
    const read=(v,f=0)=>Number.isFinite(v)?v:f;
    shared.uDay.value=clamp(read(tod?.daylight,.65));
    shared.uTwilight.value=clamp(read(tod?.twilight));
    shared.uCloud.value=clamp(read(w.cloud));
    shared.uRain.value=clamp(read(w.rain));
    shared.uBlack.value=clamp(read(w.black));
    shared.uFlash.value=clamp(read(w.flash));
    shared.uShadows.value=lighting?.shadows===false?0:1;
    const sun=tod?.sunDir??tod?.lightDir;
    if(sun)shared.uSun.value.set(read(sun.x??sun[0],1),read(sun.y??sun[1],.1),read(sun.z??sun[2],-.2)).normalize();
    if(fogColor?.isColor)shared.uFogColor.value.copy(fogColor);
    else if(fogColor!=null)shared.uFogColor.value.set(fogColor);
  }
  return {group:scenery,ridges,woodland,update,setVisible(v){scenery.visible=!!v;},dispose(){
    for(const r of [...ridges,...woodland.meshes]){r.geometry.dispose();r.material.dispose();}
    for(const tex of woodland.textures)tex.dispose();contact?.dispose();heightAtlas.dispose();scenery.removeFromParent();
  }};
}
