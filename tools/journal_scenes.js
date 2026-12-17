// Journal perspectives: original foliage/terrain, grounded 3D architecture,
// actual Overlook scene builder, shared lighting and restrained film grading.
import { createSky, createSkyUniforms, syncSkyUniforms, bindGameSky } from '../src/station/city_sea.js';
import { buildCliff } from '../src/station/cliff.js';
import { ENV, updateEnv } from '../src/env/env.js';
import { groundUniforms } from '../src/env/ground_air.js';
import { sampleDayNight, createDayNight } from '../src/station/day_night.js';
import { CLOUD_SHADOW_GLSL, FOCUS_GLSL, ATMOSPHERE_GLSL } from '../src/env/light.js';
import { createAtmosFx } from '../src/station/atmos_fx.js';
import { cfFbm } from '../src/env/cloud_field.js';
import { applyPolaroidFilter } from '../src/station/story/field_photo.js';
const T=window.THREE, W=432,H=270,S=2;
if(!T||T.REVISION!=='128')throw Error('Expected vendored Three.js r128');
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(W*S,H*S);
renderer.setClearColor(0x101821);document.body.appendChild(renderer.domElement);
const output=document.createElement('canvas');output.width=W;output.height=H;
const loader=new T.TextureLoader();
const textures={};
const ASSETS={asphalt:'tile_asphalt0.jpg',grass:'tile_grass0.jpg',soil:'tile_soil0.jpg',pave:'tile_pave0.jpg',
  fern:'fol_fern_clump.png',reeds:'fol_marsh_reeds.png',cattails:'fol_cattails.png',bush:'fol_dense_bush.png',groundcover:'fol_creeping_groundcover.png',
  slim:'fol_slim_canopy_tree.png',round:'fol_round_canopy_tree.png',wide:'fol_wide_branching_tree.png',banyan:'fol_banyan_tree.png',young:'fol_young_tree.png',
  branch:'fol_fallen_leafy_branch.png',flowers:'fol_white_wildflower_patch.png',rock:'rok_08.png',rock2:'rok_05.png',rock3:'rok_41.png',
  rack:'interior/rack_closed.png',openRack:'interior/rack_open.png',transmitter:'interior/transmitter_cabinet.png',batteryRack:'interior/battery_rack.png',toolShelf:'interior/shelf_toolboxes.png',bench:'interior/workbench.png',windowWall:'interior/window_back.png',
  wall:'interior/wall_back.png',floor:'interior/floor_tile.png',
  tall:'fol_tall_wild_grass.png',grassTuft:'grass_tuft.png'};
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
const ready=loadAssets().then(()=>{
  // Source quadrilaterals are selected inside the visible painted faces.
  textures.rackFace=rectify('rack',246,464,[[114,120],[221,72],[221,397],[114,444]],96,288);
  textures.rackSide=rectify('rack',246,464,[[12,74],[105,119],[105,444],[12,382]],96,288);
  textures.rackTop=rectify('rack',246,464,[[18,59],[115,11],[224,59],[113,104]],96,96);
  textures.concrete=rectify('wall',233,404,[[13,22],[209,128],[209,366],[13,260]],256,256);
  textures.floorFace=rectify('floor',388,230,[[194,12],[371,115],[194,212],[17,115]],256,256);
  textures.openFace=rectify('openRack',336,460,[[110,116],[218,71],[218,406],[110,450]],96,288);
  textures.openSide=rectify('openRack',336,460,[[15,75],[101,112],[101,450],[15,413]],96,288);
  textures.txFace=rectify('transmitter',250,342,[[125,142],[228,91],[228,277],[125,327]],112,160);
  textures.txSide=rectify('transmitter',250,342,[[14,87],[111,136],[111,328],[14,279]],112,160);
  textures.txTop=rectify('transmitter',250,342,[[23,65],[123,10],[230,65],[126,120]],112,112);
  textures.batteryFace=rectify('batteryRack',323,391,[[91,137],[304,58],[304,295],[91,372]],176,192);
  textures.batterySide=rectify('batteryRack',323,391,[[16,94],[75,134],[75,377],[16,340]],72,192);
  textures.shelfFace=rectify('toolShelf',219,448,[[86,87],[202,45],[202,395],[86,439]],112,256);
  textures.shelfSide=rectify('toolShelf',219,448,[[14,54],[69,84],[69,430],[14,395]],72,256);
  textures.benchTop=rectify('bench',530,364,[[25,127],[485,125],[521,217],[8,217]],256,112);
  textures.benchFront=rectify('bench',530,364,[[14,219],[516,219],[516,248],[14,248]],256,32);
  textures.pegboard=rectify('bench',530,364,[[176,30],[485,30],[485,119],[176,119]],224,72);
  textures.windowFace=rectify('windowWall',233,395,[[55,88],[155,147],[155,213],[55,155]],128,72);
  textures.cityWeather=weatherTexture('concrete',531,'concrete');
  textures.rustSteel=weatherTexture('rackSide',812,'steel');
  textures.panes=weatherTexture('concrete',19,'glass');
  textures.darkTown=weatherTexture('concrete',726,'town');
});
// Derive pixel-grit materials from real room paint and steel, with seeded
// weathering over the original surface. These are UV textures, never cards.
function weatherTexture(key,seed,kind){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(textures[key].image,0,0,128,128);
  const r=rng(seed),im=g.getImageData(0,0,128,128),d=im.data;
  const palette=kind==='steel'?[48,51,49]:kind==='town'?[39,47,49]:kind==='glass'?[24,37,43]:[109,115,114];
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const i=(y*128+x)*4,l=(d[i]+d[i+1]+d[i+2])/3,noise=(r()-.5)*20,run=Math.sin(x*.27+Math.sin(y*.05)*.7)*6;
    for(let k=0;k<3;k++)d[i+k]=Math.max(9,Math.min(170,palette[k]+(l-110)*.38+noise+run));
    d[i+3]=255;
  }g.putImageData(im,0,0);
  if(kind==='glass'){
    for(let k=0;k<12;k++){g.fillStyle=['#142128','#2b4148','#354b50'][k%3];const x=r()*128,y=r()*128;g.fillRect(x,y,8+r()*33,3+r()*28);}
    g.strokeStyle='#83969b';g.lineWidth=1;g.globalAlpha=.52;
    for(let k=0;k<7;k++){const x=r()*128,y=r()*128;g.beginPath();g.moveTo(x,y);g.lineTo(x+9,y+7);g.lineTo(x+17,y+2);g.lineTo(x+24,y+20);g.stroke();}g.globalAlpha=1;
  }else{
    for(let i=0;i<100;i++){
      const x=r()*128,y=r()*128,l=3+r()*38;
      g.fillStyle=kind==='steel'?['#68402d','#875034','#362d28','#2a3435'][i%4]:['#33443b','#465747','#2d373b','#635a50'][i%4];
      g.globalAlpha=.22+r()*.46;g.fillRect(x,y,1+r()*4,l);
    }
    g.globalAlpha=.67;g.strokeStyle=kind==='steel'?'#292c2c':'#263438';g.lineWidth=1;
    for(let i=0;i<9;i++){let x=r()*128,y=r()*128;g.beginPath();g.moveTo(x,y);for(let j=0;j<5;j++){x+=(r()-.5)*11;y+=2+r()*9;g.lineTo(x,y);}g.stroke();}
    g.globalAlpha=1;
    if(kind==='steel'){g.fillStyle='#758083';g.globalAlpha=.35;g.fillRect(0,0,128,2);g.fillRect(0,125,128,3);g.globalAlpha=1;}
  }
  const t=new T.CanvasTexture(c);t.magFilter=T.NearestFilter;t.minFilter=T.NearestMipmapLinearFilter;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
