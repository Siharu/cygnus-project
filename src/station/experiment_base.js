import {yardKit,buildYard,BASE_PERIMETER_RUNS} from './base_yard.js';
import {loadPaintedYard} from './painted_yard.js';
import {loadPaintedBase} from './painted_base.js';
import {tagStaticShadow} from '../env/shadow_casters.js';
// Isolated experimental destination beyond map 6. Native GLB location kit,
// weather-driven yard surface, no story state or external assets.
import {loadLocations} from './locations.js';
import {createExperimentGlass} from './experiment_glass.js';
import {recessExperimentWindows} from './experiment_windows.js';
import {createDayContactField,DAY_CONTACT_GLSL,DAY_SURFACE_GLSL} from './wet.js';
import {baseDoorObjects} from './base_interiors_layout.js';
import {hasBaseRoof,createBaseRoofAtlas,createBaseRoofRain,baseRunoffEmitters,runoffPoint,runoffFallTime} from './base_roof_rain.js';
import {showRoofs} from '../env/roof_height.js';
import {createBaseGroundWater,BASE_GROUND_WATER_GLSL} from './base_ground_water.js';
import {isCanopyTree,canopyLightState,createCanopyShadowField,CANOPY_SHADOW_GLSL} from './day_canopy_shadow.js';
import {terrainAtlasCanvas,setTerrainFilters} from './terrain_pixels.js';
import {moveStationPlayer} from './station_collision.js';

export const BASE_ORIGIN=6000;
export const BASE_BOUNDS={x0:5971,x1:6029,z0:5971,z1:6027};
const O=BASE_ORIGIN, BACK_Z=23;
// Reuse the ordinary room/Station swept solver for the base's canonical
// native and procedural geometry. All coordinates below are world-space.
export function moveBasePlayer(o,dx,dz,r,boxes,extraBoxes=[],circles=[]){
  const b=BASE_BOUNDS;
  moveStationPlayer(o,dx,dz,r,extraBoxes.length?[...boxes,...extraBoxes]:boxes,circles,b.x0,b.x1,b.z0,b.z1);
}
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

