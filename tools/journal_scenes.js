// Dedicated eye-height vignettes, not screenshots of the isometric world.
// Shares the game's sky, day/night palette, cloud field, mist/shaft art and
// post-process snippets. Uses real game tiles and foliage textures; buildings,
// mast and racks are volumetric geometry. No production runtime or HUD imports.
import { createSky, createSkyUniforms, syncSkyUniforms } from '../src/station/city_sea.js';
import { sampleDayNight } from '../src/station/day_night.js';
import { CLOUD_SHADOW_GLSL, FOCUS_GLSL, ATMOSPHERE_GLSL } from '../src/env/light.js';
import { createAtmosFx } from '../src/station/atmos_fx.js';
import { cfFbm } from '../src/env/cloud_field.js';
const T=window.THREE, W=432,H=270,S=2;
if(!T||T.REVISION!=='128')throw Error('Expected vendored Three.js r128');
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(W*S,H*S);
renderer.setClearColor(0x101821);document.body.appendChild(renderer.domElement);
const output=document.createElement('canvas');output.width=W;output.height=H;
const loader=new T.TextureLoader();
const textures={};
const ASSETS={asphalt:'tile_asphalt0.jpg',grass:'tile_grass0.jpg',soil:'tile_soil0.jpg',pave:'tile_pave0.jpg',
  fern:'fol_fern_clump.png',reeds:'fol_marsh_reeds.png',bush:'fol_dense_bush.png',groundcover:'fol_creeping_groundcover.png',rock:'rok_08.png'};