function rng(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const V=(x,y,z)=>new T.Vector3(x,y,z);
const rand=(r,a,b)=>a+(b-a)*r();
const CFG={
 station:{seed:197,hour:17.55,cloud:.85,mist:1.62,rain:.13,fog:1.24,eye:[.45,1.68,-23],look:[0,7.8,18],fov:55},
 silvan:{seed:392,hour:16.1,cloud:.58,mist:1.55,rain:0,fog:1.12,eye:[-2.9,1.68,-8],look:[.6,2.2,19],fov:61},
 city:{seed:528,hour:17.45,cloud:.94,mist:1.83,rain:.1,fog:1.35,eye:[.9,1.68,-15],look:[-.3,3.8,28],fov:59},
 relay:{seed:649,hour:19.2,cloud:.95,mist:1,rain:0,fog:.28,eye:[-3.35,1.68,-2.95],look:[2.15,1.78,4.3],fov:68,indoor:true},
 sighting:{seed:720,hour:17.4,cloud:.62,mist:1.55,rain:0,fog:.45,eye:[2004,1.68,2002.85],look:[2010,-28,1778],fov:61}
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
  if(!['fern','reeds','cattails','bush','groundcover','slim','round','wide','banyan','young','branch','flowers','rock','rock2','rock3','tall','grassTuft'].includes(key))throw Error('Non-foliage/rock card forbidden: '+key);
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
  if(cfg.indoor||cfg===CFG.sighting)return;
  const fx=createAtmosFx({T,sc:s,FXK:{ff:0,mist:16,shaft:0},fbm:cfFbm,mulberry:rng});
  const valley=cfg===CFG.sighting;
  for(let i=0;i<fx.MIST.length;i++){
    const o=fx.MIST[i].s;
    o.position.set(rand(r,valley?-55:-17,valley?55:17),valley?rand(r,3,9):rand(r,.25,3.4),valley?rand(r,27,140):rand(r,9,62));
    o.scale.set(valley?rand(r,45,95):rand(r,13,27),valley?rand(r,7,15):rand(r,1.4,5),1);
    o.material.color.setHex(valley?0x8a9aa9:0x9ca9b3);o.material.opacity=valley?.18:.16;
  }
  if(cfg!==CFG.silvan)return;
  // Use the real game shaft texture. Planes point toward the same ephemeris
  // as the shared sky; their horizontal widths face the eye, not the map.
  const dir=V(...tod.sunDir).normalize();
  for(const [x,z,w] of [[-1.2,4,2.8],[1.6,10,1.8],[2.2,18,2.6],[-2,25,3.4],[1,39,3.1]]){
    const foot=V(x,.25,z),top=foot.clone().addScaledVector(dir,19),center=foot.clone().add(top).multiplyScalar(.5);
    const axis=top.clone().sub(foot).normalize(),toward=camera.position.clone().sub(center).normalize(),right=new T.Vector3().crossVectors(axis,toward).normalize();
    const normal=new T.Vector3().crossVectors(right,axis).normalize();
    const m=basic(tod.shaftHex,{map:fx.shaftTex,transparent:true,opacity:.36,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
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
// Grounded architecture only. The station's original red steel lattice,
// paired dishes and base utility rooms are the design reference.
function utility(s,x,z,w,d,h){
  const wall=textured('concrete',0x87958f,2,1),metal=standard(0x45534f);
  box(s,x,h/2,z,w,h,d,wall);box(s,x,h+.13,z,w+.4,.26,d+.4,metal);
  box(s,x,h*.37,z-d/2-.05,w*.22,h*.74,.13,standard(0x283a3d));
  box(s,x-w*.29,h*.64,z-d/2-.08,w*.21,h*.23,.12,basic(0x645c46));
  box(s,x-w*.29,h*.64,z-d/2-.15,w*.15,h*.16,.025,basic(0xad8958));
  lamp(s,x+w*.14,h*.73,z-d/2-.21,0xd8aa70,.9,.6,5);
}
function mast(s,x,z){
  const steel=standard(0x697674,{shininess:30}),red=standard(0x80534c),dark=standard(0x354b4c);
  const H=23,foot=.65;
  box(s,x,.32,z,4,.64,4,textured('concrete',0x87918c));
  const corners=y=>{const d=1.5-1.08*y/H;return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>V(x+a*d,y,z+b*d));};
  for(let i=0;i<10;i++){
    const a=corners(foot+i*(H-foot)/10),b=corners(foot+(i+1)*(H-foot)/10);
    for(let k=0;k<4;k++){const n=(k+1)%4;rod(s,a[k],b[k],.085,i%3===1?steel:red);rod(s,a[k],a[n],.055,steel);rod(s,a[k],b[n],.045,red);rod(s,a[n],b[k],.045,steel);}
    if(i===3||i===6||i===9)box(s,x,a[0].y,z,2.4-i*.13,.10,2.4-i*.13,dark);
  }
  // Shallow concave dish faces, rim, feed and mounting arm.
  for(const [y,side,rad] of [[9,-1,1.45],[14,1,1.85],[19,-1,1.13]]){
    const center=V(x+side*1.35,y,z-.55),dir=V(side*.42,.13,-1).normalize();
    rod(s,V(x,y,z),center,.08,steel);
    const pts=[];for(let k=0;k<=14;k++){const r=rad*k/14;pts.push(new T.Vector2(r,.29*(r/rad)**2));}
    const o=mesh(s,new T.LatheGeometry(pts,36),standard(0x8a9390,{side:T.DoubleSide,shininess:34}));o.position.copy(center);o.quaternion.setFromUnitVectors(V(0,1,0),dir);
    const rim=mesh(s,new T.TorusGeometry(rad,.035,5,36),dark);rim.position.copy(center).addScaledVector(dir,.29);rim.quaternion.setFromUnitVectors(V(0,0,1),dir);
    rod(s,center,center.clone().addScaledVector(dir,.75),.037,steel);
  }
  rod(s,V(x,H,z),V(x,H+2.0,z),.075,steel);box(s,x,H+.12,z,.35,.24,.35,dark);lamp(s,x,H+.48,z,0xff4b39,1.45,.45,6);
}
function postlamp(s,x,z,side=1,lit=false){
  const m=standard(0x536160);
  rod(s,V(x,0,z),V(x,5.1,z),.065,m);rod(s,V(x,5.1,z),V(x+side*1.1,5.1,z),.045,m);
  box(s,x+side*1.1,5.06,z,.55,.16,.25,m);if(lit)lamp(s,x+side*1.1,4.98,z,0xe8bd83,.85,.7,7);
}
function station(s,c,r,water){
  plane(s,0,-.07,38,140,190,textured('grass',0x86998b,32,44));
  plane(s,0,0,26,9,118,textured('asphalt',0xb8c6c9,7,29,{shininess:42,specular:0x647986}));
  const curb=textured('pave',0x8d9b96,1,4);
  for(const x of [-4.7,4.7])box(s,x,.12,17,.35,.24,70,curb);
  for(let z=-18;z<27;z+=5)box(s,0,.014,z,.075,.018,2.3,standard(0x8d8f80));
  water.puddle(-1.8,-11,3.8,12,r,0x2c3f46);water.puddle(2.2,2,3.4,11,r);water.puddle(-.4,20,3.2,8,r);
  mast(s,.5,19);utility(s,-8.4,16,5.8,6.1,3.6);utility(s,8.6,24,7.5,8,4.5);
  fence(s,-5.7,-16,13);fence(s,5.7,-15,13);postlamp(s,-5.8,10,1,true);
  // Staggered foreground, forest walls, and a back wall across the approach.
  for(let i=0;i<85;i++){const z=rand(r,-10,92),x=(i%2?1:-1)*rand(r,8,42);pine(s,r,x,z,rand(r,10,20));}
  for(let i=0;i<45;i++)pine(s,r,rand(r,-48,48),rand(r,49,89),rand(r,9,18));
  for(let i=0;i<72;i++){const x=(i%2?1:-1)*rand(r,5.1,9),z=rand(r,-21,39);foliage(s,c,['tall','reeds','fern','bush'][i%4],x,0,z,1,rand(r,.5,1.9),0xb6c6b4);}
  for(const x of [-4.8,4.8])for(let z=-15;z<24;z+=3)rock(s,r,x,0,z,rand(r,.16,.38));
}
function silvan(s,c,r,water){
  plane(s,0,-.065,30,120,170,textured('grass',0x91a78d,27,40));
  const center=z=>3.4*Math.sin((z+3)*.13)+1.5*Math.sin(z*.05);
  const width=z=>1.85+.38*Math.sin(z*.26)+.25*Math.cos(z*.41);
  const left=[],right=[];
  for(let z=-20;z<=85;z+=.6){const x=center(z),w=width(z);left.push([x-w,z]);right.push([x+w,z]);}
  const shape=new T.Shape();left.concat(right.reverse()).forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();water.add(shape,0x1c3634,.83);
  // Exposed banks follow the water's curve, not a straight grey road.
  for(const side of [-1,1]){
    const p=new T.Shape(),a=[],b=[];for(let z=-20;z<=85;z+=.6){a.push([center(z)+side*(width(z)-.10),z]);b.push([center(z)+side*(width(z)+.8+.18*Math.cos(z)),z]);}
    a.concat(b.reverse()).forEach(([x,z],i)=>i?p.lineTo(x,-z):p.moveTo(x,-z));p.closePath();const o=mesh(s,new T.ShapeGeometry(p),textured('soil',0x637d5c,1,1),0,-.022,0);o.rotation.x=-Math.PI/2;
  }
  for(let i=0;i<100;i++){const z=rand(r,-3,77),x=center(z)+(i%2?1:-1)*rand(r,width(z)+2.2,24);pine(s,r,x,z,rand(r,9,17));}
  for(let i=0;i<50;i++)pine(s,r,rand(r,-38,38),rand(r,66,96),rand(r,10,18));
  for(let i=0;i<156;i++){const z=rand(r,-7,70),x=center(z)+(i%2?1:-1)*(width(z)+rand(r,.08,3.7));foliage(s,c,['fern','cattails','reeds','groundcover','tall'][i%5],x,0,z,1,rand(r,.55,1.75),0xc0cdb6);}
  for(let i=0;i<45;i++){const z=rand(r,-5,55),x=center(z)+(i%2?1:-1)*(width(z)+rand(r,-.24,.55));rock(s,r,x,-.02,z,rand(r,.26,1.05));}
  for(const [x,z,h,k] of [[-6,1,12,'wide'],[6,4,15,'banyan'],[-7,12,12,'slim'],[9,23,15,'round']])assetCard(s,c,k,x,0,z,h,0x9faf9e);
  // Old growth overhang uses actual painted branch/foliage, on grounded trunks.
  for(const [x,z,y] of [[-4,6,5.4],[6,13,6.2],[-6,20,7]]){
    const end=V(x*.26,y-.5,z+1.6),start=V(x,y,z);
    rod(s,start,end,.17,textured('soil',0x576951,2,1),.07);
    const leaves=assetCard(s,c,'branch',end.x,y-.8,z+1.5,1.6,0x9daf8b);leaves.rotation.z=.24*Math.sign(x);
  }
}
function painted(key,tint=0xc4c4bd,extra={}){return new T.MeshBasicMaterial({map:textures[key],color:tint,fog:true,...extra});}
function block(s,r,x,z,w,d,h,side=0,far=false){
  const shade=far?0x8a999b: [0xb0b5b1,0xa2adac,0xb7b8b0,0x9eaaae][Math.floor(r()*4)];
  const wall=textured('cityWeather',shade,Math.max(1,w/4),Math.max(1,h/4));
  const edge=textured('cityWeather',0x79867e,2,1),dark=standard(0x18272b),rust=textured('rustSteel',0xb3a69a,2,1);
  const glass=painted('panes',0x91a4a8),lit=basic(0x9d7847),moss=standard(0x3a5340);
  const stories=Math.max(2,Math.round(h/2.65)),step=h/stories;
  if(far){box(s,x,h*.5,z,w,h,d,wall);box(s,x+.2*w,h+.5,z,w*.44,1,d*.6,edge);return;}
  // Concrete core with actual dark recessed bays set back behind projecting piers.
  box(s,x,h*.5,z,w-.55,h,d-.55,dark);
  box(s,x,.25,z,w,.50,d,wall);box(s,x,h+.12,z,w+.30,.24,d+.30,edge);
  const balconySide=x>0?-1:1;
  for(let f=0;f<stories;f++){
    const y=f*step;
    box(s,x,y+.34,z,w,.68,d,wall);
    for(const face of [-1,1]){
      const xx=x+face*w/2,cols=Math.max(2,Math.round(d/2.1));
      for(let k=0;k<=cols;k++)box(s,xx,y+step*.5,z-d/2+k*d/cols,.46,step,.54,wall);
      for(let k=0;k<cols;k++){
        const zz=z-d/2+(k+.5)*d/cols,ww=d/cols*.72;
        if(r()>.30){
          box(s,xx-face*.19,y+step*.62,zz,.08,step*.55,ww,r()<.018&&f>0?lit:glass);
          box(s,xx-face*.12,y+step*.62,zz,.09,step*.58,.045,rust);
          if(r()<.4)box(s,xx-face*.11,y+step*.53,zz+ww*.21,.10,step*.24,ww*.30,dark);
        }
        if(face===balconySide&&f>0&&r()<.20){box(s,xx+face*.21,y+.92,zz,.42,.43,.63,rust);for(let n=0;n<4;n++)box(s,xx+face*.44,y+.80+n*.07,zz,.025,.027,.48,dark);}
      }
      if(face===balconySide&&f>0&&f%2===1&&r()<.65){
        const len=d*rand(r,.48,.84);box(s,xx+face*.41,y+.63,z,.92,.18,len,edge);
        rod(s,V(xx+face*.78,y+1.43,z-len*.5),V(xx+face*.78,y+1.43,z+len*.5),.033,rust);
        for(let k=0;k<7;k++)if(r()>.15)rod(s,V(xx+face*.78,y+.65,z-len*.5+k*len/6),V(xx+face*.78,y+1.43,z-len*.5+k*len/6),.023,rust);
        for(let k=0;k<3;k++){const zz=z+rand(r,-len*.45,len*.45);box(s,xx+face*.45,y+.71,zz,.42,.065,rand(r,.25,.75),moss);}
      }
      if(face===balconySide&&f===0&&r()<.85){
        // Broken awnings and door-size dark retail bays at the pavement.
        for(let k=0;k<2;k++){
          const zz=z+(k-.5)*d*.43,aw=box(s,xx+face*.60,y+step*.84,zz,1.35,.095,d*.32,rust);aw.rotation.z=face*rand(r,-.26,.18);
          if(k===0)box(s,xx-face*.12,y+.74,zz,.09,1.44,1.18,dark);
        }
      }
      const zz=z+face*d/2,n=Math.max(2,Math.round(w/2.1));
      for(let k=0;k<=n;k++)box(s,x-w/2+k*w/n,y+step*.5,zz,.48,step,.43,wall);
      for(let k=0;k<n;k++)if(r()>.35)box(s,x-w/2+(k+.5)*w/n,y+step*.60,zz-face*.19,w/n*.69,step*.52,.08,glass);
    }
  }
  if(r()<.75){box(s,x+.15*w,h+.7,z-.15*d,w*.42,1.3,d*.37,wall);rod(s,V(x,h+.25,z),V(x,h+rand(r,1.8,3.1),z),.045,rust);}
  // Creeping moss drapes over the street-facing base and isolated ledges.
  const face=x>0?-1:1;
  for(let k=0;k<5;k++){
    const zz=z+rand(r,-d*.45,d*.45),yy=k<3?.18:rand(r,1,h*.65);
    const o=mesh(s,new T.PlaneGeometry(rand(r,.45,1.2),rand(r,.55,1.8)),basic(0x85966e,{map:textures.groundcover,alphaTest:.38,side:T.DoubleSide}),x+face*(w*.5+.25),yy+.4,zz);o.rotation.y=Math.PI/2;
  }
}
function city(s,c,r,water){
  plane(s,0,-.08,42,140,180,textured('asphalt',0x84989e,30,44));
  plane(s,0,0,35,11,130,textured('asphalt',0xa5b6bc,7,42,{shininess:45,specular:0x788e97}));
  for(const side of [-1,1]){
    box(s,side*6.35,.15,34,1.7,.30,122,textured('pave',0x9ba9a6,1,29));
    for(let i=0;i<7;i++){const z=2+i*13+rand(r,-1.1,1.1),w=rand(r,8,12),d=rand(r,9,12.2),x=side*(7.3+w*.5+rand(r,0,1.3));block(s,r,x,z,w,d,i===0?(side===1?18:11):rand(r,8,23),side);}
    for(let i=0;i<7;i++)block(s,r,side*rand(r,23,35),8+i*14,rand(r,9,16),12,rand(r,13,26),0,true);
  }
  for(let i=0;i<11;i++)block(s,r,rand(r,-34,34),rand(r,95,135),rand(r,8,17),rand(r,8,14),rand(r,14,27),0,true);
  const flood=new T.Shape();[[-2.8,-13],[2.6,-14],[3.5,-5],[3.1,4],[4.0,17],[3.2,37],[2.7,68],[-2.9,71],[-4.1,40],[-3.3,18],[-4.4,3],[-3.6,-5]].forEach(([x,z],i)=>i?flood.lineTo(x,-z):flood.moveTo(x,-z));flood.closePath();water.add(flood,0x344950,.88);
  water.puddle(-4.3,-8,1.6,4,r);water.puddle(4.4,11,1.9,8,r);
  for(const [x,z] of [[-5.8,3],[5.8,16],[-5.8,30],[5.8,45]])postlamp(s,x,z,Math.sign(-x),z===3||z===16);
  // Worn intersection paint echoes the actual city avenue, partially lost to puddles.
  const stripe=standard(0x657276,{shininess:6});
  for(const z of [6,38])for(let i=-4;i<=4;i++)if(i!==1||z===38)box(s,i*.79,.012,z,.32,.018,1.45,stripe);
  for(let z=-11;z<70;z+=7)box(s,0,.013,z,.085,.018,2.15,stripe);
  const wire=standard(0x293738);
  for(const z of [7,27,49])for(let j=0;j<3;j++){
    const points=[];for(let k=0;k<=12;k++){const x=-7.1+k*14.2/12;points.push(V(x,7.6+j*.23-1.25*Math.sin(Math.PI*k/12),z+j*.4));}
    mesh(s,new T.TubeGeometry(new T.CatmullRomCurve3(points),24,.023,5,false),wire);
  }
  for(let i=0;i<65;i++){const x=(i%2?1:-1)*rand(r,5.1,7.3),z=rand(r,-12,65);assetCard(s,c,['reeds','rock','groundcover','fern'][i%4],x,.08,z,rand(r,.20,.85),0xa7b6af,r()>.5);}
  for(let i=0;i<19;i++){const x=(i%2?1:-1)*rand(r,5.2,6.7),z=rand(r,-8,52);for(let k=0;k<4;k++){const o=box(s,x+rand(r,-.4,.4),rand(r,.14,.3),z+rand(r,-.5,.5),rand(r,.2,.65),rand(r,.12,.35),rand(r,.2,.65),textured('cityWeather',0x9aa39a));o.rotation.y=rand(r,0,Math.PI);o.rotation.z=rand(r,-.3,.3);}}
}
function relay(s,c,r){
  // A 14 x 14 cutaway room in gameplay; this perspective frames its equipment
  // corner, with z mirrored for the forward-looking camera. Actual ROOMS[1]
  // arrangement: back racks, transmitter and stairs, left batteries/tool shelf,
  // central workbench and floor cables. No generic corridor.
  const wall=textured('concrete',0xb9c4c3,3,2),floor=textured('floorFace',0xb7c2c0,3,3,{shininess:8}),steel=textured('rustSteel',0xb8bbb6),dark=standard(0x27343a),wood=standard(0x594633);
  plane(s,0,0,0,14,14,floor);
  box(s,7,2.10,0,.35,4.2,14,wall);box(s,-7,2.10,0,.35,4.2,14,wall);
  box(s,0,2.1,7,14,4.2,.35,wall);box(s,0,4.3,0,14,.35,14,wall);
  const window=painted('windowFace',0xa1bed0),windowFrame=standard(0x3e474a);
  box(s,-.1,2.75,6.78,2.7,1.05,.12,windowFrame);box(s,-.1,2.75,6.67,2.46,.84,.035,window);
  box(s,-.1,2.61,6.63,2.6,.11,.11,wood);box(s,-.1,2.40,6.62,2.6,.15,.13,wood);
  const cool=new T.PointLight(0x9bc1e3,1.2,10,2);cool.position.set(0,3.04,6.15);s.add(cool);
  const rackSide=painted('rackSide',0x9daaad),rackTop=painted('rackTop',0xabb4b2);
  function cabinet(x,z,w,h,d,face,side='rackSide',top='rackTop'){
    const f=painted(face,0xd2d6d0),m=painted(side,0xa4b0af),t=painted(top,0xb6bcb5);
    box(s,x,h/2,z,w,h,d,[m,m,t,m,m,f]);
    for(const dx of [-1,1])box(s,x+dx*w*.46,h/2,z-d*.5-.022,.065,h,.065,steel);
    box(s,x,h+.028,z,w+.045,.056,d+.045,steel);
  }
  cabinet(4.7,5.12,1.72,3.25,1.28,'openFace','openSide');
  cabinet(2.55,5.28,1.42,3.10,1.23,'rackFace');
  cabinet(.48,5.36,1.6,2.25,1.3,'txFace','txSide','txTop');
  // Low intensity real practicals: do not wash away the painted LEDs.
  for(const [x,y,z,col] of [[4.7,2.4,4.43,0x73af7b],[2.55,2.6,4.59,0x84b896],[.48,1.65,4.66,0x64b9cf]]){const p=new T.PointLight(col,.44,3.2,2);p.position.set(x,y,z);s.add(p);}
  // left side of the room: battery rack + toolbox shelf, rotated to face the bench.
  const g=new T.Group();g.position.set(5.85,0,1.8);g.rotation.y=-Math.PI/2;s.add(g);
  box(g,0,1.12,0,2.0,2.24,1.05,[painted('batterySide'),painted('batterySide'),steel,steel,steel,painted('batteryFace')]);
  const shelf=new T.Group();shelf.position.set(5.9,0,-.9);shelf.rotation.y=-Math.PI/2;s.add(shelf);
  box(shelf,0,1.38,0,1.45,2.76,.78,[painted('shelfSide'),painted('shelfSide'),steel,steel,steel,painted('shelfFace')]);
  // A real wooden workbench with the painted kit's tool-covered horizontal
  // surface and upright pegboard. Solid legs leave the cable runs visible.
  const bx=-1.85,bz=.15,bw=3.95,bd=1.55;
  box(s,bx,1.13,bz,bw,.15,bd,[wood,wood,painted('benchTop',0xc9c0aa),wood,wood,painted('benchFront',0xc3b8a5)]);
  for(const x of [bx-bw*.44,bx+bw*.44])for(const z of [bz-bd*.39,bz+bd*.39])box(s,x,.54,z,.18,1.08,.18,wood);
  box(s,bx+.90,.79,bz-.12,1.4,.40,.92,wood);box(s,bx+.9,.79,bz-.60,1.38,.38,.07,painted('benchFront'));
  box(s,bx,1.48,bz+bd*.45,bw*.85,.59,.08,[wood,wood,wood,wood,wood,painted('pegboard',0xc1b9ac)]);
  // Small pieces of clutter add physical height over the original painted tools.
  const caseMat=textured('rustSteel',0xbfc4c0);
  box(s,bx-.48,1.35,bz+.12,.68,.30,.48,caseMat);box(s,bx-.48,1.51,bz+.10,.51,.025,.34,dark);
  for(let k=0;k<5;k++){box(s,bx-.68+k*.10,1.53,bz+.08,.055,.018,.12,basic(k===1?0x8aaa61:0x5f7064));}
  for(let k=0;k<4;k++){const o=box(s,bx+1.35+k*.018,1.22+k*.023,bz-.13,.46,.027,.34,standard(k%2?0xb0a995:0x7f8074));o.rotation.y=(k-2)*.09;}
  rod(s,V(bx+1.7,1.23,bz+.43),V(bx+1.62,1.78,bz+.43),.035,steel);rod(s,V(bx+1.62,1.78,bz+.43),V(bx+1.12,2.04,bz+.23),.036,steel);
  const shade=mesh(s,new T.ConeGeometry(.21,.27,16,1,true),steel,bx+1.12,1.99,bz+.23);shade.rotation.z=Math.PI;
  lamp(s,bx+1.12,1.86,bz+.23,0xe6b67a,.58,2.0,5);
  // Lower stairs remain a background cue, not the subject.
  for(let i=0;i<9;i++)box(s,-5.2,.14+i*.19,4.65+i*.19,1.65,.28+i*.38,.32,wall);
  rod(s,V(-4.25,.9,4.4),V(-4.25,2.65,6.4),.045,steel);
  // Cables snake from the rear racks across the tile joints under the bench.
  for(let k=0;k<7;k++){
    const x=1.6+k*.16,pts=[V(x,.045,4.5),V(x+rand(r,-.5,.5),.05,3.6),V(.55+k*.10,.045,2.6),V(1.1+k*.1,.05,1.45),V(.8+k*.13,.04,.32),V(.9+k*.12,.045,-1.1)];
    mesh(s,new T.TubeGeometry(new T.CatmullRomCurve3(pts),36,.025+(k%3)*.008,6,false),standard(k===3?0x614034:0x1a2327));
  }
  const fill=new T.PointLight(0x9eb8c9,1.15,12,2);fill.position.set(-2,3.2,-1.5);s.add(fill);
  const ceiling=basic(0x857c63);box(s,0,4.04,1.2,1.2,.075,.18,ceiling);const warm=new T.PointLight(0xd0ab7c,.91,10,2);warm.position.set(0,3.75,1.2);s.add(warm);
}
async function sighting(s,c,r,water,tod){
  // Instantiate the actual Map 3 geometry and its authored valley fog,
  // weather, mountain ranges, forests, skyline and tower light.
  const wx={name:'cloudy',cloud:.62,rain:0,wet:.7,mist:1.65,black:0,flash:0,fogW:.55,fogM:1.35,sun:.45,wind:1.1,amb:[.88,.94,1.04],hemi:.88,shaft:.35,wdx:1,wdz:0};
  const clock=createDayNight({T,search:''});clock.setDay(5);clock.setHour(17.4);clock.update(0,wx);
  bindGameSky(clock);updateEnv(0,24,{tod:clock,wx,map:3,quality:{qWeather:1}});
  const mask=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat);mask.needsUpdate=true;
  groundUniforms.uRoofMask.value=mask;groundUniforms.uSiteBounds.value.set([1900,1900,.005,.005]);
  groundUniforms.uWaterState.value.set([.65,.23,.6,.3]);groundUniforms.uTerrainSun.value.set([ENV.sun.dir.x,ENV.sun.dir.z,ENV.sun.dir.y,.55]);
  const cliff=await buildCliff({T,sc:s,IM:{}});cliff.setVisible(true);
  // Keep authored distant city placement, but replace its isometric cards
  // with solid silhouette volumes. Reuse the actual valley haze material.
  const group=s.children.find(o=>o.isGroup&&o.position.x===2000&&o.position.z===2000);
  if(!group)throw Error('Overlook group not found');
  const town=group.children.filter(o=>{const v=o.material?.uniforms?.tint?.value;return v&&Math.abs(v.r-.50)<.001&&Math.abs(v.g-.52)<.001&&Math.abs(v.b-.70)<.001;});
  if(!town.length)throw Error('Expected Overlook city card batches');
  const townTex=textures.darkTown;
  for(const o of town){
    const p=o.geometry.attributes.position,sh=o.geometry.attributes.shade;
    const mat=new T.ShaderMaterial({vertexShader:o.material.vertexShader,fragmentShader:o.material.fragmentShader.replace('gl_FragColor=vec4(haze(c,d,w),1.);','vec3 hc=haze(c,d,w);gl_FragColor=vec4(mix(c,hc,.35),1.);'),side:T.DoubleSide,uniforms:{...o.material.uniforms,map:{value:townTex},tint:{value:new T.Color().setRGB(.68,.77,.80)},lift:{value:0},rim:{value:0}}});
    for(let i=0;i<p.count;i+=4){
      const w=p.getX(i+1)-p.getX(i),h=p.getY(i+2)-p.getY(i),x=(p.getX(i)+p.getX(i+1))/2,z=p.getZ(i),y=p.getY(i)+h/2;
      const hh=h*.84+rand(r,0,h*.08),ww=w*.72;
      function volume(width,height,depth,xx,yy,zz,shadeK){const geo=new T.BoxGeometry(width,height,depth);const shade=new Float32Array(geo.attributes.position.count).fill(sh.getX(i)*shadeK);geo.setAttribute('shade',new T.BufferAttribute(shade,1));mesh(group,geo,mat,xx,yy,zz);}
      volume(ww,hh,w*.62,x,y-h*.05,z,.70);
      if(r()<.47)volume(ww*.46,hh*.12,w*.33,x+ww*.12,y-h*.05+hh*.54,z,.63);
      if(r()<.14)volume(.24,hh*.16,.24,x,y-h*.05+hh*.61,z,.46);
    }o.visible=false;
  }
  cliff.update(24,c.position,s.fog.color,wx,clock);
  for(const o of group.children){
    if(o.isPoints&&o.material?.color){o.material.opacity*=.58;o.material.size*=.80;}
    // The authored rope anchor (not the new guardrail) stands right beside the eye.
    // Reuse the same dark weathered steel surface in this tool-only composition.
    if(o.isMesh&&o.geometry?.type==='BoxGeometry'&&Math.abs(o.position.x-5.2)<.02&&o.position.z>-.8&&o.position.z<2&&o.position.y>.4&&o.position.y<1.2){
      o.material=painted('rustSteel',o.position.y>.8?0x9da09a:0x717d7b);
    }
    if(o.isSprite&&Math.abs(o.position.x+3)<.01&&Math.abs(o.position.z+239)<.01){o.material.opacity=.44;o.scale.set(3.4,3.4,1);}
  }
  // Add the requested rusted rail at the actual ledge lip. Keep its
  // center low enough that the valley remains the subject.
  const rust=painted('rustSteel',0x9da39e),steel=painted('rustSteel',0x899b9e);
  for(const x of [1998,2001,2004,2007,2010]){rod(s,V(x,0,2000.65),V(x,1.02,2000.65),.05,steel);box(s,x,.08,2000.65,.22,.16,.26,rust);}
  box(s,2004,1.03,2000.65,12,.16,.13,rust);box(s,2004,.52,2000.65,12,.10,.085,steel);
  for(const x of [1998,2001,2004,2007,2010]){box(s,x,1.02,2000.65,.14,.19,.17,steel);for(const yy of [.52,1.04])mesh(s,new T.SphereGeometry(.025,6,4),steel,x,yy,2000.73);}
  for(let i=0;i<32;i++){const x=2004+(i%2?1:-1)*rand(r,1.8,6),z=rand(r,2000.8,2004.1);assetCard(s,c,i%3?'tall':'fern',x,0,z,rand(r,.44,1.1),0xa4b6a7);}
}
const setups={station,silvan,city,relay,sighting};
function post(s,camera,target,cfg,tod){
  const empty=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat);empty.needsUpdate=true;
  const inv=new T.Matrix4().multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
  const sun=V(...tod.sunDir);const sunP=camera.position.clone().addScaledVector(sun,200).project(camera);
  const uv={t:{value:target.texture},px:{value:new T.Vector2(1/(W*S),1/(H*S))},uDay:{value:tod.daylight},uTwil:{value:tod.twilight},
    uPer:{value:1},uCldCov:{value:cfg.cloud},uGndY:{value:0},uCP:{value:camera.position},uIV:{value:inv},
    g0:{value:new T.Vector2()},gx:{value:new T.Vector2()},gy:{value:new T.Vector2()},
    uCldOff:{value:new T.Vector2(.11,.08)},uCldKey:{value:new T.Vector2(sun.x,sun.z).multiplyScalar(18/Math.max(.12,sun.y))},
    uCldOct:{value:3},uHighSun:{value:0},uBeam:{value:new T.Vector4(sunP.x*.5+.5,sunP.y*.5+.5,cfg===CFG.silvan?.36:0,tod.twilight)},
    uAir:{value:new T.Vector4(cfg.indoor?1:cfg===CFG.sighting?3:2,Math.max(0,(cfg.mist-1)/.95),cfg.rain,.55)},
    uRoofMask:{value:empty},uSiteBounds:{value:new T.Vector4(-100,-100,.005,.005)},
    uWaterState:{value:new T.Vector4(.65,.12,.5,.34)},uTerrainSun:{value:new T.Vector4(sun.x,sun.z,sun.y,.4)},
    uReceiverDepth:{value:target.depthTexture||empty},uHasDepth:{value:!!target.depthTexture},kt:{value:.45},kb:{value:.34}};
  const fragment='uniform sampler2D t;uniform vec2 px;uniform float uDay,uTwil,uPer,uCldCov,uGndY,kt,kb;uniform vec3 uCP;uniform vec2 g0,gx,gy,uCldOff,uCldKey;uniform mat4 uIV;varying vec2 u;\n'+CLOUD_SHADOW_GLSL+'\nvoid main(){vec2 uv=u;\n'+FOCUS_GLSL+
    '\nvec3 wg=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 d=vec2(cos(a),sin(a));vec3 sp=texture2D(t,uv+d*px*12.).rgb;wg+=max(sp-.35,0.)*(.1+.9*smoothstep(-.02,.1,sp.r-sp.b));}'+
    '\nif(uAir.x==2. && uHasDepth && texture2D(uReceiverDepth,u).r<1.){float lit=smoothstep(.16,.52,dot(c,vec3(.3,.59,.11)));float warm=smoothstep(.03,.18,c.r-c.b);c*=1.-.18*cloudTransmission(vec2(0.),lit,warm,u,1.);}\n'+
    'c+=l*.16+wg*.016;vec3 hi=max(c-.78,0.);c=min(c,.78)+hi/(1.+hi*1.2);\n'+ATMOSPHERE_GLSL+
    '\nfloat grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;c+=grain*.004;gl_FragColor=vec4(clamp(c,0.,1.),1.);}';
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
  const r=rng(cfg.seed),s=new T.Scene(),camera=new T.PerspectiveCamera(cfg.fov,W/H,.07,1200);
  camera.position.set(...cfg.eye);camera.lookAt(...cfg.look);camera.updateMatrixWorld(true);s.userData.camera=camera;
  const tod=sampleDayNight(cfg.hour,{day:5});
  const fog=new T.Color(tod.fogHex).lerp(new T.Color(cfg.indoor?0x202b30:0x77939f),cfg.indoor?.1:.62);
  s.background=fog;s.fog=new T.FogExp2(fog,tod.fogD*cfg.fog);
  if(!cfg.indoor&&cfg!==CFG.sighting){
    const u=createSkyUniforms(T);
    const clock={...tod,sunDir:V(...tod.sunDir),moonDir:V(...tod.moonDir)};
    syncSkyUniforms(u,clock,{cloud:cfg.cloud,mist:cfg.mist,rain:cfg.rain},24,fog);
    u.uWindSpeed.value=.2;u.uCloudOffset.value.set(.11,.08);
    const sky=createSky(T,u);sky.position.copy(camera.position);s.add(sky);
  }
  s.add(new T.HemisphereLight(cfg.indoor?0x91a6b2:tod.skyHex,cfg.indoor?0x34434a:tod.gndHex,cfg.indoor?.66:tod.hemiI*(cfg===CFG.city?2.18:1.22)));
  if(!cfg.indoor){
    const key=new T.DirectionalLight(tod.sunHex,tod.sunI*(1-cfg.cloud*.57));key.position.copy(V(...tod.lightDir).multiplyScalar(60));s.add(key);const fill=new T.DirectionalLight(0xa4c4db,cfg===CFG.city?.87:.28);fill.position.set(-9,12,-18);s.add(fill);
  }
  const water=waterSystem(s,camera);await setups[name](s,camera,r,water,tod);atmosphere(s,camera,cfg,r,tod);
  s.updateMatrixWorld(true);water.render();
  const target=new T.WebGLRenderTarget(W*S,H*S,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true});
  if(renderer.capabilities.isWebGL2){target.depthTexture=new T.DepthTexture(W*S,H*S,T.UnsignedIntType);}
  renderer.setRenderTarget(target);renderer.render(s,camera);post(s,camera,target,cfg,tod);
  const ctx=output.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(renderer.domElement,0,0,W,H);
  const frame=ctx.getImageData(0,0,W,H);const base=new Uint8ClampedArray(frame.data);applyPolaroidFilter(frame.data,W,H,cfg.seed);
  // Retain the production film character, but blend only 23% of its heavy vignette/grain.
  for(let k=0;k<base.length;k+=4){const gain=cfg===CFG.city?1.13:cfg===CFG.relay?1.07:1;frame.data[k]=(base[k]*.77+frame.data[k]*.23)*gain;frame.data[k+1]=(base[k+1]*.77+frame.data[k+1]*.23)*gain;frame.data[k+2]=(base[k+2]*.77+frame.data[k+2]*.23)*gain;}
  ctx.putImageData(frame,0,0);const pixels=frame.data;let lo=255,hi=0;for(let i=0;i<pixels.length;i+=4){const v=(pixels[i]+pixels[i+1]+pixels[i+2])/3;lo=Math.min(lo,v);hi=Math.max(hi,v);}
  if(hi-lo<20)throw Error('Blank or low-contrast capture: '+name);
  const png=output.toDataURL('image/png');dispose(s);target.dispose();water.target.dispose();return png;
};
