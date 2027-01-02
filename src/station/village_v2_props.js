// John-approved V2 village props. The five-view art is split into small UV-ready
// patches, not billboard boxes: recessed bowls, slats, supports, round pipe,
// cart axle/rim/spokes and mailbox arch have their own real world geometry.
// All props use the shared Lambert lighting, contact/solid interface and static shadows.
import { loadImage } from './safe_img.js';
import { tagStaticShadow } from '../env/shadow_casters.js';

export const VILLAGE_V2_PROP_DIMENSIONS=Object.freeze({
  orchard_handcart:{w:1.5,d:2.1,h:1.1},
  water_trough:{w:1.8,d:.75,h:.65},
  village_bench:{w:1.8,d:.65,h:.94},
  hand_pump:{w:.8,d:.75,h:1.3},
  mail_drop:{w:.65,d:.42,h:1.15},
  orchard_crate:{w:.7,d:.55,h:.58},
  feed_chest:{w:.9,d:.62,h:.65},
  field_cabinet:{w:.7,d:.5,h:1.3},
});

const keys=[
  'cart_end_front','cart_end_back','cart_long_left','cart_long_right','cart_floor','cart_handle','cart_wheel','cart_rim',
  'trough_front','trough_back','trough_left','trough_right','trough_rim','trough_rim_end','trough_water',
  'bench_upper','bench_lower','bench_upper_back','bench_lower_back','bench_top','bench_edge','bench_leg','bench_end',
  'pump_iron','pump_ring','pump_base_front','pump_base_side','pump_base_top','pump_lever',
  'mail_front','mail_back','mail_left','mail_right','mail_roof','mail_leg',
  ...[0,1,2].flatMap(i=>['front','back','left','right'].map(f=>'crate_'+f+i)),
  'crate_post','crate_fruitfloor','crate_apple','crate_floor',
  'chest_front','chest_back','chest_left','chest_right','chest_top','chest_lid_front','chest_lid_back','chest_leg',
  'cab_front','cab_back','cab_left','cab_right','cab_roof','cab_stone','cab_pipe',
];
const flatColors={shadeWood:0x4b3826,shadeIron:0x403b31,shadeStone:0x77736b};
export const VILLAGE_V2_PROP_TEXTURES=Object.freeze(keys.slice());
const atlasURL=new URL('../../assets/game/village_architecture/props/atlas.png',import.meta.url).href;
const atlasRects={"mail_back":[2,2,78,94],"mail_front":[84,2,78,94],"mail_left":[166,2,46,88],"mail_right":[216,2,46,88],"crate_post":[266,2,10,88],"chest_top":[280,2,148,80],"cart_wheel":[432,2,78,78],"cab_left":[514,2,56,72],"cab_right":[574,2,56,71],"cab_back":[634,2,80,70],"cab_front":[718,2,80,70],"cart_floor":[802,2,90,65],"cart_end_back":[896,2,90,64],"crate_fruitfloor":[2,100,114,62],"cab_roof":[120,100,102,62],"mail_roof":[226,100,100,62],"chest_front":[330,100,136,56],"chest_back":[470,100,134,56],"chest_left":[608,100,82,54],"chest_right":[694,100,82,54],"trough_left":[780,100,79,50],"trough_right":[863,100,79,50],"trough_back":[2,166,156,48],"trough_front":[162,166,160,46],"trough_water":[326,166,144,42],"cab_pipe":[474,166,10,41],"bench_top":[488,166,166,34],"mail_leg":[658,166,10,32],"pump_base_side":[672,166,76,31],"pump_base_front":[752,166,74,31],"pump_iron":[830,166,19,30],"cart_end_front":[853,166,86,28],"bench_leg":[943,166,14,28],"pump_base_top":[961,166,28,26],"crate_apple":[993,166,26,26],"crate_back2":[2,218,128,20],"crate_front2":[134,218,128,20],"crate_left2":[266,218,79,20],"crate_right2":[349,218,79,20],"chest_leg":[432,218,12,20],"crate_back0":[448,218,128,19],"crate_front0":[580,218,128,19],"crate_left0":[712,218,79,19],"crate_right0":[795,218,79,19],"bench_upper":[2,242,146,18],"bench_upper_back":[152,242,140,18],"crate_back1":[296,242,128,18],"crate_front1":[428,242,128,18],"cart_long_left":[560,242,91,18],"cart_long_right":[655,242,91,18],"crate_left1":[750,242,79,18],"crate_right1":[833,242,79,18],"bench_lower":[2,264,146,16],"bench_lower_back":[152,264,140,16],"cab_stone":[296,264,105,16],"crate_floor":[405,264,22,16],"chest_lid_front":[431,264,140,14],"chest_lid_back":[575,264,139,14],"bench_edge":[718,264,156,12],"trough_rim":[2,284,158,10],"trough_rim_end":[164,284,54,10],"pump_lever":[222,284,8,10],"bench_end":[234,284,55,8],"cart_handle":[293,284,48,7],"pump_ring":[345,284,36,6],"cart_rim":[385,284,18,6],"shadeIron":[407,284,4,4],"shadeStone":[415,284,4,4],"shadeWood":[423,284,4,4]};
const ATLAS_W=1024,ATLAS_H=512;
export async function loadVillageV2Props(T,{imageLoader=loadImage}={}) {
  const mats={};
  const image=await imageLoader(atlasURL,{label:'village prop atlas',w:ATLAS_W,h:ATLAS_H});
  const tex=new T.Texture(image);
  tex.magFilter=tex.minFilter=T.NearestFilter;
  tex.generateMipmaps=false;tex.needsUpdate=true;
  // All pieces share one atlas sampler and one actual assembled render material.
  // Temporary per-piece materials only carry atlas rectangles during UV baking.
  const master=new T.MeshLambertMaterial({map:image.missing?null:tex,color:image.missing?0x6b5a40:0xdad3c7,alphaTest:.45,side:T.DoubleSide,fog:true});
  for(const key of [...keys,...Object.keys(flatColors)]){
    const m=master.clone();m.userData.uvRect=atlasRects[key];m.userData.masterMaterial=master;mats[key]=m;
  }
  return mats;
}

