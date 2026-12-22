// Asset-first eye-height vignettes, not screenshots of the isometric world.
// Shares the game's sky, day/night palette, cloud field, mist/shaft art and
// post-process snippets. Uses real game tiles and foliage textures; buildings and racks use rectified faces from original game art; mast and trees use actual sprites. No production runtime or HUD imports.
import T from '../lib/three-r187/bootstrap.js';
import { createSky, createSkyUniforms, syncSkyUniforms } from '../src/station/city_sea.js';
import { sampleDayNight } from '../src/station/day_night.js';
import { CLOUD_SHADOW_GLSL, FOCUS_GLSL, ATMOSPHERE_GLSL } from '../src/env/light.js';
import { createAtmosFx } from '../src/station/atmos_fx.js';
import { cfFbm } from '../src/env/cloud_field.js';
import { applyPolaroidFilter } from '../src/station/story/field_photo.js';
const W=432,H=270,S=2;
if(!T||T.REVISION!=='187')throw Error('Expected vendored Three.js r187');
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.outputColorSpace=T.LinearSRGBColorSpace;
renderer.setPixelRatio(1);renderer.setSize(W*S,H*S);
renderer.setClearColor(0x101821);document.body.appendChild(renderer.domElement);
const output=document.createElement('canvas');output.width=W;output.height=H;
const loader=new T.TextureLoader();
const textures={};
const poi=n=>'../DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-'+String(n).padStart(3,'0')+'_MasterSheetA_Extract.png';
const ASSETS={asphalt:'tile_asphalt0.jpg',grass:'tile_grass0.jpg',soil:'tile_soil0.jpg',pave:'tile_pave0.jpg',
  fern:'fol_fern_clump.png',reeds:'fol_marsh_reeds.png',cattails:'fol_cattails.png',bush:'fol_dense_bush.png',groundcover:'fol_creeping_groundcover.png',
  slim:'fol_slim_canopy_tree.png',round:'fol_round_canopy_tree.png',wide:'fol_wide_branching_tree.png',banyan:'fol_banyan_tree.png',young:'fol_young_tree.png',
  branch:'fol_fallen_leafy_branch.png',flowers:'fol_white_wildflower_patch.png',rock:'rok_08.png',rock2:'rok_05.png',rock3:'rok_41.png',
  mast:'bld_relay_station.png',booth:'bld_checkpoint_booth.png',depot:'bld_maintenance_depot.png',shed:'bld_utility_shed.png',ruin:'bld_ruined_building.png',
  city1:poi(1),city7:poi(7),city19:poi(19),city12:poi(12),city3:poi(3),streetlamp:poi(59),rubble:poi(68),
  rack:'interior/rack_closed.png',openrack:'interior/rack_open.png',battery:'interior/battery_rack.png',transmitter:'interior/transmitter_cabinet.png',
  wall:'interior/wall_back.png',floor:'interior/floor_tile.png',door:'interior/door_back.png',cable:'interior/cable_bundle.png',lantern:'interior/lantern.png',
  crate:'furniture/crate_wood_closed.png',barrel:'furniture/barrel_metal_rust.png',conduit:'furniture/conduit_straight_back.png'};
