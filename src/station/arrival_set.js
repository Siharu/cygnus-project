// The opening's eye-level shot gets its own stage, not the camera-facing
// isometric art. The authored station coordinates and shared baked ground
// are retained; every foreground architectural object has physical volume.
// The stage is rendered only inside a scoped visibility transaction.
import { GEO } from './checkpoint.js';
import { RUNS } from './fences.js';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const rnd=(seed)=>()=>{seed=(seed+0x6D2B79F5)|0;let n=Math.imul(seed^(seed>>>15),seed|1);n^=n+Math.imul(n^(n>>>7),n|61);return ((n^(n>>>14))>>>0)/4294967296;};
export function checkpointPose(booth) {
  const toWorld=(u,v)=>{const a=(u-GEO.U0)*GEO.K/.7071,b=(v-GEO.V0)*GEO.K/.4082;return {x:booth.x+(a+b)/2,z:booth.z+(b-a)/2};};
  return {booth:{x:booth.x,z:booth.z},post:toWorld(...GEO.base.post),farpost:toWorld(...GEO.base.farpost),jersey:toWorld(...GEO.base.jersey),sign:toWorld(...GEO.base.sign)};
}

// Snapshot only direct scene children. Light sources and cinematic effects
// are explicitly preserved; the previous world is restored even if draw
// throws. No changes to gameplay culling, ownership, layers, or colliders.
export function withArrivalSet(scene, set, keep, draw) {
  const changed=[];
  const allow=new Set([set,...keep.filter(Boolean)]);
  const before=set.visible;
  try {
    for(const o of scene.children)if(!allow.has(o)&&!o.isLight&&o.visible){changed.push(o);o.visible=false;}
    set.visible=true;
    return draw();
  } finally {
    set.visible=before;
    for(const o of changed)o.visible=true;
  }
}

const PALETTE={
  concrete:[137,134,119],stucco:[116,117,108],olive:[86,106,87],dark:[52,57,51],
  rust:[135,70,44],red:[143,49,42],cream:[199,184,150],roof:[89,92,79],
  wood:[117,86,57],bark:[87,78,62],leaf:[88,107,57],leafDark:[57,86,58],
  rock:[100,105,99],glass:[129,124,97],sign:[188,148,48],black:[42,42,37],
};
// Pixel-sized tonal clusters, rubbed paint, vertical rain stains and chipped
// corners. These textures coat actual walls/steel/wood, never an isometric
// building projection. Deterministic so palette/detail are consistent.
function surface(T,kind,seed=71) {
  const n=128, data=new Uint8Array(n*n*4),r=rnd(seed+kind.length*313),base=PALETTE[kind]||PALETTE.concrete;
  const coarse=Array.from({length:16*16},()=>r()),rain=Array.from({length:n},()=>r());
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,c=coarse[(y>>3)*16+(x>>3)],grain=(r()-.5)*18;
    let shade=(c-.5)*29+grain;
    if(['concrete','stucco','olive','roof','red','dark','cream','rust'].includes(kind)){
      const streak=rain[x]>.84?Math.min(1,(y/80))*-22:0;
      shade+=streak+(y>n-17?-8:0);
      if(kind==='olive'||kind==='red'||kind==='cream'){
        if(c>.82&&r()>.77){data[i]=101;data[i+1]=75;data[i+2]=49;data[i+3]=255;continue;}
      }
      if(kind==='roof'&&c>.72){shade-=13;data[i]=clamp(base[0]+shade-8,0,255);data[i+1]=clamp(base[1]+shade+13,0,255);data[i+2]=clamp(base[2]+shade-7,0,255);data[i+3]=255;continue;}
    }
    if(kind==='wood'||kind==='bark')shade+=Math.sin(x*.69+Math.sin(y*.15))*10+Math.sin(x*.18)*12;
    if(kind==='leaf'||kind==='leafDark')shade+=(Math.sin(x*.34)*Math.sin(y*.27))*9+(c>.7?13:-3);
    for(let k=0;k<3;k++)data[i+k]=clamp(Math.round(base[k]+shade),0,255);
    data[i+3]=255;
  }
  const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;return t;
}
function arrowSign(T) {
  const n=64,data=new Uint8Array(n*n*4),r=rnd(72);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,edge=x<3||x>=n-3||y<3||y>=n-3,arrow=Math.abs(x-(20+Math.abs(y-32)*.60))<5&&y>13&&y<51;
    const b=edge||arrow?[39,38,31]:[177,130,40],noise=(r()-.5)*20;
    for(let k=0;k<3;k++)data[i+k]=clamp(b[k]+noise,0,255);data[i+3]=255;
  }
  const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function contactTexture(T){
  const n=64,a=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,d=Math.hypot((x+.5-n/2)/(n/2),(y+.5-n/2)/(n/2));a[i]=a[i+1]=a[i+2]=0;a[i+3]=Math.round(98*Math.pow(clamp(1-d,0,1),1.3));}
  const t=new T.DataTexture(a,n,n,T.RGBAFormat);t.needsUpdate=true;t.magFilter=t.minFilter=T.LinearFilter;return t;
}
function makeShape(T,kind){
  if(kind==='box')return new T.BoxGeometry(1,1,1);
  if(kind==='rod')return new T.CylinderGeometry(1,1,1,10,1,false);
  if(kind==='cone')return new T.CylinderGeometry(.36,1,1,9);
  if(kind==='crown'||kind==='stone'){
    // Irregular, smooth lobes rather than obvious low-poly balls.
    const geo=new T.IcosahedronGeometry(1,kind==='crown'?2:1),at=geo.attributes.position;
    for(let i=0;i<at.count;i++){
      const x=at.getX(i),y=at.getY(i),z=at.getZ(i),w=1+.115*Math.sin(x*7+y*5)*Math.cos(z*7-y*3)+.08*Math.sin(z*12+x*5);
      at.setXYZ(i,x*w,y*w,z*w);
    }
    geo.computeVertexNormals();return geo;
  }
  return new T.PlaneGeometry(1,1);
}