function assembler(T,root,mats){
  const mat=k=>mats[k]||mats.shadeWood;
  function mesh(geometry,material,x=0,y=0,z=0) {
    const o=new T.Mesh(geometry,Array.isArray(material)?material.map(mat):mat(material));o.position.set(x,y,z);
    o.castShadow=true;o.receiveShadow=true;root.add(o);return o;
  }
  // Material order [right,left,top,bottom,front,back], front is +Z.
  const box=(w,h,d,x,y,z,face)=>mesh(new T.BoxGeometry(w,h,d),face,x,y,z);
  const cylinder=(r0,r1,h,x,y,z,k,segments=10)=>mesh(new T.CylinderGeometry(r0,r1,h,segments,1,false),k,x,y,z);
  const face=(w,h,x,y,z,k)=>mesh(new T.PlaneGeometry(w,h),k,x,y,z);
  function rod(a,b,r,k,flat=false){
    const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av);
    const o=flat?mesh(new T.BoxGeometry(r*2,delta.length(),r*2),k):mesh(new T.CylinderGeometry(r,r,delta.length(),8),k);
    o.position.copy(av.add(bv).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;
  }
  function pathTube(points,r,k){
    const p=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    return mesh(new T.TubeGeometry(p,12,r,8,false),k);
  }
  return {mesh,box,cylinder,face,rod,pathTube};
}

