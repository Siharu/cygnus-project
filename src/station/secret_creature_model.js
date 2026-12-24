// Original articulated organism for the optional encounter. The root position is
// the contact plane; +Z faces forwards. Texture pixels are created offline in
// memory, not downloaded, and retain a common matte painted palette.
import {createSecretGait} from './secret_gait.js';
import {phaseOneContactPose} from './secret_boss_fsm.js';
const PI=Math.PI,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
const num=(v,d=0)=>Number.isFinite(v)?v:d;
const rgb=h=>[(h>>16)&255,(h>>8)&255,h&255];
const PALETTES={
 // Palette anchors follow the existing native Husk sheets: charcoal blue-grey
 // integument, bruised oxblood tissue and yellow-grey (not white) exposed bone.
 hide:[0x1d2029,0x2b2f3a,0x383c47,0x4c4e57,0x62626a,0x747477,0x91908b],
 sinew:[0x20151e,0x321c27,0x482934,0x60363d,0x7e4548,0x955a54,0xa77464],
 bone:[0x292a30,0x424046,0x575454,0x716b60,0x8b8372,0xa79d87,0xc0b498],
 film:[0x130e18,0x241823,0x3a202a,0x502c36,0x693a40,0x84484b,0xa1675a]
};
// Pigment ramps sampled by eye from the game's native Husk reference sheets;
// no external textures or image generation. Keep skin, bloodied tissue and
// aged bone distinct at the same screen-pixel scale as the painted enemies.
const GRIT_PALETTES={
 hide:[0x161820,0x252832,0x343742,0x434650,0x535760,0x67696e,0x81817c],
 sinew:[0x1a1016,0x2a1822,0x452730,0x5f343b,0x764444,0x905a51,0xa07664],
 bone:[0x28282b,0x3c3b3a,0x50504a,0x625e52,0x77705f,0x877d69,0xa39a86],
 film:[0x120d15,0x1d141e,0x2d1b26,0x3d252e,0x512b35,0x663e43,0x815451]
};
// Material-local stepped illumination. The world renderer, camera and native
// sprite textures are untouched. Dither is locked to UV texels, not the screen,
// so the creature does not shimmer as the camera or limbs move.
function grittyLighting(mat){
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  #ifdef USE_MAP
    vec2 huskTexel=floor(vMapUv*64.0);
    float huskDither=mod(huskTexel.x+huskTexel.y,2.0)-0.5;
  #else
    float huskDither=0.0;
  #endif
  float huskLuma=dot(outgoingLight,vec3(.2126,.7152,.0722));
  float huskBand=floor(huskLuma*12.0+0.5+huskDither*.14)/12.0;
  outgoingLight *= mix(1.0,clamp((huskBand+.012)/(huskLuma+.012),.55,1.48),.74);
  // Ink the silhouette and joint creases rather than outlining every mesh.
  float huskGrazing=abs(dot(normal,normalize(vViewPosition)));
  outgoingLight*=mix(.43,1.0,smoothstep(.045,.32,huskGrazing));
  #include <opaque_fragment>`);
 };
 mat.customProgramCacheKey=()=> 'unsainted-native-cluster-v1';
 return mat;
}
function hash(x,y,s){let n=Math.imul(x+1,374761393)^Math.imul(y+1,668265263)^Math.imul(s,1597334677);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
function paint(T,name,seed,gritty=true){
 // UV seam is not a straight monochrome stripe: large value clusters, elongated
 // fibres, forked capillary traces and occasional paired dither pixels.
 const N=64,colors=(gritty?GRIT_PALETTES:PALETTES)[name].map(rgb),data=new Uint8Array(N*N*4);
 const pixel=(x,y)=>{const a=(x+N)%N,b=(y+N)%N;return 4*(a+b*N)};
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  // Deliberate 2–4 texel clusters, elongated in the direction of muscle.
  // UV warping breaks visible checker/grid repetition across curved surfaces.
  const cx=gritty?Math.floor(x/2)*2:x,cy=gritty?Math.floor(y/2)*2:y;
  const u=cx/N,v=cy/N,wx=cx+3*Math.sin(v*PI*4),wy=cy+2*Math.sin(u*PI*6);
  const bands=1.05*Math.sin(2*PI*(u*3+.11*Math.sin(v*PI*4)))+.55*Math.sin(2*PI*(v*2+u*.7));
  const coarse=hash((Math.floor(wx/(gritty?7:5))+16)%16,Math.floor(wy/(gritty?9:8))+4,seed)*(gritty?2.6:2.7)-1.25;
  const grain=hash((Math.floor(wx/(gritty?3:2))+64)%32,Math.floor(wy/(gritty?5:3))+4,seed+31)*(gritty?.34:.7)-.3;
  const tendon=Math.abs(Math.sin(2*PI*(u*6+.10*Math.sin(v*PI*5))))<.16?.85:0;
  const d=(gritty?(Math.floor(x/2)+Math.floor(y/2)):(x+y))%2?.12:-.12;
  const shade=clamp(Math.floor((gritty?2.75:3.0)+bands+coarse+grain+tendon+d),0,6),j=pixel(x,y);
  data.set([...colors[shade],255],j);
 }
 for(let b=0;b<10;b++){
  let x=Math.floor(hash(b,1,seed+10)*N);
  const y0=Math.floor(hash(b,2,seed+11)*44),run=5+Math.floor(hash(b,3,seed+12)*18);
  for(let y=y0;y<Math.min(N-1,y0+run);y++){
   if(hash(b,y,seed+13)<.25)x+=hash(b,y,seed+14)<.5?-1:1;
   data.set([...colors[1],255],pixel(x,y));
   if(y%3!==1)data.set([...colors[4],255],pixel(x+1,y));
  }
 }
 if(gritty){
   // Broken patches of dried dark tissue, irregular 2-3 pixel clusters,
   // following the surface UV. Dark seams interrupt the clean muscle bands.
   const stain=[...GRIT_PALETTES.sinew].map(rgb);
   for(let b=0;b<5;b++){
     const cx=Math.floor(hash(b,41,seed)*N),cy=Math.floor(hash(b,43,seed)*N),rx=4+Math.floor(hash(b,47,seed)*8),ry=5+Math.floor(hash(b,51,seed)*11);
     for(let j=-ry;j<=ry;j++)for(let i=-rx;i<=rx;i++){
       const edge=(i/rx)**2+(j/ry)**2,cluster=hash(Math.floor(i/2)+cx,Math.floor(j/3)+cy,seed+71);
       if(edge<.85+cluster*.22&&cluster>.17){
          const k=pixel(cx+i,cy+j),col=stain[edge<.44?1:2];
          for(let c=0;c<3;c++)data[k+c]=Math.round(data[k+c]*.42+col[c]*.58);
       }
     }
   }
 }
 const tex=new T.DataTexture(data,N,N,T.RGBAFormat);
 // The game renders into a display-valued linear target; native painted
 // world pixels use NoColorSpace. Decoding this dark palette as sRGB again
 // crushes hide, sinew and rib detail during the anomaly.
 tex.colorSpace=T.NoColorSpace;tex.magFilter=T.NearestFilter;tex.minFilter=T.NearestMipmapNearestFilter;
 tex.generateMipmaps=true;tex.wrapS=T.RepeatWrapping;tex.needsUpdate=true;return tex;
}
// A sculpted elliptical loft. The cross section shifts along the length and
// incorporates low-amplitude muscle lobes so the body is not a stack of balls.
function loft(T,rings,sides=14,seed=1){
 const p=[],uv=[],index=[],colors=[];
 for(let i=0;i<rings.length;i++){
  const [y,rx,rz,cx=0,cz=0]=rings[i],u=i/(rings.length-1);
  for(let j=0;j<=sides;j++){
   const a=j/sides*PI*2;
   const mod=1+.075*Math.sin(3*a+i*.8+seed)+.038*Math.cos(5*a-i*.4);
   p.push(cx+Math.cos(a)*rx*mod,y,cz+Math.sin(a)*rz*mod);
   uv.push(j/sides,u);
   const v=.75+.25*Math.sin(a+.6)**2;colors.push(v,v,v);
  }
 }
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
  const a=i*(sides+1)+j,b=a+sides+1;index.push(a,b,a+1,a+1,b,b+1);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(index);geo.computeVertexNormals();geo.computeBoundingSphere();
 return geo;
}
function taperedTube(T,pts,radii,sides=8,steps=14){
 const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),frames=path.computeFrenetFrames(steps,false);
 const pos=[],uv=[],col=[],idx=[];
 for(let i=0;i<=steps;i++){
  const f=i/steps,c=path.getPointAt(f),ridx=f*(radii.length-1),n=Math.min(radii.length-2,Math.floor(ridx)),r=mix(radii[n],radii[n+1],ridx-n);
  for(let j=0;j<=sides;j++){
   const a=j/sides*PI*2,q=c.clone().addScaledVector(frames.normals[i],r*Math.cos(a)).addScaledVector(frames.binormals[i],r*Math.sin(a));
   pos.push(q.x,q.y,q.z);uv.push(j/sides,f);col.push(.94,.94,.94);
  }
 }
 for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){
  const a=i*(sides+1)+j,b=a+sides+1;idx.push(a,b,a+1,a+1,b,b+1);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();return geo;
}
export function createSecretCreature(T,{scale=1,arena,nativeStyle=true}={}){
 const group=new T.Group();group.name='Unidentified organism';group.scale.setScalar(clamp(num(scale,1),.1,4));
 const geos=new Set(),materials=new Set(),textures=new Set();
 const mats={};
 Object.keys(PALETTES).forEach((name,i)=>{
  const map=paint(T,name,23+i*17,nativeStyle);textures.add(map);
  const mat=new T.MeshStandardMaterial({map,vertexColors:true,color:0xffffff,roughness:name==='film'?.79:1,
   metalness:0,emissiveMap:map,emissiveIntensity:nativeStyle?(name==='bone'?.27:name==='hide'?.30:name==='film'?.24:.28):(name==='bone'?.52:name==='hide'?.48:name==='film'?.24:.32),fog:true,side:T.DoubleSide});
  // Restrained texture-proportional neutral fill keeps dark anatomical
  // features readable under red sky without giving them a glowing outline.
  // No extra scene light, and the separate dark eye material is unchanged.
  mat.emissive.setRGB(.68,.66,.62);if(nativeStyle)grittyLighting(mat);materials.add(mat);mats[name]=mat;
 });
 const eyeMat=new T.MeshStandardMaterial({color:0x14151b,roughness:.26,emissive:0x0c080b,emissiveIntensity:.16});
 const irisMat=new T.MeshStandardMaterial({color:0x8dACA3,roughness:.38,emissive:0x304239,emissiveIntensity:.2});
 materials.add(eyeMat);materials.add(irisMat);
 function mesh(parent,geo,mat,name,cast=true){
  geos.add(geo);
  const m=new T.Mesh(geo,mat);m.name=name;m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;
 }
 function blob(parent,name,mat,xyz,sizes,seed=0){
  const g=loft(T,[[-1,.015,.015],[-.8,.53,.58],[-.46,.87,.82],[-.12,1,1],[.30,.94,.93],[.69,.59,.65],[1,.015,.015]],12,seed);
  const m=mesh(parent,g,mat,name);m.position.set(...xyz);m.scale.set(...sizes);return m;
 }
 function rib(parent,name,mat,pts,radii,steps=12,sides=8){return mesh(parent,taperedTube(T,pts,radii,sides,steps),mat,name);}
 const body=new T.Group();group.add(body);body.name='Articulated trunk';
 // Pelvis compressed into a backwards hook. The belly is deliberately recessed,
 // leaving real negative space beneath ribs on the open phase.
 const pelvis=mesh(body,loft(T,[[-.48,.05,.07],[-.33,.40,.39],[-.08,.73,.54],[.32,.62,.42],[.68,.30,.24],[.85,.12,.10]],16,3),mats.hide,'Pelvic mantle');
 const thorax=mesh(body,loft(T,[[.25,.30,.30,0,-.03],[.68,.47,.40,0,-.12],[1.09,.72,.48,0,-.22],[1.52,.99,.55,0,-.22],[1.91,1.02,.58,0,-.22],[2.12,.78,.44,0,-.16],[2.28,.23,.28,0,-.08]],18,7),mats.hide,'Dorsal thorax');
 const core=blob(body,'Membranous aperture',mats.film,[0,1.18,.26],[.61,.94,.32],6);
 const apertureSpine=blob(body,'Median connective seam',mats.sinew,[.05,1.19,.55],[.12,.74,.09],3);
 for(const side of [-1,1]){
  rib(body,'Long dorsal tendon',mats.sinew,[[side*.23,.12,-.25],[side*.50,.65,-.47],[side*.75,1.25,-.69],[side*.94,1.80,-.48],[side*.47,2.18,-.11]],[.15,.25,.28,.06],16);
  blob(body,'Scapular pad',mats.hide,[side*.95,1.78,.04],[.49,.52,.52],side+3);
  // Two dark struts run across the skin below the shoulder ring.
  rib(body,'Lateral cartilage',mats.bone,[[side*.50,.42,-.15],[side*.82,.99,-.29],[side*1.06,1.65,-.20],[side*.81,2.04,.10]],[.065,.12,.10,.04]);
 }
 for(let i=0;i<6;i++){
  const y=.45+i*.29;
  blob(body,'Exposed vertebra',i%2?mats.bone:mats.hide,[0,y,-.51-.12*Math.sin(i*.6)],[.25,.19,.22],i);
 }
 // Rib pairs splay independently; tapered irregular arcs retain the gap between
 // the sternum and the outer cage. They don't resemble jaws or rows of teeth.
 const ribs=[];
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const y=.64+i*.29+(nativeStyle?.035*Math.sin(i*2.2+side*2):0),w=(.50+i*.092)*(nativeStyle?(.91+.13*hash(i,side+2,19)):1),g=new T.Group();g.position.set(side*w*.94,y,-.10);body.add(g);
  rib(g,'Curved cartilage rib',mats.bone,[[0,0,0],[side*.10,.015,.25],[-side*w*.29,-.09,.58],[-side*w*.72,-.15,.64],[-side*w*.99,-.07,.56]],[.13,.12,.095,.055,.018],14,8);
  rib(g,'Rib connective sleeve',mats.sinew,[[0,.02,-.03],[side*.10,.02,.23],[-side*w*.21,-.04,.49]],[.17,.14,.055],8);
  ribs.push({g,side,i});
 }
 // Neck ring of two asymmetrical connective arches. A small recognisable face
 // lies sideways inside, rather than forming the big humanoid head silhouette.
 const collar=new T.Group();collar.position.set(0,2.11,.05);body.add(collar);
 for(const side of [-1,1]){
  // One side has grown beyond the normal arc, while the other crosses in
  // front of the cranium. An irregular skeletal canopy, not round ears.
  const upper=side===-1?1.38:.99;
  rib(collar,'Cervical hoop',mats.hide,[[side*.66,-.18,-.05],[side*.99,.39,-.07],[side*.73,upper,-.13],[side*.20,upper+.25,.10],[-side*.10,upper-.05,.21]],[.23,.19,.16,.10,.025],17,10);
  rib(collar,'Interior cervical cord',mats.sinew,[[side*.54,.08,.18],[side*.75,.51,.28],[side*.53,.91,.24],[0,1.04,.34]],[.12,.15,.08,.04],12);
 }
 rib(collar,'Split cervical crest',mats.bone,[[-.47,.96,-.12],[-.67,1.30,-.23],[-.44,1.59,-.33],[-.16,1.75,-.19]],[.115,.105,.07,.009],13);
 rib(collar,'Asymmetric facial strut',mats.bone,[[.77,.27,.13],[.53,.48,.52],[.12,.69,.57],[-.13,.96,.40]],[.09,.07,.05,.01],13);
 const head=new T.Group();head.position.set(-.08,.56,.36);collar.add(head);
 const face=blob(head,'Folded cranial shell',mats.hide,[0,0,0],[.39,.61,.35],12);
 blob(head,'Pale mask',mats.bone,[0,-.04,.205],[.31,.47,.22],5);
 for(const side of [-1,1]){
  blob(head,'Orbital socket',eyeMat,[side*.15,.095,.375],[.13,.078,.075],side+1);
  blob(head,'Unblinking lens',irisMat,[side*.145,.09,.433],[.027,.031,.017],3);
  rib(head,'Cheek filament',mats.sinew,[[side*.29,.28,.25],[side*.265,.02,.35],[side*.15,-.24,.37]],[.065,.055,.02],8);
 }
 blob(head,'Nasal ridge',mats.bone,[.02,-.06,.4],[.075,.15,.07],4);
 rib(head,'Closed asymmetric facial crease',mats.film,[[-.17,-.255,.34],[0,-.293,.418],[.14,-.262,.36]],[.035,.042,.01],9);
 // Under-rib graspers have articulated, hooked cartilage ends. Their four
 // roots tuck under the rib cage in the first phase and unfurl in the second.
 const graspers=[];
 for(const side of [-1,1])for(let i=0;i<2;i++){
  const g=new T.Group();body.add(g);g.position.set(side*(.34+i*.13),.85+i*.51,.39);
  rib(g,'Folded secondary limb',mats.sinew,[[0,0,0],[side*.36,-.28,.12],[side*.71,-.10,.30],[side*.85,.37,.36]],[.19,.17,.11,.07],13);
  rib(g,'Soft cartilage hook',mats.bone,[[side*.85,.37,.36],[side*.92,.6,.33],[side*.70,.63,.29]],[.08,.065,.015],9);
  graspers.push({g,side,i});
 }
 // Rigged long forelimbs have joint caps rather than obvious object seams.
 const up=new T.Vector3(0,1,0),delta=new T.Vector3();
 const upperGeometry=loft(T,[[0,.23,.24],[.15,.43,.39],[.36,.40,.37],[.55,.30,.29],[.78,.19,.21],[1,.25,.23]],12,1);
 const foreGeometry=loft(T,[[0,.23,.23],[.13,.34,.30],[.34,.40,.33],[.57,.30,.25],[.77,.19,.21],[1,.20,.16]],12,8);
 const thighGeometry=loft(T,[[0,.28,.32],[.18,.38,.35],[.42,.33,.27],[.71,.20,.22],[1,.17,.17]],12,6);
 const shinGeometry=loft(T,[[0,.19,.18],[.21,.26,.24],[.54,.15,.18],[.81,.12,.14],[1,.13,.13]],10,2);
 const seg=(geo,mat,name)=>mesh(group,geo,mat,name);
 function place(seg,a,b,r=1){
  delta.subVectors(b,a);const length=Math.max(.02,delta.length());seg.position.copy(a);
  seg.quaternion.setFromUnitVectors(up,delta.normalize());seg.scale.set(r,length,r);
 }
 const arms=[],legs=[];
 for(const side of [-1,1]){
  const upper=seg(upperGeometry,mats.hide,'Massive proximal limb'),fore=seg(foreGeometry,mats.hide,'Load-bearing forearm');
  const elbow=blob(group,'Elbow cartilage',mats.sinew,[0,0,0],[.26,.29,.28],5);
  // Carved ridges on the forearm are embedded at irregular offsets and therefore
  // move with that arm. Geometry's Y range is 0–1, no runtime rebuild.
  for(let i=0;i<2;i++)rib(fore,'Forelimb exposed tendon',mats.sinew,[[side*.16,.09,-.18],[side*.26,.28,-.20],[side*.24,.48,-.21],[side*.12,.76,-.15]],[.055,.065,.038,.01],8);
  const hand=new T.Group();group.add(hand);hand.name='Asymmetric hand';
  blob(hand,'Knuckled palm',mats.hide,[0,.22,.02],[.28,.36,.20],side+4);
  const fingers=[];
  for(let i=0;i<4;i++){
   const f=new T.Group();f.position.set((i-1.5)*.155,.37,.02);hand.add(f);
   const length=[.46,.58,.51,.38][i];
   rib(f,'Jointed finger',mats.hide,[[0,0,0],[0,length*.40,.08],[.025*side,length*.74,.15],[.04*side,length,.14]],[.075,.065,.052,.025],9);
   rib(f,'Hook nail',mats.bone,[[.04*side,length,.14],[.04*side,length+.12,.09],[.035*side,length+.16,.015]],[.033,.026,.005],7);
   fingers.push(f);
  }
  rib(hand,'Opposing thumb',mats.sinew,[[side*.19,.19,0],[side*.33,.32,.04],[side*.36,.47,.17],[side*.27,.56,.18]],[.087,.077,.052,.02],10);
  arms.push({side,upper,fore,elbow,hand,fingers});
  const thigh=seg(thighGeometry,mats.hide,'Hind limb'),shin=seg(shinGeometry,mats.sinew,'Reversed hock');
  const knee=blob(group,'Hock cartilage',mats.hide,[0,0,0],[.20,.23,.22],4);
  const foot=new T.Group();group.add(foot);
  blob(foot,'Hind pad',mats.hide,[0,.12,.12],[.23,.17,.34],side+3);
  for(let i=0;i<3;i++)rib(foot,'Hind digit',mats.bone,[[(i-1)*.13,.12,.26],[(i-1)*.16,.08,.42],[(i-1)*.17,.045,.55]],[.07,.062,.012],6);
  legs.push({side,thigh,shin,knee,foot});
 }
 // The final morphology is no longer a humanoid standing upright. Six long
 // bony appendages emerge from the split thorax into an asymmetrical
 // broken-crown silhouette. Each has a joint and a curved distal organ;
 // they have no independent hitbox, only the committed attacks inflict harm.
 const crownLimbs=[];
 const crownProx=loft(T,[[0,.20,.17],[.22,.17,.14],[.58,.105,.095],[1,.065,.07]],8,17);
 const crownDist=taperedTube(T,[[0,0,0],[.12,.23,.06],[.24,.52,.16],[.15,.79,.30],[.03,1,.22]],[.11,.09,.06,.038,.013],6,10);
 for(const side of [-1,1])for(let i=0;i<3;i++){
  const a=seg(crownProx,mats.sinew,'Crown tendon '+side+' '+i),b=seg(crownDist,mats.bone,'Crown distal hook '+side+' '+i);
  const p={side,i,a,b};crownLimbs.push(p);a.visible=b.visible=false;
 }
 // Bone plates once folded beneath the flank separate in the same morph,
 // exposing the stretched, dark median seam rather than a generic mouth.
 const mantlePlates=[];
 for(const side of [-1,1]){
  const g=new T.Group();body.add(g);g.position.set(side*.57,1.15,-.14);
  rib(g,'Split mantle plate',mats.hide,[[0,-.83,0],[side*.32,-.4,-.14],[side*.47,.26,-.24],[side*.31,.85,-.05],[side*.04,1.09,.16]],[.16,.29,.24,.14,.035],12,7);
  g.visible=false;mantlePlates.push({g,side});
 }
 const local=new T.Vector3(),v=(x,y,z)=>new T.Vector3(x,y,z);
 const dripPoints=Array.from({length:9},()=>new T.Vector3()),dripVisible=[];
 function bloodSources(){
  dripVisible.length=0;if(!group.visible)return dripVisible;
  dripPoints[0].set(0,-.6,.20);core.localToWorld(dripPoints[0]);dripVisible.push(dripPoints[0]);
  for(let i=0;i<arms.length;i++){dripPoints[i+1].set(0,.24,.04);arms[i].hand.localToWorld(dripPoints[i+1]);dripVisible.push(dripPoints[i+1]);}
  for(let i=0;i<crownLimbs.length;i++){const limb=crownLimbs[i];if(!limb.b.visible)continue;dripPoints[i+3].set(.03,1,.22);limb.b.localToWorld(dripPoints[i+3]);dripVisible.push(dripPoints[i+3]);}
  return dripVisible;
 }
 const anchor=(x,y,z)=>local.set(x,y,z).applyEuler(body.rotation).add(body.position).clone();
 let disposed=false,latestGroundContacts=null,previousGaitTime=null;
 const gaitSolver=createSecretGait(),shadowProxyList=[];
 const makeProxy=(i,radius,from,to,space=group)=>{
   let o=shadowProxyList[i];if(!o){o={from:new T.Vector3(),to:new T.Vector3(),radius:0};shadowProxyList[i]=o;}
   o.from.copy(from);space.localToWorld(o.from);o.to.copy(to);space.localToWorld(o.to);o.radius=radius*group.scale.x;return o;
 };
 function shadowSources(){
   if(!group.visible)return [];
   const list=[];let i=0;
   const add=(r,a,b,space)=>list.push(makeProxy(i++,r,a,b,space));
   add(.78,v(0,.15,-.18),v(0,1.63,-.16),body);
   add(.65,v(0,1.51,-.15),v(0,2.10,.03),body);
   // The lowest ten-proxy tier covers the torso, BOTH main arms and
   // BOTH hind legs; never spend its budget solely on one side.
   for(const a of arms){add(.34,a.upper.position,a.fore.position);add(.26,a.fore.position,a.hand.position);}
   for(const l of legs){add(.24,l.thigh.position,l.shin.position);add(.19,l.shin.position,l.foot.position);}
   add(.52,v(0,-.16,-.20),v(0,.53,-.30),body);
   for(const limb of crownLimbs)if(limb.a.visible){const end=v(0,1,0);limb.b.localToWorld(end);group.worldToLocal(end);add(.13,limb.a.position,end);}
   for(const a of arms)add(.30,a.hand.position,a.hand.position);
   for(const l of legs)add(.21,l.foot.position,l.foot.position);
   return list;
 }
 function groundSources(){return latestGroundContacts;}

 function update(s={}){
  if(disposed)return;
  const phase=clamp(Math.floor(num(s.phase,1)),1,3),time=num(s.time),progress=clamp(num(s.progress)),
    action=s.action||'idle',moving=!!s.moving,reduced=!!s.reducedMotion;
  group.position.set(num(s.x,group.position.x),num(s.y,group.position.y),num(s.z,group.position.z));
  group.rotation.y=num(s.heading,group.rotation.y);
  group.visible=s.visible!==false;
  const morph=s.transition?smooth(progress):1;
  const third=phase===3?morph:0,second=phase===2?morph:phase===3?1:0;
  const windup=action==='windup'||action==='feint',strike=action==='strike'||action==='charge'||action==='attack',
    recover=action==='recover'||action==='chain'||action==='stagger';
  const drop=action==='drop'||action==='intro'||action==='leap',land=action==='land';
  const death=action==='death'||action==='defeated',collapse=death?smooth(progress):0;
  const drinking=action==='drink',emerging=action==='emerge';
  const drink=drinking?smooth(progress/.19):0,emerge=emerging?1-smooth(progress):0;
  const running=(action==='pursue'||action==='reposition'||action==='pivot'||(action==='idle'&&moving))&&(moving||action==='pivot');
  // Use actual movement direction, not a stationary oscillation or a new
  // position independent of collision. Reposition visibly steps backwards.
  const yaw=num(s.heading),localMoveX=Math.cos(yaw)*num(s.motionX)-Math.sin(yaw)*num(s.motionZ),
    localMoveZ=Math.sin(yaw)*num(s.motionX)+Math.cos(yaw)*num(s.motionZ);
  const moveLen=Math.hypot(localMoveX,localMoveZ),mx=moveLen>.001?localMoveX/moveLen:0,mz=moveLen>.001?localMoveZ/moveLen:1;
  const grounded=!drop&&!death&&s.visible!==false&&(action==='idle'||action==='pursue'||action==='reposition'||action==='pivot'||action==='land');
  const gaitDt=previousGaitTime==null?1/60:Math.max(0,Math.min(.1,time-previousGaitTime));if(!s.paused)previousGaitTime=time;
  const contacts=gaitSolver.sample({dt:gaitDt,x:group.position.x,z:group.position.z,y:group.position.y,heading:yaw,elev:arena?.elev||(()=>group.position.y),enabled:grounded,paused:!!s.paused,scale:group.scale.x,phase});
  latestGroundContacts=contacts; if(contacts)for(const c of Object.values(contacts))c.heading=yaw;
  const contactPose=s.attackData&&(strike||windup)?phaseOneContactPose(s.attackData,strike?progress:0):null;
  // Torso/limb weight transfer follows the exact same stride clock as the
  // planted contacts. Chase speed and pivot travel now drive this cadence;
  // elapsed time only controls ambient organic motion.
  const pulse=reduced?0:Math.sin(time*2.7),cycle=gaitSolver.stridePhase*2*PI,gait=running?Math.sin(cycle):0;
  const swingType=(s.attackType||s.attack||'').toString();
  const isSweep=/sweep|claw/i.test(swingType),isRing=/ring|slam|shock|pound/i.test(swingType),
    isLunge=/lane|lunge|charge/i.test(swingType),isLeap=/leap/i.test(swingType);
  const sweepSide=(s.side===-1||s.side===1)?s.side:1;
  // One shared commitment clock: anticipate, snap across the locked sector
  // or lane, then recoil to neutral without replaying the attack on impact.
  // Feints are intentionally smaller; combo links visibly reset quicker.
  // Take the recognisable body cue promptly, then continue bracing into the
  // original commitment. This is an anticipation curve on the same honest
  // warning clock: no time compression, hidden contact, or frame-rate multiplier.
  const tell=action==='feint'?.52*Math.sin(PI*progress):action==='windup'?.78*smooth(progress/.54)+.22*smooth(progress):0;
  const commit=strike||action==='leap'?smooth(progress):0;
  const settle=action==='recover'||action==='chain'?1-smooth(progress/(action==='chain'?.70:.52)):0;
  const raise=windup?tell:strike?1-commit:0,follow=strike?commit:settle;
  const sweep=isSweep?follow:0;
  const leapTuck=drop?Math.sin(PI*progress):0,leapBrace=isLeap?(windup?tell:drop?leapTuck:settle*.4):0;
  const recoil=clamp(num(s.recoil))*((action==='recover'||action==='chain'||action==='idle')?.75:.14);
  const crouch=(land?(1-smooth(progress))*.74:
    (isRing?(.16*raise+.65*follow):isLunge?(.26*raise+.38*follow):.20*raise+.34*follow)+leapBrace*.47+recoil*.22)+drink*mix(.68,1.02,third)+emerge*.43;
  const open=mix(.13,.76,second)+.22*third;
  const twist=isSweep?sweepSide*(windup?-tell*.52:strike?mix(-.52,.66,commit):settle*.66):0;
  const lean=(isLunge?follow*.54-raise*.19:0)+(isRing?follow*.50-raise*.23:0)+
    (running?mz*.21:0)+drink*mix(.70,.97,third)+emerge*.30;
  body.position.set(collapse*.32+(running?mx*.16:0),Math.max(.25,mix(1.48,2.79,third)-crouch+pulse*.03-collapse*1.64+(running?Math.abs(gait)*.10:0)),
    .10-crouch*.20+(isLunge?follow*.35:0)-recoil*.23+drink*.64);
  body.rotation.set(mix(.49,-.06,third)+lean+recoil*.14+collapse*1.30,
    twist+(running?gait*.11:0),collapse*.52+(running?-mx*.10:0));
  thorax.scale.set(mix(1,.68,third),mix(1,1.19,third),mix(1,.76,third));
  pelvis.scale.set(mix(1,.73,third),mix(1,1.28,third),mix(1,.84,third));
  core.scale.set(.61*(.88+open*.17+pulse*.022)*(1+third*.30),.94*(1+third*.26),.32*(1+open*.20));
  for(const {g,side} of mantlePlates){
    g.visible=third>.008;g.scale.setScalar(Math.max(.001,third));
    g.rotation.y=side*(.31+third*.9);g.rotation.z=-side*(.18+third*.40);
  }
  apertureSpine.scale.y=.74*(1+open*.1);
  for(const {g,side,i} of ribs){
   g.rotation.y=side*(open*1.03+(reduced?0:Math.sin(time*2.4+i*.62))*.045);
   g.rotation.z=side*(open*.13+raise*.16*(i/5));
  }
  for(const {g,side,i} of graspers){
   g.rotation.set(mix(-1.15,.10,open)+pulse*.025,side*(1.32-open*1.68)+sweep*side*.17,side*(.67-open*.94));
   g.scale.setScalar(.28+open*.95);
  }
  collar.rotation.x=-body.rotation.x*.58+(windup?-.10*raise:0)+drink*.57;
  head.rotation.z=mix(-1.27,2.44,third)+(reduced?0:Math.sin(time*.92)*.07);
  head.rotation.y=windup?-.28*sweepSide*tell:isSweep?-twist*.30:reduced?0:Math.sin(time*1.12)*.07;
  head.position.y=.56+.055*pulse-drink*.21;
  // The neck reaches down and forward, with a subtle swallow only while
  // the channel is actually active. Face geometry remains native.
  head.position.z=(head.userData.restZ??(head.userData.restZ=head.position.z))+drink*.38;
  if(head.userData.restX===undefined)head.userData.restX=head.rotation.x;
  head.rotation.x=head.userData.restX+drink*(.46+(reduced?0:Math.sin(time*6.5)*.055));
  // Attack limbs traverse actual locked geometry in world-facing local
  // coordinates. The far hand reaches across the forward sector, rather than
  // monotonically bobbing on one side of the torso.
  const radius=clamp(num(s.attackRadius,4.8)/(s.attackData?.scale??1),2.8,6.7);
  const half=clamp(num(s.attackHalfAngle,1.27),.65,1.55);
  const handArc=(angle,r,height)=>v(Math.sin(angle)*r,height,Math.cos(angle)*r);
  const blendV=(base,target,w)=>base.lerp(target,clamp(w));
  const tuck=drop?.72*leapTuck:0;
  for(const a of arms){
   const {side}=a,shoulder=anchor(side*1.03,1.77,.07),drive=side*gait;
   const elbow=v(side*mix(2.13,1.53,third),mix(1.44,2.15,third)+tuck*.8,
     .39+mix(0,.13,third));
   const wrist=v(side*mix(2.31,1.83,third),mix(1.02,1.15,third)+tuck*.86,
     mix(1.20,-.50,third));
   if(running){
     // Alternate weight-bearing hands and hind feet, using movement vector
     // in actor space (including lateral retreat). Lift only on swing/passing.
     const lift=Math.max(0,drive),reach=drive*.62;
     wrist.x+=mx*reach;wrist.z+=mz*reach;wrist.y+=lift*.64;
     elbow.x+=mx*reach*.55;elbow.z+=mz*reach*.54;elbow.y+=lift*.44;
   }
   if(isSweep&&side===sweepSide&&(windup||strike||settle>0)){
     const ang=windup?sweepSide*half:-sweepSide*mix(-half,half,strike?commit:1);
     const w=windup?tell:strike?1:settle;
     // Reach the far edge during the full-speed swing; the exact damage
     // contour remains exclusively the FSM footprint. Claws trace its arc.
     const primed=Math.min(radius-.45,4.15),edge=Math.min(radius-.45,5.10);
     const r=windup?mix(3.25,primed,tell):strike?mix(primed,edge,Math.sin(PI*commit)):primed;
     const target=handArc(ang,r,windup?mix(1.45,2.72,tell):mix(2.72,.70,strike?commit:1));
     const bent=handArc(ang*.68,Math.max(1.5,r*.50),mix(2.15,1.48,windup?0:strike?commit:1));
     blendV(wrist,target,w);blendV(elbow,bent,w);
   }else if(isLunge&&(windup||strike||settle>0)){
     const w=windup?tell:strike?1:settle,launch=strike?commit:windup?0:1;
     // Coil beside the shoulders in the tell, then project both claws along
     // the real charge lane as the root advances. No independent hitbox.
     blendV(wrist,v(side*mix(1.92,.82,launch),mix(2.62,.85,launch),mix(-.45,2.92,launch)),w);
     blendV(elbow,v(side*mix(1.90,1.38,launch),mix(2.44,1.56,launch),mix(-.32,1.63,launch)),w);
   }else if(isRing&&(windup||strike||settle>0)){
     const w=windup?tell:strike?1:settle,slam=strike?commit:windup?0:1;
     blendV(wrist,v(side*mix(1.85,2.66,slam),mix(3.45,.36,slam),mix(-.28,1.72,slam)),w);
     blendV(elbow,v(side*mix(1.68,2.12,slam),mix(3.08,1.19,slam),mix(-.28,.90,slam)),w);
   }else if(isLeap&&(windup||drop||settle>0)){
     const air=drop?leapTuck:0,w=windup?tell:drop?1:settle;
     blendV(wrist,v(side*mix(2.75,1.10,air),mix(.52,2.24,air),mix(1.28,-.38,air)),w);
     blendV(elbow,v(side*mix(1.88,1.45,air),mix(1.35,2.40,air),mix(.91,-.36,air)),w);
   }
   if(drink>0){
     // Brace long forelimbs on the actual shore rather than having them
     // wave in the air while the head drinks.
     const rx=side*mix(2.10,1.75,third),rz=2.32,cs=Math.cos(yaw),sn=Math.sin(yaw),k=group.scale.x;
     const gx=group.position.x+k*(rx*cs+rz*sn),gz=group.position.z+k*(-rx*sn+rz*cs);
     const gy=arena?.elev?.(gx,gz);
     const floor=Number.isFinite(gy)?(gy-group.position.y)/k:0;
     blendV(wrist,v(rx,floor+.15,rz),drink);
     blendV(elbow,v(side*mix(1.72,1.34,third),Math.max(floor+.56,shoulder.y*.56),1.48),drink);
   }
   const physical=contactPose?.arms?.find(q=>q.side===side);
   if(physical){
     const f=strike?1:smooth((progress-.74)/.26);
     const floorDelta=q=>{if(!arena?.elev)return 0;const x=group.position.x+group.scale.x*(Math.cos(yaw)*q.x+Math.sin(yaw)*q.z),z=group.position.z+group.scale.x*(-Math.sin(yaw)*q.x+Math.cos(yaw)*q.z);const y=arena.elev(x,z);return Number.isFinite(y)?(y-group.position.y)/group.scale.y:0;};
     blendV(wrist,v(physical.wrist.x,physical.wrist.y+floorDelta(physical.wrist),physical.wrist.z),f);
     blendV(elbow,v(physical.elbow.x,physical.elbow.y+floorDelta(physical.elbow)*.7,physical.elbow.z),f);
   }
   const planted=contacts?.['hand:'+side];
   if(planted){wrist.set(planted.x,planted.y,planted.z);elbow.x=mix(shoulder.x,wrist.x,.56);elbow.z=mix(shoulder.z,wrist.z,.55);elbow.y=Math.max(shoulder.y*.61,wrist.y+.28);}
   if(death){elbow.y*=1-collapse*.65;wrist.y=Math.max(.82,wrist.y*(1-collapse*.50));elbow.z+=collapse*.4;wrist.z+=collapse*.8;}
   place(a.upper,shoulder,elbow);place(a.fore,elbow,wrist);
   a.elbow.position.copy(elbow);a.hand.position.copy(wrist);
   // The fingers align with actual strike travel under load instead of
   // always pointing down. The ground-contact fist closes on recovery.
   if(strike&&isSweep&&side===sweepSide){
     const a0=physical?Math.atan2(physical.wrist.x,physical.wrist.z):-sweepSide*mix(-half,half,commit);
     delta.set(-sweepSide*Math.cos(a0)*(physical?.08:1),physical?-1:-.42,sweepSide*Math.sin(a0)*(physical?.08:1)).normalize();
   }else if(strike&&physical&&isRing)delta.set(side*.10,-.08,1).normalize();
   else if(strike&&isLunge)delta.set(0,physical?-1:-.18,physical?.16:1).normalize();
   else delta.set(side*.12,-1,mix(.36,-.20,third)+raise*.20).normalize();
   a.hand.quaternion.setFromUnitVectors(up,delta);a.hand.rotateY(side*.35);
   for(let i=0;i<a.fingers.length;i++){
    const flex=physical&&strike&&(isSweep||isLunge)?1:physical&&windup?smooth((progress-.52)/.48):0;
    a.fingers[i].rotation.x=(physical&&strike&&isRing?-1.36:mix(mix(-.30,.85,raise),.08,flex))+i*.07+(land?-.2*(1-progress):0);
    a.fingers[i].rotation.z=-(i-1.5)*(.15+.10*(strike?commit:0));
   }
  }
  for(const l of legs){
   const side=l.side,hip=anchor(side*.43,-.07,-.12),stride=side*Math.sin(cycle+Math.PI)*.60*(running?1:0);
   const lift=running?Math.max(0,side*Math.cos(cycle+Math.PI))*.36:0;
   const knee=v(side*mix(.83,.70,third)+mx*stride*.52,mix(.82,1.49,third)+tuck*.35-collapse*.42+lift*.6-crouch*.24,-.69+mz*stride*.5);
   const foot=v(side*mix(1.03,.74,third)+mx*stride,.10+tuck*.78+lift,-.71+mz*stride-collapse*.20);
   const planted=contacts?.['foot:'+side];
   if(planted){foot.set(planted.x,planted.y,planted.z);knee.x=mix(hip.x,foot.x,.59);knee.z=mix(hip.z,foot.z,.66);knee.y=Math.max(hip.y*.54,foot.y+.55);}
   if(isLunge&&(strike||settle>0)){const w=strike?commit:settle;foot.z-=w*.73;knee.z-=w*.38;}
   place(l.thigh,hip,knee);place(l.shin,knee,foot,.92);l.knee.position.copy(knee);l.foot.position.copy(foot);l.foot.rotation.y=side*.17;
  }
  // Offset frequencies avoid synchronous noodle motion. When winding up,
  // the appendages brace and flare with the genuine tell; on the strike they
  // follow the actual body impulse. None invents a damaging area.
  for(const {side,i,a,b} of crownLimbs){
   const grow=third*(1-collapse*.84),w=reduced?0:Math.sin(time*(1.62+i*.37)+i*2.1+side*.63),
      q=reduced?0:Math.sin(time*(2.20+i*.21)+i*1.55-side*.85);
   a.visible=b.visible=grow>.008;
   const base=anchor(side*(.52+i*.08),.89+i*.39,-.38);
   const lash=isSweep&&swingType==='fold-sweep'&&!s.attackData?.physical?grow*(windup?tell:strike?1:settle):0;
   const a0=windup?sweepSide*half:-sweepSide*mix(-half,half,strike?commit:1);
   const joint=v(base.x+side*grow*(1.12+i*.29+w*.23),base.y+grow*(.72+i*.43+q*.22+raise*.22),base.z-grow*(.38+i*.18+w*.15));
   const end=v(joint.x+side*grow*(1.02+i*.17+q*.30),joint.y+grow*(.58+i*.09+w*.38-follow*.35),joint.z+grow*(.34+w*.40+follow*.44));
   if(lash>0){
     const ang=a0+side*(i*.10-.10),reach=Math.min(radius-.18,3.3+i*.43);
     blendV(joint,handArc(ang*.72,reach*.57,windup?3.4:2.1+i*.16),lash*.88);
     blendV(end,handArc(ang,reach,windup?3.8:1.15+i*.27),lash*.92);
   }
   place(a,base,joint,Math.max(.001,grow));place(b,joint,end,Math.max(.001,grow));
  }
  if(death){group.rotation.z=collapse*.09;}else group.rotation.z=0;
  group.updateMatrixWorld(true);
 }
 function dispose(){if(disposed)return;disposed=true;group.removeFromParent();geos.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());group.clear();}
 update();
 return {group,update,dispose,bloodSources,shadowSources,groundSources,resetGait(){gaitSolver.reset();latestGroundContacts=null;previousGaitTime=null;}};
}