export function buildArrivalSet({T,ground,outerGround=null,images={},buildings,scenery=[],trees=[],depot=null,cottage=null,barrierRaised=true}) {
  const group=new T.Group();group.name='purpose-built 3D arrival set';group.visible=false;
  const ownedG=new Set(),ownedM=new Set(),ownedT=new Set(),batches=new Map(),shapes=new Map(),mats={};
  const own=(kind,value)=>(kind.add(value),value);
  const mat=(k,opts={})=>{if(mats[k])return mats[k];const t=own(ownedT,surface(T,k));return mats[k]=own(ownedM,new T.MeshStandardMaterial({map:t,roughness:.9,metalness:.03,...opts}));};
  for(const k of Object.keys(PALETTE))mat(k);
  // Shared local ground imagery from the game. A separate true horizontal mesh
  // uses the texture and standard depth, not the baked perspective art.
  const groundMap=ground?.material?.map;
  const grassMap=!outerGround&&images.tile_grass0?own(ownedT,new T.Texture(images.tile_grass0)):null;
  if(grassMap){grassMap.wrapS=grassMap.wrapT=T.RepeatWrapping;grassMap.repeat.set(32,32);grassMap.colorSpace=T.SRGBColorSpace;grassMap.needsUpdate=true;}
  // Preserve the source wet-ground shader and its live weather uniforms. Its
  // live planar sprite reflections are already disabled by main.livePuddles
  // while the opening camera is in perspective; sky/ripples still function.
  const copyGround=(source)=>{
    const m=own(ownedM,source.material.clone());
    m.onBeforeCompile=source.material.onBeforeCompile;
    m.customProgramCacheKey=source.material.customProgramCacheKey;
    m.color=source.material.color;m.depthWrite=m.depthTest=true; m.needsUpdate=true;
    const o=new T.Mesh(source.geometry,m);o.position.copy(source.position);o.quaternion.copy(source.quaternion);o.scale.copy(source.scale);return o;
  };
  const terrain=ground?copyGround(ground):new T.Mesh(own(ownedG,new T.PlaneGeometry(98,98).rotateX(-Math.PI/2)),own(ownedM,new T.MeshStandardMaterial({map:groundMap||mat('rock').map,roughness:.96})));
  terrain.name='actual station ground';group.add(terrain);
  const outer=outerGround?copyGround(outerGround):new T.Mesh(own(ownedG,new T.PlaneGeometry(420,420).rotateX(-Math.PI/2)),own(ownedM,new T.MeshStandardMaterial({map:grassMap||mat('leafDark').map,color:0xf5f8f6,roughness:1})));
  if(!outerGround)outer.position.y=-.05;outer.name='actual station outer ground';group.add(outer);
  const glass=own(ownedM,new T.MeshPhysicalMaterial({color:0x96a29a,metalness:.14,roughness:.24,transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide}));
  const amber=own(ownedM,new T.MeshBasicMaterial({color:0xffc775}));
  const warning=own(ownedM,new T.MeshBasicMaterial({color:0xe83728}));
  const signMat=own(ownedM,new T.MeshStandardMaterial({map:own(ownedT,arrowSign(T)),roughness:.75}));
  const contact=own(ownedM,new T.MeshBasicMaterial({map:own(ownedT,contactTexture(T)),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  const q=new T.Quaternion(),v=new T.Vector3(),matrix=new T.Matrix4(),scale=new T.Vector3(),e=new T.Euler(),Y=new T.Vector3(0,1,0);
  const add=(shape,material,x,y,z,sx,sy,sz,rot=0,tilt=0,roll=0,color=null)=>{
    if(typeof material==='string')material=mat(material);
    let g=shapes.get(shape);if(!g){g=own(ownedG,makeShape(T,shape));shapes.set(shape,g);}
    e.set(tilt,rot,roll,'YXZ');q.setFromEuler(e);matrix.compose(v.set(x,y,z),q,scale.set(sx,sy,sz));
    let key=shape+':'+material.uuid,b=batches.get(key);if(!b){b={g,material,items:[]};batches.set(key,b);}
    b.items.push({matrix:matrix.clone(),color});
  };
  const box=(material,x,y,z,w,h,d,rot=0,tilt=0,roll=0,color=null)=>add('box',material,x,y,z,w,h,d,rot,tilt,roll,color);
  const rod=(material,a,b,r,shape='rod')=>{
    if(typeof material==='string')material=mat(material);
    let g=shapes.get(shape);if(!g){g=own(ownedG,makeShape(T,shape));shapes.set(shape,g);}
    const dir=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),len=dir.length();if(len<.001)return;
    q.setFromUnitVectors(Y,dir.normalize());v.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);matrix.compose(v,q,scale.set(r,len,r));
    let key=shape+':'+material.uuid,c=batches.get(key);if(!c){c={g,material,items:[]};batches.set(key,c);}c.items.push({matrix:matrix.clone(),color:null});
  };
  const shadow=(x,z,w,d)=>add('plane',contact,x,.013,z,w,d,1,0,-Math.PI/2);
  // Native station practical lights remain active in the scoped scene render.
  // Existing station paintings are atlases for real horizontal/vertical
  // surfaces, as in cottage.js. Never display the whole isometric building
  // as a billboard. Hidden facades reuse matching visible wall art, explicitly
  // an inferred rear treatment rather than new canonical artwork.
  const artShell=(id,paint)=>{
    const b=buildings[id],src=b?.s?.material;
    if(!src?.map?.image)return false;
    const image=src.map.image,W=image.width||image.naturalWidth,H=image.height||image.naturalHeight;
    if(!(W>1&&H>1))return false;
    const pos=[],uv=[],rgb=[];
    const face=(p,px,light=1)=>{for(let i=2;i<p.length;i++)for(const j of [0,i-1,i]){
      pos.push(...p[j]);uv.push(px[2*j]/W,1-px[2*j+1]/H);rgb.push(light,light,light);
    }};
    const front=(x,X,z,y,Y,px,l)=>face([[x,Y,z],[X,Y,z],[X,y,z],[x,y,z]],px,l);
    const side=(x,z,Z,y,Y,px,l)=>face([[x,Y,Z],[x,Y,z],[x,y,z],[x,y,Z]],px,l);
    paint({face,front,side,b});
    if(!pos.length)return false;
    const geo=own(ownedG,new T.BufferGeometry());
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
    const material=own(ownedM,new T.MeshBasicMaterial({map:src.map,side:T.DoubleSide,vertexColors:true,alphaTest:0,fog:true}));
    // Gameplay updates the sprite tint from the actual environment. Keep the
    // exact same color object (clone geometries/materials are cinematic-owned).
    material.color=src.color;
    const mesh=new T.Mesh(geo,material);mesh.name='Painted arrival '+id;mesh.position.set(b.x,0,b.z);group.add(mesh);return true;
  };
  // Reuse small opaque source-painted swatches on volumetric beams and
  // foliage. This provides real painted pixel clusters, not synthetic noise,
  // while retaining light-reactive normals on the actual 3D mesh.
  const swatchCache=new Map();
  const sourceSwatch=(src,patch,key,fallback)=>{
    const map=src?.map,image=map?.image;
    const W=image?.width||image?.naturalWidth,H=image?.height||image?.naturalHeight;
    if(!W||!H||patch[0]+patch[2]>W||patch[1]+patch[3]>H)return fallback;
    if(swatchCache.has(key))return swatchCache.get(key);
    const [x,y,w,h]=patch,t=own(ownedT,map.clone());
    t.repeat.set(w/W,h/H);t.offset.set(x/W,1-(y+h)/H);
    t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
    const m=own(ownedM,new T.MeshStandardMaterial({map:t,roughness:.94,metalness:.02,fog:true}));swatchCache.set(key,m);return m;
  };
  const rng=rnd(44367);
  const cp=checkpointPose(buildings.booth),bx=cp.booth.x,bz=cp.booth.z;

  // The eye-level checkpoint uses actual weathered paint of the original
  // cut-out. Sample only interior texture swatches of the authored surfaces,
  // while retaining genuine open glass and the furnished volume beneath.
  const boothArt=scenery.find(o=>o.userData?.key?.startsWith('bld_chk_booth'));
  if(boothArt?.material?.map){
    const u=boothArt.userData;
    const swatches={booth_olive:[405,430,444,473],booth_concrete:[395,232,435,248],booth_roof:[456,174,500,201],booth_dark:[468,301,477,322],booth_rust:[518,480,530,511]};
    for(const [k,[x0,y0,x1,y1]] of Object.entries(swatches)){
      const t=own(ownedT,boothArt.material.map.clone()),u0=u.ax+(x0-GEO.U0)*GEO.K/u.w,v0=u.c-(y1-GEO.V0)*GEO.K/u.h;
      t.repeat.set((x1-x0)*GEO.K/u.w,(y1-y0)*GEO.K/u.h);t.offset.set(u0,v0);t.needsUpdate=true;
      const m=own(ownedM,new T.MeshBasicMaterial({map:t,fog:true}));m.color=boothArt.material.color;mats[k]=m;
    }
  }
  // Borrow the exact native ground apron pixels except where an upright
  // source object was projected onto them. Those holes expose the shared
  // ground atlas (the real 3D booth/sign/arm covers the matching footprint).
  const apronArt=scenery.find(o=>o.userData?.flat&&o.userData?.key?.startsWith('bld_chk_ground'));
  if(apronArt?.material?.map?.image&&typeof document!=='undefined'){
    const u=apronArt.userData,im=apronArt.material.map.image;
    const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;
    const g=cv.getContext('2d');
    if(g){
      g.drawImage(im,0,0);g.globalCompositeOperation='destination-out';
      const px=(x,y)=>[(u.ax+(x-GEO.U0)*GEO.K/u.w)*cv.width,(1-u.c+(y-GEO.V0)*GEO.K/u.h)*cv.height];
      for(const poly of [GEO.booth,GEO.post,GEO.farpost,GEO.jersey,GEO.sign]){
        g.beginPath();poly.forEach(([x,y],i)=>{const [a,b]=px(x,y);i?g.lineTo(a,b):g.moveTo(a,b);});g.closePath();g.fill();g.lineWidth=4;g.stroke();
      }
      const t=own(ownedT,new T.CanvasTexture(cv));t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
      const m=own(ownedM,new T.MeshBasicMaterial({map:t,side:T.DoubleSide,alphaTest:.4,fog:true,polygonOffset:true,polygonOffsetFactor:-1}));m.color=apronArt.material.color;
      const position=[],uv=[];
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const du=(a-u.ax)*u.w/.7071,dv=-(b-u.c)*u.h/.4082;
        position.push(u.x+(du+dv)/2,.009,u.z+(dv-du)/2);uv.push(a,b);
      }
      const geom=own(ownedG,new T.BufferGeometry());geom.setAttribute('position',new T.Float32BufferAttribute(position,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.computeVertexNormals();
      const mesh=new T.Mesh(geom,m);mesh.name='actual masked checkpoint ground apron';group.add(mesh);
    }
  }

  // Guardhouse: true open window bays, concrete slab, metal panel enclosure,
  // weathered mullions and a physical furnished interior behind smoky glass.
  function booth(){
    const B=k=>mats['booth_'+k]||k;
    const w=3.35,d=3.15,half=w/2,hh=d/2;
    shadow(bx,bz,5.8,5.5);
    box(B('concrete'),bx,.14,bz,w+.38,.28,d+.38);
    box(B('roof'),bx,.31,bz,w,.09,d);
    for(const side of [-1,1]){
      const z=bz+side*hh,x=bx+side*half;
      box(B('olive'),bx,.94,z,w,1.26,.14);
      box(B('olive'),x,.94,bz,.14,1.26,d);
      box(B('concrete'),bx,3.02,z,w,.48,.18);
      box(B('concrete'),x,3.02,bz,.18,.48,d);
      box(B('dark'),bx,1.59,z,w,.14,.16);
      box(B('dark'),x,1.59,bz,.16,.14,d);
      for(const u of [-1.54,-.52,.52,1.54]){
        box(B('dark'),bx+u,2.29,z,.095,1.34,.14);
        box(B('concrete'),bx+u,.94,z+side*.083,.035,1.22,.028);
        box(B('dark'),x,2.29,bz+u*.92,.14,1.34,.095);
        box(B('concrete'),x+side*.083,.94,bz+u*.92,.028,1.22,.035);
      }
      // Panes fit into open frames rather than a photograph over a solid wall.
      for(const u of [-1.02,0,1.02]){
        box(glass,bx+u,2.25,z+side*.013,.92,1.17,.023);
        box(glass,x+side*.013,2.25,bz+u*.92,.023,1.17,.84);
      }
      box(B('dark'),bx,2.78,z,w,.075,.16);
      box(B('dark'),x,2.78,bz,.16,.075,d);
      box(B('dark'),bx,1.70,z,w,.08,.16);
      box(B('dark'),x,1.70,bz,.16,.08,d);
      box(B('dark'),bx,3.0,z,w,.08,.2);
      box(B('dark'),x,3.0,bz,.2,.08,d);
      // Corner posts join the four facades.
      for(const s of [-1,1])box(B('concrete'),bx+side*half,1.77,bz+s*hh,.23,3.1,.23);
    }
    // Door frame & recessed glass panel on the north side.
    box(B('dark'),bx+.86,1.39,bz-hh-.035,.95,2.18,.14);
    box(B('olive'),bx+.86,.82,bz-hh-.11,.80,1.05,.10);
    box(glass,bx+.86,1.92,bz-hh-.12,.72,.84,.035);
    box('cream',bx+.53,1.22,bz-hh-.18,.09,.055,.08);
    box(B('concrete'),bx,3.31,bz,w+.35,.32,d+.35);
    box(B('roof'),bx,3.53,bz,w+.24,.12,d+.24);
    for(const side of [-1,1]){
      box(B('concrete'),bx,3.66,bz+side*(hh+.13),w+.30,.21,.16);
      box(B('concrete'),bx+side*(half+.13),3.66,bz,.16,.21,d+.30);
    }
    // Roof ventilator, caps, conduit, and antenna in silhouette.
    box(B('dark'),bx+.68,3.84,bz-.65,.66,.28,.55);
    box(B('concrete'),bx+.68,4.03,bz-.65,.74,.12,.63);
    for(let i=0;i<5;i++)box(B('dark'),bx+.44+i*.12,3.86,bz-.95,.06,.14,.025);
    rod(B('dark'),[bx+.96,3.67,bz-.86],[bx+.96,5.28,bz-.86],.034);
    rod(B('dark'),[bx+.61,4.82,bz-.86],[bx+1.31,4.82,bz-.86],.022);
    box(warning,bx+.96,5.29,bz-.86,.065,.075,.065);
    // A lived-in interior, visible through the lit windows.
    box('wood',bx-.46,1.06,bz-.52,1.42,.13,.67);
    for(const x of [-1.08,.15])for(const z of [-.79,-.26])box(B('dark'),bx+x,.66,bz+z,.085,.76,.085);
    box(B('dark'),bx-.73,1.22,bz-.57,.33,.20,.25);
    box(amber,bx-.73,1.23,bz-.43,.20,.08,.018);
    box('cream',bx-.25,1.15,bz-.49,.23,.025,.32,0.2);
    box('wood',bx-.35,.76,bz+.20,.48,.075,.46);
    box('wood',bx-.35,1.03,bz+.42,.49,.48,.07);
    for(const x of [-.55,-.15])for(const z of [0,.36])box(B('dark'),bx+x,.51,bz+z,.052,.44,.052);
    box(B('dark'),bx+1.21,1.16,bz-.69,.42,1.62,.58);
    for(const y of [.68,1.18,1.68])box('wood',bx+1.13,y,bz-.69,.50,.065,.61);
    box('cream',bx+1.05,1.81,bz-.68,.18,.22,.31);
    rod(B('dark'),[bx,3.1,bz],[bx,2.77,bz],.035);
    add('rod',B('dark'),bx,2.72,bz,.24,.15,.24);box(amber,bx,2.62,bz,.33,.038,.33);
    // External electrical cabinet and cable down the front wall.
    box(B('dark'),bx-.92,.91,bz+hh+.15,.43,.48,.19);
    box(B('olive'),bx-.92,.91,bz+hh+.26,.35,.40,.055);
    rod(B('dark'),[bx-1.12,.32,bz+hh+.18],[bx-1.12,2.76,bz+hh+.18],.035);
    // The old guardhouse artwork has ivy along the corner. Recreate it
    // with tiny three-dimensional curved lobes and woody stems, not a leaf card.
    for(const side of [-1,1]){
      const xx=bx+side*(half+.10),zz=bz+hh+.12;
      let prev=[xx,.13,zz];
      for(let i=1;i<15;i++){
        const y=i*.224,nx=xx+Math.sin(y*5+side)*.10,nz=zz+Math.cos(y*4+side)*.045;
        rod('bark',prev,[nx,y,nz],.012);prev=[nx,y,nz];
        for(let j=0;j<3;j++){
          const a=j*2.3+y*2.6,dx=Math.cos(a)*(.095+rng()*.04),dy=Math.sin(a)*.115;
          add('crown',j%2?'leaf':'leafDark',nx+dx,y+dy,nz+.034,.075+rng()*.045,.043+rng()*.027,.032,0,.25,a);
        }
      }
    }
    // Sparse roof plants on the actual slab, not painted silhouette leaves.
    for(let i=0;i<28;i++){
      const x=bx+(rng()-.5)*2.8,z=bz+(rng()-.5)*2.55;
      if(Math.hypot(x-bx-.68,z-bz+.65)<.6)continue;
      const s=.09+rng()*.15;add('crown','leafDark',x,3.61,z,s,.07+s*.16,s, rng()*6);
    }
  }
  booth();

  // A road-side mechanical barrier, exact pivot/far post from old checkpoint.
  const px=cp.post.x,pz=cp.post.z,fx=cp.farpost.x,fz=cp.farpost.z;
  shadow(px,pz,1.55,1.5);box('concrete',px,.105,pz,.85,.21,.82);
  box('olive',px,.86,pz,.58,1.36,.58);box('dark',px,1.56,pz,.64,.15,.63);
  box('rust',px,.98,pz+.32,.37,.54,.07);
  box('dark',px,1.18,pz+.365,.22,.20,.045);box(warning,px,1.19,pz+.39,.11,.07,.015);
  rod('dark',[px-.38,1.52,pz],[px+.38,1.52,pz],.16);
  rod('cream',[px-.4,1.52,pz],[px-.42,1.52,pz],.10);
  const dx=fx-px,dz=fz-pz,L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,ang=barrierRaised?1.24:0,len=L+.55;
  const a=[px,1.60,pz],arm=(q)=>[a[0]+ux*Math.cos(ang)*q,a[1]+Math.sin(ang)*q,a[2]+uz*Math.cos(ang)*q];
  // Rectangular aluminium arm with alternating chipped red/cream segments.
  for(let i=0;i<15;i++){
    const s=len/15,mid=arm((i+.5)*s),axis=arm((i+1)*s),end=arm(i*s);
    const dir=new T.Vector3().fromArray(axis).sub(new T.Vector3().fromArray(end));
    q.setFromUnitVectors(Y,dir.normalize());matrix.compose(v.fromArray(mid),q,scale.set(.145,s+.015,.105));
    const shape='box',material=mat(i%2?'red':'cream');let g=shapes.get(shape),key=shape+':'+material.uuid,b=batches.get(key);if(!b){b={g,material,items:[]};batches.set(key,b);}b.items.push({matrix:matrix.clone(),color:null});
  }
  box('concrete',fx,.55,fz,.48,1.1,.48);box('dark',fx,1.14,fz,.55,.12,.55);
  box('red',fx,1.02,fz+.25,.35,.15,.02);
  // Bevelled Jersey barrier: actual prism with wide foot and sloping faces.
  const j=cp.jersey;shadow(j.x,j.z,3.2,1.5);
  const js=new T.Shape();js.moveTo(-.47,0);js.lineTo(.47,0);js.lineTo(.47,.20);js.lineTo(.26,.57);js.lineTo(.20,1.03);js.lineTo(-.20,1.03);js.lineTo(-.26,.57);js.lineTo(-.47,.2);js.closePath();
  const jgeo=own(ownedG,new T.ExtrudeGeometry(js,{depth:2.25,bevelEnabled:true,bevelThickness:.03,bevelSize:.03,bevelSegments:1}));jgeo.translate(0,0,-1.125);jgeo.rotateY(Math.PI/2);
  const barrier=new T.Mesh(jgeo,mat('concrete'));barrier.position.set(j.x,.015,j.z);group.add(barrier);
  for(let i=0;i<3;i++)box('dark',j.x-0.75+i*.75,.52,j.z+.29,.08,.68,.027);
  const sg=cp.sign;rod('dark',[sg.x,0,sg.z],[sg.x,2.7,sg.z],.055);
  box('concrete',sg.x,.09,sg.z,.30,.18,.28);
  // A fixed world-mounted metal badge and printed arrow face.
  box('dark',sg.x,2.23,sg.z,.78,.78,.075,.14,0,Math.PI/4);
  box(signMat,sg.x,2.23,sg.z+.048,.71,.71,.025,.14,0,Math.PI/4);
  // Subtle broken curb, drainage grate and irregular wheel-side gravel.
  function barrel(x,z,h=.86){
    shadow(x,z,.95,.95);add('rod','olive',x,h/2,z,.31,h,.31);
    for(const y of [.09,h*.38,h*.72,h-.055])add('rod','dark',x,y,z,.324,.04,.324);
    add('rod','rust',x,h+.004,z,.29,.018,.29);
  }

  // True chain-link fence runs with steel posts and crossing wire segments.
  // Native gameplay fence panels already are genuine world-space planes.
  // Reuse those exact panels (including boulder verge seals), without the
  // ortho view-dependent fade hook. Do not touch gameplay visibility or UVs.
  const nativeFences=scenery.filter(o=>o?.isMesh&&o.userData?.key?.startsWith('fence_'));
  for(const src of nativeFences){
    const m=own(ownedM,src.material.clone());m.onBeforeCompile=()=>{};m.customProgramCacheKey=()=> 'arrival_native_fence';
    m.color=src.material.color;m.opacity=1;
    const copy=new T.Mesh(src.geometry,m);copy.position.copy(src.position);copy.quaternion.copy(src.quaternion);copy.scale.copy(src.scale);
    copy.name='arrival '+src.userData.key;group.add(copy);
  }
  const wires=[];
  if(!nativeFences.length)for(const [x0,z0,x1,z1] of RUNS){
    const lx=x1-x0,lz=z1-z0,l=Math.hypot(lx,lz),ux=lx/l,uz=lz/l,h=3.15;
    const p=(s,y)=>[x0+ux*s,y,z0+uz*s];
    const count=Math.ceil(l/3.5);
    for(let i=0;i<=count;i++){
      const pp=p(l*i/count,0);
      rod('dark',pp,p(l*i/count,h+.17),.047);
      box('concrete',pp[0],.09,pp[2],.28,.18,.28);
      box('dark',pp[0],h+.18,pp[2],.11,.04,.11);
    }
    for(const y of [.18,h])rod('dark',p(0,y),p(l,y),.038);
    // Diagonal mesh clipped per run, no camera-facing alpha cards.
    const gap=.34;
    for(let u=-h;u<l+h;u+=gap){
      for(const sign of [-1,1]){
        const lo=Math.max(0,sign===1?-u:u-l),hi=Math.min(h,sign===1?l-u:u);
        if(hi>lo){wires.push(...p(u+sign*lo,lo+.10),...p(u+sign*hi,hi+.10));}
      }
    }
  }
  const wireGeo=own(ownedG,new T.BufferGeometry());wireGeo.setAttribute('position',new T.Float32BufferAttribute(wires,3));
  const wireMat=own(ownedM,new T.LineBasicMaterial({color:0x777e74,transparent:true,opacity:.68}));
  const fenceMesh=new T.LineSegments(wireGeo,wireMat);fenceMesh.name='world-space chain link';group.add(fenceMesh);

  // The relay's silhouette: weathered red tapered lattice tower over its
  // service annex, ladders, cross-bracing, dishes and antenna beacon.
  function flatBlock(b,h=4.1,style='stucco'){
    const x=b.x,z=b.z,w=b.rx*2,d=b.rz*2;shadow(x,z,w+2.4,d+2.4);
    box('concrete',x,.14,z,w+.25,.28,d+.25);
    box(style,x,h/2+.15,z,w,h,d);
    box('concrete',x,h+.24,z,w+.28,.26,d+.28);
    box('roof',x,h+.40,z,w+.18,.10,d+.18);
    for(const side of [-1,1]){
      box('dark',x,h+.49,z+side*(d/2+.08),w+.2,.16,.12);
      box('dark',x+side*(w/2+.08),h+.49,z,.12,.16,d+.2);
      for(const a of [-.32,.27]){
        const xx=x+a*w,zz=z+a*d;
        box('dark',xx,h*.64,z+side*(d/2+.023),1.18,.90,.075);
        box('glass',xx,h*.64,z+side*(d/2+.071),1.0,.73,.043);
        box('dark',xx,h*.64,z+side*(d/2+.101),.060,.84,.05);
        box('dark',x+side*(w/2+.02),h*.64,zz,.075,.9,1.14);
        box('glass',x+side*(w/2+.07),h*.64,zz,.042,.73,.96);
      }
    }
    box('dark',x+.8,1.28,z+d/2+.035,1.25,2.5,.13);
    box('olive',x+.8,1.28,z+d/2+.105,1.04,2.31,.055);
    box('cream',x+1.18,1.22,z+d/2+.15,.06,.12,.055);
    box('dark',x+.8,2.74,z+d/2+.13,1.37,.12,.29);
    box(amber,x+.8,2.69,z+d/2+.27,.25,.065,.07);
    box('dark',x-w*.24,h+.73,z+d*.20,.8,.47,.64);
    for(let i=0;i<4;i++)box('roof',x-w*.24-.30+i*.20,h+.78,z+d*.20+.33,.07,.19,.028);
  }
  const b=buildings.station;
  // The relay sprite actually has two little metal service huts beneath the
  // open lattice, not a full rectangular concrete office. Paint each real
  // volume with the corresponding native facade and roof pixels.
  if(!artShell('station',({face,front,side,b})=>{
    const left=[49,485,87,500,87,546,49,531],right=[160,512,211,493,211,544,160,562];
    const narrow=[95,504,126,489,126,536,95,550],roof=[49,473,72,458,110,481,91,492];
    for(const [x,X,z,Z,wallY,frontArt,sideArt] of [[-2.9,-.35,-1.3,2.8,3.5,left,narrow],[.45,2.95,-1.35,2.8,3,right,narrow]]){
      for(const q of [z,Z])front(x,X,q,.14,wallY,frontArt,q===Z?1:.76);
      for(const q of [x,X])side(q,z,Z,.14,wallY,sideArt,q===X?1:.76);
      face([[x,wallY,Z],[x,wallY,z],[X,wallY,z],[X,wallY,Z]],roof,.95);
    }
  }))flatBlock(b,4.05,'stucco');
  shadow(b.x,b.z,b.rx*2+1.2,b.rz*2+1.2);box('concrete',b.x,.09,b.z,b.rx*2,.18,b.rz*2);
  const mx=b.x,mz=b.z,towerTop=23.4,levels=7,lowY=.18,baseHalf=2.55,topHalf=.38;
  const mastRed=sourceSwatch(b.s?.material,[132,308,10,27],'relay_mast_red','red');
  for(const side of [-1,1]){
    const x=mx+side*b.rx,z=mz+side*b.rz;
    for(let i=0;i<=5;i++){
      const k=-b.rx+i*2*b.rx/5;
      rod('dark',[mx+k,.16,z],[mx+k,1.42,z],.026);
      rod('dark',[x,.16,mz+k],[x,1.42,mz+k],.026);
    }
    for(const y of [.39,1.1]){
      // Leave the service entrance side physically open in the middle.
      rod('dark',[mx-b.rx,y,z],[mx-.46,y,z],.022);rod('dark',[mx+.58,y,z],[mx+b.rx,y,z],.022);
      rod('dark',[x,y,mz-b.rz],[x,y,mz+b.rz],.022);
    }
  }
  const corner=(n,i)=>{const f=n/levels,h=baseHalf+(topHalf-baseHalf)*f;return [mx+(i&1?h:-h),lowY+(towerTop-lowY)*f,mz+(i&2?h:-h)];};
  const edges=[[0,1],[1,3],[3,2],[2,0]];
  for(let n=0;n<levels;n++){
    for(let i=0;i<4;i++)rod(mastRed,corner(n,i),corner(n+1,i),.095-n*.006);
    for(const [i,j] of edges){
      rod('dark',corner(n,i),corner(n,j),.048);
      rod(mastRed,corner(n,i),corner(n+1,j),.055);
      rod(mastRed,corner(n,j),corner(n+1,i),.055);
      if(n===levels-1)rod('dark',corner(n+1,i),corner(n+1,j),.048);
    }
    if(n===1||n===4||n===6){
      const y=corner(n,0)[1],half=(baseHalf+(topHalf-baseHalf)*n/levels)+.23;
      box('dark',mx,y,mz,half*2,.12,half*2);
      for(const s of [-1,1]){rod('dark',[mx-half,y+.62,mz+s*half],[mx+half,y+.62,mz+s*half],.031);rod('dark',[mx+s*half,y+.62,mz-half],[mx+s*half,y+.62,mz+half],.031);}
    }
  }
  // Ladder spine & real reflector dishes mounted on the mast.
  for(const x of [-.23,.23])rod('dark',[mx+x,4.3,mz+2.12],[mx+x,20.2,mz+.66],.027);
  for(let i=0;i<34;i++){const k=i/33;rod('cream',[mx-.23,4.3+k*15.8,mz+2.12-k*1.46],[mx+.23,4.3+k*15.8,mz+2.12-k*1.46],.015);}
  function dish(x,y,z,r,az){
    const pos=[],norm=[],uv=[],side=24,ring=7;
    for(let j=0;j<ring;j++)for(let i=0;i<side;i++){
      const point=(a,k)=>{const rad=k/ring*r,t=a/side*Math.PI*2;return [rad*Math.cos(t),rad*Math.sin(t),-.32*r*(1-(rad/r)**2)];};
      for(const p of [point(i,j),point(i+1,j),point(i+1,j+1),point(i,j),point(i+1,j+1),point(i,j+1)]){pos.push(...p);uv.push(.5+p[0]/(r*2),.5+p[1]/(r*2));}
    }
    const geo=own(ownedG,new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    const dm=own(ownedM,new T.MeshStandardMaterial({map:mat('concrete').map,roughness:.65,metalness:.23,side:T.DoubleSide}));
    const dish=new T.Mesh(geo,dm);dish.position.set(x,y,z);dish.rotation.y=az;dish.rotation.x=-.18;group.add(dish);
    rod('dark',[x,y,z],[x+Math.sin(az)*.75,y+.17,z+Math.cos(az)*.75],.035);
  }
  dish(mx+1.6,15.2,mz+.35,1.25,Math.PI/2);
  dish(mx-.6,9.65,mz+1.9,.87,.24);
  dish(mx-1.0,18.3,mz-.7,.53,-Math.PI/2);
  rod('dark',[mx,23.1,mz],[mx,25.7,mz],.045);
  add('rod','dark',mx,23.35,mz,.22,.22,.22);add('rod',warning,mx,23.57,mz,.17,.28,.17);
  // utility shed, maintenance annex (actual supplied GLB), cottage and tower.
  const shb=buildings.shed;
  if(!artShell('shed',({face,front,side,b})=>{
    const w=b.rx,d=b.rz,wall=3.45,ridge=4.63;
    const f=[84,61,138,83,138,179,84,158],si=[148,84,242,54,242,148,148,180];
    for(const z of [-d,d])front(-w,w,z,.12,wall,f,z>0?1:.75);
    for(const x of [-w,w])side(x,-d,d,.12,wall,si,x>0?1:.8);
    for(const z of [-d,d])face([[-w,wall,z],[0,ridge,z],[w,wall,z]],[84,59,112,52,139,80],.9);
    face([[0,ridge,d+.25],[0,ridge,-d-.25],[w+.24,wall,-d-.25],[w+.24,wall,d+.25]],[145,52,205,24,247,51,145,91],1);
    face([[-w-.24,wall,d+.25],[-w-.24,wall,-d-.25],[0,ridge,-d-.25],[0,ridge,d+.25]],[79,62,151,30,205,24,145,52],.85);
  }))flatBlock(shb,3.75,'olive');
  shadow(shb.x,shb.z,shb.rx*2+1.1,shb.rz*2+1.1);
  box('concrete',shb.x,.09,shb.z,shb.rx*2+.32,.18,shb.rz*2+.32);
  rod('dark',[shb.x-2.65,0,shb.z+2.45],[shb.x-2.65,4.92,shb.z+2.45],.075);
  for(const y of [.55,1.7,2.8,4.2])add('rod','rust',shb.x-2.65,y,shb.z+2.45,.092,.055,.092);
  barrel(shb.x-3.25,shb.z+2.2,1.0);barrel(shb.x-2.6,shb.z+2.95,.75);
  if(depot){const d=depot.clone(true);d.visible=true;d.traverse(o=>{o.layers.enable(0);});d.name='maintenance depot model';group.add(d);}else flatBlock(buildings.depot,5.1,'stucco');
  if(cottage){const c=cottage.clone(true);c.visible=true;c.traverse(o=>{o.layers.enable(0);});c.name='cottage physical shell';group.add(c);}else flatBlock(buildings.cottage,4.8,'wood');
  const wb=buildings.wtower,wx=wb.x,wz=wb.z;
  shadow(wx,wz,6,6);
  for(const i of [-1,1])for(const j of [-1,1]){
    rod('dark',[wx+i*1.45,.1,wz+j*1.45],[wx+i*1.08,10.5,wz+j*1.08],.085);
    rod('dark',[wx+i*1.45,.1,wz+j*1.45],[wx-i*1.28,5.2,wz+j*1.28],.04);
  }
  add('rod','olive',wx,12.35,wz,1.94,3.65,1.94);
  add('cone','roof',wx,14.85,wz,1.96,1.5,1.96);
  for(const y of [10.57,11.0,12.80,14.00])add('rod','dark',wx,y,wz,1.985,.085,1.985);
  const wt=buildings.wtch;shadow(wt.x,wt.z,6.2,6.2);
  for(const i of [-1,1])for(const j of [-1,1]){
    rod('wood',[wt.x+i*1.62,.08,wt.z+j*1.62],[wt.x+i*1.43,8,wt.z+j*1.43],.15);
    rod('dark',[wt.x+i*1.62,1,wt.z+j*1.62],[wt.x-i*1.55,4.8,wt.z+j*1.55],.045);
  }
  box('wood',wt.x,7.85,wt.z,3.8,.22,3.8);
  for(const i of [-1,1])for(const j of [-1,1])rod('wood',[wt.x+i*1.64,8,wt.z+j*1.64],[wt.x+i*1.64,10.9,wt.z+j*1.64],.10);
  for(const j of [-1,1]){
    box('wood',wt.x,8.54,wt.z+j*1.95,4.05,.11,.11);box('wood',wt.x+j*1.95,8.54,wt.z,.11,.11,4.05);
  }
  if(!artShell('wtch',({face,front,side,b})=>{
    const a=1.47,r=2.10,Y=10.95,roofTop=13.2;
    const f=[52,66,97,87,97,105,52,83],si=[103,87,145,67,145,83,103,105];
    for(const z of [-a,a])front(-a,a,z,8.8,Y,f,z>0?1:.76);
    for(const x of [-a,a])side(x,-a,a,8.8,Y,si,x>0?1:.76);
    face([[-r,Y,r],[0,roofTop,0],[r,Y,r]],[38,55,98,21,99,88],1);
    face([[r,Y,r],[0,roofTop,0],[r,Y,-r]],[99,88,98,21,159,55],1);
    face([[r,Y,-r],[0,roofTop,0],[-r,Y,-r]],[38,55,98,21,99,88],.78);
    face([[-r,Y,-r],[0,roofTop,0],[-r,Y,r]],[99,88,98,21,159,55],.78);
  })){
    box('wood',wt.x,9.75,wt.z,2.9,2.2,2.9);
    add('cone','roof',wt.x,12.05,wt.z,2.2,2.3,2.2);
  }
  // Missing from the old eye-level set although the gameplay layout includes it.
  if(buildings.ruin){
    const r=buildings.ruin;
    if(!artShell('ruin',({face,front,side,b})=>{
      const w=b.rx,d=b.rz,Y=3.8;
      for(const z of [-d,d])front(-w,w,z,.11,Y,[39,115,125,139,125,217,39,188],z>0?1:.72);
      for(const x of [-w,w])side(x,-d,d,.11,Y,[207,135,320,111,320,173,207,219],x>0?1:.72);
      for(const z of [-d,-.2])front(-1.9,2.2,z,Y,7.05,[130,27,201,45,201,126,130,107],z> -d?1:.72);
      for(const x of [-1.9,2.2])side(x,-d,-.2,Y,7.05,[204,48,267,35,267,100,204,119],x>0?1:.72);
      face([[-w,Y,d],[-w,Y,-d],[w,Y,-d],[w,Y,d]],[29,114,144,65,300,107,194,164],.82);
    }))flatBlock(r,5,'stucco');
    shadow(r.x,r.z,r.rx*2+.7,r.rz*2+.7);
  }

  // Layered volumetric woodland, not billboard cards. Trunk/branches and
  // irregular foliage lobes are instanced actual meshes in original scattered
  // positions. Smaller clusters and visible branch gaps break spherical shapes.
  const flora=scenery.length?scenery.map(o=>o.userData||{}):trees;
  const valid=flora.filter(o=>Number.isFinite(o.x)&&Number.isFinite(o.z)&&Number.isFinite(o.h)&&o.h>0);
  const used=[];
  const canopyArt={
    fol_banyan_tree:[150,126,48,48],fol_round_canopy_tree:[130,50,48,48],
    fol_slim_canopy_tree:[82,34,48,48],fol_wide_branching_tree:[218,34,48,48],
    fol_sapling:[128,78,24,24],fol_young_tree:[80,22,24,24]
  };
  const tree=(o)=>{
    const {x,z}=o,h=Math.max(3,o.h*(1-(o.c??.03))/.8165),w=Math.max(h*.35,o.w||h*.6);
    const crownPaint=canopyArt[o.key]?sourceSwatch(o.mat,canopyArt[o.key],o.key,'leaf'):'leaf';
    const distance=Math.hypot(x+6.5,z-13.5),near=distance<43,slim=/slim|sapling|young/.test(o.key);
    const radius=Math.max(.64,w*.46),top=h*.72,trunk=Math.max(.10,h*(slim?.021:.035));
    const cx=o.collider?.x??x,cz=o.collider?.z??z;
    shadow(cx,cz,w*.9,w*.84);
    rod('bark',[cx,.025,cz],[cx,top,cz],trunk,'cone');
    const n=near?5:3;
    for(let j=0;j<n;j++){
      const a=j*2.4+rng()*.23,by=h*(.37+.30*rng()),r=radius*(.30+.35*rng()),tx=cx+Math.cos(a)*r,tz=cz+Math.sin(a)*r,ty=h*(.62+.17*rng());
      if(near)rod('bark',[cx,by,cz],[tx,ty,tz],trunk*.44,'cone');
      const m=near?3:2;
      for(let k=0;k<m;k++){
        const rr=radius*(.29+.17*rng()),bb=a+rng()*4,cy=ty+(rng()-.4)*rr;
        add('crown',crownPaint==='leaf'?(k%2?'leaf':'leafDark'):crownPaint,tx+Math.cos(bb)*rr*.4,cy,tz+Math.sin(bb)*rr*.4,rr*(.9+.28*rng()),rr*(.58+.3*rng()),rr*(.85+.23*rng()),rng()*6,.12,.2);
      }
    }
    add('crown',crownPaint,cx,h*.85,cz,radius*.44,h*.15,radius*.44,rng()*6);
    if(near)for(let j=0;j<4;j++){const a=j*Math.PI/2+rng()*.25;rod('bark',[cx,.25,cz],[cx+Math.cos(a)*.72,.055,cz+Math.sin(a)*.72],trunk*.44,'cone');}
    used.push([x,z]);
  };
  // Existing foliage/rocks use the source scatter positions, not another
  // RNG-generated forest. Lower greenery is fixed crossed alpha foliage,
  // never a camera-facing sprite; trees retain real trunks/crown volumes.
  const sceneryMaterials=new Map();
  function floraCard(o){
    const src=o.mat,map=src?.map;if(!map)return;
    let m=sceneryMaterials.get(map);
    if(!m){m=own(ownedM,new T.MeshBasicMaterial({map,color:0xffffff,side:T.DoubleSide,alphaTest:.4,fog:true}));m.color=src.color;sceneryMaterials.set(map,m);}
    const h=Math.max(.1,o.h*(1-(o.c??.03))/.8165),w=Math.max(.1,o.w||o.h),ax=o.ax??.5;
    // Offset by the same authored sprite anchor and reflect source flip
    // through its shared map's own UV transform.
    for(const a of [Math.PI/4,-Math.PI/4]){
      const off=(.5-ax)*w*.65;
      add('plane',m,o.x+Math.cos(a)*off,h*.5,o.z-Math.sin(a)*off,w*.85,h,1,a);
    }
  }
  let foliageCount=0,rockCount=0,propCount=0;
  for(const o of valid){
    const k=o.key||'';
    if(/^fol_/.test(k)&&/tree|sapling|banyan/.test(k)){tree(o);continue;}
    if(/^fol_/.test(k)){floraCard(o);foliageCount++;continue;}
    if(/^rok_/.test(k)){
      const h=Math.max(.08,o.h*(1-(o.c??.03))/.8165),w=Math.max(.10,o.w||h);
      add('stone','rock',o.x,h*.43,o.z,w*.5,h*.56,w*.41,rng()*6,.12,.1);shadow(o.x,o.z,w,w*.8);rockCount++;continue;
    }
    if(k==='street_lamp'){
      const x=o.x,z=o.z,h=o.h*.89,sign=o.ax<.5?1:-1,dx=sign*.64,dz=-dx;
      rod('dark',[x,0,z],[x,h,z],.037);
      rod('dark',[x,h,z],[x+dx*.7,h+.12,z+dz*.7],.025);
      rod('dark',[x+dx*.7,h+.12,z+dz*.7],[x+dx,h-.035,z+dz],.025);
      box('olive',x+dx,h-.06,z+dz,.34,.10,.15,Math.PI/4);box(amber,x+dx,h-.13,z+dz,.26,.04,.11,Math.PI/4);
      propCount++;continue;
    }
    if(/^barrel_/.test(k)){barrel(o.x,o.z,Math.max(.45,o.h*.88));propCount++;}
    else if(/^bench_/.test(k)){
      const x=o.x,z=o.z,rot=k.endsWith('_sw')?0:Math.PI/2;box('wood',x,.54,z,o.w*.74,.08,.3,rot);
      for(const u of [-.38,.38]){const dx=Math.cos(rot)*u*o.w,dz=-Math.sin(rot)*u*o.w;box('dark',x+dx,.25,z+dz,.085,.50,.28,rot);}
      propCount++;
    }else if(/^crate_|^pallet$/.test(k)){
      const h=o.h*.75;box('wood',o.x,h*.5,o.z,o.w*.68,h,o.w*.65);propCount++;
    }else if(k==='city_sign'){floraCard(o);propCount++;}
  }
  // Add one subtle neutral hemispherical fill for the physically modeled set.
  // Existing scene sun/moon/practical light sources are preserved by withArrivalSet. No constant daylight fill in the night opening.
  const spotlight=new T.SpotLight(0xffdeb1,15,25,.46,.95,2);
  spotlight.target.position.set(-6.5,0,13.5);group.add(spotlight,spotlight.target);
  // Actual mesh instances rather than one object per beam, branch and detail.
  let instances=0,triangles=0;
  for(const [key,b] of batches){
    const mesh=new T.InstancedMesh(b.g,b.material,b.items.length);mesh.name='arrival '+key;
    for(let i=0;i<b.items.length;i++){const item=b.items[i];mesh.setMatrixAt(i,item.matrix);if(item.color)mesh.setColorAt(i,item.color);}
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();group.add(mesh);instances+=b.items.length;triangles+=(b.g.index?b.g.index.count:b.g.attributes.position.count)/3*b.items.length;
  }
  return {group,stats:{instances,triangles,batches:batches.size,trees:used.length,foliage:foliageCount,rocks:rockCount,props:propCount,fences:nativeFences.length},
    render(scene,keep,draw){if(ground)terrain.material.roughness=ground.material.roughness;if(outerGround)outer.material.roughness=outerGround.material.roughness;return withArrivalSet(scene,group,keep,draw);},
    light(from,to,power){spotlight.position.copy(from);spotlight.target.position.copy(to);spotlight.intensity=power*30;},
    dispose(){for(const g of ownedG)g.dispose();for(const m of ownedM)m.dispose();for(const t of ownedT)t.dispose();group.clear();},
  };
}