function handcart(T,r,m) {
  const {mesh,box,cylinder,rod}=assembler(T,r,m);
  // Real open box and bottom, with projecting handles and solid metal axle.
  box(.99,.10,1.04,0,.50,-.18,'cart_floor');
  for(const x of [-.51,.51])box(.075,.30,1.08,x,.70,-.18,
    ['cart_long_right','cart_long_left','cart_handle','shadeWood','cart_handle','cart_handle']);
  box(1.03,.24,.075,0,.665,.34,['cart_handle','cart_handle','cart_handle','shadeWood','cart_end_front','cart_end_front']);
  box(1.03,.35,.075,0,.715,-.70,['cart_handle','cart_handle','cart_handle','shadeWood','cart_end_back','cart_end_back']);
  for(const x of [-.51,.51])for(const z of [-.70,.34])box(.09,.32,.09,x,.73,z,'cart_handle');
  for(const x of [-.42,.42]){
    rod([x,.43,-.70],[x,.38,.99],.045,'cart_handle',true);
    rod([x,.44,.16],[x,.63,-.48],.035,'cart_handle',true);
  }
  rod([-.70,.37,-.20],[.70,.37,-.20],.037,'cart_rim');
  // Spoke openings remain genuine geometry; do not cast an opaque wheel disk.
  const radius=.37;
  for(const x of [-.645,.645]){
    const tor=mesh(new T.TorusGeometry(radius-.035,.035,6,24),'cart_rim',x,radius,-.20);tor.rotation.y=Math.PI/2;
    for(const sign of [-1,1]){
      // Map the approved side-wheel artwork onto a real annulus.
      const side=mesh(new T.RingGeometry(.285,radius,24,1),'cart_wheel',x+sign*.035,radius,-.20);
      side.rotation.y=sign*Math.PI/2;
    }
    for(let i=0;i<10;i++){
      const a=i*Math.PI*2/10,dy=Math.sin(a),dz=Math.cos(a);
      rod([x,radius+.04*dy,-.20+.04*dz],[x,radius+.306*dy,-.20+.306*dz],.023,'cart_handle',true);
    }
    const hub=cylinder(.085,.085,.11,x,radius,-.20,'cart_rim');hub.rotation.z=Math.PI/2;
  }
}
function trough(T,r,m){
  const {box}=assembler(T,r,m);
  // Four masonry outer walls surround a recessed dark water plane. Empty space
  // remains above water; no duplicated painted top from perspective elevation.
  const w=1.8,d=.75,th=.15,h=.57;
  box(w,.09,d,0,.045,0,'trough_front');
  const sides=['trough_right','trough_left','trough_rim','shadeStone','trough_front','trough_back'];
  for(const s of [-1,1])box(w,h,th,0,h/2,s*(d-th)/2,sides);
  for(const s of [-1,1])box(th,h,d-2*th,s*(w-th)/2,h/2,0,['trough_right','trough_left','trough_rim_end','shadeStone','trough_front','trough_back']);
  for(const s of [-1,1])box(w+.035,.075,th+.035,0,h,s*(d-th)/2,'trough_rim');
  for(const s of [-1,1])box(th+.035,.075,d-2*th,s*(w-th)/2,h,0,'trough_rim_end');
  box(w-2*th,.035,d-2*th,0,.365,0,['shadeStone','shadeStone','trough_water','shadeStone','shadeStone','shadeStone']);
}
function bench(T,r,m){
  const {box,rod}=assembler(T,r,m);
  // Four seat planks, two back slats, rotating uprights and four physical feet.
  for(let i=0;i<4;i++)box(1.79,.085,.112,0,.46,-.205+i*.118,['bench_end','bench_end','bench_top','shadeWood','bench_edge','bench_edge']);
  for(const x of [-.76,.76]){
    for(const z of [-.18,.18])box(.095,.44,.095,x,.22,z,'bench_leg');
    box(.105,.10,.49,x,.40,0,'bench_end');
    rod([x,.43,-.22],[x,.91,-.34],.045,'bench_leg',true);
    rod([x,.12,-.18],[x,.40,.10],.028,'bench_leg',true);
  }
  const upper=box(1.70,.15,.07,0,.825,-.305,['bench_end','bench_end','bench_edge','shadeWood','bench_upper','bench_upper_back']);upper.rotation.x=.18;
  const lower=box(1.70,.15,.07,0,.640,-.265,['bench_end','bench_end','bench_edge','shadeWood','bench_lower','bench_lower_back']);lower.rotation.x=.18;
}
function pump(T,r,m){
  const {box,cylinder,pathTube,rod}=assembler(T,r,m);
  box(.71,.25,.61,0,.125,0,['pump_base_side','pump_base_side','pump_base_top','shadeStone','pump_base_front','pump_base_side']);
  cylinder(.155,.19,.07,0,.285,0,'pump_ring');
  cylinder(.137,.15,.07,0,.355,0,'pump_iron');
  cylinder(.105,.122,.55,0,.65,0,'pump_iron',12);
  for(const y of [.425,.72,.92,1.00])cylinder(.135,.135,.045,0,y,0,'pump_ring');
  cylinder(.105,.15,.08,0,1.03,0,'pump_ring');
  cylinder(.055,.085,.045,0,1.09,0,'pump_ring');
  pathTube([[-.08,.73,0],[-.19,.74,0],[-.31,.70,0],[-.34,.61,0]],.044,'pump_iron');
  const spout=cylinder(.051,.046,.035,-.34,.595,0,'pump_ring');
  // Open dark outlet is represented by the actual small inset cap, not a painted floating pipe.
  cylinder(.030,.030,.009,-.34,.572,0,'shadeIron');
  const pivot=cylinder(.065,.065,.09,.13,.94,0,'pump_ring');pivot.rotation.x=Math.PI/2;
  pathTube([[.13,.94,0],[.20,.84,0],[.27,.62,0],[.39,.54,0]],.026,'pump_lever');
  rod([.13,.93,-.055],[.13,.93,.055],.027,'pump_ring');
}
function mailbox(T,r,m){
  const {mesh,box}=assembler(T,r,m);
  // Arch-shaped solid shell. A textured flat rectangular sprite would make the
  // rounded head and the gap beneath the mailbox disappear at side views.
  const w=.58,radius=w/2,base=.24,shoulder=.78,depth=.36;
  const shape=new T.Shape();
  shape.moveTo(-radius,base);shape.lineTo(radius,base);shape.lineTo(radius,shoulder);
  for(let i=1;i<=12;i++){const a=i*Math.PI/12;shape.lineTo(radius*Math.cos(a),shoulder+radius*Math.sin(a));}
  shape.lineTo(-radius,base);shape.closePath();
  const geo=new T.ShapeGeometry(shape);
  const pos=geo.attributes.position;const uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+radius)/w,(pos.getY(i)-base)/(shoulder+radius-base));
  mesh(geo,'mail_front',0,0,depth/2);
  const back=mesh(geo.clone(),'mail_back',0,0,-depth/2);back.rotation.y=Math.PI;
  box(.028,shoulder-base,depth,-radius,(shoulder+base)/2,0,'mail_left');
  box(.028,shoulder-base,depth,radius,(shoulder+base)/2,0,'mail_right');
  box(w,.028,depth,0,base,0,'mail_left');
  // Curved roof is a real half-cylinder shell, UV from its roof artwork.
  const roof=mesh(new T.CylinderGeometry(radius,radius,depth,16,1,true,0,Math.PI),'mail_roof',0,shoulder,0);
  roof.rotation.set(Math.PI/2,Math.PI/2,0);
  for(const x of [-.24,.24]){
    box(.080,base,.075,x,base/2,0,'mail_leg');
    box(.115,.022,.115,x,.011,0,'mail_leg');
  }
  box(.36,.040,.035,0,.845,depth/2+.016,'mail_roof');
}
function crate(T,r,m){
  const {mesh,box}=assembler(T,r,m);
  const w=.70,d=.55,th=.04;
  box(w,.055,d,0,.028,0,'crate_floor');
  for(const x of [-w/2+th/2,w/2-th/2])for(const z of [-d/2+th/2,d/2-th/2])box(th,.42,th,x,.23,z,'crate_post');
  for(let i=0;i<3;i++){
    // Numbered texture rows are top-down, whereas world Y increases upward.
    const row=2-i,y=.105+i*.137;
    for(const s of [-1,1])box(w,.103,th,0,y,s*(d-th)/2,['crate_post','crate_post','crate_post','shadeWood','crate_front'+row,'crate_back'+row]);
    for(const s of [-1,1])box(th,.103,d-2*th,s*(w-th)/2,y,0,['crate_right'+row,'crate_left'+row,'crate_post','shadeWood','crate_post','crate_post']);
  }
  // Real low-poly apples protrude inside the open top; gaps between planks remain open.
  for(const [x,z,y] of [[-.15,.10,.28],[.12,.08,.32],[-.02,-.10,.29],[.19,-.12,.28]]){
    const o=mesh(new T.SphereGeometry(.065,7,5),'crate_apple',x,y,z);o.scale.y=.86;
  }
}
function chest(T,r,m){
  const {box}=assembler(T,r,m);
  box(.86,.46,.58,0,.32,0,['chest_right','chest_left','chest_top','shadeWood','chest_front','chest_back']);
  box(.90,.105,.62,0,.585,0,['chest_lid_front','chest_lid_back','chest_top','shadeWood','chest_lid_front','chest_lid_back']);
  for(const x of [-.37,.37])for(const z of [-.23,.23])box(.105,.18,.10,x,.09,z,'chest_leg');
}
function cabinet(T,r,m){
  const {box,pathTube,cylinder}=assembler(T,r,m);
  box(.70,.15,.50,0,.075,0,'cab_stone');
  box(.53,.98,.40,-.04,.64,0,['cab_right','cab_left','cab_roof','shadeIron','cab_front','cab_back']);
  box(.572,.055,.435,-.04,1.157,0,'cab_roof');
  pathTube([[.225,.98,0],[.31,.95,0],[.31,.80,0],[.31,.15,0]],.035,'cab_pipe');
  for(const y of [.23,.60,.88])cylinder(.046,.046,.045,.31,y,0,'cab_pipe');
}

