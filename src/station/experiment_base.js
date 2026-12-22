// Isolated experimental destination beyond map 6. Native GLB location kit,
// weather-driven yard surface, no story state or external assets.
import {loadLocations} from './locations.js';
import {createExperimentGlass} from './experiment_glass.js';
import {recessExperimentWindows} from './experiment_windows.js';
import {createDayContactField,DAY_CONTACT_GLSL,DAY_SURFACE_GLSL} from './wet.js';

export const BASE_ORIGIN=6000;
export const BASE_BOUNDS={x0:5971,x1:6029,z0:5971,z1:6027};
const O=BASE_ORIGIN, BACK_Z=23;
const hash=(i)=>{let x=Math.imul(i^0x12345,1664525);x=Math.imul(x^(x>>>16),0x85ebca6b);return ((x^(x>>>13))>>>0)/4294967296;};
const yard=(x,z)=>Math.abs(x)<4.2 || (Math.abs(x)<19 && z>-13 && z<11);

async function loadArmyStyle(T){
  try{
    const root=new URL('../../assets/game/locations/experiment/',import.meta.url);
    const atlas=new Image();atlas.src=new URL('army_style_atlas.png',root).href;
    const [response]=await Promise.all([fetch(new URL('army_style.json',root)),atlas.decode()]);
    if(!response.ok)throw Error('Army style manifest unavailable');
    const meta=await response.json(),result=new Map();
    for(const [id,m] of Object.entries(meta)){
      const canvas=document.createElement('canvas');canvas.width=m.w;canvas.height=m.h;
      const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
      ctx.drawImage(atlas,...m.rect,0,0,m.w,m.h);
      const tex=new T.CanvasTexture(canvas);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;
      result.set(id,{meta:m,tex});
    }
    return result;
  }catch(e){
    console.warn('Army style bakes unavailable; using source models',e.message);
    return new Map();
  }
}