async function loadAssets(){
  await Promise.all(Object.entries(ASSETS).map(async ([k,p])=>{
    const t=await loader.loadAsync('../assets/game/'+p);
    t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    textures[k]=t;
  }));
}
// Rectify a real painted quadrilateral from the isometric source sprite into a
// straight-on surface. No new facade/rack art is drawn. UV points are normalized
// against the supplied source art's reference dimensions. Bilinear resampling
// preserves every surface's weathering, windows, cables and LEDs.
function rectify(key, refW,refH, quad,w,h){
  const src=textures[key].image, c=document.createElement('canvas');
  c.width=src.width;c.height=src.height;const cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(src,0,0);
  const px=cx.getImageData(0,0,c.width,c.height).data;
  const dst=document.createElement('canvas');dst.width=w;dst.height=h;const dc=dst.getContext('2d'),im=dc.createImageData(w,h);
  const q=quad.map(([x,y])=>[x/refW*c.width,y/refH*c.height]);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=(i+.5)/w,v=(j+.5)/h;
    const a=(1-u)*(1-v),b=u*(1-v),d=(1-u)*v,e=u*v;
    const x=Math.max(0,Math.min(c.width-1,q[0][0]*a+q[1][0]*b+q[2][0]*e+q[3][0]*d));
    const y=Math.max(0,Math.min(c.height-1,q[0][1]*a+q[1][1]*b+q[2][1]*e+q[3][1]*d));
    const z=(Math.floor(y)*c.width+Math.floor(x))*4,k=(j*w+i)*4;
    im.data[k]=px[z];im.data[k+1]=px[z+1];im.data[k+2]=px[z+2];im.data[k+3]=255;
  }
  dc.putImageData(im,0,0);const t=new T.CanvasTexture(dst);t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;return t;
}
function crop(key,l,t,r,b){
  const img=textures[key].image,c=document.createElement('canvas');c.width=Math.round((r-l)*img.width);c.height=Math.round((b-t)*img.height);
  c.getContext('2d').drawImage(img,l*img.width,t*img.height,c.width,c.height,0,0,c.width,c.height);
  const out=new T.CanvasTexture(c);out.magFilter=T.NearestFilter;out.minFilter=T.LinearMipmapLinearFilter;return out;
}
const ready=loadAssets().then(()=>{
  // Source quadrilaterals are selected inside the visible painted faces.
  textures.mast=crop('mast',0,0,.97,.927);
  textures.city1a=rectify('city1',203,203,[[28,79],[94,116],[94,183],[28,145]],128,192);
  textures.city1b=rectify('city1',203,203,[[97,115],[163,78],[163,148],[97,184]],128,192);
  textures.city7a=rectify('city7',146,192,[[22,66],[76,98],[76,174],[22,140]],128,192);
  textures.city7b=rectify('city7',146,192,[[80,98],[125,71],[125,143],[80,175]],128,192);
  textures.city19a=rectify('city19',251,200,[[32,98],[124,148],[124,187],[32,137]],192,128);
  textures.city19b=rectify('city19',251,200,[[130,147],[213,98],[213,137],[130,187]],192,128);
  textures.cityRoof=rectify('city1',203,203,[[53,54],[100,28],[158,62],[105,91]],128,128);
  textures.rackFace=rectify('rack',246,464,[[114,120],[221,72],[221,397],[114,444]],96,288);
  textures.rackSide=rectify('rack',246,464,[[12,74],[105,119],[105,444],[12,382]],96,288);
  textures.rackTop=rectify('rack',246,464,[[18,59],[115,11],[224,59],[113,104]],96,96);
  textures.concrete=rectify('wall',233,404,[[13,22],[209,128],[209,366],[13,260]],256,256);
  textures.floorFace=rectify('floor',388,230,[[194,12],[371,115],[194,212],[17,115]],256,256);
});
function rng(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const V=(x,y,z)=>new T.Vector3(x,y,z);
const rand=(r,a,b)=>a+(b-a)*r();
const CFG={
 station:{seed:197,hour:17.85,cloud:.87,mist:1.63,rain:.11,fog:1.25,eye:[0,1.68,-24],look:[0,7,14],fov:52},
 silvan:{seed:392,hour:15.8,cloud:.53,mist:1.45,rain:0,fog:1.25,eye:[-1.4,1.68,-8],look:[.15,2.6,17],fov:60},
 city:{seed:528,hour:17.6,cloud:.91,mist:1.68,rain:.10,fog:1.3,eye:[.6,1.68,-17],look:[-.5,3.4,22],fov:58},
 relay:{seed:649,hour:19.2,cloud:.95,mist:1,rain:0,fog:.4,eye:[.15,1.68,-7.2],look:[.1,1.85,5],fov:63,indoor:true},
 sighting:{seed:720,hour:17.9,cloud:.86,mist:1.66,rain:0,fog:.48,eye:[-1,37.68,-.85],look:[2,13,105],fov:54}
};
function standard(color,extra={}){return new T.MeshPhongMaterial({color,shininess:6,specular:0x252a28,...extra});}
function basic(color,extra={}){return new T.MeshBasicMaterial({color,...extra});}
function textured(key,color,repeatX=1,repeatY=1,extra={}){
  const map=textures[key].clone();map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(repeatX,repeatY);map.needsUpdate=true;
  return standard(color,{map,...extra});
}
function mesh(s,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);s.add(o);return o;}
function box(s,x,y,z,w,h,d,m){return mesh(s,new T.BoxGeometry(w,h,d),m,x,y,z);}
function plane(s,x,y,z,w,d,m){const o=mesh(s,new T.PlaneGeometry(w,d),m,x,y,z);o.rotation.x=-Math.PI/2;return o;}
function rod(s,a,b,r,m,r2=r){const d=b.clone().sub(a),o=mesh(s,new T.CylinderGeometry(r2,r,d.length(),6),m);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;}
function assetCard(s,camera,key,x,y,z,h,tint=0xd1d5ca,flip=false){
  const map=textures[key],w=h*map.image.width/map.image.height;
  const m=new T.MeshBasicMaterial({map,color:tint,alphaTest:.38,side:T.DoubleSide,fog:true});
  const o=mesh(s,new T.PlaneGeometry(w,h),m,x,y+h*.5,z);
  o.rotation.y=Math.atan2(camera.position.x-x,camera.position.z-z);if(flip)o.scale.x=-1;
  return o;
}
function rock(s,r,x,y,z,size){
  const key=['rock','rock2','rock3'][Math.floor(r()*3)];return assetCard(s,s.userData.camera,key,x,y,z,size*1.2,0xb9beb2,r()>.5);
}
function foliage(s,camera,key,x,y,z,w,h,tint=0xc8d0bd){
  return assetCard(s,camera,key,x,y,z,h,tint,false);
}
function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');
  const g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.18,'rgba(255,255,255,.34)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