const builders={orchard_handcart:handcart,water_trough:trough,village_bench:bench,hand_pump:pump,mail_drop:mailbox,orchard_crate:crate,feed_chest:chest,field_cabinet:cabinet};

// Merge immutable model parts into a single atlas draw body. Geometry
// remains physically open, but the fixed-depth shadow pass bakes the assembled
// body in one slot instead of traversing dozens of individually tagged pieces.
function compactParts(T,model){
  const buckets=new Map();const v=new T.Vector3(),n=new T.Vector3(),nm=new T.Matrix3();
  for(const child of model.children){
    if(!child.isMesh)continue;
    child.updateMatrix();nm.getNormalMatrix(child.matrix);
    const g=child.geometry,a=g.attributes,idx=g.index;
    const count=idx?idx.count:a.position.count;
    const ranges=Array.isArray(child.material)&&g.groups.length?g.groups:[{start:0,count,materialIndex:0}];
    for(const range of ranges){
      const source=Array.isArray(child.material)?child.material[range.materialIndex]:child.material;
      const mat=source.userData.masterMaterial??source; const rect=source.userData.uvRect;
      let b=buckets.get(mat);if(!b)buckets.set(mat,b={p:[],n:[],uv:[]});
      for(let i=range.start;i<Math.min(count,range.start+range.count);i++){
        const j=idx?idx.getX(i):i;
        v.fromBufferAttribute(a.position,j).applyMatrix4(child.matrix);
        n.fromBufferAttribute(a.normal,j).applyMatrix3(nm).normalize();
        b.p.push(v.x,v.y,v.z);b.n.push(n.x,n.y,n.z);
        const u=a.uv.getX(j),vTex=a.uv.getY(j);
        if(rect){const [x,y,w,h]=rect;b.uv.push((x+.5+u*(w-1))/ATLAS_W,(ATLAS_H-y-h+.5+vTex*(h-1))/ATLAS_H);}
        else b.uv.push(u,vTex);
      }
    }
  }
  const pos=[],normal=[],uv=[],materials=[],geometry=new T.BufferGeometry();
  for(const [m,b] of buckets){
    geometry.addGroup(pos.length/3,b.p.length/3,materials.length);
    for(const val of b.p)pos.push(val);for(const val of b.n)normal.push(val);for(const val of b.uv)uv.push(val);
    materials.push(m);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.computeBoundingBox();geometry.computeBoundingSphere();
  for(const child of [...model.children]){child.geometry.dispose();model.remove(child);}
  const body=new T.Mesh(geometry,materials);body.castShadow=true;body.receiveShadow=true;model.add(body);
}

export function villageV2PropBounds(prop) {
  const d=VILLAGE_V2_PROP_DIMENSIONS[prop.style];
  if(!d)return null;
  const scale=Number.isFinite(prop.scale)&&prop.scale>0?prop.scale:1;
  const w=(prop.w??d.w)*scale,dep=(prop.d??d.d)*scale,height=(prop.h??d.h)*scale;
  const rotY=prop.rotY??0,c=Math.abs(Math.cos(rotY)),s=Math.abs(Math.sin(rotY));
  return {w,d:dep,height,rx:(w*c+dep*s)/2,rz:(w*s+dep*c)/2};
}

export function buildVillageV2Prop({T,group,prop,library}) {
  const bounds=villageV2PropBounds(prop);
  if(!bounds||!builders[prop.style]||!library)return null;
  const object=new T.Group();object.name=prop.id||prop.style;
  const model=new T.Group();object.add(model);
  builders[prop.style](T,model,library);
  compactParts(T,model);
  model.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
  // Normalize the real fitted geometry to the declared physical footprint.
  // Stable ground-center origin (including handles/overhang) and collision AABB.
  model.scale.set(bounds.w/size.x,bounds.height/size.y,bounds.d/size.z);
  model.position.set(-center.x*model.scale.x,-box.min.y*model.scale.y,-center.z*model.scale.z);
  object.position.set(prop.x,0,prop.z);object.rotation.y=prop.rotY??0;
  object.userData.villageV2Prop=true;object.userData.footprint={rx:bounds.rx,rz:bounds.rz,height:bounds.height};
  tagStaticShadow(object,{solid:true,range:38,extent:Math.max(bounds.rx,bounds.rz,bounds.height)});
  group.add(object);
  return {object,x:prop.x,z:prop.z,rx:bounds.rx,rz:bounds.rz,height:bounds.height};
}