export async function buildExperimentBase({T,sc,IM},progress=()=>{}){
  progress(.13,'Following the broken perimeter…');
  const source=await loadLocations(T), group=new T.Group();
  // The geometry library remains the authoritative collision source. The fixed
  // isometric camera uses Blender-rendered, inked and graded sprite bakes
  // matching the existing station building treatment, isolated to this map.
  const spriteSet=await loadArmyStyle(T);
  const glass=createExperimentGlass(T,sc,O);
  const modelSprites=[], shadowCasters=[];
  group.position.set(O,0,O);group.visible=false;
  const solids=[];
  const contact=createDayContactField(T,{x0:-60,z0:-60,x1:60,z1:60,width:384,height:384});
  const collider=(x,z,rx,rz)=>{
    solids.push({x,z,rx,rz});
    // Light spills into gaps between props, but their bases remain grounded.
    const large=Math.max(rx,rz)>2;
    contact.stamp(x,z,rx+(large?1.9:.46),rz+(large?1.9:.46),large?.73:.62,true);
  };
  const put=(key,x,z,turn=0,solid=true,scale=1)=>{
    const obj=source.model(key);obj.position.set(x,0,z);obj.rotation.y=turn*Math.PI/2;
    obj.scale.setScalar(scale);
    // Both building shells need real geometry for recessed windows and actual
    // slab occlusion in the planar mirrors; props keep the painted bakes.
    const isBuilding=key==='mess_hut'||key==='command_post';
    const panes=isBuilding?recessExperimentWindows(T,obj,key):[];
    const baked=isBuilding?null:spriteSet.get(key+'_'+((turn%4+4)%4));
    if(baked){
      const m=baked.meta,mat=new T.SpriteMaterial({map:baked.tex,alphaTest:.4,transparent:false,fog:true});
      mat.stencilWrite=true;mat.stencilRef=1;mat.stencilZPass=T.ReplaceStencilOp;
      const sprite=new T.Sprite(mat),w=m.w/m.ppm*scale,h=m.h/m.ppm*scale;
      const ax=m.anchor[0],c=1-m.anchor[1];
      sprite.scale.set(w,h,1);sprite.center.set(ax,c);sprite.position.set(x,0,z);sprite.frustumCulled=false;
      group.add(sprite);modelSprites.push(sprite);
      if(h>1.2)shadowCasters.push({visible:true,isSprite:true,material:mat,position:new T.Vector3(O+x,0,O+z),scale:new T.Vector3(w,h,1),userData:{key:'army_'+key,h,ax,c}});
    }else {group.add(obj);if(isBuilding)glass.building(obj,panes);}
    if(solid){
      const box=new T.Box3().setFromObject(obj),c=box.getCenter(new T.Vector3()),d=box.getSize(new T.Vector3());
      collider(c.x,c.z,Math.max(.12,d.x*.47),Math.max(.12,d.z*.47));
    }
    return obj;
  };
  // Low buildings to either side let the player discover the yard as they
  // come through the gap, with the command post offset beyond the crossroads.
  put('command_post',-9,-14);
  put('mess_hut',12,1,1);
  put('ridge_tent',16,-15,1);
  put('ridge_tent',21,-16,1);
  put('sandbags',-4,17,1);put('sandbags',4,17,1);
  put('sandbags',-12,-7);put('sandbags',-9,-7);put('sandbags',-6,-7);
  put('fuel_drums',16,5);put('fuel_drums',17,5);
  put('fuel_drums',19,-8);
  put('log_bench',-15,6);put('log_bench',-12,6);put('fire_ring',-13.5,4);
  put('kit_lockers',-17,-9,1);put('camp_cot',21,-18,1);
  // A separate stores shed and a half-cleared unloading area.
  put('mess_hut',-15,11,2,true,.78);
  put('fuel_drums',-19,9);put('fuel_drums',-20,9.6);
  put('sandbags',-20,12,1);put('sandbags',-20,14,1);
  put('aid_chest',-18,8,1);put('munitions_case',-17,8,3);
  put('kit_lockers',17,-3,2);put('munitions_case',18,-3,1);
  put('sandbags',19,-6,1);put('sandbags',20,-7,2);
  // A broken timber-and-wire perimeter. Rails stop at visible breaks;
  // the ground collider tracks the visible stretches, not a hidden gate.
  const rusty=new T.MeshStandardMaterial({color:0x42382c,roughness:.93});
  const wire=new T.MeshStandardMaterial({color:0x50504a,roughness:.62,metalness:.35});
  const box=(x,y,z,w,h,d,mat)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);group.add(m);return m;
  };
  const fence=(x,z,steps,dx,dz,skip=[])=>{
    for(let i=0;i<=steps;i++){
      const a=x+i*dx,b=z+i*dz,lean=(hash(97+i*31+x*7)-.5)*.24;
      if(skip.includes(i))continue;
      box(a,.81,b,.18,1.62,.18,rusty).rotation.z=lean;
      if(i===steps || skip.includes(i+1))continue;
      const mx=a+dx*.5,mz=b+dz*.5;
      for(const h of [.46,1.08]){
        const rail=box(mx,h,mz,Math.hypot(dx,dz),.036,.040,wire);
        rail.rotation.y=-Math.atan2(dz,dx);
        rail.rotation.z=(hash(i*53+x)-.5)*.045;
      }
      collider(mx,mz,Math.abs(dx)*.5+.15,Math.abs(dz)*.5+.15);
    }
  };
  fence(-23,19,10,0,-3,[5]);fence(24,19,12,0,-3,[7,8]);
  fence(-23,-20,15,3,0,[6,7]);fence(-23,19,6,3,0,[5]);
  fence(6,19,6,3,0,[3]);
  progress(.57,'Crossing the flooded motor yard…');
  // Use the same four authored 7-metre tile variants as the Station 01
  // ground bake. Procedural masks only decide where the real textures meet
  // and how rain/age affect them; they don't replace the art.
  const terrainAtlas=(type)=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
    for(let i=0;i<4;i++){
      const image=IM['tile_'+type+i];
      if(!image)throw Error('Missing native ground texture: tile_'+type+i);
      ctx.drawImage(image,(i%2)*512,(i>>1)*512,512,512);
    }
    const tex=new T.CanvasTexture(canvas);
    tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;
    return tex;
  };
  const terrain={
    grassMap:{value:terrainAtlas('grass')},soilMap:{value:terrainAtlas('soil')},
    asphaltMap:{value:terrainAtlas('asphalt')},paveMap:{value:terrainAtlas('pave')}
  };
  const u={...terrain,time:{value:0},wet:{value:0},rain:{value:0},day:{value:.65},flash:{value:0},
    dayRaw:{value:0},dayTwil:{value:0},dayBlack:{value:0},daySunY:{value:0},directDay:{value:0},dayLightDir:{value:new T.Vector2(.5,.5)},
    uDayContact:{value:contact.texture},uDayContactRegion:{value:contact.region}};
  const ground=new T.Mesh(new T.PlaneGeometry(120,120).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
uniform sampler2D grassMap,soilMap,asphaltMap,paveMap;
uniform float wet,rain,time,day,flash,dayRaw,dayTwil,dayBlack,daySunY,directDay;uniform vec2 dayLightDir;varying vec2 p;
${DAY_CONTACT_GLSL}${DAY_SURFACE_GLSL}
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
// Atlas selection is world-locked and decorrelated by material.
// Blend the adjacent authored variants over a narrow strip to hide seams.
vec3 variant(sampler2D tile,vec2 cell,vec2 f,float salt){
 float v=floor(h(cell+vec2(salt,17.)) * 4.);
 vec2 base=vec2(mod(v,2.),1.-floor(v/2.));
 vec2 px=clamp(vec2(f.x,1.-f.y),vec2(.003),vec2(.997));
 return texture2D(tile,(base+px)*.5).rgb;
}
vec3 groundTile(sampler2D tile,vec2 x,float salt){
 vec2 cell=floor(x),f=fract(x);
 vec3 rgb=variant(tile,cell,f,salt);
 float edgeX=(1.-smoothstep(0.,.095,min(f.x,1.-f.x)))*.5;
 float edgeY=(1.-smoothstep(0.,.095,min(f.y,1.-f.y)))*.5;
 if(edgeX>.001)rgb=mix(rgb,variant(tile,cell+vec2(f.x<.5?-1.:1.,0.),f,salt),edgeX);
 if(edgeY>.001)rgb=mix(rgb,variant(tile,cell+vec2(0.,f.y<.5?-1.:1.),f,salt),edgeY);
 return rgb;
}
void main(){
 vec2 q=floor(p*14.)/14.;
 float sh=n(q*.21),grain=h(floor(q*14.));
 float edge=abs(q.x)+.9*(sh-.5);
 float road=1.-smoothstep(3.4,4.9,edge);
 float slab=(1.-smoothstep(17.2,20.,abs(q.x)))*(1.-smoothstep(10.,13.,abs(q.y+1.)));
 float concrete=max(road,slab);
 float field=n(q*.075+31.);
 float broken=smoothstep(.47,.69,n(q*.31)*.39+field*.61);
 float wornPatch=concrete*broken;
 float apron=slab*(1.-road);
 float crumble=smoothstep(.42,.77,broken*(.52+.48*apron))*apron;
 // Preserve actual painted grass, soil, asphalt cracks and paver joints.
 vec2 tileCoord=p/7.;
 vec3 grass=groundTile(grassMap,tileCoord,1.)*vec3(.94,1.,.96);
 vec3 soil=groundTile(soilMap,tileCoord,7.)*vec3(.80,.85,.83);
 vec3 asphalt=groundTile(asphaltMap,tileCoord,13.)*1.10;
 vec3 pave=groundTile(paveMap,tileCoord,21.)*1.09;
 float shoulder=(1.-smoothstep(4.72,6.2,edge))*smoothstep(3.65,4.5,edge);
 float exposed=smoothstep(.58,.74,field)*.52+shoulder*.70;
 vec3 vergeColor=mix(grass,soil,clamp(exposed,0.,1.));
 vec3 stone=mix(pave,asphalt,road);
 vec3 worn=mix(soil,grass,.42+sh*.4);
 stone=mix(stone,worn,crumble*.75+wornPatch*.16);
 vec3 c=mix(vergeColor,stone,concrete);
 c*=.91+.13*sh;
 float moss=smoothstep(.53,.72,n(q*.66+13.))*broken*apron;
 c=mix(c,grass*.85,moss*.36);
 float drains=(1.-smoothstep(.09,.31,abs(abs(q.x)-4.58)))*smoothstep(.08,.31,abs(q.y+1.));
 c*=1.-drains*.24;
 float dayK=surfaceDay(dayRaw,dayTwil,dayBlack,daySunY);
 if(dayK>.001){
   c=dayMaterial(c,dayK,1.-concrete);
   // Tiny raised aggregate and paver grooves catch the actual horizontal key,
   // rather than stamping hard white glints over every old tile.
   vec2 slope=dayLightDir*.28;
   float relief=n(q*5.8+slope)-n(q*5.8-slope);
   c*=1.+relief*dayK*directDay*(.07+.10*concrete);
   c*=1.-dayContact(p)*dayK*(.42+.10*directDay);
 }
 float basin=n(q*vec2(.41,.23)+4.)*.69+sh*.31;
 float pool=wet*smoothstep(.57,.74,basin+drains*.13)*(.38+.62*concrete);
 float shore=smoothstep(.50,.67,basin)*wet;
 vec2 cell=q*2.4;float life=fract(time*1.35+h(floor(cell)));
 float ring=sin((length(fract(cell)-.5)-life*.39)*90.)*exp(-34.*abs(length(fract(cell)-.5)-life*.39))*(1.-life);
 vec3 water=mix(vec3(.073,.090,.093),vec3(.29,.315,.307),n(q*vec2(.29,.62)+time*.045)*.66+sh*.22)+(ring*.055*rain);
 c=mix(c*(1.-wet*.27-shore*.16),water,pool*.82);
 float verge=smoothstep(19.,42.,max(abs(q.x),abs(q.y)));
 c=mix(c,vec3(.096,.13,.136),verge*.62);
 c*=mix(vec3(.36,.46,.59),vec3(1.),day);
 gl_FragColor=vec4(c+flash*.13,1.);
}`}));
  ground.position.y=-.025;ground.renderOrder=-100;group.add(ground);
  const foliage=[];
  const cache={};
  function plant(key,x,z,height){
    const img=IM[key];if(!img)return;
    const tex=cache[key]||(cache[key]=new T.Texture(img));
    tex.needsUpdate=true;tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearFilter;
    const mat=new T.SpriteMaterial({map:tex,alphaTest:.48,transparent:false,color:0xa7b2a0});
    const s=new T.Sprite(mat);s.position.set(x,height*.46,z);s.scale.set(height*img.width/img.height,height,1);
    group.add(s);foliage.push(s);
    const large=height>2.6,span=height*img.width/img.height;
    contact.stamp(x,z,large?Math.max(.75,span*.22):Math.max(.35,span*.35),large?height*.16:Math.max(.35,height*.36),large?.64:.30);
    if(/tree|sapling/.test(key)&&height>2)shadowCasters.push({visible:true,isSprite:true,material:mat,position:new T.Vector3(O+x,height*.46,O+z),scale:s.scale,userData:{key,h:height,ax:.5,c:.5}});
  }
  for(let i=0;i<280;i++){
    const x=(hash(i*3+1)-.5)*87,z=(hash(i*3+2)-.5)*89;
    if(Math.abs(x)<3.8 && z>12)continue;
    const outer=Math.abs(x)>22||z<-20||z>24;
    if(outer && i%3===0){plant(i%2?'fol_banyan_tree':'fol_round_canopy_tree',x,z,5+hash(i*53)*6);continue;}
    if(yard(x,z)&& hash(i*77)>.17)continue;
    if(solids.some(b=>Math.abs(x-b.x)<b.rx+.4&&Math.abs(z-b.z)<b.rz+.4))continue;
    plant(i%4===0?'fol_marsh_reeds':i%5===0?'fol_fern_clump':'fol_tall_wild_grass',x,z,.24+hash(i+900)*1.02);
  }
  // Self-seeded vegetation follows drainage and long-neglected slabs rather
  // than an even scatter; keep the entry track and alleyways readable.
  for(let i=0;i<135;i++){
    const z=-19+hash(4100+i)*40, side=i%2 ? 1 : -1;
    const verge=i%3!==0;
    const x=side*(verge?4.8+hash(i+3190)*1.28:17+hash(i+3190)*4.2);
    if(solids.some(b=>Math.abs(x-b.x)<b.rx+.35&&Math.abs(z-b.z)<b.rz+.35))continue;
    const k=i%11===0?'fol_low_wide_bush':i%4===0?'fol_marsh_reeds':i%7===0?'fol_fern_clump':'fol_tall_wild_grass';
    plant(k,x,z,.26+hash(i+722)*.88);
  }
  for(let i=0;i<34;i++){
    const z=-27+hash(i+880)*52,x=(i%2?1:-1)*(24+hash(i+150)*17);
    plant(i%7===0?'fol_banyan_tree':i%3===0?'fol_slim_canopy_tree':'fol_round_canopy_tree',x,z,4.5+hash(i+980)*6);
  }
  // Rusted orange marker from the old base, no intact power or personnel.
  box(-2.7,1.2,16.1,.13,2.4,.13,rusty);
  const sign=box(-2.7,2.18,16.1,1.45,.74,.09,rusty);
  sign.rotation.z=-.10;
  const board=box(-2.7,2.18,16.155,1.25,.55,.021,new T.MeshStandardMaterial({color:0x67533a,roughness:.96}));
  board.rotation.z=-.10;
  contact.finish();
  glass.sources(ground,foliage,modelSprites);
  sc.add(group);progress(1,'The yard lies silent.');
  const objects=[
    {x:O,z:O+BACK_Z,n:'Return to the embankment',t:'f',to:6},
    {x:O-9,z:O-7.6,n:'Command post',note:'The windows are dark. The old boards have swollen in their frames.'},
    {x:O+8,z:O+1,n:'Mess hut',note:'Rain drips from the broken gutter onto the empty step.'},
    {x:O-13.5,z:O+3,n:'Fire ring',note:'The ash is grey mud now.'},
  ];
  return {objects,spawn:{x:O,z:O+20},bounds:BASE_BOUNDS,
    amb:[.84,.96,1.08],fog:0x4b5859,fogD:.012,shadowCasters,
    setVisible(v){group.visible=v;for(const caster of shadowCasters)caster.visible=v;},
    renderReflections(renderer,camera){if(group.visible)glass.render(renderer,camera);},
    surfaceAt(x,z){const lx=Math.abs(x-O),lz=z-O;return lx<4.2?'asphalt':lx<19&&lz>-13&&lz<11?'paving':lx<6.2?'earth':'grass';},
    col(o,r=.4){
      let x=o.x-O,z=o.z-O;
      for(const b of solids){
        const dx=x-b.x,dz=z-b.z,ox=b.rx+r-Math.abs(dx),oz=b.rz+r-Math.abs(dz);
        if(ox<=0||oz<=0)continue;
        if(ox<oz)x=b.x+(dx<0?-1:1)*(b.rx+r);
        else z=b.z+(dz<0?-1:1)*(b.rz+r);
      }
      o.x=x+O;o.z=z+O;
    },
    update(t,cam,W,tod,fog=null,lighting=null){
      glass.update(t,W,tod,fog,lighting);
      u.time.value=t;u.wet.value=W.wet??W.rain??0;u.rain.value=W.rain??0;
      u.day.value=(tod?.daylight??.75)*(1-.33*(W.cloud??0));
      u.flash.value=W.flash??0;
      u.dayRaw.value=tod?.daylight??.75;u.dayTwil.value=tod?.twilight??0;u.dayBlack.value=W.black??0;
      const solar=tod?.sunDir;u.daySunY.value=solar?(solar.y??solar[1])/(Math.hypot(solar.x??solar[0],solar.y??solar[1],solar.z??solar[2])||1):0;
      u.directDay.value=Math.max(0,1-.80*(W.cloud??0)-.60*(W.rain??0));
      const dir=lighting?.dl?lighting.dl.position.clone().sub(lighting.dl.target.position):tod?.lightDir;
      if(dir)u.dayLightDir.value.set(dir.x,dir.z).normalize();
      const light=.48+.44*u.day.value+.22*u.flash.value;
      for(const s of foliage)s.material.color.setRGB(light*.89,light,light*1.01);
      // Light baked surfaces exactly like the native painted buildings. Dusk
      // warms the upper planes, rain cools the finish and night reduces value.
      const l=.45+.56*(tod?.daylight??.75)+.18*(tod?.twilight??0)+.24*u.flash.value;
      const damp=1-.12*u.wet.value;
      for(const s of modelSprites)s.material.color.setRGB(l*damp*(1+.08*(tod?.twilight??0)),l*damp*.98,l*damp*(.96+.05*(W.cloud??0)));
    },
  };
}