const glowMap=glowTexture();
function lamp(s,x,y,z,col,size=.35,intensity=.5,range=5){
  mesh(s,new T.SphereGeometry(size*.16,8,5),basic(col),x,y,z);
  const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:col,transparent:true,opacity:.63,depthWrite:false,blending:T.AdditiveBlending}));
  halo.position.set(x,y,z);halo.scale.set(size,size,1);s.add(halo);
  if(intensity){const light=new T.PointLight(col,intensity,range,2);light.position.set(x,y,z);s.add(light);}
}
function atmosphere(s,camera,cfg,r,tod){
  if(cfg.indoor)return;
  const fx=createAtmosFx({T,sc:s,FXK:{ff:0,mist:cfg===CFG.sighting?13:8,shaft:0},fbm:cfFbm,mulberry:rng});
  const valley=cfg===CFG.sighting;
  for(let i=0;i<fx.MIST.length;i++){
    const o=fx.MIST[i].s;
    o.position.set(rand(r,valley?-55:-17,valley?55:17),valley?rand(r,3,9):rand(r,.35,1.7),valley?rand(r,27,140):rand(r,9,62));
    o.scale.set(valley?rand(r,45,95):rand(r,13,27),valley?rand(r,7,15):rand(r,1.8,4),1);
    o.material.color.setHex(valley?0x8a9aa9:0x9ca9b3);o.material.opacity=valley?.18:.10;
  }
  if(cfg!==CFG.silvan)return;
  // Use the real game shaft texture. Planes point toward the same ephemeris
  // as the shared sky; their horizontal widths face the eye, not the map.
  const dir=V(...tod.sunDir).normalize();
  for(const [x,z,w] of [[-.3,5,2.1],[1.2,11,1.55],[-.4,19,2.3],[3,28,2.3],[0,41,1.8]]){
    const foot=V(x,.25,z),top=foot.clone().addScaledVector(dir,19),center=foot.clone().add(top).multiplyScalar(.5);
    const axis=top.clone().sub(foot).normalize(),toward=camera.position.clone().sub(center).normalize(),right=new T.Vector3().crossVectors(axis,toward).normalize();
    const normal=new T.Vector3().crossVectors(right,axis).normalize();
    const m=basic(tod.shaftHex,{map:fx.shaftTex,transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
    const beam=mesh(s,new T.PlaneGeometry(w,19),m);beam.position.copy(center);
    beam.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,axis,normal));
  }
}
const waterVert='varying vec4 vRef; varying vec3 vW; uniform mat4 reflectMatrix;\n#include <fog_pars_vertex>\nvoid main(){vec4 world=modelMatrix*vec4(position,1.);vW=world.xyz;vRef=reflectMatrix*world;vec4 mvPosition=viewMatrix*world;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}';
const waterFrag='uniform sampler2D reflection; uniform vec3 tint; uniform float reflectStrength; varying vec4 vRef; varying vec3 vW;\n#include <fog_pars_fragment>\nvoid main(){vec2 uv=vRef.xy/vRef.w;vec2 d=vec2(sin(vW.x*5.+vW.z*2.3),sin(vW.z*8.-vW.x*1.8))*.0028;vec3 refl=texture2D(reflection,clamp(uv+d,vec2(.003),vec2(.997))).rgb;float f=pow(1.-abs(normalize(cameraPosition-vW).y),3.);float wave=.018*sin(vW.z*16.+sin(vW.x*3.));vec3 c=mix(tint,refl,clamp(reflectStrength*(.34+.66*f),0.,.92))+wave;gl_FragColor=vec4(c,1.);\n#include <fog_fragment>\n}';
function waterSystem(s,camera,level=.045){
  const target=new T.WebGLRenderTarget(W*S,H*S,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const matrix=new T.Matrix4(),surfaces=[];
  function add(shape,color,strength=.8){
    const m=new T.ShaderMaterial({uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{reflection:{value:null},reflectMatrix:{value:new T.Matrix4()},tint:{value:new T.Color(color)},reflectStrength:{value:strength}}]),vertexShader:waterVert,fragmentShader:waterFrag,fog:true});
    m.uniforms.reflection.value=target.texture;m.uniforms.reflectMatrix.value=matrix;
    const o=mesh(s,new T.ShapeGeometry(shape),m,0,level,0);o.rotation.x=-Math.PI/2;surfaces.push(o);return o;
  }
  function puddle(x,z,w,d,r,col=0x343f43){
    const p=new T.Shape();for(let i=0;i<18;i++){const a=i*Math.PI*2/18,k=rand(r,.86,1.05),px=x+Math.cos(a)*w*.5*k,py=-(z+Math.sin(a)*d*.5*k);if(i===0)p.moveTo(px,py);else p.lineTo(px,py);}p.closePath();return add(p,col,.85);
  }
  function render(){
    if(!surfaces.length)return;
    const mirror=camera.clone(),look=camera.getWorldDirection(V(0,0,0)).add(camera.position);
    mirror.position.y=2*level-camera.position.y;look.y=2*level-look.y;
    mirror.up.set(0,-1,0);mirror.lookAt(look);mirror.updateMatrixWorld(true);
    matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    for(const o of surfaces)o.visible=false;
    renderer.clippingPlanes=[new T.Plane(V(0,1,0),-level+.012)];
    renderer.setRenderTarget(target);renderer.render(s,mirror);
    renderer.clippingPlanes=[];for(const o of surfaces)o.visible=true;
  }
  return {add,puddle,render,target};
}
// Trees and built silhouettes come ONLY from the original game art.
function pine(s,r,x,z,h,baseY=0){
  const keys=['slim','round','wide','banyan','young'],key=keys[Math.floor(r()*keys.length)];
  return assetCard(s,s.userData.camera,key,x,baseY,z,h,0xb4c3b1,r()>.5);
}
function fence(s,x,z1,z2){
  const steel=standard(0x454e4d),wire=standard(0x58605b);
  for(let z=z1;z<=z2;z+=3.5){rod(s,V(x,0,z),V(x,2.05,z),.055,steel);rod(s,V(x,1.98,z),V(x+.18,2.28,z),.034,steel);}
  for(const y of [.25,1.9,2.22])rod(s,V(x,y,z1),V(x,y,z2),.018,wire);
  for(let z=z1;z<z2-.65;z+=.65){rod(s,V(x,.23,z),V(x,1.9,Math.min(z+.8,z2)),.012,wire);rod(s,V(x,1.9,z),V(x,.23,Math.min(z+.8,z2)),.012,wire);}
}
function station(s,c,r,water){
  plane(s,0,-.07,28,130,170,textured('grass',0x879282,29,39));
  plane(s,0,0,22,9,110,textured('asphalt',0xb8c1bc,7,27,{shininess:34,specular:0x53666d}));
  const curb=textured('pave',0x87908d,1,4);
  for(const x of [-4.7,4.7])box(s,x,.12,17,.35,.24,70,curb);
  for(let z=-13;z<31;z+=6)box(s,0,.012,z,.085,.012,2.4,standard(0x8d8a70));
  water.puddle(-1.7,-9,2.8,11,r);water.puddle(2.1,4,3.1,8,r);water.puddle(-.4,22,3.2,7,r);
  assetCard(s,c,'mast',.6,0,18,24,0xd1c7bd);
  assetCard(s,c,'booth',-7.2,0,8,5.2,0xb5b8af);
  assetCard(s,c,'depot',10,0,22,8.5,0xb8beb9,true);
  assetCard(s,c,'shed',-13,0,32,6,0xb9c0b7);
  fence(s,-6,-12,6);fence(s,6,-11,13);
  assetCard(s,c,'streetlamp',-5.7,0,13,5.1,0xa7b2ae);lamp(s,-5.7,4.25,13,0xc7a56e,.9,0);
  // The tower's beacon is painted into bld_relay_station.png. A restrained
  // halo reinforces it, without drawing a replacement mast.
  lamp(s,.6,20.85,18,0xff3e2f,1.15,0);
  for(let i=0;i<27;i++){const z=rand(r,-9,63),x=(i%2?1:-1)*rand(r,9,32);pine(s,r,x,z,rand(r,9,16));}
  for(let i=0;i<36;i++){const x=(i%2?1:-1)*rand(r,5.1,8),z=rand(r,-18,28);foliage(s,c,i%3?'reeds':'bush',x,0,z,1,rand(r,.45,1.4));}
  assetCard(s,c,'barrel',7,0,7,1.1,0xbfc4bc);assetCard(s,c,'crate',-6.7,0,5,1.1,0xc8c8bf);
}
function silvan(s,c,r,water){
  plane(s,0,-.05,28,100,160,textured('grass',0x9ba88e,25,35));
  const center=z=>Math.sin(z*.075)*2.6;
  const left=[],right=[];
  for(let z=-15;z<93;z+=2.5){const x=center(z),width=2.05+.45*Math.sin(z*.15);left.push([x-width,z]);right.push([x+width,z]);}
  const shape=new T.Shape();left.concat(right.reverse()).forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();water.add(shape,0x344d48,.72);
  for(let i=0;i<85;i++){const z=rand(r,-6,65),x=center(z)+(i%2?1:-1)*rand(r,2.3,16);if(i<55)pine(s,r,x,z,rand(r,8,15));else rock(s,r,x,0,z,rand(r,.35,1.2));}
  for(let i=0;i<66;i++){const z=rand(r,-5,57),x=center(z)+(i%2?1:-1)*rand(r,2.1,7.2);foliage(s,c,['fern','reeds','groundcover','bush'][i%4],x,0,z,rand(r,.75,2),rand(r,.35,1.15),0x9eaf90);}
  for(let i=0;i<20;i++){const z=rand(r,0,45);rock(s,r,center(z)+rand(r,-1.85,1.85),-.12,z,rand(r,.22,.58));}
  assetCard(s,c,'branch',-3.8,0,8,1.1,0xc3c8b8);
  // Near trunks make the camera's human scale evident.
  pine(s,r,-6.5,1.5,12);pine(s,r,5.5,3.8,13);pine(s,r,-6.7,12,11);
}
function painted(key,tint=0xc4c4bd,extra={}){
  return new T.MeshBasicMaterial({map:textures[key],color:tint,fog:true,...extra});
}
function block(s,r,x,z,w,d,h,side=0,far=false){
  if(far){
    const key=['city1','city7','city19','city12','city3'][Math.floor(r()*5)];
    return assetCard(s,s.userData.camera,key,x,0,z,h,0xb3b8ba,r()>.5);
  }
  // The real city sprite faces are flattened onto simple planes/boxes so
  // street-level perspective reveals actual painted facades, not invented blocks.
  const key=['city1','city7','city19'][Math.floor(r()*3)],a=painted(key+'a',0xaeb5b9),b=painted(key+'b',0xb5bdc1),roof=painted('cityRoof',0x9ba6a9);
  box(s,x,h*.5,z,w,h,d,[a,a,roof,roof,b,b]);
}
function city(s,c,r,water){
  plane(s,0,-.08,38,100,160,textured('asphalt',0xa4afb0,26,38));
  plane(s,0,0,30,10,120,textured('asphalt',0xaeb9b9,6,40,{shininess:35,specular:0x70828a}));
  for(const side of [-1,1]){
    box(s,side*6,.11,28,2,.22,100,textured('pave',0x87928f,1,22));
    for(let i=0;i<7;i++){const z=7+i*12+rand(r,-1.2,1.2),w=rand(r,7,11),d=rand(r,8.5,11.7),x=side*(7+w*.5+rand(r,0,.75));block(s,r,x,z,w,d,rand(r,9,16),side);}
  }
  const flood=new T.Shape();[[-1.8,-13],[2.7,-12],[3.8,5],[3.7,33],[2,65],[-2.7,68],[-4.4,35],[-3.8,12]].forEach(([x,z],i)=>i?flood.lineTo(x,-z):flood.moveTo(x,-z));flood.closePath();water.add(flood,0x43545a,.72);
  for(const [x,z] of [[-5,3],[5,19],[-5,32],[5,48]])assetCard(s,c,'streetlamp',x,0,z,5.6,0xb4bdb8,x>0);
  for(let i=0;i<25;i++){const x=(i%2?1:-1)*rand(r,4.5,7.3),z=rand(r,-9,55);
    assetCard(s,c,i%3===0?'rubble':i%3===1?'reeds':'rock',x,.05,z,rand(r,.45,1.3),0xb7bcb5,r()>.5);}
  assetCard(s,c,'ruin',-12,0,70,10,0x9daaaa);
  block(s,r,-3,105,17,11,20,0,true);block(s,r,10,112,13,11,27,0,true);
}
function relay(s,c,r){
  const wall=textured('concrete',0xc2c3bd,3,2),floor=textured('floorFace',0xbfc5c2,3,8,{shininess:9});
  plane(s,0,0,0,9,22,floor);box(s,0,2.2,10.5,9,4.4,.35,wall);
  for(const x of [-4.5,4.5])box(s,x,2.2,0,.35,4.4,22,wall);
  box(s,0,4.4,0,9,.35,22,wall);
  // Actual original closed-rack sprite's painted front, side and top. Keep the
  // LEDs, labels, rust and vent detail rather than generating new rack faces.
  const front=painted('rackFace',0xc4cbc4),sideMat=painted('rackSide',0x9ba5a1),top=painted('rackTop',0x8e9892);
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const x=side*2.30,z=-4.4+i*2.85;
    const mats=side===1?[sideMat,front,top,sideMat,sideMat,sideMat]:[front,sideMat,top,sideMat,sideMat,sideMat];
    box(s,x,1.37,z,1.15,2.74,1.33,mats);
  }
  assetCard(s,c,'openrack',-2.4,0,5.7,2.8,0xc1c6bb);
  assetCard(s,c,'transmitter',2.5,0,8.6,2.6,0xbbc2bd);
  assetCard(s,c,'battery',-2.55,0,9,1.5,0xaeb9b2);
  assetCard(s,c,'door',.2,0,10.1,2.65,0xb6bcb5);
  assetCard(s,c,'cable',-.9,.015,4.8,.38,0xc1c1b6);
  assetCard(s,c,'crate',3.3,0,4.6,.7,0xb0b7b0);
  assetCard(s,c,'lantern',.3,1.1,8.6,.35,0xb8bdb1);
  lamp(s,.3,1.4,8.6,0xe6b36c,.60,.5,4);
  for(const z of [-3.4,4.8]){box(s,0,4.15,z,1.2,.065,.16,basic(0x82968e));const l=new T.PointLight(0x9fbcb4,.80,8,2);l.position.set(0,3.9,z);s.add(l);}
}
function sighting(s,c,r){
  plane(s,0,-.08,120,250,280,textured('grass',0x4e625c,45,55));
  // Actual eye height is 1.68 above the ledge, not an airborne overview.
  box(s,0,34.8,-12,34,2.4,24,textured('soil',0x626d60,6,5));
  for(let i=0;i<17;i++)rock(s,r,(i%2?1:-1)*rand(r,3.5,16),36,rand(r,-3,-.1),rand(r,.45,1.2));
  for(let i=0;i<24;i++){const x=(i%2?1:-1)*rand(r,4.3,15),z=rand(r,-9,0);foliage(s,c,i%2?'fern':'reeds',x,36,z,rand(r,.7,1.8),rand(r,.45,1.1),0x8c9c85);}
  pine(s,r,-6,-1,13,36);pine(s,r,6.9,-2,12,36);
  for(let i=0;i<45;i++){const x=rand(r,-64,64),z=rand(r,8,61);pine(s,r,x,z,rand(r,8,19));}
  for(let i=0;i<26;i++){
    const x=rand(r,-45,45),z=rand(r,72,148),h=rand(r,7,22),w=rand(r,4,10),d=rand(r,5,11);
    block(s,r,x,z,w,d,h,0,true);
    for(let j=0;j<2;j++)if(r()<.42){const xx=x+rand(r,-w*.18,w*.18),y=rand(r,h*.3,h*.6);lamp(s,xx,y,z-d*.5-.2,0xb89b72,rand(r,.32,.65),0);}
  }
  // Far hills, irregular silhouettes built from actual volume.
  const hill=standard(0x52636d);
  for(let i=0;i<10;i++){const o=mesh(s,new T.IcosahedronGeometry(rand(r,23,44),1),hill,-130+i*30,5,178+rand(r,0,42));o.scale.set(1.4,rand(r,.55,1.05),1);}
}
const setups={station,silvan,city,relay,sighting};
function post(s,camera,target,cfg,tod){
  const empty=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat);empty.needsUpdate=true;
  const inv=new T.Matrix4().multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
  const sun=V(...tod.sunDir);const sunP=camera.position.clone().addScaledVector(sun,200).project(camera);
  const uv={t:{value:target.texture},px:{value:new T.Vector2(1/(W*S),1/(H*S))},uDay:{value:tod.daylight},uTwil:{value:tod.twilight},
    uPer:{value:1},uCldCov:{value:cfg.cloud},uGndY:{value:cfg===CFG.sighting?36:0},uCP:{value:camera.position},uIV:{value:inv},
    g0:{value:new T.Vector2()},gx:{value:new T.Vector2()},gy:{value:new T.Vector2()},
    uCldOff:{value:new T.Vector2(.11,.08)},uCldKey:{value:new T.Vector2(sun.x,sun.z).multiplyScalar(18/Math.max(.12,sun.y))},
    uCldOct:{value:3},uHighSun:{value:0},uBeam:{value:new T.Vector4(sunP.x*.5+.5,sunP.y*.5+.5,cfg===CFG.silvan?.36:0,tod.twilight)},
    uAir:{value:new T.Vector4(cfg.indoor?1:2,Math.max(0,(cfg.mist-1)/.95),cfg.rain,.55)},
    uRoofMask:{value:empty},uSiteBounds:{value:new T.Vector4(-100,-100,.005,.005)},
    uWaterState:{value:new T.Vector4(.65,.12,.5,.34)},uTerrainSun:{value:new T.Vector4(sun.x,sun.z,sun.y,.4)},
    uReceiverDepth:{value:target.depthTexture||empty},uHasDepth:{value:!!target.depthTexture},kt:{value:.12},kb:{value:.34}};
  const fragment='uniform sampler2D t;uniform vec2 px;uniform float uDay,uTwil,uPer,uCldCov,uGndY,kt,kb;uniform vec3 uCP;uniform vec2 g0,gx,gy,uCldOff,uCldKey;uniform mat4 uIV;varying vec2 u;\n'+CLOUD_SHADOW_GLSL+'\nvoid main(){vec2 uv=u;\n'+FOCUS_GLSL+
    '\nvec3 wg=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 d=vec2(cos(a),sin(a));vec3 sp=texture2D(t,uv+d*px*12.).rgb;wg+=max(sp-.35,0.)*(.1+.9*smoothstep(-.02,.1,sp.r-sp.b));}'+
    '\nif(uAir.x==2. && uHasDepth && texture2D(uReceiverDepth,u).r<1.){float lit=smoothstep(.16,.52,dot(c,vec3(.3,.59,.11)));float warm=smoothstep(.03,.18,c.r-c.b);c*=1.-.18*cloudTransmission(vec2(0.),lit,warm,u,1.);}\n'+
    'c+=l*.16+wg*.016;vec3 hi=max(c-.78,0.);c=min(c,.78)+hi/(1.+hi*1.2);\n'+ATMOSPHERE_GLSL+
    '\nfloat grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;c+=grain*.013;gl_FragColor=vec4(clamp(c,0.,1.),1.);}';
  const p=new T.Scene(),q=new T.OrthographicCamera(-1,1,1,-1,0,1);
  mesh(p,new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:uv,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment,depthTest:false,depthWrite:false}));
  renderer.setRenderTarget(null);renderer.render(p,q);
  p.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});empty.dispose();
}
function dispose(s){const materials=new Set(),geometries=new Set(),maps=new Set();
  s.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material){const mm=Array.isArray(o.material)?o.material:[o.material];mm.forEach(m=>{materials.add(m);if(m.map&&!Object.values(textures).includes(m.map)&&m.map!==glowMap)maps.add(m.map);});}});
  geometries.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());maps.forEach(x=>x.dispose());
}
window.renderJournalScene=async function(name){
  await ready;const cfg=CFG[name];if(!cfg)throw Error('Unknown vignette '+name);
  const r=rng(cfg.seed),s=new T.Scene(),camera=new T.PerspectiveCamera(cfg.fov,W/H,.07,600);
  camera.position.set(...cfg.eye);camera.lookAt(...cfg.look);camera.updateMatrixWorld(true);s.userData.camera=camera;
  const tod=sampleDayNight(cfg.hour,{day:5});
  const fog=new T.Color(tod.fogHex).lerp(new T.Color(cfg.indoor?0x202b30:0x81909c),cfg.indoor?.1:.44);
  s.background=fog;s.fog=new T.FogExp2(fog,tod.fogD*cfg.fog);
  if(!cfg.indoor){
    const u=createSkyUniforms(T);
    const clock={...tod,sunDir:V(...tod.sunDir),moonDir:V(...tod.moonDir)};
    syncSkyUniforms(u,clock,{cloud:cfg.cloud,mist:cfg.mist,rain:cfg.rain},24,fog);
    u.uWindSpeed.value=.2;u.uCloudOffset.value.set(.11,.08);
    const sky=createSky(T,u);sky.position.copy(camera.position);s.add(sky);
  }
  s.add(new T.HemisphereLight(cfg.indoor?0x91a6b2:tod.skyHex,cfg.indoor?0x34434a:tod.gndHex,cfg.indoor?.52:tod.hemiI*(cfg===CFG.city?1.36:1.13)));
  if(!cfg.indoor){
    const key=new T.DirectionalLight(tod.sunHex,tod.sunI*(1-cfg.cloud*.57));key.position.copy(V(...tod.lightDir).multiplyScalar(60));s.add(key);const fill=new T.DirectionalLight(0x9eb5c1,cfg===CFG.city?.32:.17);fill.position.set(-9,12,-18);s.add(fill);
  }
  const water=waterSystem(s,camera);setups[name](s,camera,r,water);atmosphere(s,camera,cfg,r,tod);
  s.updateMatrixWorld(true);water.render();
  const target=new T.WebGLRenderTarget(W*S,H*S,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});
  target.depthTexture=new T.DepthTexture(W*S,H*S,T.UnsignedIntType);
  renderer.setRenderTarget(target);renderer.render(s,camera);post(s,camera,target,cfg,tod);
  const ctx=output.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(renderer.domElement,0,0,W,H);
  const frame=ctx.getImageData(0,0,W,H);applyPolaroidFilter(frame.data,W,H,cfg.seed);ctx.putImageData(frame,0,0);const pixels=frame.data;let lo=255,hi=0;for(let i=0;i<pixels.length;i+=4){const v=(pixels[i]+pixels[i+1]+pixels[i+2])/3;lo=Math.min(lo,v);hi=Math.max(hi,v);}
  if(hi-lo<20)throw Error('Blank or low-contrast capture: '+name);
  const png=output.toDataURL('image/png');dispose(s);target.dispose();water.target.dispose();return png;
};
