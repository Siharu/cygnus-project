// SILVAN / DEEPWOOD. A separate terrain and the original live game's sky,
// daylight, weather, foliage and ground palette. Everything is real world geometry.
import {DW_X,DW_Z,DW_BOUNDS,DW_PATHS,DW_LANDMARKS,DW_SPAWN,DW_EXIT,DW_LAKE,dwNearest,dwElevation,dwClampLocal,dwLakeDistance,dwCameraHeading,dwRand,dwRoutePoint} from './deepwood_layout.js';
import {createSky,createSkyUniforms,syncSkyUniforms,SKY_GLSL} from './city_sea.js';
import {createWaterMotion,WATER_MOTION_GLSL} from './water_motion.js';
import {createCanopyShadowField,canopyLightState,CANOPY_SHADOW_GLSL} from './day_canopy_shadow.js';
import {moisture} from '../env/moisture.js';
import {softGroundTexture} from './soft_ground.js';
const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export async function buildDeepwood({T,sc,IM,ren},progress=()=>{}){
 const R=dwRand(0xD00D824),rr=(a,b)=>lerp(a,b,R()),pick=a=>a[Math.floor(R()*a.length)];
 const wait=()=>new Promise(r=>setTimeout(r,0)),group=new T.Group();group.name='Deepwood / hidden Silvan';group.position.set(DW_X,0,DW_Z);group.visible=false;
 const tex=(im,repeat=false)=>{const t=new T.Texture(im);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.NearestMipmapLinearFilter;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(4,ren.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t;};
 const cvs=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
 const soil=softGroundTexture(T,IM,'soil',ren);soil.colorSpace=T.SRGBColorSpace;
 const grass=tex(IM.tile_grass0,true);
 // Native rock sprite's weathered surface provides the mineral palette, not smooth polygon color.
 const rc=cvs(128,192),rx=rc.getContext('2d');rx.imageSmoothingEnabled=false;
 const rock=IM.rok_05;rx.drawImage(rock,rock.width*.30,rock.height*.19,rock.width*.24,rock.height*.31,0,0,128,192);
 let ri=rx.getImageData(0,0,128,192);
 const sr=dwRand(719235);
 const hash=(x,y)=>{let v=Math.imul(x+512,374761393)^Math.imul(y+923,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295;};
 const noise=(x,y)=>{const a=Math.floor(x),b=Math.floor(y),f=x-a,g=y-b,u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(hash(a,b),hash(a+1,b),u),lerp(hash(a,b+1),hash(a+1,b+1),u),v);};
 for(let y=0;y<192;y++)for(let x=0;x<128;x++){
  const i=(y*128+x)*4,l=ri.data[i+3]?(ri.data[i]*.30+ri.data[i+1]*.5+ri.data[i+2]*.2):99;
  const ribs=noise(x*.14,y*.018)*22+noise(x*.37,y*.048)*13;
  const fractured=noise(x*.033+y*.009,y*.038)*28;
  const fissure=Math.pow(Math.max(0,Math.sin(x*.22+noise(x*.04,y*.023)*4.6)),17)*28;
  const grit=(sr()-.5)*17+(noise(x*.58,y*.65)-.5)*19;
  const v=clamp(96+l*.22+ribs+fractured-fissure+grit,64,188);
  ri.data[i]=v*1.015;ri.data[i+1]=v;ri.data[i+2]=v*.947;ri.data[i+3]=255;
 }
 rx.putImageData(ri,0,0);const rockTex=tex(rc,true);
 // Hand-shaped bark plates and vertical furrows; material resolution deliberately
 // matches the painted pixel assets instead of introducing smooth photo bark.
 const bc=cvs(128,256),bx=bc.getContext('2d'),bi=bx.createImageData(128,256);
 for(let y=0;y<256;y++)for(let x=0;x<128;x++){
  const i=(y*128+x)*4,phase=x*.23+noise(x*.044,y*.017)*2.9+Math.sin(y*.063+x*.09)*.20;
  const ridge=Math.pow(Math.abs(Math.sin(phase)),.72),deep=Math.pow(Math.max(0,Math.cos(phase*1.05)),15);
  const rough=(sr()-.5)*24+(noise(x*.58,y*.16)-.5)*25+(noise(x*.09,y*.038)-.5)*29;
  const scar=(noise(x*.20,y*.042)>.78?16:0)-(noise(x*.45,y*.09)>.84?21:0);
  const k=clamp(77+ridge*51-deep*29+rough+scar,25,157);
  const moss=(noise(x*.13,y*.085)>.66&&y>177)?.23:0;
  bi.data[i]=k*1.12*(1-moss*.35);bi.data[i+1]=k*.88+moss*28;bi.data[i+2]=k*.70;bi.data[i+3]=255;
 }
 bx.putImageData(bi,0,0);const bark=tex(bc,true);
 const leaf=key=>{const im=IM[key],c=cvs(im.width,Math.floor(im.height*.60));const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(im,0,0,im.width,c.height,0,0,c.width,c.height);return c;};
 const canopyImages=['fol_round_canopy_tree','fol_banyan_tree','fol_wide_branching_tree'].map(leaf);
 const canopyMats=canopyImages.map(im=>new T.MeshBasicMaterial({map:tex(im),side:T.DoubleSide,alphaTest:.44,color:0xffffff}));
 const barkMat=new T.MeshBasicMaterial({map:bark,color:0xf0e7d9});
 const stoneMat=new T.MeshBasicMaterial({map:rockTex,color:0xf0ede3,vertexColors:true});
 stoneMat.onBeforeCompile=sh=>{
  sh.uniforms.uDWMoss={value:grass};
  sh.vertexShader='varying float vStoneY;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStoneY=position.y;');
  sh.fragmentShader='varying float vStoneY;uniform sampler2D uDWMoss;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 moss=texture2D(uDWMoss,vMapUv*1.9).rgb;
   float pattern=sin(vMapUv.x*13.+sin(vMapUv.y*8.))*cos(vMapUv.y*9.2);
   float cover=smoothstep(.38,.75,vStoneY)*smoothstep(-.36,.65,pattern);
   diffuseColor.rgb=mix(diffuseColor.rgb,moss*1.14,cover*.78);
  `);
 };
 stoneMat.customProgramCacheKey=()=> 'deepwood-moss-on-stone';
 const foliageMats=new Map(),folMat=k=>{if(!foliageMats.has(k))foliageMats.set(k,new T.MeshBasicMaterial({map:tex(IM[k]),side:T.DoubleSide,alphaTest:.46,color:0xffffff}));return foliageMats.get(k)};
 const skyU=createSkyUniforms(T),sky=createSky(T,skyU);sky.rotation.y=Math.PI;group.add(sky);
 const canopy=createCanopyShadowField(T,{x0:-105,z0:-275,x1:105,z1:45,width:512,height:768});
 const trees=[],rockSites=[],foliage=[],limbs=[],trunks=[];
 const plane=new T.PlaneGeometry(1,1),dummy=new T.Object3D(),color=new T.Color();
 const shadeWeight={value:0},wet={value:0},localTime={value:0},cloudAmount={value:0},day={value:1},sunTA=new T.Vector3(0,1,0);
 function inst(geo,mat,list,name){
  if(!list.length)return null;
  const m=new T.InstancedMesh(geo,mat,list.length);m.name=name;
  for(let i=0;i<list.length;i++){const q=list[i];dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(q.rx||0,q.ry||0,q.rz||0);dummy.scale.set(q.sx,q.sy,q.sz);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(q.c){color.set(q.c);m.setColorAt(i,color);}}
  m.computeBoundingSphere();group.add(m);return m;
 }
 const flashLight={value:0},lightDir={value:new T.Vector3(.4,.8,.3)},leafWind={value:0};
 function deepwoodLight(mat,leaves=false,boost=1.0){
   const old=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey;
   mat.onBeforeCompile=sh=>{
    old.call(mat,sh);
    Object.assign(sh.uniforms,{uDWSceneDay:day,uDWSceneCloud:cloudAmount,uDWSceneFlash:flashLight,uDWKey:lightDir,uDWBoost:{value:boost},uDWLeafWind:leafWind,uDWLeafClock:localTime});
    sh.vertexShader='varying vec3 vDWNorm;uniform float uDWLeafWind,uDWLeafClock;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 dwN=normal;
      #ifdef USE_INSTANCING
      mat3 dwIM=mat3(instanceMatrix);
      dwN=dwIM*(dwN/vec3(dot(dwIM[0],dwIM[0]),dot(dwIM[1],dwIM[1]),dot(dwIM[2],dwIM[2])));
      #endif
      vDWNorm=normalize(mat3(modelMatrix)*dwN);
      ${leaves?'transformed.x+=sin(uDWLeafClock*1.8+position.y*3.1+position.x*2.)*pow(clamp(position.y+.5,0.,1.),1.6)*uDWLeafWind*.017;':''}
    `);
    sh.fragmentShader='varying vec3 vDWNorm;uniform float uDWSceneDay,uDWSceneCloud,uDWSceneFlash,uDWBoost;uniform vec3 uDWKey;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 dwN=normalize(vDWNorm)*(gl_FrontFacing?1.:-1.);
      float direct=${leaves?'abs(dot(dwN,normalize(uDWKey)))':'max(0.,dot(dwN,normalize(uDWKey)))'};
      float cloudD=smoothstep(.3,.9,uDWSceneCloud);
      float sunlight=mix(.15,${leaves?'1.08':'1.14'}+direct*(1.-cloudD)*.92,uDWSceneDay);
      vec3 nightTint=mix(vec3(.65,.78,1.),vec3(1.),uDWSceneDay);
      outgoingLight*=nightTint*(sunlight*uDWBoost+uDWSceneFlash*.9);
      #include <opaque_fragment>
    `);
   };
   mat.customProgramCacheKey=()=>oldKey.call(mat)+'|Deepwood-lit-'+leaves+boost;
 }
 deepwoodLight(barkMat,false,1.85);deepwoodLight(stoneMat,false,1.92);
 for(const m of canopyMats)deepwoodLight(m,true,1.84);
 const occupied=(x,z,r)=>trees.some(t=>Math.hypot(x-t.x,z-t.z)<r+t.r+1.)||rockSites.some(t=>Math.hypot(x-t.x,z-t.z)<r+t.r+1.);
 const clear=(x,z,r)=>{const q=dwNearest(x,z);return q.d>q.path.width+r+1.2&&dwLakeDistance(x,z)>r+1.3;};
 const addTree=(x,z,h,r,type='giant')=>{
  if(occupied(x,z,r)||dwLakeDistance(x,z)<r+1)return;
  const gy=dwElevation(x,z);trees.push({x,z,h,r,gy,type});
  const v=rr(.84,1.12);trunks.push({x,y:gy+h*.5-.13,z,sx:r,sy:h,sz:r*rr(.8,1.12),ry:rr(0,TAU),c:new T.Color().setRGB(v,v*.99,v*.97)});
  // Long basal roots are grounded individually and lead into the leaf litter.
  for(let i=0;i<(type==='giant'?4:2);i++){
   const a=rr(0,TAU),len=r*rr(1.4,2.6),ex=x+Math.cos(a)*len,ez=z+Math.sin(a)*len;
   limb(x,gy+r*.48,z,ex,dwElevation(ex,ez)-.16,ez,r*.32,r*.09);
  }
  // Mixed silhouettes above the trunk; native art planes cross in 3D and have real parallax.
  const ctype=Math.floor(R()*3),w=type==='tunnel'?rr(7.8,10.8):r*rr(5.8,8.3),ch=type==='tunnel'?rr(3.9,6.8):h*rr(.24,.38);
  const cy=gy+h-ch*.25;
  for(const angle of [rr(0,TAU),rr(0,TAU)+Math.PI/2])foliage.push({k:ctype,x:x+rr(-.5,.5),y:cy,z:z+rr(-.5,.5),sx:w,sy:ch,sz:1,ry:angle});
  if(type==='giant'&&R()<.75){const a=rr(0,TAU),by=gy+h*.73,bx=x+Math.cos(a)*w*.40,bz=z+Math.sin(a)*w*.40;
   limb(x,by,z,bx,by+h*.09,bz,r*.27,r*.10);
   foliage.push({k:ctype,x:bx,y:by+h*.12,z:bz,sx:w*.67,sy:ch*.65,sz:1,ry:rr(0,TAU)});
  }
  if(type==='giant'&&R()<.48&&z<-45&&z>-224){
   const a=rr(0,TAU),by=gy+h*rr(.28,.47),ex=x+Math.cos(a)*w*.45,ez=z+Math.sin(a)*w*.45;
   limb(x,by,z,ex,by+rr(1.5,3.2),ez,r*.22,r*.065);
   foliage.push({k:ctype,x:ex,y:by+2.8,z:ez,sx:w*.74,sy:Math.min(5,ch*.46),sz:1,ry:rr(0,TAU)});
   foliage.push({k:ctype,x:ex,y:by+2.8,z:ez,sx:w*.74,sy:Math.min(5,ch*.46),sz:1,ry:rr(0,TAU)+Math.PI/2});
  }
  if(z>-247&&z<25)canopy.add(IM.fol_slim_canopy_tree,x,z,w,h+ch*.25,R()<.5);
 };
 function limb(x,y,z,xx,yy,zz,r1,r2){
  const d=new T.Vector3(xx-x,yy-y,zz-z),l=d.length();if(l<.08)return;
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());const e=new T.Euler().setFromQuaternion(q);
  limbs.push({x:(x+xx)/2,y:(y+yy)/2,z:(z+zz)/2,sx:r1,sz:r1,sy:l,rx:e.x,ry:e.y,rz:e.z});
 }
 // A grown-over former track, not a series of identical arches. Arched
 // branches blend into overlapping canopy cards without falling into the road.
 progress(.12,'Following the overgrown track…');await wait();
 for(let j=0;j<11;j++){
  const z=19-j*5.9, q=dwNearest(0,z),cx=q.px;
  for(const s of [-1,1]){
   const x=cx+s*rr(4.3,5.6),h=rr(6.5,9.6),r=rr(.52,.82);
   addTree(x,z+rr(-1.0,1.0),h,r,'tunnel');
   const y=dwElevation(x,z)+h*.65;limb(x,y,z,cx+s*.6,y+rr(1.0,2.2),z-rr(.7,2.2),r*.28,r*.095);
   foliage.push({k:j%3,x:cx+s*1.9,y:y+2.2,z:z-.7,sx:5.6,sy:3.8,sz:1,ry:rr(-.38,.45)});
  }
 }
 // Huge old-growth trees with a 30-52 m canopy. The hero trunks are
 // individually placed along the route to show their scale beside Drifter.
 for(let z=-49;z>-224;z-=rr(8,13)){
  const q=dwNearest(3,z);
  for(const side of [-1,1]){
   const x=q.px+side*rr(8.3,12.7);
   if(clear(x,z,1.8)&&Math.hypot(x+35,z+165)>13&&Math.hypot(x+52,z+115)>10)addTree(x,z,rr(30,51),rr(1.25,2.1));
  }
 }
 for(let i=0;i<2200&&trees.length<480;i++){
  const x=rr(-105,105),z=rr(-249,29);
  if(z<-220&&Math.abs(x-14)<38)continue;
  if(!clear(x,z,1.5)||Math.hypot(x+35,z+165)<12||Math.hypot(x+53,z+115)<12||dwLakeDistance(x,z)<3.5)continue;
  if(z> -43&&Math.abs(x)<12)continue;
  const big=z<-42&&R()<.6, h=big?rr(26,48):rr(10,20),r=big?rr(.9,1.65):rr(.34,.78);addTree(x,z,h,r,big?'giant':'mixed');
 }
 progress(.27,'Raising the old-growth trunks…');await wait();
 // Ring-based geometry: taper, irregular vertical buttresses and knots
 // remain dimensional when the player turns. Every instance shares geometry.
 function ringsGeo(levels,radials,profile,seed,kind){
  const rnd=dwRand(seed),vs=[],uv=[],cols=[],ix=[],fac=Array.from({length:radials},()=>rr(.86,1.14));
  for(let j=0;j<levels;j++){
   const f=j/(levels-1),p=profile(f);
   for(let i=0;i<=radials;i++){
    const a=i/radials*TAU,side=i%radials;
    let r=p.r*fac[side]*(kind==='karst'?(1+.15*Math.sin(i*2.37+f*.9)):(1+.035*Math.sin(f*17+i*1.7)));
    let yy=p.y;
    if(kind==='karst'&&j===levels-1)yy+=.085*Math.sin(i*1.73)+.055*Math.cos(i*3.13);
    if(kind==='stone'&&j>0&&j<levels-1)yy+=.06*Math.sin(i*1.25+j*.7);
    vs.push(Math.cos(a)*r+p.x,yy,Math.sin(a)*r+p.z);
    uv.push(i/radials*2,f*(kind==='trunk'?5:2));
    const g=kind==='karst'?(f>.80?.90+sr()*.10:.83+sr()*.14):.90+sr()*.12;
    cols.push(g,g*(kind==='karst'?1.02:1),g*(kind==='karst'?.98:1));
    if(j<levels-1&&i<radials){const n=j*(radials+1)+i;ix.push(n,n+1,n+radials+1,n+1,n+radials+2,n+radials+1);}
   }
  }
  const cap=(j,top)=>{const f=j/(levels-1),q=profile(f),c=vs.length/3;
   vs.push(q.x,q.y+(top&&kind==='karst'?.018:0),q.z);uv.push(.5,f*2);cols.push(.86,.88,.85);
   for(let i=0;i<radials;i++){const a=j*(radials+1)+i;ix.push(c,top?a+1:a,top?a:a+1);}
  };cap(0,false);cap(levels-1,true);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(ix);g.computeVertexNormals();return g;
 }
 const trunkGeo=ringsGeo(9,13,f=>({r:1.2-.63*f+.32*Math.exp(-f*16),y:f-.5,x:Math.sin(f*4)*.09,z:Math.sin(f*5)*.06}),910,'trunk');
 // Winding order outward (DoubleSide prevents accidental dark back-face seams).
 barkMat.side=T.DoubleSide;stoneMat.side=T.DoubleSide;
 inst(trunkGeo,barkMat,trunks,'Ancient textured trunks');
 inst(new T.CylinderGeometry(.18,1,1,7),barkMat,limbs,'Buttress roots and overhead branches');
 for(let i=0;i<3;i++)inst(plane,canopyMats[i],foliage.filter(t=>t.k===i),'Layered native canopy '+i);
 // Scattered undergrowth in irregular patches, no evenly-spaced grass grid.
 const low=[];
 const lowKeys=['fol_fern_clump','fol_creeping_groundcover','fol_broadleaf_plant','fol_dense_bush','fol_low_wide_bush','fol_fallen_leafy_branch'];
 for(let i=0;i<4500&&low.length<1350;i++){
  const x=rr(-88,88),z=rr(-244,24),q=dwNearest(x,z);
  if(z<-220&&Math.abs(x-14)<32||dwLakeDistance(x,z)<.5||q.d<q.path.width+.55||q.d>28||occupied(x,z,.15))continue;
  const k=pick(lowKeys),h=k.includes('bush')?rr(.8,2.7):rr(.42,1.18),im=IM[k],w=h*im.width/im.height;
  low.push({k,x,y:dwElevation(x,z)+h*.5-.05,z,sx:w,sy:h,sz:1,ry:rr(0,TAU)});
 }
 for(let z=16;z>-219;z-=rr(1.5,3.1)){
  const q=dwNearest(2,z);
  for(const side of [-1,1]){
   const x=q.px+side*(q.path.width+rr(.9,3.3));
   if(dwLakeDistance(x,z)<2||occupied(x,z,.44))continue;
   const k=pick(['fol_fern_clump','fol_broadleaf_plant','fol_low_wide_bush','fol_dense_bush']),h=k.includes('bush')?rr(1,2.2):rr(.7,1.45),im=IM[k];
   low.push({k,x,z,y:dwElevation(x,z)+h*.5-.04,sx:h*im.width/im.height,sy:h,sz:1,ry:rr(0,TAU)});
  }
 }
 for(let i=0;i<54;i++){
  const a=TAU*i/54,dx=Math.cos(a),dz=Math.sin(a),off=rr(.20,1.6),x=DW_LAKE.x+dx*(DW_LAKE.rx+off),z=DW_LAKE.z+dz*(DW_LAKE.rz+off);
  if(dwLakeDistance(x,z)<-.1||Math.hypot(x-59,z+126)<4.5)continue;
  const k=i%3?'fol_marsh_reeds':'fol_cattails',h=rr(.55,1.2),im=IM[k];low.push({k,x,z,y:dwElevation(x,z)+h*.5-.07,sx:h*im.width/im.height,sy:h,sz:1,ry:rr(0,TAU)});
 }
 for(const key of [...lowKeys,'fol_marsh_reeds','fol_cattails']){const m=folMat(key);deepwoodLight(m,true,1.62);const list=low.filter(q=>q.k===key);inst(plane,m,list.flatMap(q=>[q,{...q,ry:q.ry+Math.PI/2}]),'Native understory '+key);}
 // Terrain rocks are dimensional weathered forms rather than giant billboard props.
 const stoneGeos=Array.from({length:5},(_,k)=>ringsGeo(10,15,f=>({r:(k===2?Math.max(.64*(1-f),Math.pow(Math.sin(Math.PI*clamp(f,.035,.97)),.62)):Math.pow(Math.sin(Math.PI*clamp(f,.06,.96)),.46))*(1+.12*Math.sin(f*9+k)),y:f,x:Math.sin(f*4+k)*.20,z:Math.cos(f*5+k)*.16}),771+k,'stone'));
 const stoneList=[[],[],[],[],[]];
 function stone(x,z,w,h,d,opts={}){
  const y=opts.y??dwElevation(x,z)-h*.1,idx=opts.idx??Math.floor(R()*5);
  stoneList[idx].push({x,y,z,sx:w,sy:h,sz:d,ry:opts.ry??rr(0,TAU),c:opts.c??0xffffff});
  if(opts.solid!==false)rockSites.push({x,z,r:Math.min(w,d)*.66});
 }
 // Closed mossy ravine: a compressed sound and view corridor between rough walls.
 for(let i=0;i<8;i++){
  const x=-28-i*3.55,z=-98-i*2.65,q=dwNearest(x,z);
  const nx=-q.dz/q.len,nz=q.dx/q.len;
  for(const side of [-1,1]){
   const w=rr(3.4,5),d=rr(3.3,5.1),off=rr(7.6,9.4);
   stone(q.px+side*nx*off,q.pz+side*nz*off,w,rr(8,13),d,{c:pick([0xb1bd95,0x99ad8a,0xa4b08a])});
  }
 }
 stone(-61,-124,6,10,5,{c:0xa5b389});stone(-55,-126,5,7,4,{c:0xa6b29a});
 // Old broken branch snag across the dead end (nothing man-made explains it).
 limb(-55,dwElevation(-55,-120)+.6,-120,-51,dwElevation(-51,-120)+2.3,-120,.18,.08);
 // A huge, oddly balanced glacial erratic: both stones meet in 3D.
 const balX=-43,balZ=-168,baseY=dwElevation(balX,balZ);
 stone(balX,balZ,4.75,4.5,4.25,{y:baseY-1.05,c:0xa1a794,idx:2});
 stone(balX+.14,balZ-.15,5.4,6.5,4.85,{y:baseY+2.73,c:0xa4ac96,idx:1,ry:.4});
 for(let j=0;j<50;j++){const x=rr(-72,74),z=rr(-204,14);if(clear(x,z,2)&&!occupied(x,z,2))stone(x,z,rr(.6,2.1),rr(.4,1.7),rr(.5,1.8),{c:pick([0xd3d5c9,0x9aa58b,0xacb0a0])});}
 // Towers on the far bank of the lake, with deep vertical stone flutes.
 const pillars=[];
 function karst(x,z,w,h,d,base,c){
  // Wide pillars straddle the slope and waterline; sink their base into the
  // lowest portion of the actual footprint instead of leaving ledges floating.
  const rot=rr(0,TAU),c0=Math.cos(rot),s0=Math.sin(rot);
  let bottom=base;
  for(let i=0;i<12;i++){
   const a=i*TAU/12,dx=Math.cos(a)*w*.93,dz=Math.sin(a)*d*.93;
   bottom=Math.min(bottom,dwElevation(x+dx*c0+dz*s0,z-dx*s0+dz*c0)-.85);
  }
  bottom=Math.min(bottom,base-1.9);
  pillars.push({x,y:bottom,z,sx:w,sy:h+base-bottom,sz:d,ry:rot,c});
 }
 for(let j=0;j<23;j++){
  const a=rr(-1.25,.95),x=DW_LAKE.x+Math.cos(a)*rr(27,40),z=DW_LAKE.z+Math.sin(a)*rr(25,39);
  karst(x,z,rr(3.6,8.9),rr(16,34),rr(3.4,8.4),dwElevation(x,z)-.35,pick([0xd6d7cf,0xbcc6bb,0xcfcac0]));
 }
 // A limestone forest stretching beyond the island's apparent scale.
 // The ridge is real walkable terrain; the basin beyond is scenery, not
 // an invisible walkable void. Different height bands expose deep crevasses.
 for(let zi=0;zi<11;zi++)for(let xi=0;xi<19;xi++){
  const z=-279-zi*11+rr(-5,5),x=-128+xi*14+rr(-6,6);
  if(R()<.17)continue;
  const h=zi<3?rr(12,25):rr(18,39)*(1-zi*.013);
  karst(x,z,rr(3.3,7.6),h,rr(3.2,7.2),dwElevation(x,z)-1.2,pick([0xe1ded2,0xc2c9c1,0x9ba6a3,0xb9bcb0]));
 }
 const kGeo=ringsGeo(7,12,f=>({r:Math.max(.38,1.0-.14*f-.36*Math.pow(f,4)),y:f,x:Math.sin(f*5)*.10,z:Math.cos(f*4)*.10}),824,'karst');
 inst(kGeo,stoneMat,pillars,'Karst limestone towers');
 for(let i=0;i<5;i++)inst(stoneGeos[i],stoneMat,stoneList[i],'Rock forms '+i);
 for(const q of pillars.filter((p,i)=>p.z<-279&&i%3===0)){
   const h=rr(1.3,2.9);for(const a of [0,Math.PI/2])foliage.push({k:2,x:q.x+rr(-.8,.8),z:q.z+rr(-.8,.8),y:q.y+q.sy*.985+h*.42,sx:h*1.65,sy:h,sz:1,ry:q.ry+a});
 }
 for(let j=0;j<85;j++){
   const x=rr(-139,149),z=rr(-432,-397),h=rr(12,24),k=j%3;
   for(const angle of [0,Math.PI/2])foliage.push({k,x,z,y:dwElevation(x,z)+h*.51,sx:h*.83,sy:h,sz:1,ry:angle});
 }
 for(let j=0;j<50;j++){const x=rr(-116,124),z=rr(-385,-265);const h=rr(3,7),w=h*1.3;foliage.push({k:j%3,x,z,y:dwElevation(x,z)+h*.5,sx:w,sy:h,sz:1,ry:rr(0,TAU)});}
 for(let i=0;i<3;i++)inst(plane,canopyMats[i],foliage.filter(t=>t.k===i&&t.z<-260),'Valley vegetation '+i);
 progress(.57,'Carving the limestone valley…');await wait();
 // Terrain UVs use original ground tiles, with authored trail mask and local
 // canopy contact shade. Weather darkens the dirt only, not the full screen.
 const geo=new T.PlaneGeometry(360,510,180,255).rotateX(-Math.PI/2).translate(10,0,-188),p=geo.attributes.position,uv=geo.attributes.uv;
 const path=new Float32Array(p.count),vc=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),q=dwNearest(x,z);p.setY(i,dwElevation(x,z));uv.setXY(i,x*.23,z*.23);
  const onTrail=1-smooth(q.path.width-.35,q.path.width+.70,q.d+Math.sin(z*.85+x*1.2)*.27),shore=dwLakeDistance(x,z);
  path[i]=Math.max(onTrail,(1-smooth(.05,2.15,Math.abs(shore)))*.72);
  const broad=z<-60&&z>-226?.86:.94;
  const near=trees.some(a=>Math.abs(a.x-x)<a.r*2.5&&Math.abs(a.z-z)<a.r*2.5&&Math.hypot(a.x-x,a.z-z)<a.r*2.5);
  let rockContact=1;for(const rock of rockSites){const d=Math.hypot(x-rock.x,z-rock.z);if(d<rock.r+2.3)rockContact=Math.min(rockContact,.52+.48*smooth(rock.r*.64,rock.r+2.3,d));}
  const c=(near?.68:1)*rockContact*broad*(.94+.06*Math.sin(x*.24+z*.15));vc.set([c,c,c],i*3);
 }
 geo.setAttribute('aPath',new T.BufferAttribute(path,1));geo.setAttribute('color',new T.BufferAttribute(vc,3));geo.computeVertexNormals();
 const groundMat=new T.MeshBasicMaterial({map:grass,vertexColors:true});
 groundMat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{uSoil:{value:soil},uCanopyShadow:{value:canopy.texture},uCanopyRegion:{value:canopy.bounds},uCanopyWeight:shadeWeight,uDWWet:wet,uDWTime:localTime,uDWCloud:cloudAmount,uDWDay:day});
  sh.vertexShader='attribute float aPath;varying float vPath;varying vec2 vLocal;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPath=aPath; vLocal=position.xz;');
  sh.fragmentShader='varying float vPath;varying vec2 vLocal;uniform sampler2D uSoil;uniform float uDWWet,uDWTime,uDWCloud,uDWDay;\n'+CANOPY_SHADOW_GLSL+'\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 dirt=texture2D(uSoil,vMapUv*1.12).rgb*vec3(1.90,1.65,1.40);
   diffuseColor.rgb=mix(diffuseColor.rgb,dirt,clamp(vPath*.94,0.,1.));
   float cloudPatch=sin(vLocal.x*.09+uDWTime*.045)*sin(vLocal.y*.061+uDWTime*.016);
   float cloud=smoothstep(.1,.72,cloudPatch)*smoothstep(.24,.81,uDWCloud)*uDWDay*.23;
   diffuseColor.rgb*=1.-canopyShade(vLocal)*.30-cloud;
   float pockets=max(max(exp(-dot(vLocal-vec2(1.,-66.),vLocal-vec2(1.,-66.))*.055),exp(-dot(vLocal-vec2(7.,-84.),vLocal-vec2(7.,-84.))*.038)),exp(-dot(vLocal-vec2(1.,-24.),vLocal-vec2(1.,-24.))*.09));
   diffuseColor.rgb*=1.+pockets*vec3(.52,.40,.19)*uDWDay*(1.-smoothstep(.25,.9,uDWCloud));
   diffuseColor.rgb*=1.-uDWWet*(.11+.13*vPath);
  `);
 };
 groundMat.customProgramCacheKey=()=> 'deepwood-native-terrain-v2';
 deepwoodLight(groundMat,false,1.80);
 const ground=new T.Mesh(geo,groundMat);ground.name='Sculpted forest soil';group.add(ground);
 // Fragments of a forgotten narrow-gauge line almost swallowed by the
 // green tunnel. Uneven bent rails and half-buried sleepers; never a clean road.
 const railMat=new T.MeshStandardMaterial({map:bark,color:0x69534a,roughness:.91,metalness:.34});
 const sleeperMat=new T.MeshStandardMaterial({map:bark,color:0x706151,roughness:1});
 const railSegments=[],sleepers=[];
 for(let z=18;z>-47;z-=1.2){
  const q=dwNearest(0,z);
  if(R()<.15)continue;
  const y=dwElevation(q.px,z)+.025;
  sleepers.push({x:q.px,y:y-.015,z,sx:1.9,sy:.13,sz:.22,ry:rr(-.16,.16)});
  for(const side of [-1,1])if(R()>.20){
   const x=q.px+side*.65,n=dwNearest(0,z-1.35),xx=n.px+side*.65,zz=z-1.35;
   const gy=dwElevation(x,z)+.055,yy=dwElevation(xx,zz)+.055,d=new T.Vector3(xx-x,yy-gy,zz-z),len=d.length();
   const quatRail=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),d.normalize()),e=new T.Euler().setFromQuaternion(quatRail);
   railSegments.push({x:(x+xx)*.5,y:(gy+yy)*.5,z:(z+zz)*.5,sx:.07,sy:.08,sz:len,rx:e.x,ry:e.y,rz:e.z});
  }
 }
 inst(new T.BoxGeometry(1,1,1),railMat,railSegments,'Rusty fragments under the tunnel');
 inst(new T.BoxGeometry(1,1,1),sleeperMat,sleepers,'Buried old sleepers');
 // Local sunbeams through actual canopy openings, visible only in clear weather.
 const beamTexCanvas=cvs(32,128),beamCtx=beamTexCanvas.getContext('2d'),beamData=beamCtx.createImageData(32,128);
 for(let y=0;y<128;y++)for(let x=0;x<32;x++){
   const i=(y*32+x)*4,ac=Math.pow(Math.max(0,1-Math.abs(x-15.5)/15.5),3.4),v=y/127;
   beamData.data.set([251,223,167,Math.round(255*ac*Math.sin(Math.PI*v)**.72)],i);
 }beamCtx.putImageData(beamData,0,0);
 const beamTex=tex(beamTexCanvas),beams=[];
 for(const [x,z,width,length] of [[1,-66,4.0,18],[7,-84,5.3,23],[-3,-56,3.4,16],[1,-24,2.0,8],[-2,-72,2.8,20]]){
  const m=new T.Mesh(plane,new T.MeshBasicMaterial({map:beamTex,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,opacity:0,color:0xffdc9e}));m.renderOrder=7;group.add(m);beams.push({m,x,z,width,length});
 }
 const beamAxis=new T.Vector3(),beamX=new T.Vector3(),beamZ=new T.Vector3(),beamMat=new T.Matrix4(),beamEye=new T.Vector3();
 function updateBeams(cam,W,TOD,opts){
   const power=opts?.shadows===false?0:smooth(.13,.4,sunTA.y)*(1-smooth(.25,.8,W.cloud||0))*(1-smooth(.05,.5,W.rain||0))*(TOD.daylight||0);
   beamAxis.copy(sunTA).normalize();
   for(const b of beams){const {m,x,z,length,width}=b;m.visible=power>.02;
    if(!m.visible)continue;
    const gy=dwElevation(x,z);m.position.set(x+beamAxis.x*length*.5,gy+beamAxis.y*length*.5,z+beamAxis.z*length*.5);
    beamEye.set(cam.x-DW_X-m.position.x,cam.y-m.position.y,cam.z-DW_Z-m.position.z).normalize();
    beamX.crossVectors(beamAxis,beamEye).normalize();beamZ.crossVectors(beamX,beamAxis).normalize();beamMat.makeBasis(beamX,beamAxis,beamZ);m.quaternion.setFromRotationMatrix(beamMat);m.scale.set(width,length,1);
    m.material.opacity=power*.13;
   }
 }
 // Actual mirror capture of the trees and 3D limestone across the lake.
 const waterMotion=createWaterMotion(T),mirrorRT=new T.WebGLRenderTarget(480,270),mirrorVP=new T.Matrix4(),mirrorReady={value:0};
 const waterU={...skyU,...waterMotion.uniforms,uMirror:{value:mirrorRT.texture},uMirrorVP:{value:mirrorVP},uMirrorReady:mirrorReady};
 const wg=new T.PlaneGeometry(63,61).rotateX(-Math.PI/2);const lake=new T.Mesh(wg,new T.ShaderMaterial({uniforms:waterU,side:T.DoubleSide,
 vertexShader:'varying vec3 w;varying vec2 vlocal;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vlocal=position.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
 fragmentShader:`varying vec3 w;varying vec2 vlocal;uniform float uT,uRain;uniform vec3 uFog;uniform sampler2D uMirror;uniform mat4 uMirrorVP;uniform float uMirrorReady;${SKY_GLSL}${WATER_MOTION_GLSL}
 void main(){vec2 q=vlocal;vec2 e=q/vec2(27.,26.);float a=atan(e.y,e.x);float edge=length(e)-1.-.04*sin(a*5.)-.028*cos(a*9.);if(edge>.02)discard;
 vec3 eye=normalize(cameraPosition-w);vec3 chop=waterChop(q,.62),rain=waterRain(q,uT,1.-smoothstep(25.,95.,length(cameraPosition-w)));
 vec3 N=normalize(vec3(chop.x*.10+rain.x*.10,1.,chop.y*.10+rain.y*.10));
 vec3 refl=reflect(-eye,N);vec3 csky=skyCol(vec3(-refl.x,refl.y,-refl.z),uFog,uRain,uT);
 vec4 m=uMirrorVP*vec4(w,1.);vec2 uv=m.xy/max(.001,m.w)*.5+.5+chop.xy*.023+rain.xy*.012;
 float inside=step(0.,uv.x)*step(0.,uv.y)*step(uv.x,1.)*step(uv.y,1.)*step(.001,m.w);
 vec3 mirror=texture2D(uMirror,clamp(uv,.001,.999)).rgb;
 csky=mix(csky,mirror,.88*inside*uMirrorReady*(1.-.33*uWaterMotion.z));
 float fres=pow(1.-clamp(dot(eye,N),0.,1.),2.2);
 vec3 silt=mix(vec3(.045,.075,.065),vec3(.16,.23,.18),uDay);
 vec3 c=mix(silt,csky,.47+.45*fres);c=mix(c,silt,smoothstep(-.11,.015,edge)*.7);
 c+=rain.z*vec3(.04,.05,.05);gl_FragColor=vec4(c,1.);}
 `}));
 lake.position.set(DW_LAKE.x,DW_LAKE.y,DW_LAKE.z);lake.name='Reflecting limestone lake';group.add(lake);
 const mirrorClip=new T.Plane(new T.Vector3(0,1,0),-DW_LAKE.y);
 const mirrorCam=new T.PerspectiveCamera(),dir=new T.Vector3(),up=new T.Vector3(),target=new T.Vector3(),quat=new T.Quaternion(),vp=new T.Matrix4(),fr=new T.Frustum(),oldColor=new T.Color();let mirrorLast=-Infinity;
 function renderReflections(renderer,cam){
  if(!group.visible||performance.now()-mirrorLast<85)return;
  lake.updateWorldMatrix(true,false);vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  if(!fr.setFromProjectionMatrix(vp).intersectsObject(lake))return;
  mirrorLast=performance.now();cam.getWorldPosition(mirrorCam.position);const yy=DW_LAKE.y;mirrorCam.position.y=2*yy-mirrorCam.position.y;
  cam.getWorldDirection(dir);dir.y=-dir.y;cam.getWorldQuaternion(quat);up.set(0,1,0).applyQuaternion(quat);up.y=-up.y;mirrorCam.up.copy(up);target.copy(mirrorCam.position).add(dir);mirrorCam.lookAt(target);mirrorCam.updateMatrixWorld();mirrorCam.projectionMatrix.copy(cam.projectionMatrix);mirrorCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  const rt=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),oldXR=renderer.xr.enabled,shadow=renderer.shadowMap.autoUpdate,clipping=renderer.clippingPlanes,skyPos=sky.position.clone();renderer.getClearColor(oldColor);
  // No ground in the mirrored shot: viewed from below water it otherwise
  // hides all the above-water rock geometry. Lake is suppressed recursively.
  try{renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.clippingPlanes=[...clipping,mirrorClip];lake.visible=false;ground.visible=false;sky.position.set(mirrorCam.position.x-DW_X,mirrorCam.position.y,mirrorCam.position.z-DW_Z);renderer.setRenderTarget(mirrorRT);renderer.render(sc,mirrorCam);mirrorVP.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);mirrorReady.value=1;}
  catch(e){mirrorReady.value=0;console.warn('Deepwood reflection fallback',e.message);}
  finally{lake.visible=true;ground.visible=true;sky.position.copy(skyPos);renderer.setRenderTarget(rt);renderer.setClearColor(oldColor,alpha);renderer.xr.enabled=oldXR;renderer.shadowMap.autoUpdate=shadow;renderer.clippingPlanes=clipping;}
 }
 // Real world observations double as quiet optional discoveries, no forced route.
 const poi=(id,n,note)=>{const q=DW_LANDMARKS[id];return {x:DW_X+q.x,z:DW_Z+q.z,n,t:'n',note,deepwood:id};};
 const objects=[{...DW_EXIT,n:'Back through the overgrown trail',t:'f',to:1},
  poi('grove','Trees taller than the station','These trunks are older than any building I have seen here. The canopy is so high I can barely make it out.'),
  poi('ravine','Moss-choked ravine','The path ends in a wall of wet stone. There are snapped branches wedged between the cliffs. Nothing leads onward.'),
  poi('lake','Limestone lake','The rock faces rise straight out of calm water. Not on the station map.'),
  poi('balance','Balanced stone','A boulder rests on a smaller outcrop, almost impossibly poised. Moss grows over the seam.'),
  poi('vista','The stone forest','A labyrinth of limestone pinnacles stretches farther than I can see. The island makes less sense the farther I walk.')];
 let angle=0,lastX=null;
 const solids=trees.map(t=>({x:t.x,z:t.z,r:t.r*.78})).concat(rockSites);
 function col(o,r=.4){
   let q={x:o.x-DW_X,z:o.z-DW_Z};dwClampLocal(q,r);
   for(let i=0;i<2;i++){for(const s of solids){const dx=q.x-s.x,dz=q.z-s.z,d=Math.hypot(dx,dz),m=r+s.r;if(d<m){const a=d||1;q.x=s.x+(dx||.0001)/a*m;q.z=s.z+dz/a*m;}}dwClampLocal(q,r);}
   o.x=DW_X+q.x;o.z=DW_Z+q.z;
 }
 // Smooth authored camera swings along forks. The final frame opens downward
 // from raised terrain looking far into the limestone basin.
 const api={objects,spawn:DW_SPAWN,bounds:DW_BOUNDS,ground,skyYaw:Math.PI,amb:[1.07,1.05,1.02],fog:0x92a6a2,fogD:.005,air:{shelter:.60,hiss:.50,patter:1.55,roar:.4,wind:.6},get canopyCasterCount(){return canopy.count;},shadowCasters:[],weatherTrees:trees.map(q=>({position:{x:DW_X+q.x,z:DW_Z+q.z},scale:{x:q.r*6},userData:{key:'fol_slim_canopy_tree'}})),
  elev(x,z){return dwElevation(x-DW_X,z-DW_Z);},col,
  surfaceAt(x,z){const q=dwNearest(x-DW_X,z-DW_Z);return q.d<q.path.width+.3?'earth':'grass';},
  routePoint(x,z,gx=DW_EXIT.x,gz=DW_EXIT.z){const q=dwRoutePoint(x-DW_X,z-DW_Z,gx-DW_X,gz-DW_Z);return {x:DW_X+q.x,z:DW_Z+q.z,final:q.final};},
  reset(){angle=0;lastX=null;mirrorReady.value=0;mirrorLast=-Infinity;},
  pose(P,pos,tgt){
   const x=P.x-DW_X,z=P.z-DW_Z,q=dwNearest(x,z),wanted=dwCameraHeading(x,z);
   if(lastX===null||Math.hypot(x-lastX[0],z-lastX[1])>18)angle=wanted;
   else angle+=Math.atan2(Math.sin(wanted-angle),Math.cos(wanted-angle))*.095;
   lastX=[x,z];
   const sx=Math.sin(angle),cz=Math.cos(angle),h=dwElevation(x,z),vista=smooth(-215,-240,z),tunnel=q.path.id==='tunnel';
   const back=lerp(tunnel?8.8:10.8,12.8,vista),cy=lerp(tunnel?4.6:6.8,12.1,vista);
   pos.set(P.x+sx*back,h+cy,P.z+cz*back);
   const ahead=lerp(24,52,vista);tgt.set(P.x-sx*ahead,h+lerp(1.6,-11.0,vista),P.z-cz*ahead);
   return angle;
  },
  update(t,cam,W,TOD,fog,opts){
   syncSkyUniforms(skyU,TOD,W,t,fog);sky.position.set(cam.x-DW_X,cam.y,cam.z-DW_Z);waterMotion.update(W,t);
   localTime.value=t;cloudAmount.value=W.cloud||0;day.value=TOD.daylight;flashLight.value=W.flash||0;leafWind.value=opts?.sway===false?0:Math.min(3,W.windNow||0);wet.value=moisture.state(8)?.open[0]??W.wet??0;
   TOD.dirForYaw(TOD.lightDir,Math.PI,sunTA);lightDir.value.copy(sunTA);const cast=canopyLightState(TOD,sunTA,W,opts);shadeWeight.value=cast.weight;canopy.update(sunTA,t,cast.weight);updateBeams(cam,W,TOD,opts);
  },renderReflections,setVisible(v){group.visible=v;},_debug:{trees,rockSites,paths:DW_PATHS}
 };
 sc.add(group);progress(1,'A forest beyond the map.');return api;
}
