import {garden,fishPlate,medusa,flier} from './marine.js';
import {swimmer} from './swimmer.js';
import {
 REEF_ID,REEF_ORIGIN,REEF_BOUNDS,REEF_SPAWN,REEF_SURFACE_Y,REEF_LINKS,REEF_SITES,REEF_REEFS,REEF_WRECK,
 reefFloor,reefObstacleAt,resolveReefSwim,reefPortal,createReefDive,reefRng,generateReefColonies,generateReefSchools,reefFishPose
} from './reef_layout.js';
export * from './reef_layout.js';
const O=REEF_ORIGIN,H=REEF_SURFACE_Y;
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const TAU=Math.PI*2;
const CAUSTICS=`
 float caustic(vec2 p,float t) {
   vec2 a=p*.82+vec2(t*.23,-t*.16);
   float u=sin(a.x*1.36+sin(a.y*1.62-t*.47)*1.7)+sin(a.y*1.45+cos(a.x+t*.31)*1.24);
   vec2 b=p*.61-vec2(t*.13,t*.21);
   float v=sin(b.x*1.7+b.y*.73+cos(b.y*1.34+t*.18)*1.8)+sin(b.y*1.57-b.x*.34);
   float fine=pow(max(0.,1.-abs(u)*1.9),3.8);
   float pools=.22+.78*smoothstep(-.35,.85,sin(p.x*.095+p.y*.085+t*.068)+.65*cos(p.y*.148-p.x*.041));
   return pools*clamp(.58*fine+.48*pow(max(0.,1.-abs(v)*2.25),4.),0.,1.);
 }
`;
const UNDERWATER=`
 uniform float uDay,uTime,uWeather,uOceanY;
 uniform vec2 uFocus;
 uniform vec3 uWaterColor;
 ${CAUSTICS}
 float depthLit(vec3 p){return exp(-max(0.,uOceanY-p.y)*.092);}
 float clarity(vec3 p){return exp(-(length(p.xz-uFocus)*(.027+.016*uWeather)+max(0.,uOceanY-p.y)*.021));}
 vec3 waterGrade(vec3 c,vec3 p){
   float d=depthLit(p),day=.25+.75*uDay;
   vec3 spectral=mix(vec3(.34,.71,.92),vec3(.89,1.,.91),d*uDay);
   c*=spectral*(.65+.45*day);
   c+=vec3(.018,.062,.072)*caustic(p.xz,uTime)*d*day;
   return mix(uWaterColor,c,clarity(p)*(.79+.21*d));
 }
`;
function defaultCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function makeTexture(T,source,{repeat=false}={}){
 const tex=new T.CanvasTexture(source);
 tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;
 if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.needsUpdate=true;return tex;
}
function seededSand(make){
 const c=make(384,384),ctx=c.getContext('2d'),data=ctx.createImageData(384,384),rng=reefRng(41);
 for(let y=0;y<384;y++)for(let x=0;x<384;x++){
  let fine=(rng()-.5)*22, broad=8*Math.sin(x*.026+y*.05)+10*Math.sin(x*.015-y*.037),ripple=4*Math.sin(y*.58+2.2*Math.sin(x*.026)+.048*x);
  const k=(y*384+x)*4,b=broad+fine+ripple;
  data.data.set([clamp(99+b,0,255),clamp(126+b,0,255),clamp(104+b*.86,0,255),255],k);
 }
 ctx.putImageData(data,0,0);return c;
}
function materialGround(T,U,map){
 return new T.ShaderMaterial({uniforms:{...U,uSand:{value:map}},vertexShader:`
  varying vec3 vP,vNormal;
  void main(){vP=position;vNormal=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
  uniform sampler2D uSand;varying vec3 vP,vNormal;
  ${UNDERWATER}
  void main(){
    vec2 p=floor(vP.xz*46.)/46.;
    vec3 c=texture2D(uSand,p*.17).rgb;
    float slope=.72+.28*dot(normalize(vNormal),normalize(vec3(-.54,1.,.45)));
    float veins=sin(p.x*.74+sin(p.y*.41)*2.)*sin(p.y*.81+cos(p.x*.38)*2.);
    float ripple=.5+.5*sin(p.y*6.5+sin(p.x*1.5)*1.65+p.x*.57);
    c*=slope*(.86+.10*veins+.09*ripple);
    float beam=caustic(p,uTime)*depthLit(vP)*(.18+.82*uDay);
    c+=vec3(.095,.17,.12)*beam;
    gl_FragColor=vec4(waterGrade(c,vP),1.);
  }
 `});
}
function spriteMaterial(T,U,map,{atlas=false,wave=false,swim=false}={}){
 return new T.ShaderMaterial({
  uniforms:{...U,uImage:{value:map},uWave:{value:wave?1:0},uSwim:{value:swim?1:0}},
  side:T.DoubleSide,transparent:false,depthWrite:true,
  vertexShader:`
   varying vec2 vUV;varying vec3 vLocal;varying float vProximity;
   uniform float uTime,uWave;uniform vec2 uFocus;
   ${atlas?'attribute vec2 reefTile;':''}
   void main(){
    vec3 p=position;
    #ifdef USE_INSTANCING
      if(uWave>.5){float a=clamp(uv.y,0.,1.);p.x+=a*a*.07*sin(uTime*1.18+instanceMatrix[3].x*.7+instanceMatrix[3].z*.44);}
      vec4 w=instanceMatrix*vec4(p,1.);
    #else
      vec4 w=vec4(p,1.);
    #endif
    vLocal=w.xyz;
    // Non-instanced swimmer/props supply their actual world-space centre separately below.
    ${atlas?'vUV=(uv+reefTile)/vec2(4.,5.);':'vUV=uv;'}
    vProximity=length(w.xz-uFocus);
    gl_Position=projectionMatrix*modelViewMatrix*w;
   }`,
  fragmentShader:`
   uniform sampler2D uImage;uniform float uSwim;
   varying vec2 vUV;varying vec3 vLocal;varying float vProximity;
   ${UNDERWATER}
   void main(){vec4 pixel=texture2D(uImage,vUV);if(pixel.a<.36)discard;
    vec3 c=waterGrade(pixel.rgb*1.08,vLocal);
    if(uSwim>.5)c=mix(c,pixel.rgb*.91,.42);
    gl_FragColor=vec4(c,1.);
   }`
 });
}
function meshMaterial(T,U,color,roughness=.9){
 // Real mesh geometry, per-face material response + native caustics.
 const base=new T.Color().setRGB(((color>>16)&255)/255,((color>>8)&255)/255,(color&255)/255);
 return new T.ShaderMaterial({uniforms:{...U,uRock:{value:base}},side:T.DoubleSide,
  vertexShader:`varying vec3 vP,vN;void main(){vec4 q=vec4(position,1.0);
   #ifdef USE_INSTANCING
    q=instanceMatrix*q; vN=normalize(mat3(instanceMatrix)*normal);
   #else
    vN=normal;
   #endif
   vP=q.xyz;gl_Position=projectionMatrix*modelViewMatrix*q;}`,
  fragmentShader:`uniform vec3 uRock;varying vec3 vP,vN;${UNDERWATER}
   void main(){vec3 p=floor(vP*17.)/17.;float grain=fract(sin(dot(p,vec3(123.2,31.7,52.1)))*4358.3);
    float slope=.62+.38*max(0.,dot(normalize(vN),normalize(vec3(-.6,.8,.45))));
    vec3 c=uRock*(.82+.34*grain)*slope + vec3(.035,.095,.09)*caustic(vP.xz,uTime)*depthLit(vP)*uDay;
    gl_FragColor=vec4(waterGrade(c,vP),1.);}
  `
 });
}
function bakeRockGeometry(T){
 const g=new T.IcosahedronGeometry(1,1),a=g.attributes.position;
 // Jagged silhouette, no repeated exact polyhedron profile.
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i),n=1+.13*Math.sin(x*8.5+y*4.1+z*3.)+.08*Math.cos(y*9-z*5);
  a.setXYZ(i,x*n,y*n,z*n);
 }
 a.needsUpdate=true;g.computeVertexNormals();return g;
}
function createWreck(T,group,U){
 // Native world-space hull ribs and broken plated sides. Geometry/collider
 // share the same authored hull centre, yaw, width and physical depth.
 const w=REEF_WRECK,g=new T.Group();g.position.set(w.x,reefFloor(w.x,w.z),w.z);g.rotation.y=-w.yaw;
 g.name='Submerged wreck · physical hull';group.add(g);
 const rusty=new T.MeshStandardMaterial({color:0x805a43,emissive:0x3e2d21,emissiveIntensity:.33,roughness:.97,metalness:.25,flatShading:true});
 const green=new T.MeshStandardMaterial({color:0x2b625e,emissive:0x245a51,emissiveIntensity:.32,roughness:.93,metalness:.23,flatShading:true});
 const dark=new T.MeshStandardMaterial({color:0x17383d,emissive:0x1a3030,emissiveIntensity:.32,roughness:.99,flatShading:true});
 // Wreck is kept open: five ribs show the negative space below the missing deck.
 const cube=new T.BoxGeometry(1,1,1);
 function box(x,y,z,dx,dy,dz,m,rz=0){const p=new T.Mesh(cube,m);p.position.set(x,y,z);p.scale.set(dx,dy,dz);p.rotation.z=rz;g.add(p);return p;}
 box(0,.12,0,12.2,.38,2.55,dark);
 for(let i=0;i<8;i++){const x=-5.35+i*1.52;
  box(x,.58,0,.17,.28,3.18,rusty);
  for(let s of [-1,1]){
   const h=i===2||i===3?.55:1.25+(i%3)*.31;
   box(x,.48+h*.5,s*1.27,.18,h,.15,rusty,s*.14);
   if(i!==2&&i!==6)box(x,.65+h*.34,s*1.35,1.45,h*.78,.16,i%2?green:dark);
  }
 }
 box(-4.65,1.38,0,1.8,.18,2.93,green);box(4.55,1.5,0,2.8,.16,2.77,green);
 const ring=new T.TorusGeometry(.5,.085,5,18);
 for(let i=0;i<4;i++){const r=new T.Mesh(ring,rusty);r.position.set(1.5+i*1.28,1.25,1.49);g.add(r)}
 const mast=box(4.1,1.44,-.15,.13,3,.13,rusty);mast.rotation.z=.31;
 const mast2=box(3.63,2.48,-.15,1.7,.12,.12,green);mast2.rotation.z=-.17;
 return g;
}
function makeGate(T,group,link,U){
 const base=reefFloor(link.x,link.z),root=new T.Group();root.position.set(link.x,base,link.z);root.name=link.name;
 group.add(root);
 const rust=new T.MeshStandardMaterial({color:0x9b734d,roughness:.87,metalness:.2});
 const ropeMat=new T.MeshStandardMaterial({color:0xab956f,roughness:.95});
 const mark=new T.MeshBasicMaterial({color:link.bottom?0x47dfac:0xffd68f});
 // Rungs and two cables from the bottom to the surface; deep tunnel
 // uses a short frame, while the island exit extends all the way up.
 const height=link.bottom?2.95:H-base;
 const rod=new T.CylinderGeometry(.045,.045,1,6);
 for(const x of [-.44,.44]){const p=new T.Mesh(rod,ropeMat);p.position.set(x,height*.5,0);p.scale.y=height;root.add(p)}
 const rung=new T.BoxGeometry(.94,.073,.082);
 for(let h=.3;h<height;h+=.48){const p=new T.Mesh(rung,rust);p.position.y=h;root.add(p)}
 const glow=new T.Mesh(new T.SphereGeometry(.13,8,6),mark);glow.position.set(0,link.bottom?2.4:height-.8,0);root.add(glow);
 const frame=new T.Mesh(new T.TorusGeometry(1.12,.085,5,18),rust);frame.rotation.x=-Math.PI/2;frame.position.y=.14;root.add(frame);
 return root;
}
function makeLandmarks(T,group){
 const bronze=new T.MeshStandardMaterial({color:0xa77944,roughness:.6,metalness:.46,flatShading:true});
 const chalk=new T.MeshStandardMaterial({color:0x9abfc0,roughness:.36,metalness:.1,transparent:true,opacity:.86,flatShading:true});
 const cable=new T.MeshStandardMaterial({color:0x4c4540,roughness:.99,flatShading:true});
 const glow=new T.MeshBasicMaterial({color:0x92ffe3});
 const [bx,bz]=REEF_SITES[1],bell=new T.Mesh(new T.CylinderGeometry(.31,.76,1.05,15,1,true),bronze);
 bell.position.set(bx,reefFloor(bx,bz)+.63,bz);group.add(bell);
 const ring=new T.Mesh(new T.TorusGeometry(.25,.065,6,12),bronze);ring.position.set(bx,reefFloor(bx,bz)+1.36,bz);group.add(ring);
 const [vx,vz]=REEF_SITES[2],vent=new T.Mesh(new T.CylinderGeometry(.4,.62,1.15,7),cable);vent.position.set(vx,reefFloor(vx,vz)+.55,vz);group.add(vent);
 const disk=new T.Mesh(new T.CylinderGeometry(.37,.37,.035,9),glow);disk.position.set(vx,reefFloor(vx,vz)+1.13,vz);group.add(disk);
 const [cx,cz]=REEF_SITES[3],coil=new T.Mesh(new T.TorusGeometry(1.15,.13,6,30),cable);coil.rotation.x=-Math.PI/2;coil.position.set(cx,reefFloor(cx,cz)+.19,cz);group.add(coil);
 const [gx,gz]=REEF_SITES[4];
 for(let i=0;i<5;i++){const p=new T.Mesh(new T.CylinderGeometry(0,.22+i*.08,1.7+i*.23,5),chalk);p.position.set(gx+Math.cos(i*2.4)*.5,reefFloor(gx,gz)+.95+i*.10,gz+Math.sin(i*2.4)*.57);p.rotation.z=.25*Math.sin(i);group.add(p);}
}
function surfaceMesh(T,U){
 const g=new T.PlaneGeometry(200,200,1,1).rotateX(-Math.PI/2);g.translate(0,H,0);
 return new T.Mesh(g,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 vP;${UNDERWATER}
   void main(){vec2 p=vP.xz;float a=sin(p.x*.67+p.y*.26+uTime*.65)+cos(p.y*.81-p.x*.31-uTime*.49);
    float shine=pow(max(0.,1.-abs(a)*2.7),5.);
    float dist=length(p-uFocus);float edge=smoothstep(15.,49.,dist);
    // Transparent overhead surface: optical sheen, not an opaque screen overlay.
    vec3 c=mix(vec3(.08,.28,.4),vec3(.58,.9,.92),shine*(.18+.82*uDay));
    float alpha=(.025+.045*shine)*(.24+.76*uDay)+edge*.045;
    gl_FragColor=vec4(c,alpha);}
  `}));
}
function createLightShafts(T,group,U,rng){
 const positions=[],geo=new T.PlaneGeometry(1,1);
 const mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying vec2 v;varying vec3 p;void main(){v=uv;vec4 q=instanceMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*modelViewMatrix*q;}`,
 fragmentShader:`varying vec2 v;varying vec3 p;${UNDERWATER}
 void main(){float k=pow(max(0.,1.-abs(v.x-.5)*2.),2.2);
 float fade=smoothstep(0.,.20,v.y)*(1.-smoothstep(.81,1.,v.y));
 float pulse=.65+.35*sin(uTime*.63+p.x*.6+p.z*.4);float a=k*fade*pulse*uDay*(1.-.55*uWeather)*.095*clarity(p);
 gl_FragColor=vec4(.55,.89,.96,a);}`});
 const n=12,mesh=new T.InstancedMesh(geo,mat,n);mesh.frustumCulled=false;
 const o=new T.Object3D();for(let i=0;i<n;i++){
  const theta=rng()*TAU,dist=rng()*41,x=Math.cos(theta)*dist,z=Math.sin(theta)*dist+13;
  o.position.set(x,H*.52,z);o.rotation.set(0,-Math.PI/4,.23+(rng()-.5)*.30);o.scale.set(1.5+rng()*2.5,H*.99,1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);positions.push([x,z]);
 }
 group.add(mesh);return mesh;
}
function createDust(T,group,U,rng){
 const n=260,g=new T.BufferGeometry(),p=new Float32Array(n*3);
 for(let i=0;i<n;i++){const theta=rng()*TAU,r=rng()*53;p[i*3]=Math.cos(theta)*r;p[i*3+1]=rng()*8.2+.6;p[i*3+2]=Math.sin(theta)*r;}
 g.setAttribute('position',new T.BufferAttribute(p,3));
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
 vertexShader:`uniform float uTime;uniform vec2 uFocus;varying float a;
 void main(){vec3 p=position;p.x+=.42*sin(uTime*.41+p.z);p.z+=.31*cos(uTime*.37+p.x);p.y+=.24*sin(uTime*.83+p.z);
 a=exp(-length(p.xz-uFocus)*.05);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=1.8;}`,
 fragmentShader:`varying float a;void main(){gl_FragColor=vec4(.62,.89,.86,a*.67);}`});
 const dust=new T.Points(g,mat);dust.frustumCulled=false;group.add(dust);
}
function createBubbleColumns(T,group,U){
 const origins=[[...REEF_SITES[2].slice(0,2),1.1],[-25,-22,.3],[4,37,.5]],n=36,arr=new Float32Array(n*3);
 for(let i=0;i<n;i++){const [x,z,h]=origins[i%origins.length];arr.set([x,reefFloor(x,z)+h,z],i*3);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(arr,3));
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`uniform float uTime;uniform vec2 uFocus;uniform float uOceanY;varying float a;
 void main(){vec3 p=position;float j=float(gl_VertexID);float k=fract(uTime*(.17+.03*sin(j))+j*.183);
 p.y=mix(p.y,uOceanY-.15,k);p.x+=sin(k*9.+j)*k*.44;p.z+=cos(k*8.+j)*k*.45;
 a=(1.-smoothstep(.76,1.,k))*exp(-length(p.xz-uFocus)*.043);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=2.+3.*sqrt(k);}`,
 fragmentShader:`varying float a;void main(){float r=length(gl_PointCoord-.5);float shell=smoothstep(.20,.32,r)*(1.-smoothstep(.36,.48,r));gl_FragColor=vec4(.6,.95,1.,shell*a*.72);}`});
 // gl_VertexID is available in Three.js WebGL2 (r187 standard runtime).
 const p=new T.Points(geo,mat);p.frustumCulled=false;group.add(p);
}
function fishAtlas(T,make){
 const c=make(160,120),g=c.getContext('2d');g.imageSmoothingEnabled=false;
 for(let k=0;k<5;k++)for(let f=0;f<4;f++)g.drawImage(fishPlate(make,k,f),f*40,k*24);
 return makeTexture(T,c);
}
function createAnimalTiles(T,make,kind){
 const c=make(4*104,5*104),g=c.getContext('2d');
 for(let j=0;j<5;j++)for(let i=0;i<4;i++){
  g.save();g.translate(i*104+52,j*104+52);
  if(kind==='jelly')medusa(g,i*TAU/12+j*.8);
  else flier(g,i*TAU/10+j*.2,kind==='ray');
  g.restore();
 }
 return makeTexture(T,c);
}
function setTile(tiles,i,f,k){tiles.setXY(i,f,4-k);}
function createBillboardBatch(T,group,U,tex,rows,{wave=false,atlas=false,name='reef sprites'}={}){
 const geo=new T.PlaneGeometry(1,1);
 let tiles=null;if(atlas){tiles=new T.InstancedBufferAttribute(new Float32Array(rows.length*2),2);geo.setAttribute('reefTile',tiles);}
 const mat=spriteMaterial(T,U,tex,{atlas,wave});
 const mesh=new T.InstancedMesh(geo,mat,rows.length);
 mesh.name=name;mesh.frustumCulled=false;group.add(mesh);return {mesh,tiles,rows};
}
function animateSwimmer(T,group,U,make,heads,q){
 const draw=swimmer(make,heads),source=draw(0,-2.18,0,0),tex=makeTexture(T,source);
 // A sprite canvas is used for the existing animated head/limbs only. Every
 // coral, fish, terrain and obstacle is independently rendered in 3D.
 const material=new T.MeshBasicMaterial({map:tex,transparent:false,alphaTest:.4,side:T.DoubleSide,color:0xc0dce4,fog:false});
 const mesh=new T.Mesh(new T.PlaneGeometry(5.1,5.1*176/192),material);mesh.name='Drifter · native swim rig';mesh.quaternion.copy(q);group.add(mesh);
 let last=-1;
 return {mesh,texture:tex,update(state,x,z,bodyTime,day,reduced){
  const tick=Math.floor(bodyTime*15);
  if(tick!==last){last=tick;draw(reduced?0:bodyTime,state.angle,state.moving,state.tilt);tex.needsUpdate=true;}
  mesh.position.set(x,state.y+(reduced?0:.09*Math.sin(bodyTime*2.8)),z);
  material.color.setRGB(.64+.21*day,.82+.12*day,.92+.03*day);
 }};
}
function createPlayerShadow(T,group,U,make){
 const c=make(80,48),g=c.getContext('2d'),fade=g.createRadialGradient(40,24,2,40,24,37);
 fade.addColorStop(0,'rgba(3,25,37,.68)');fade.addColorStop(.6,'rgba(3,25,37,.28)');fade.addColorStop(1,'rgba(3,25,37,0)');
 g.fillStyle=fade;g.fillRect(0,0,80,48);const tex=makeTexture(T,c);
 const m=new T.Mesh(new T.PlaneGeometry(2.9,1.8).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.5,color:0xd1e2df,fog:false}));group.add(m);return m;
}
async function loadHead(T,IM,makeCanvas){
 if(IM.reef_heads)return IM.reef_heads.image||IM.reef_heads;
 if(makeCanvas)return makeCanvas(512,520);
 const texture=await new T.TextureLoader().loadAsync(new URL('../../../assets/game/drift/reef_heads.png',import.meta.url).href);const image=texture.image;texture.dispose();return image;
}
export async function buildReef({T,sc,IM={},api={},makeCanvas,qualityTier=1}){
 const make=makeCanvas||defaultCanvas,heads=await loadHead(T,IM,makeCanvas),rng=reefRng(584);
 const group=new T.Group();group.name='Lantern Reef · native WebGL';group.position.set(O,0,O);group.visible=false;
 const U={uDay:{value:.9},uTime:{value:0},uWeather:{value:0},uOceanY:{value:H},uFocus:{value:new T.Vector2(0,45.65)},uWaterColor:{value:new T.Color().setRGB(.055,.22,.31)}};
 // Native floor geometry changes height continuously; a separate camera-facing
 // panel no longer exists. Floor shader reacts to daylight and surface waves.
 const geo=new T.PlaneGeometry(180,180,qualityTier===0?90:144,qualityTier===0?90:144).rotateX(-Math.PI/2),at=geo.attributes.position;
 for(let i=0;i<at.count;i++)at.setY(i,reefFloor(at.getX(i),at.getZ(i)));
 geo.computeVertexNormals();const ground=new T.Mesh(geo,materialGround(T,U,makeTexture(T,seededSand(make),{repeat:true})));ground.name='Native rolling seabed';group.add(ground);
 const rocks=new T.InstancedMesh(bakeRockGeometry(T),meshMaterial(T,U,0x416f64),REEF_REEFS.length);
 const obj=new T.Object3D(),q=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan(Math.SQRT1_2),Math.PI/4,0,'YXZ'));
 REEF_REEFS.forEach(([x,z,r,h],i)=>{obj.position.set(x,reefFloor(x,z)+h*.38,z);obj.rotation.set(.08*Math.sin(i),i*2.7,.1*Math.cos(i));obj.scale.set(r,h*.60,r*.85);obj.updateMatrix();rocks.setMatrixAt(i,obj.matrix);});
 rocks.name='Physical reef spurs';group.add(rocks);
 // Real geometry has its own occlusion; marine plates are depth tested.
 createWreck(T,group,U);for(const link of REEF_LINKS)makeGate(T,group,link,U);makeLandmarks(T,group);
 const water=surfaceMesh(T,U);water.name='Animated overhead water surface';water.renderOrder=19;group.add(water);
 createLightShafts(T,group,U,rng);createDust(T,group,U,rng);createBubbleColumns(T,group,U);
 // Use recovered authored pixel plates. Kelp gets GPU bending; fixed coral
 // colonies get stable rooted billboards. 15 instanced materials total.
 const colonies=generateReefColonies(qualityTier===0?240:390);
 for(let k=0;k<15;k++){
  const rows=colonies.filter(p=>p.variant===k);if(!rows.length)continue;
  const tex=makeTexture(T,garden(make,k*951+99,k%5));
  const {mesh}=createBillboardBatch(T,group,U,tex,rows,{wave:k%5===3,name:'Native coral / kelp '+k});
  rows.forEach((p,i)=>{const h=p.height,w=h*180/168;
   obj.quaternion.copy(q);obj.scale.set((i%2?-1:1)*w,h,1);
   obj.position.set(p.x,reefFloor(p.x,p.z),p.z);obj.translateY(h*(133/168-.5));obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
  });
 }
 const schools=generateReefSchools(qualityTier===0?18:29);
 const fishRows=schools.flatMap(s=>Array.from({length:s.n},(_,i)=>({s,i})));
 const fish=createBillboardBatch(T,group,U,fishAtlas(T,make),fishRows,{atlas:true,name:'Depth-aware fish schools'});
 const drifters=[];
 for(const [kind,n] of [['turtle',7],['ray',4],['jelly',qualityTier===0?10:18]]){
  const rows=Array.from({length:n},(_,i)=>({
   s:{x:i===0?(kind==='ray'?6:4):(rng()-.5)*84,z:i===0?37:(rng()-.5)*84,y:kind==='ray'?5.8:kind==='turtle'?3.5:4.6,phase:rng()*TAU,rx:2+rng()*4,rz:2+rng()*3,pace:.12+rng()*.15,kind:i%5},i:0,phase:rng()*TAU,kind
  }));
  drifters.push(createBillboardBatch(T,group,U,createAnimalTiles(T,make,kind),rows,{atlas:true,name:'Native '+kind}));
 }
 const dive=createReefDive(),player=animateSwimmer(T,group,U,make,heads,q),shadow=createPlayerShadow(T,group,U,make);
 // Local light is in addition to the universal environment; it is removed
 // when the map is hidden via this owning group.
 const hemi=new T.HemisphereLight(0x9fe4ec,0x29494c,1.7),sun=new T.DirectionalLight(0xc5fff0,1.45);
 sun.position.set(-22,35,-10);group.add(hemi,sun);
 const objects=[];
 let lastPos=null,elapsed=0,tier=qualityTier,visible=false;
 function canUse(link,p){
  const d=p?Math.hypot(p.x-O-link.x,p.z-O-link.z):0;
  const localFloor=reefFloor(link.x,link.z);
  return d<=3.4&&(link.bottom?dive.state.deep&&dive.state.y<=localFloor+2.65:!dive.state.deep&&dive.state.y>=4.9);
 }
 for(const link of REEF_LINKS.filter(l=>l.to===17))objects.push({x:O+link.x,z:O+link.z,t:'f',to:link.to,n:link.name,reefPortal:link.id,requiresDepth:link.bottom?'seabed':'open-water',canUse:p=>canUse(link,p),y:(link.bottom?1.4:6.4)});
 for(const [x,z,k,n,msg] of REEF_SITES)objects.push({x:O+x,z:O+z,t:'x',n,y:.95,fn(){
  if(!dive.state.deep||dive.state.y>reefFloor(x,z)+2.7){api.notify?.('Descend to the seabed to inspect this.');return;}
  api.save?.(k);api.notify?.(msg);
 }});
 function col(p,r=.42){
  const local=resolveReefSwim(p.x-O,p.z-O,dive.state.y,r);p.x=O+local.x;p.z=O+local.z;
 }
 function arrival(from,previous){
  const at=reefPortal(from,previous);
  dive.reset(at.x-O,at.z-O,from===25);
  return at;
 }
 const A={
  id:REEF_ID,O,group,ground,water,objects,spawn:{...REEF_SPAWN},bounds:REEF_BOUNDS,
  solid:[],paths:[],skyYaw:Math.PI,skyMode:0,amb:[.65,1,1.1],fog:0x0d414f,fogD:.025,
  air:{shelter:1,hiss:0,patter:0,wind:0,roar:0},shelteredAt:()=>true,underwater:true,groundShadowReceiver:'terrain',
  elev:(x,z)=>reefFloor(x-O,z-O),surfaceAt:()=> 'water',waterAt:()=>null,
  hideLandDrifter:true,hideGroundFootsteps:true,noCompanions:true,swimSpeed:3.2,
  arrivals:{17:reefPortal(17)},arrival,
  col,resume(p){dive.reset(p.x-O,p.z-O);col(p);lastPos=null;},
  get deep(){return dive.state.deep;},get depth(){return H-dive.state.y;},
  get swimmerY(){return dive.state.y;},get cameraTargetY(){return 2.1+dive.state.y*.30;},get oxygen(){return dive.state.oxygen;},
  plunge(){const d=dive.toggle();api.notify?.(d?'Descending to the seabed':'Rising into open water');return d;},
  portalAllowed(to,p){const link=REEF_LINKS.find(l=>l.to===to);return to===17&&!!link&&canUse(link,p);},
  setVisible(v){
   if(v&&!visible){dive.reset();lastPos=null;elapsed=0;player.mesh.visible=true;}
   visible=!!v;group.visible=visible;
  },
  update(t,cam,weather={},tod={},fog,P,dt=0,evade=false,shadows=true,reduced=false){
   if(!P)return;
   const x=P.x-O,z=P.z-O;
   dt=clamp(Number.isFinite(dt)?dt:0,0,.1);elapsed+=dt;
   const observed=lastPos&&dt>0?{vx:(x-lastPos.x)/dt,vz:(z-lastPos.z)/dt}:{vx:0,vz:0};
   const wasDeep=dive.state.deep;
   const state=dive.step(dt,{x,z,vx:P.vx??observed.vx,vz:P.vz??observed.vz,hx:P.hx,hz:P.hz});
   if(wasDeep&&!state.deep&&state.oxygen<=0)api.notify?.('Air running low. Rising to open water.');
   if(dt>0)col(P,.42);
   const X=P.x-O,Z=P.z-O;lastPos={x:X,z:Z};
   const day=clamp(tod?.daylight??1)*(1-.34*clamp(weather?.rain??0)),storm=clamp(weather?.storm??weather?.rain??0);
   U.uTime.value=elapsed;U.uDay.value=day;U.uWeather.value=storm;U.uFocus.value.set(X,Z);
   U.uWaterColor.value.setRGB(.022+.038*day,.075+.15*day,.15+.18*day);
   hemi.intensity=.6+day*1.05;sun.intensity=.25+day*1.38;
   player.update(state,X,Z,elapsed,day,reduced);
   shadow.visible=shadows;shadow.position.set(X,reefFloor(X,Z)+.045,Z);shadow.material.opacity=.52*Math.exp(-(state.y-reefFloor(X,Z))*.13);
   const focal={x:X,z:Z,y:state.y};
   const tick=elapsed;
   fishRows.forEach(({s,i},k)=>{
    const p=reefFishPose(s,i,tick,focal),size=.45+(i%4)*.077+s.kind*.065;
    obj.position.set(p.x,p.y,p.z);obj.quaternion.copy(q);obj.scale.set(Math.cos(p.heading)-Math.sin(p.heading)>0?size:-size,size*.6,1);obj.updateMatrix();fish.mesh.setMatrixAt(k,obj.matrix);setTile(fish.tiles,k,reduced?1:p.frame,s.kind);
   });
   fish.mesh.instanceMatrix.needsUpdate=true;fish.tiles.needsUpdate=true;
   for(const batch of drifters){batch.rows.forEach(({s,phase,kind},i)=>{
    const p=reefFishPose(s,i,tick*.65+phase,focal),size=kind==='ray'?2.65:kind==='jelly'?1.55:1.9;
    obj.position.set(p.x,p.y,p.z);obj.quaternion.copy(q);obj.scale.set(kind==='jelly'||Math.cos(p.heading)-Math.sin(p.heading)>0?size:-size,size,1);obj.updateMatrix();batch.mesh.setMatrixAt(i,obj.matrix);setTile(batch.tiles,i,reduced?1:Math.floor(tick*4+phase)%4,s.kind);
   });batch.mesh.instanceMatrix.needsUpdate=true;batch.tiles.needsUpdate=true;}
  },
  diagnostics(){
   return {id:REEF_ID,native3D:true,colonies:colonies.length,fish:fishRows.length,schools:schools.length,animals:drifters.reduce((n,b)=>n+b.rows.length,0),
    depth:A.depth,oxygen:A.oxygen,deep:A.deep,visible,terrainVertices:at.count,tier,drawCallsBudget:80};
  },
  dispose(){sc.remove(group);const geos=new Set(),mats=new Set(),textures=new Set();
   group.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];for(const m of a){mats.add(m);for(const key of ['map','alphaMap'])if(m[key])textures.add(m[key]);for(const u of Object.values(m.uniforms||{}))if(u?.value?.isTexture)textures.add(u.value)}}});
   for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const tex of textures)tex.dispose();
  }
 };
 sc.add(group);return A;
}
export const buildNativeReef=buildReef;