export async function buildExperimentBase({T,sc,IM,PUD},progress=()=>{}){
  progress(.13,'Following the broken perimeter…');
  const source=await loadLocations(T), group=new T.Group();
  // The geometry library remains the authoritative collision source. The fixed
  // isometric camera uses Blender-rendered, inked and graded sprite bakes
  // matching the existing station building treatment, isolated to this map.
  const [spriteSet,painted,paintedYard]=await Promise.all([loadArmyStyle(T),loadPaintedBase(T),loadPaintedYard(T)]);
  let fanPower;
  const glass=createExperimentGlass(T,sc,O);
  const modelSprites=[], shadowCasters=[],yardActors=[];
  const baseWater=createBaseGroundWater(T,PUD,O),mirrorActors=[];
  group.position.set(O,0,O);group.visible=false;
  const solids=[],roofPlacements=[],environmentObjects=[];
  const contact=createDayContactField(T,{x0:-60,z0:-60,x1:60,z1:60,width:384,height:384});
  const canopy=createCanopyShadowField(T,{x0:-60,z0:-60,x1:60,z1:60,width:768,height:768});
  const collider=(x,z,rx,rz,meta={})=>{
    solids.push({x,z,rx,rz,...meta});
    // Light spills into gaps between props, but their bases remain grounded.
    const large=Math.max(rx,rz)>2;
    contact.stamp(x,z,rx+(large?1.9:.46),rz+(large?1.9:.46),large?.73:.62,true);
  };
  const put=(key,x,z,turn=0,solid=true,scale=1)=>{
    const obj=source.model(key),owner='army:'+key+':'+x+':'+z;obj.userData.collisionOwner=owner;obj.position.set(x,0,z);obj.rotation.y=turn*Math.PI/2;
    obj.scale.setScalar(scale);
    if(hasBaseRoof(key))roofPlacements.push({key,x,z,turn,scale});
    // Both building shells need real geometry for recessed windows and actual
    // slab occlusion in the planar mirrors; props keep the painted bakes.
    const isBuilding=key==='mess_hut'||key==='command_post';
    if(isBuilding)painted?.prepare(key,obj);
    const panes=isBuilding?recessExperimentWindows(T,obj,key):[];
    if(isBuilding)painted?.finish(key,obj);
    const baked=isBuilding?null:spriteSet.get(key+'_'+((turn%4+4)%4));
    if(baked){
      const m=baked.meta,mat=new T.SpriteMaterial({map:baked.tex,alphaTest:.4,transparent:false,fog:true});
      mat.stencilWrite=true;mat.stencilRef=1;mat.stencilZPass=T.ReplaceStencilOp;
      const sprite=new T.Sprite(mat),w=m.w/m.ppm*scale,h=m.h/m.ppm*scale;
      const ax=m.anchor[0],c=1-m.anchor[1];
      sprite.scale.set(w,h,1);sprite.center.set(ax,c);sprite.position.set(x,0,z);sprite.frustumCulled=false;
      sprite.userData.key='army_'+key;sprite.userData.collisionOwner=owner;
      group.add(sprite);modelSprites.push(sprite);
      if(h>1.2)shadowCasters.push({visible:true,isSprite:true,material:mat,position:new T.Vector3(O+x,0,O+z),scale:new T.Vector3(w,h,1),userData:{key:'army_'+key,h,ax,c}});
    }else {group.add(obj);mirrorActors.push(obj);if(isBuilding){glass.building(obj,panes);tagStaticShadow(obj,{solid:true,range:48,extent:14});}}
    if(solid){
      const box=new T.Box3().setFromObject(obj),c=box.getCenter(new T.Vector3()),d=box.getSize(new T.Vector3());
      if(!hasBaseRoof(key)&&d.y>.1)environmentObjects.push({kind:'solid',x:O+c.x,z:O+c.z,rx:Math.max(.12,d.x*.47),rz:Math.max(.12,d.z*.47),height:Math.max(.1,box.max.y),nativeShadow:true});
      collider(c.x,c.z,Math.max(.12,d.x*.47),Math.max(.12,d.z*.47),{name:'army_'+key,owner,height:Math.max(.1,box.max.y),reviewOverlap:true});
    }
    return obj;
  };
  for(const spec of yardKit)put(...spec);
  buildYard(T,m=>{
    group.add(m);mirrorActors.push(m);yardActors.push(m);tagStaticShadow(m,{solid:true,range:42,extent:5});
  },(x,z,rx,rz,height,key)=>{
    collider(x,z,rx,rz,{name:'army_'+key,owner:'army:'+key+':'+x+':'+z,height,reviewOverlap:key!=='barrier'});
    environmentObjects.push({kind:'solid',x:O+x,z:O+z,rx,rz,height,nativeShadow:true});
  },(key,x,z,turn)=>paintedYard?.model(key,x,z,turn));
  // A broken timber-and-wire perimeter. Rails stop at visible breaks;
  // the ground collider tracks the visible stretches, not a hidden gate.
  const rusty=new T.MeshStandardMaterial({color:0x42382c,roughness:.93});
  const wire=new T.MeshStandardMaterial({color:0x50504a,roughness:.62,metalness:.35});
  const box=(x,y,z,w,h,d,mat)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);group.add(m);mirrorActors.push(m);return m;
  };
  const fencePosts=new Set();
  const fence=(x,z,steps,dx,dz,skip=[])=>{
    for(let i=0;i<=steps;i++){
      const a=x+i*dx,b=z+i*dz,lean=(hash(97+i*31+x*7)-.5)*.24;
      if(skip.includes(i))continue;
      const postKey=a+','+b; if(!fencePosts.has(postKey)){fencePosts.add(postKey);box(a,.81,b,.18,1.62,.18,rusty).rotation.z=lean;}
      if(i===steps || skip.includes(i+1))continue;
      const mx=a+dx*.5,mz=b+dz*.5;
      for(const h of [.46,1.08]){
        const rail=box(mx,h,mz,Math.hypot(dx,dz),.036,.040,wire);
        rail.rotation.y=-Math.atan2(dz,dx);
        rail.rotation.z=(hash(i*53+x)-.5)*.045;
      }
      collider(mx,mz,Math.abs(dx)*.5+.15,Math.abs(dz)*.5+.15,{name:'army perimeter fence',owner:'army:perimeter',height:1.62,reviewOverlap:false,reviewSize:false});
    }
  };
  for(const spec of BASE_PERIMETER_RUNS)fence(...spec);
  const dripWet=createDayContactField(T,{x0:-60,z0:-60,x1:60,z1:60,width:384,height:384});
  for(const e of baseRunoffEmitters(roofPlacements)){
    const p=runoffPoint(e,runoffFallTime(e),{dx:1,dz:0,speed:0});
    dripWet.stamp(p.x,p.z,.67,.67,.84);
  }
  dripWet.finish();
  progress(.57,'Crossing the flooded motor yard…');
  // Use the same four authored 7-metre tile variants as the Station 01
  // ground bake. Procedural masks only decide where the real textures meet
  // and how rain/age affect them; they don't replace the art.
  const terrainAtlas=(type)=>{
    const tex=setTerrainFilters(T,new T.CanvasTexture(terrainAtlasCanvas(IM,type)));
    tex.anisotropy=4;
    return tex;
  };
  const terrain={
    grassMap:{value:terrainAtlas('grass')},soilMap:{value:terrainAtlas('soil')},
    asphaltMap:{value:terrainAtlas('asphalt')},paveMap:{value:terrainAtlas('pave')}
  };
  const u={...baseWater.uniforms,...T.UniformsUtils.clone(T.UniformsLib.fog),...terrain,time:{value:0},wet:{value:0},rain:{value:0},day:{value:.65},flash:{value:0},
    dayRaw:{value:0},dayTwil:{value:0},dayBlack:{value:0},daySunY:{value:0},directDay:{value:0},dayLightDir:{value:new T.Vector2(.5,.5)},
    uDripWet:{value:dripWet.texture},uDayContact:{value:contact.texture},uDayContactRegion:{value:contact.region},
    uCanopyShadow:{value:canopy.texture},uCanopyRegion:{value:canopy.bounds},uCanopyWeight:{value:0}};
  const ground=new T.Mesh(new T.PlaneGeometry(120,120).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,fog:true,
    vertexShader:'varying vec2 p;varying float yardDepth;void main(){p=position.xz;yardDepth=-(modelViewMatrix*vec4(position,1.)).z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
uniform sampler2D grassMap,soilMap,asphaltMap,paveMap,uDripWet;
varying float yardDepth;uniform vec3 fogColor;uniform float fogDensity;
uniform float wet,rain,time,day,flash,dayRaw,dayTwil,dayBlack,daySunY,directDay;uniform vec2 dayLightDir;varying vec2 p;
${DAY_CONTACT_GLSL}${DAY_SURFACE_GLSL}${CANOPY_SHADOW_GLSL}${BASE_GROUND_WATER_GLSL}
// Atlas selection is world-locked and decorrelated by material.
// Blend the adjacent authored variants over a narrow strip to hide seams.
vec3 variant(sampler2D tile,vec2 cell,vec2 f,float salt){
 float v=floor(h(cell+vec2(salt,17.)) * 4.);
 vec2 base=vec2(mod(v,2.),1.-floor(v/2.));
 vec2 px=clamp(vec2(f.x,1.-f.y),vec2(.008),vec2(.992));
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
 float slab=(1.-smoothstep(18.2,21.,abs(q.x)))*(1.-smoothstep(12.,15.,abs(q.y)));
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
 vec3 asphalt=groundTile(asphaltMap,tileCoord,13.)*.98;
 vec3 pave=groundTile(paveMap,tileCoord,21.)*1.00;
 float shoulder=(1.-smoothstep(4.72,6.2,edge))*smoothstep(3.65,4.5,edge);
 float exposed=smoothstep(.58,.74,field)*.52+shoulder*.70;
 vec3 vergeColor=mix(grass,soil,clamp(exposed,0.,1.));
 vec3 stone=mix(pave,asphalt,road);
 vec3 worn=mix(soil,grass,.42+sh*.4);
 stone=mix(stone,worn,crumble*.75+wornPatch*.16);
 vec3 c=mix(vergeColor,stone,concrete);
 float treads=(1.-smoothstep(.14,.43,abs(abs(q.x)-1.48)))*road*smoothstep(.24,.68,n(q*vec2(.37,.13)));
 float silt=(1.-smoothstep(.13,.66,abs(abs(q.x)-4.20)))*concrete*smoothstep(.30,.67,n(q*.51+6.));
 c*=1.-treads*.13;
 c=mix(c,soil*.82,silt*.28);
 float smudge=n(q*2.7+9.)*.65;
 float stain=1.-smoothstep(.5,1.5,length((q-vec2(-19.6,9.8))*vec2(.65,1.3))+smudge);
 stain=max(stain,1.-smoothstep(.5,1.6,length((q-vec2(12.,10.))*vec2(.75,1.15))+smudge));
 float ash=1.-smoothstep(.44,1.8,length(q-vec2(19.,-4.))+smudge);
 c=mix(c,c*vec3(.57,.60,.61),max(stain,ash)*.31);
 c*=.91+.13*sh;
 float moss=smoothstep(.53,.72,n(q*.66+13.))*broken*apron;
 c=mix(c,grass*.85,moss*.36);
 float drains=(1.-smoothstep(.09,.31,abs(abs(q.x)-4.58)))*smoothstep(.08,.31,abs(q.y+1.));
 c*=1.-drains*.24;
 // Flaked lane edges, stop bar, loading bays and storm-drain grates.
 float line=(1.-step(.078,abs(abs(q.x)-3.27)))*step(-16.,q.y);
 line=max(line,(1.-step(.09,abs(q.y-18.35)))*(1.-step(3.23,abs(q.x))));
 float bay=step(5.95,q.x)*step(q.x,18.08)*step(5.8,q.y)*step(q.y,13.5);
 line=max(line,bay*max(1.-step(.1,abs(mod(q.x,4.)-2.)),1.-step(6.,q.y)));
 float dash=(1.-step(.085,abs(q.x)))*step(1.9,mod(q.y,3.))*step(-16.,q.y)*step(q.y,13.);
 float wear=smoothstep(.26,.69,grain*.44+sh*.25+n(q*2.)*.31);
 c=mix(c,vec3(.65,.53,.30),max(line,dash)*wear*.65);
 c*=1.-drains*step(.16,mod(q.y,.36))*.38;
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
 c*=mix(vec3(1.),vec3(.54,.65,.72),canopyShade(p));
 float basin=n(q*vec2(.73,.46)+4.)*.62+n(q*vec2(.29,.21)+31.)*.25+n(q*1.8+9.)*.13;
 float eaves=texture2D(uDripWet,(p+60.)/120.).r;
 float verge=smoothstep(19.,42.,max(abs(q.x),abs(q.y)));
 c*=1.-verge*.12;
 c*=mix(vec3(.36,.46,.59),vec3(1.),day);
 c=baseGroundWater(c,p,concrete,basin,drains,eaves);
#ifdef USE_FOG
 float airFade=1.-exp(-fogDensity*fogDensity*yardDepth*yardDepth);
 c=mix(c,fogColor,max(airFade,verge*.64));
#endif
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
    if(isCanopyTree(key,height)){
      const canopyGround=canopy.add(img,x,z,span,height*.96);
      shadowCasters.push({visible:true,isSprite:true,material:mat,position:new T.Vector3(O+x,height*.46,O+z),scale:s.scale,userData:{key,h:height,ax:.5,c:.5,groundShadowY:0,groundShadowC:.04,canopyGround,groundShadowWeight:0}});
    }
  }
  // Layered woodland and old drainage reclaim the cracked perimeter.
  const entrances=[[-9,-7.3,1.65,1.35],[5.5,-2,1.65,1.45],[-10.6,3,1.45,1.2],[19,-2.6,.75,.8]];
  const clearRoot=(x,z,r=.35)=>Math.abs(x)>4.45 && !entrances.some(([a,b,rx,rz])=>Math.abs(x-a)<rx+r&&Math.abs(z-b)<rz+r) && !solids.some(b=>Math.abs(x-b.x)<b.rx+r&&Math.abs(z-b.z)<b.rz+r);
  const trunks=[];
  const tree=(key,x,z,h)=>{
    if(!clearRoot(x,z,.55)||trunks.some(p=>Math.hypot(x-p.x,z-p.z)<3.25))return;
    plant(key,x,z,h);trunks.push({x,z});
    if(x>=-29&&x<=29&&z>=-29&&z<=27)solids.push({x,z,rx:.34,rz:.34});
  };
  const herbs=(x,z,i,h=.3+.72*hash(i+900))=>{
    if(!clearRoot(x,z,.35))return;
    const k=i%13===0?'fol_low_wide_bush':i%7===0?'fol_fern_clump':i%4===0?'fol_marsh_reeds':'fol_tall_wild_grass';
    plant(k,x,z,h);
  };
  for(let i=0;i<86;i++){
    const side=i%2?1:-1,x=side*(25.1+hash(i+150)*17),z=-32+hash(i+880)*61;
    if(z>17&&Math.abs(x)<28.5&&side>0)continue;
    tree(i%7===0?'fol_banyan_tree':i%3===0?'fol_slim_canopy_tree':'fol_round_canopy_tree',x,z,4.4+hash(i+980)*5.8);
  }
  for(let i=0;i<37;i++){
    const x=(hash(i+5200)-.5)*82,z=-21.8-hash(i+5400)*22;
    tree(i%4===0?'fol_wide_branching_tree':'fol_round_canopy_tree',x,z,5.2+hash(i+5600)*6);
  }
  for(let i=0;i<130;i++){
    const x=(i%2?1:-1)*(21.3+hash(i*3+2)*13),z=-25+hash(i*3+1)*48;
    herbs(x,z,i+9000,.42+hash(i+9300)*1.12);
  }
  for(let i=0;i<110;i++){
    const z=-18.5+hash(4100+i)*37.5,side=i%2?1:-1;
    const x=side*(i%3===0?17.2+hash(i+3190)*3.45:4.85+hash(i+3190)*1.32);
    herbs(x,z,i+2100,.24+hash(i+722)*.66);
  }
  for(const [cx,cz] of [[-19,-16],[-19,-2],[9,-22],[21,9],[-20,16],[13,14]])for(let j=0;j<11;j++){
    const i=Math.round((cx+30)*31+(cz+30)*7+j),x=cx+(hash(i+260)-.5)*4.4,z=cz+(hash(i+350)-.5)*5.4;
    herbs(x,z,i,.28+hash(i+700)*.66);
  }
  // Rusted orange marker from the old base, no intact power or personnel.
  box(-4.6,1.2,17.9,.13,2.4,.13,rusty);
  const sign=box(-4.6,2.18,17.9,1.45,.74,.09,rusty);
  sign.rotation.z=-.10;
  const board=box(-4.6,2.18,17.955,1.25,.55,.021,new T.MeshStandardMaterial({color:0x67533a,roughness:.96}));
  board.rotation.z=-.10;
  const roofs=createBaseRoofAtlas(T,roofPlacements,BASE_BOUNDS,O);
  const fxStart=group.children.length;
  const runoff=createBaseRoofRain(T,roofPlacements,group),reflectionFx=group.children.slice(fxStart);
  contact.finish();
  glass.sources(ground,foliage,modelSprites,yardActors);
  sc.add(group);progress(1,'The yard lies silent.');
  const objects=[
    {x:O,z:O+BACK_Z,n:'Return to the embankment',t:'f',to:6},
    ...baseDoorObjects(O),
    {x:O+12,z:O+13.4,n:'Abandoned truck',note:'The tailgate is up. Only three cases made it aboard.'},
    {x:O-4.7,z:O+14.3,n:'Guard post',note:'Both barriers face the yard. Who were they trying to keep in?'},
    {x:O-17,z:O-9.4,n:'Field generator',note:'The starter cable has been cut clean through.'},
    {x:O+19,z:O-2.6,n:'Fire ring',note:'The ash is grey mud now.'},
  ];
  const worldSolids=solids.map(b=>({...b,x:O+b.x,z:O+b.z}));
  return {objects,spawn:{x:O,z:O+20},bounds:BASE_BOUNDS,
    amb:[.84,.96,1.08],fog:0x4b5859,fogD:.012,shadowCasters,
    environmentObjects,reflectionGround:ground,reflectionSprites:[...foliage,...modelSprites],reflectionActors:mirrorActors,reflectionFx,get puddleWater(){return baseWater.state;},
    get paintedYardCount(){return yardActors.filter(o=>o.userData.paintedYardModel).length;},
    get canopyCasterCount(){return canopy.count;},
    setFanPower(on){fanPower=on==null?undefined:!!on;},
    get runoffCounts(){return {drops:runoff.dropCount,impacts:runoff.impactCount};},
    setVisible(v){group.visible=v;showRoofs(roofs,v);for(const caster of shadowCasters)caster.visible=v;if(!v)runoff.update(0,{},null,false);},
    renderReflections(renderer,camera){if(group.visible)glass.render(renderer,camera);},
    surfaceAt(x,z){const lx=Math.abs(x-O),lz=z-O;return lx<4.2?'asphalt':lx<20&&Math.abs(lz)<13?'paving':lx<6.2?'earth':'grass';},
    // Both diagnostics and gameplay use the exact same authoritative rows.
    diagnosticColliders(){return worldSolids.map(b=>({...b}));},
    movePlayer(o,dx,dz,r=.4,extraBoxes=[],circles=[]){
      moveBasePlayer(o,dx,dz,r,worldSolids,extraBoxes,circles);
    },
    col(o,r=.4){
      moveBasePlayer(o,0,0,r,worldSolids);
    },
    update(t,cam,W,tod,fog=null,lighting=null){
      paintedYard?.setLowQuality(lighting?.qualityTier===0);
      painted?.update(lighting?.dt,W.windNow,fanPower,!group.visible||lighting?.reducedMotion);
      glass.update(t,W,tod,fog,lighting);
      baseWater.update(t,W,tod,fog,lighting);
      if(group.visible)runoff.update(t,W,tod,lighting?.rainFx!==false,lighting?.rainDensity??1);
      u.time.value=t;u.wet.value=baseWater.state.film;u.rain.value=W.rain??0;
      u.day.value=(tod?.daylight??.75)*(1-.33*(W.cloud??0));
      u.flash.value=W.flash??0;
      u.dayRaw.value=tod?.daylight??.75;u.dayTwil.value=tod?.twilight??0;u.dayBlack.value=W.black??0;
      const solar=tod?.sunDir;u.daySunY.value=solar?(solar.y??solar[1])/(Math.hypot(solar.x??solar[0],solar.y??solar[1],solar.z??solar[2])||1):0;
      u.directDay.value=Math.max(0,1-.80*(W.cloud??0)-.60*(W.rain??0));
      const dir=lighting?.dl?lighting.dl.position.clone().sub(lighting.dl.target.position):tod?.lightDir;
      if(dir)u.dayLightDir.value.set(dir.x,dir.z).normalize();
      const keyDir=tod?.lightDir,cast=canopyLightState(tod,keyDir,W,lighting);
      u.uCanopyWeight.value=cast.weight;
      if(keyDir)canopy.update(keyDir,t,cast.weight);
      for(const s of shadowCasters)if(s.userData.canopyGround)s.userData.groundShadowWeight=cast.blend;
      const light=.33+.60*u.day.value+.22*u.flash.value;
      for(const s of foliage)s.material.color.setRGB(light*.94,light*.98,light*1.02);
      // Light baked surfaces exactly like the native painted buildings. Dusk
      // warms the upper planes, rain cools the finish and night reduces value.
      const l=.35+.57*(tod?.daylight??.75)*(1-.18*(W.cloud??0))+.12*(tod?.twilight??0)+.24*u.flash.value;
      const damp=1-.12*u.wet.value;
      for(const s of modelSprites)s.material.color.setRGB(l*damp*(1+.08*(tod?.twilight??0)),l*damp*.98,l*damp*(.96+.05*(W.cloud??0)));
    },
  };
}