async function loadAssets(){
  await Promise.all(Object.entries(ASSETS).map(async ([k,p])=>{
    const t=await loader.loadAsync('../assets/game/'+p);
    t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    textures[k]=t;
  }));
}
const ready=loadAssets();
function rng(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const V=(x,y,z)=>new T.Vector3(x,y,z);
const rand=(r,a,b)=>a+(b-a)*r();
const CFG={
 station:{seed:197,hour:18.12,cloud:.89,mist:1.85,rain:.14,fog:1.6,eye:[0,1.68,-24],look:[.5,7,14],fov:52},
 silvan:{seed:392,hour:15.8,cloud:.50,mist:1.65,rain:0,fog:1.55,eye:[-1.25,1.68,-8],look:[.1,2.5,17],fov:60},
 city:{seed:528,hour:17.85,cloud:.96,mist:1.87,rain:.15,fog:1.75,eye:[.6,1.68,-17],look:[-.5,3.8,22],fov:58},
 relay:{seed:649,hour:19.2,cloud:.95,mist:1,rain:0,fog:.55,eye:[.15,1.68,-7.2],look:[.15,1.9,5],fov:63,indoor:true},
 sighting:{seed:720,hour:18.10,cloud:.88,mist:1.85,rain:0,fog:.51,eye:[-1,37.68,-.85],look:[2,13,105],fov:54}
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
function rock(s,r,x,y,z,size){
  const o=mesh(s,new T.DodecahedronGeometry(size,0),textured('soil',0x677166,1,1),x,y+size*.30,z);
  o.scale.set(rand(r,.8,1.8),rand(r,.45,.85),rand(r,.7,1.4));o.rotation.set(rand(r,0,1),rand(r,0,6),rand(r,0,.5));return o;
}
function foliage(s,camera,key,x,y,z,w,h,tint=0xaab2a0){
  const m=new T.MeshLambertMaterial({map:textures[key],color:tint,alphaTest:.4,side:T.DoubleSide});
  const o=mesh(s,new T.PlaneGeometry(w,h),m,x,y+h*.5,z);
  o.rotation.y=Math.atan2(camera.position.x-x,camera.position.z-z);return o;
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
function hut(s,x,z,w,d,h,wall,roof){
  box(s,x,h/2,z,w,h,d,wall);box(s,x,h+.12,z,w+.5,.24,d+.5,roof);
  const trim=standard(0x333c3e),dark=standard(0x182229);
  box(s,x,h*.36,z-d/2-.025,w*.19,h*.72,.05,dark);
  for(const k of [-1,1]){box(s,x+k*w*.28,h*.66,z-d/2-.04,w*.19,h*.25,.08,trim);box(s,x+k*w*.28,h*.66,z-d/2-.09,w*.15,h*.19,.04,dark);}
}
function pine(s,r,x,z,h,baseY=0){
  const bark=textured('soil',0x716b60,1,5),needles=[0x30483c,0x3b5745,0x45604c,0x536b50].map(c=>standard(c));
  const drift=rand(r,-.25,.25);
  rod(s,V(x,baseY,z),V(x+drift,baseY+h,z),h*.025,bark,h*.008);
  for(let i=0;i<6;i++){
    const at=.43+i*.1,rad=h*(.16-i*.017)*rand(r,.8,1.12);
    const geo=new T.ConeGeometry(rad,h*.26,11,3);const pos=geo.attributes.position;for(let j=0;j<pos.count;j++){const xx=pos.getX(j),zz=pos.getZ(j),yy=pos.getY(j);const variation=1+.13*Math.sin(Math.atan2(zz,xx)*5+i*1.7+yy*.7);pos.setXYZ(j,xx*variation,yy+.11*Math.sin(Math.atan2(zz,xx)*7+i),zz*variation);}geo.computeVertexNormals();const o=mesh(s,geo,needles[i%4],x+drift*at,baseY+h*at,z);o.rotation.y=rand(r,0,Math.PI);
    if(i<3){const a=rand(r,0,6.28);rod(s,V(x,baseY+h*at,z),V(x+Math.cos(a)*rad*.95,baseY+h*at-.3,z+Math.sin(a)*rad*.95),h*.009,bark,.015);}
  }
}
function fence(s,x,z1,z2){
  const steel=standard(0x454e4d),wire=standard(0x58605b);
  for(let z=z1;z<=z2;z+=3.5){rod(s,V(x,0,z),V(x,2.05,z),.055,steel);rod(s,V(x,1.98,z),V(x+.18,2.28,z),.034,steel);}
  for(const y of [.25,1.9,2.22])rod(s,V(x,y,z1),V(x,y,z2),.018,wire);
  for(let z=z1;z<z2-.65;z+=.65){rod(s,V(x,.23,z),V(x,1.9,Math.min(z+.8,z2)),.012,wire);rod(s,V(x,1.9,z),V(x,.23,Math.min(z+.8,z2)),.012,wire);}
}
function station(s,c,r,water){
  const asphalt=textured('asphalt',0xa1a7a3,7,27,{shininess:38,specular:0x53666d});
  plane(s,0,-.07,28,130,170,textured('grass',0x627561,29,39));
  plane(s,0,0,22,9,110,asphalt);
  const curb=textured('pave',0x87908d,1,4),stripe=standard(0x8d8a70);
  for(const x of [-4.7,4.7])box(s,x,.12,17,.35,.24,70,curb);
  for(let z=-13;z<31;z+=6)box(s,0,.012,z,.085,.012,2.4,stripe);
  water.puddle(-1.7,-9,2.8,11,r);water.puddle(2.1,4,3.1,8,r);water.puddle(-.4,22,3.2,7,r);
  const wall=textured('pave',0x777f7b,2,2),roof=standard(0x353f40);
  hut(s,-10,15,8,11,4.4,wall,roof);hut(s,10.3,20,8,12,3.6,wall,roof);
  hut(s,-13,37,12,13,5.3,wall,roof);fence(s,-6,-12,9);fence(s,6,-11,13);
  lamp(s,-6,3.1,13,0xc7a56e,1.4,.75,8);
  const mx=1.3,mz=15,height=22,metal=standard(0x525b5a),paint=standard(0x75514b),base=standard(0x606765);
  box(s,mx,.32,mz,4,.64,4,base);
  const corners=(y)=>{const half=1.5-1.14*y/height;return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>V(mx+x*half,y,mz+z*half));};
  for(let i=0;i<9;i++){
    const a=corners(.64+i*(height-.64)/9),b=corners(.64+(i+1)*(height-.64)/9);
    for(let j=0;j<4;j++){const k=(j+1)%4;rod(s,a[j],b[j],.07,i%3===2?paint:metal);rod(s,a[j],a[k],.044,metal);rod(s,a[j],b[k],.035,metal);rod(s,a[k],b[j],.035,metal);}
  }
  rod(s,V(mx,height,mz),V(mx,height+2.2,mz),.09,metal);
  for(const y of [height-3,height-1])for(let j=0;j<3;j++){const a=j*2.094;rod(s,V(mx,y,mz),V(mx+Math.cos(a)*2.1,y,mz+Math.sin(a)*2.1),.04,metal);}
  lamp(s,mx,height+.3,mz,0xff3e2f,2.3,.6,9);
  for(let i=0;i<30;i++){const z=rand(r,-13,50),x=(i%2?1:-1)*rand(r,8,29);pine(s,r,x,z,rand(r,7,15));}
  for(let i=0;i<30;i++){const x=(i%2?1:-1)*rand(r,5.1,8),z=rand(r,-18,28);foliage(s,c,i%3?'reeds':'bush',x,0,z,rand(r,.6,1.7),rand(r,.45,1.4));}
}
function silvan(s,c,r,water){
  plane(s,0,-.05,28,100,160,textured('grass',0x819478,25,35));
  const center=z=>Math.sin(z*.075)*2.6;
  const left=[],right=[];
  for(let z=-15;z<93;z+=2.5){const x=center(z),width=2.05+.45*Math.sin(z*.15);left.push([x-width,z]);right.push([x+width,z]);}
  const shape=new T.Shape();left.concat(right.reverse()).forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();water.add(shape,0x344d48,.72);
  for(let i=0;i<85;i++){const z=rand(r,-6,65),x=center(z)+(i%2?1:-1)*rand(r,2.3,16);if(i<55)pine(s,r,x,z,rand(r,9,20));else rock(s,r,x,0,z,rand(r,.35,1.2));}
  for(let i=0;i<66;i++){const z=rand(r,-5,57),x=center(z)+(i%2?1:-1)*rand(r,2.1,7.2);foliage(s,c,['fern','reeds','groundcover','bush'][i%4],x,0,z,rand(r,.75,2),rand(r,.35,1.15),0x9eaf90);}
  for(let i=0;i<20;i++){const z=rand(r,0,45);rock(s,r,center(z)+rand(r,-1.85,1.85),-.12,z,rand(r,.22,.58));}
  rod(s,V(-5,.5,8),V(-1,.8,11),.32,standard(0x3f4940),.21);
  // Near trunks make the camera's human scale evident.
  pine(s,r,-5,1.5,16);pine(s,r,3.6,2.8,18);pine(s,r,-4.7,10,15);
}
function block(s,r,x,z,w,d,h,side=0,far=false){
  const palette=[0x596369,0x667174,0x4c5a61,0x707a79];
  const m=textured('pave',palette[Math.floor(r()*palette.length)],2,3),edge=standard(0x414d51),dark=standard(0x18252d);
  box(s,x,h*.5,z,w,h,d,m);
  box(s,x,h+.10,z,w+.32,.2,d+.32,edge);
  const n=Math.max(1,Math.floor(h/2.5)),columns=Math.max(2,Math.floor(d/2.0));
  for(let j=0;j<n;j++){
    const y=1.35+j*2.5;
    if(y>=h-.7)continue;
    if(far){if(r()<.52)continue;box(s,x,y,z-d*.5-.05,w*.77,.17,.08,dark);}
    else{
      const xx=x-side*(w/2+.045);
      box(s,xx,y+.8,z,.11,.13,d+.08,edge);
      for(let k=0;k<columns;k++){const zz=z-d*.5+(k+.5)*d/columns;if(r()<.18)continue;
        box(s,xx,y,zz,.09,1.05,1.03,dark);if(r()<.20)box(s,xx-side*.055,y-.15,zz,.035,.72,.045,edge);
      }
    }
  }
  if(!far){box(s,x-side*(w/2+.35),.19,z,.75,.38,d,edge);if(r()<.6)box(s,x-side*(w/2+.3),h*.63,z,.7,.18,d*.7,edge);}
}
function city(s,c,r,water){
  plane(s,0,-.08,38,100,160,textured('asphalt',0x717c7f,26,38));
  plane(s,0,0,30,10,120,textured('asphalt',0x8c9695,6,40,{shininess:45,specular:0x70828a}));
  for(const side of [-1,1]){
    box(s,side*6,.11,28,2,.22,100,textured('pave',0x697675,1,22));
    for(let i=0;i<7;i++){const z=7+i*12+rand(r,-1.2,1.2),w=rand(r,7,11),d=rand(r,8.5,11.7),x=side*(7+w*.5+rand(r,0,.75));block(s,r,x,z,w,d,rand(r,10,26),side);}
  }
  const flood=new T.Shape();[[-3,-9],[3,-8],[4,5],[3.7,33],[2,65],[-2.7,68],[-4.4,35],[-3.8,12]].forEach(([x,z],i)=>i?flood.lineTo(x,-z):flood.moveTo(x,-z));flood.closePath();water.add(flood,0x3d4f58,.82);
  const metal=standard(0x4e5556);
  for(const [x,z] of [[-5,3],[5,19],[-5,32],[5,48]]){rod(s,V(x,0,z),V(x,5,z),.08,metal);rod(s,V(x,5,z),V(x*.74,5,z),.05,metal);box(s,x*.74,4.98,z,.55,.13,.2,metal);}
  for(let i=0;i<28;i++){const x=(i%2?1:-1)*rand(r,4.1,7.3),z=rand(r,-9,55);rock(s,r,x,.04,z,rand(r,.2,.7));if(i%3===0)foliage(s,c,'reeds',x,0,z,.95,.8,0x899284);}
  // Distant mass closes the avenue; fog keeps the silhouette quiet.
  block(s,r,-3,105,17,11,20,0,true);block(s,r,10,112,13,11,27,0,true);
}
function relay(s,c,r){
  const wall=textured('pave',0x545e60,3,2),floor=textured('pave',0x646e6e,3,8,{shininess:15}),roof=standard(0x343d40);
  plane(s,0,0,0,9,22,floor);box(s,0,2.2,10.5,9,4.4,.35,wall);
  for(const x of [-4.5,4.5])box(s,x,2.2,0,.35,4.4,22,wall);
  box(s,0,4.4,0,9,.35,22,roof);
  const steel=standard(0x333d41),edge=standard(0x515e62),black=standard(0x141f23),panel=standard(0x2e3b40);
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const x=side*2.55,z=-5.6+i*2.45;
      box(s,x,1.45,z,1.45,2.9,1.8,steel);
      const face=x-side*.75;
      box(s,face,1.45,z,.08,2.70,1.6,black);
      for(const dz of [-.77,.77])box(s,face-side*.08,1.45,z+dz,.12,2.82,.08,edge);
      for(let j=0;j<9;j++){
        const y=.35+j*.27;box(s,face-side*.07,y,z,.1,.21,1.43,panel);
        for(let k=0;k<7;k++)box(s,face-side*.135,y,z-.53+k*.12,.024,.03,.075,black);
        box(s,face-side*.145,y,z+.55,.025,.038,.041,basic(r()>.19?0x66bc83:0xc99e50));
        if(r()>.55)box(s,face-side*.145,y,z+.43,.026,.036,.039,basic(0xe4af52));
      }
      if(i%2===0){const light=new T.PointLight(0x709e82,.26,3,2);light.position.set(face-side*.3,1.3,z);s.add(light);}
      box(s,x,3.01,z,1.53,.1,1.88,edge);
    }
    rod(s,V(side*2,3.83,-9),V(side*2,3.83,10),.08,edge);
    rod(s,V(side*2.3,3.72,-9),V(side*2.3,3.72,10),.055,steel);
  }
  const door=standard(0x3e4b50);box(s,0,1.23,10.24,1.65,2.46,.15,door);box(s,.57,1.18,10.13,.06,.16,.06,edge);
  for(const z of [-3.4,4.8]){box(s,0,4.17,z,1.45,.10,.28,edge);box(s,0,4.10,z,1.25,.055,.17,basic(0x91a79d));const l=new T.PointLight(0x99b9b6,.65,9,2);l.position.set(0,3.94,z);s.add(l);}
  lamp(s,0,2.6,10.1,0xd8a25a,.9,.55,5);
  for(let i=0;i<7;i++)rod(s,V(-1.8,3.6,-5+i*2),V(1.8,3.6,-5+i*2),.035,steel);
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
    for(let j=0;j<2;j++)if(r()<.57){const xx=x+rand(r,-w*.3,w*.3),y=rand(r,3,h-.6);box(s,xx,y,z-d*.5-.075,.45,.35,.12,basic(0xc6a26d,{fog:false}));lamp(s,xx,y,z-d*.5-.2,0xd3a264,rand(r,.55,1.05),0);}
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
  camera.position.set(...cfg.eye);camera.lookAt(...cfg.look);camera.updateMatrixWorld(true);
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
  if(renderer.capabilities.isWebGL2){target.depthTexture=new T.DepthTexture(W*S,H*S,T.UnsignedIntType);}
  renderer.setRenderTarget(target);renderer.render(s,camera);post(s,camera,target,cfg,tod);
  const ctx=output.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(renderer.domElement,0,0,W,H);
  const pixels=ctx.getImageData(0,0,W,H).data;let lo=255,hi=0;for(let i=0;i<pixels.length;i+=4){const v=(pixels[i]+pixels[i+1]+pixels[i+2])/3;lo=Math.min(lo,v);hi=Math.max(hi,v);}
  if(hi-lo<20)throw Error('Blank or low-contrast capture: '+name);
  const png=output.toDataURL('image/png');dispose(s);target.dispose();water.target.dispose();return png;
};
