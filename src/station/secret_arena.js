// Experiment-only environment. World and threat treatment are isolated from the
// normal maps. Geometry, walkability, encounter anchors and water share one plan.
import {createSky,createSkyUniforms,syncSkyUniforms} from './city_sea.js';
import {createKarstGeometry} from './deepwood_karst_mesh.js';
import {createSecretNaturalLighting} from './secret_lighting.js';
import {createSecretWater} from './secret_water.js';
import {SECRET_POND_LOCAL,secretPondSites} from './secret_pond_layout.js';
import {nativeCutoutTexture} from './deepwood_native_art.js';
import {setTerrainFilters,terrainAreaSample} from './terrain_pixels.js';
import {dwRand} from './deepwood_layout.js';
import {createGrassClumpGeometry,extractNativeBladeAtlas} from './deepwood_grass_carpet.js';
import {tagStaticShadow} from '../env/shadow_casters.js';
import {createSecretGroundFracture} from './secret_ground_fracture.js';
import {SECRET_BOSS_CFG} from './secret_boss_fsm.js';
const TAU=2*Math.PI;
const sat=n=>Math.max(0,Math.min(1,n)),lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,n)=>{let t=sat((n-a)/(b-a));return t*t*(3-2*t);};
export const SA_X=8000, SA_Z=8000, SA_RADIUS=17, SA_BOUNDS={x0:7970,x1:8030,z0:7970,z1:8031};
export const SA_CENTER=Object.freeze({x:SA_X,z:SA_Z}), SA_TRIGGER=Object.freeze({x:SA_X,z:SA_Z+10});
export const SA_RETREAT=Object.freeze({x:SA_X,z:SA_Z+21}), SA_SPAWN=Object.freeze({x:SA_X,z:SA_Z+27}), SA_EXIT=Object.freeze({x:SA_X,z:SA_Z+30});
export const SA_ANCHORS=Object.freeze([{x:SA_X-10,z:SA_Z+4},{x:SA_X+10,z:SA_Z+4}].map(Object.freeze));
const WATER_Y=-.13;
// Separate recessed coves plus a far reflecting tarn along the vista edge.
// All beds are outside the reachable arena: none turns combat into swimming.
export const SA_POOLS=[{x:-21.5,z:-7.5,rx:7.4,rz:10.8},{x:21.7,z:-9.0,rx:7.8,rz:10.0},{...SECRET_POND_LOCAL,blood:true}];
const pathX=z=>2.1*Math.sin(Math.PI*sat((z-17)/10))*Math.sin(Math.PI*sat((z-17)/21));
export function arenaPoolMetric(x,z,p){const a=Math.atan2((z-p.z)/p.rz,(x-p.x)/p.rx);return Math.hypot((x-p.x)/p.rx,(z-p.z)/p.rz)-.045*Math.sin(3*a+.7)-.025*Math.cos(7*a);}
const poolDistance=(x,z)=>Math.min(arenaPoolMetric(x,z,SA_POOLS[0]),arenaPoolMetric(x,z,SA_POOLS[1]),arenaPoolMetric(x,z,SA_POOLS[2]));
const padLocal=(x,z)=>Math.min(...SA_ANCHORS.map(p=>Math.hypot(x-(p.x-SA_X),z-(p.z-SA_Z))));
export function arenaElevationLocal(x,z){
 const r=Math.hypot(x,z),corridor=Math.abs(x-pathX(z)),path=z>13&&corridor<4.8;
 let y=.18+.035*Math.sin(x*.68+z*.23)+.032*Math.cos(z*.56-x*.29);
 const edge=smooth(15.5,23,r)*(z>13?smooth(3.7,7.2,corridor):1);
 y+=edge*(1.15+.26*Math.sin(x*.30+z*.63)+.23*Math.cos(z*.51-x*.36));
 // Pools deepen just beyond the dry combat boundary. Their true bed remains
 // below water, tapering into the irregular shore and moss-covered terraces.
 if(r>16.9&&!path)y=lerp(y,WATER_Y-.88*(1-smooth(.48,.99,poolDistance(x,z))),1-smooth(.98,1.12,poolDistance(x,z)));
 // North trough falls away into a valley instead of exposing a flat square edge.
 if(z<-32)y-=smooth(32,34,-z+.24*Math.cos(x*.68))*(1-smooth(13,17,Math.abs(x)))*(2.6+.7*Math.sin(x*.31));
 return y;
}
function nearestWalkable(x,z,r){
 const rad=SA_RADIUS-r,d=Math.hypot(x,z),circle={x:x*Math.min(1,rad/(d||1)),z:z*Math.min(1,rad/(d||1))};
 let zz=Math.max(14,Math.min(30.8-r,z)),xx=Math.max(pathX(zz)-3.6+r,Math.min(pathX(zz)+3.6-r,x));
 const corridor={x:xx,z:zz};
 return Math.hypot(x-circle.x,z-circle.z)<=Math.hypot(x-corridor.x,z-corridor.z)?circle:corridor;
}
export function clampArenaWorld(o,r=.4){
 const q=nearestWalkable((o.x??SA_X)-SA_X,(o.z??SA_Z)-SA_Z,Math.max(0,Math.min(2,r)));
 o.x=SA_X+q.x;o.z=SA_Z+q.z;return o;
}
export function arenaSurfaceAt(x,z){x-=SA_X;z-=SA_Z;const f=arenaFloorWeights(x,z);return f.rock>.5?'rock':f.worn>.48||Math.abs(x-pathX(z))<2.3&&z>13?'earth':'grass';}
// Same footprint-based ambient contact treatment as the native Deepwood
// terrain. This is a local surface AO factor, not a second directional shadow
// system: the shared caster pass still owns raised surface projection.
export function arenaGroundContact(x,z,{rocks=[],trees=[],anchors=[]}={}){
 let factor=1;
 for(const p of rocks){const d=Math.hypot(x-p.x,z-p.z);if(d<p.r+2.3)factor=Math.min(factor,.58+.42*smooth(p.r*.64,p.r+2.3,d));}
 for(const p of trees){const d=Math.hypot(x-p.x,z-p.z);if(d<p.r*2.5)factor=Math.min(factor,.68+.32*smooth(p.r*.48,p.r*2.5,d));}
 for(const p of anchors){const d=Math.hypot(x-p.x,z-p.z);if(d<1.45)factor=Math.min(factor,.69+.31*smooth(.55,1.45,d));}
 return factor;
}

// The terrain retains original painted RGB pigments from Deepwood. World-scale
// patch weights are deliberately organic, with no grid, invented cracks or
// stone plaza. Worn soil blends into mossy loam and real native rock patches.
const byte=n=>Math.max(0,Math.min(255,Math.round(n)));
const mod=(v,m)=>(v%m+m)%m;
function readTile(image,maxSide=192){
 const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height,c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,w,h);
 const src=ctx.getImageData(0,0,w,h).data,scale=Math.min(1,maxSide/Math.max(w,h)),ow=Math.max(1,Math.round(w*scale)),oh=Math.max(1,Math.round(h*scale));
 return {data:ow===w&&oh===h?src:terrainAreaSample(src,w,h,ow,oh),w:ow,h:oh};
}
function pigmentIndex(tile,x,z,span){return (Math.floor(mod(z/span,1)*tile.h)*tile.w+Math.floor(mod(x/span,1)*tile.w))*4;}
const terrainTongue=(x,z,n,cx,cz,rx,rz)=>1-smooth(.36,1.0,Math.hypot((x-cx)/rx,(z-cz)/rz)+n*.17);
export function arenaFloorWeights(x,z,out={}){
 const r=Math.hypot(x,z),n=Math.sin(x*.23+Math.cos(z*.14))*Math.cos(z*.31)+.5*Math.sin(x*.49-z*.21);
 const reclaim=Math.max(terrainTongue(x,z,n,-12.5,1.5,6.6,4.1),terrainTongue(x,z,n,4.0,-13.0,5.6,5.0),terrainTongue(x,z,n,13.0,-5.0,4.8,5.2));
 const worn=(1-smooth(9.7,15.6,r+n*3.6+1.2*Math.sin(x*.5+z*.33)))*(1-.68*reclaim);
 const approach=smooth(12.8,15,z)*(1-smooth(1.4,3.5,Math.abs(x-pathX(z)+.24*Math.sin(z*1.1))));
 const rock=Math.max(smooth(.53,1.35,n+.25*Math.sin(z*.64+x*.31))*(1-worn*.68),.73*terrainTongue(x,z,n,-9,-8,3.4,2.6),.56*terrainTongue(x,z,n,11,-10,3.4,2.2))*(1-approach*.94);
 const moss=smooth(-.16,.86,n+.33*Math.cos(x*.83+z*.4))*(1-worn*.75);
 const shore=1-smooth(1.01,1.27,poolDistance(x,z));
 out.rock=rock;out.worn=worn;out.approach=approach;out.moss=moss;out.shore=shore;return out;
}
function floorAtlas(T,images){
 const rock=readTile(images.dw_floor_rock),trail=readTile(images.dw_floor_trail),moss=readTile(images.dw_floor_moss),grass=readTile(images.dw_floor_grass),loam=readTile(images.dw_floor_loam);
 const n=1024,data=new Uint8Array(n*n*4),f={};
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=lerp(-34,34,(i+.5)/n),z=lerp(-34,34,(j+.5)/n);arenaFloorWeights(x,z,f);
  const a=pigmentIndex(rock,x+2,z-1,6.9),b=pigmentIndex(trail,x,z,7.7);
  const c=pigmentIndex(moss,x-1,z+2,7.2),d=pigmentIndex(grass,x+3,z,6.7),e=pigmentIndex(loam,x,z+4,8.6);
  const i0=(j*n+i)*4;
  for(let k=0;k<3;k++){
   const meadow=lerp(grass.data[d+k],moss.data[c+k],f.moss),bed=lerp(loam.data[e+k],trail.data[b+k],.32+.30*f.worn);
   const ground=lerp(meadow,bed,Math.max(f.worn,f.approach));
   data[i0+k]=byte(lerp(lerp(ground,rock.data[a+k],f.rock*.76),lerp(rock.data[a+k],moss.data[c+k],.32)*.72,f.shore*.9));
  }
  data[i0+3]=255;
 }
 const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.colorSpace=T.NoColorSpace;t.flipY=false;t.generateMipmaps=true;setTerrainFilters(T,t);t.needsUpdate=true;return t;
}
export async function buildSecretArena({T,sc,IM,ren},progress=()=>{}){
 const group=new T.Group();group.position.set(SA_X,0,SA_Z);group.name='Local weathered basin';group.visible=false;
 let threat=0,phase3=0,day=1,clock=0,reflectionLast=-Infinity,disposed=false,eyeCalm=false;
 const R=dwRand(0xc11302),rr=(a,b)=>lerp(a,b,R()),pick=a=>a[Math.floor(R()*a.length)];
 const ownTextures=[],materials=[],colorBindings=[],ownGeos=[],ownInstances=[],loader=new T.TextureLoader(),base=new URL('../../assets/game/deepwood_art/',import.meta.url);
 const owned=t=>{ownTextures.push(t);return t;};
 const geo=g=>{ownGeos.push(g);return g;};
 const createMap=(image,repeat=false)=>{const t=owned(new T.Texture(image));t.colorSpace=T.NoColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=Math.min(4,ren.capabilities.getMaxAnisotropy());if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;return t;};
 const source=async k=>{const t=await loader.loadAsync(new URL(k+'.png',base).href),image=t.image;t.dispose();return image;};
 const basic=(params={},type='stone')=>{const m=new T.MeshBasicMaterial(params);materials.push(m);colorBindings.push([m,m.color.clone(),type]);return m;};
 const Y=(x,z)=>arenaElevationLocal(x,z);
 const outerY=(x,z)=>{const depth=smooth(34,54,-z),notch=depth*(1-smooth(4.5,12.8,Math.abs(x-.27*(z-2))));return Y(x,z)+depth*(2.65+1.1*Math.sin(x*.18+z*.08))*(1-notch)-4.9*notch;};
 const skyU=createSkyUniforms(T),naturalLight=createSecretNaturalLighting(T,{skyU,origin:[SA_X,SA_Z],field:{x0:-34,z0:-34,x1:34,z1:34,elev:Y}});
 const bound=new Set();
 const nativeLit=(m,kind,gain=1,receiveCanopy=true)=>{naturalLight.bind(m,{kind,gain,receiveCanopy});bound.add(m);return m;};
 const put=(g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1,ry=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.y=ry;group.add(o);return o;};
 const tr=()=>new Promise(r=>setTimeout(r,0));
 progress(.07,'Following the faint path…');await tr();
 const keys=['dw_floor_rock','dw_floor_trail','dw_floor_moss','dw_floor_grass','dw_floor_loam','deepwood_karst_wrap_0','deepwood_karst_wrap_1','deepwood_karst_wrap_2'];
 const vistaKeys=['mountain_forested_ridge_0','mountain_forested_ridge_1','mountain_forested_ridge_2','mountain_ridge_0','mountain_ridge_1','mountain_erratic_0','mountain_erratic_1','ancient_tree_0','ancient_tree_1','ancient_tree_2'];
 const images=Object.fromEntries(await Promise.all([...keys,...vistaKeys].map(async k=>[k,await source(k)])));
 const groundMap=owned(floorAtlas(T,images));groundMap.anisotropy=Math.min(4,ren.capabilities.getMaxAnisotropy());
 const floor=nativeLit(basic({map:groundMap,vertexColors:true},'ground'),'ground',1.12);
 const rows=112,cols=108,vertices=[],uvs=[],colors=[],idx=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const x=lerp(-34,34,i/cols),z=lerp(-34,34,j/rows),y=Y(x,z);
  vertices.push(x,y,z);uvs.push((x+34)/68,(z+34)/68);
  const r=Math.hypot(x,z),rim=smooth(13,27,r),shade=1+.06*Math.sin(x*.24+z*.19)-.12*rim;
  colors.push(shade,shade*(1-.015*rim),shade*(1-.055*rim));
  if(i<cols&&j<rows){const a=j*(cols+1)+i;idx.push(a,a+cols+1,a+1,a+1,a+cols+1,a+cols+2);}
 }
 const g=geo(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
 const ground=put(g,floor);ground.name='Native woodland loam and worn dirt glade';
 // The vista must not stop at the playable boundary. Continue the actual
 // woodland banks with grounded native soil/grass over the valley slope.
 // Outside all reachable space, this mesh is art only; collision and pools
 // still use the original authoritative 68m arena lattice.
 const terrainRegions=[{x0:-34,x1:34,z0:-34,z1:34,nx:cols,nz:rows,fn:Y}];
 let groundFracture=null,groundRevision=0;
 const apronMat=nativeLit(basic({map:createMap(images.dw_floor_moss,true),vertexColors:true},'ground'),'ground',.93);
 function apron(x0,x1,z0,z1,nx=Math.ceil((x1-x0)/1.4),nz=Math.ceil((z1-z0)/1.4)){
  const p=[],uv=[],c=[],idx=[];
  terrainRegions.push({x0,x1,z0,z1,nx,nz,fn:outerY});
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const x=lerp(x0,x1,i/nx),z=lerp(z0,z1,j/nz);
   p.push(x,outerY(x,z),z);uv.push((x+1)/7.2,(z+2)/7.2);
   const dark=.82+.07*Math.sin(x*.47+z*.19);c.push(dark,dark,dark);
   if(i<nx&&j<nz){const a=j*(nx+1)+i;idx.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}
  }
  const mesh=geo(new T.BufferGeometry());mesh.setAttribute('position',new T.Float32BufferAttribute(p,3));mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mesh.setAttribute('color',new T.Float32BufferAttribute(c,3));mesh.setIndex(idx);mesh.computeVertexNormals();
  const o=put(mesh,apronMat);o.name='Continuous wooded valley terrain';
 }
 apron(-80,-34,-72,-34);apron(-34,34,-72,-34,cols);apron(34,80,-72,-34);
 apron(-80,-34,-34,34,undefined,rows);apron(34,80,-34,34,undefined,rows);
 apron(-80,-34,34,80);apron(-34,34,34,80,cols);apron(34,80,34,80);
 // Sample the same piecewise triangular height that is actually visible,
 // particularly important where the far bank slopes below the tarn.
 function meshHeight(x,z){
  const q=terrainRegions.find(g=>x>=g.x0&&x<=g.x1&&z>=g.z0&&z<=g.z1);
  if(!q)return outerY(x,z);
  if(q===terrainRegions[0]&&groundFracture)return groundFracture.sample(x,z);
  const dx=(q.x1-q.x0)/q.nx,dz=(q.z1-q.z0)/q.nz,u=(x-q.x0)/dx,v=(z-q.z0)/dz;
  const i=Math.min(q.nx-1,Math.floor(u)),j=Math.min(q.nz-1,Math.floor(v)),fx=u-i,fz=v-j,X=q.x0+i*dx,Z=q.z0+j*dz;
  const a=q.fn(X,Z),b=q.fn(X,Z+dz),c=q.fn(X+dx,Z),d=q.fn(X+dx,Z+dz);
  return fx+fz<=1?a+(c-a)*fx+(b-a)*fz:d+(b-d)*(1-fx)+(c-d)*(1-fz);
 }
 // Weathered rocky outcrops use the existing sculpted native karst mesh
 // and its painted pigment. Dark fissures, partly buried low shelves; no
 // monumental pale walls. The water and low-combat silhouette stay visible.
 const rockMats=keys.slice(5,8).map(k=>nativeLit(basic({map:createMap(images[k],true),side:T.DoubleSide,vertexColors:true},'stone'),'rock',.88));
 const rockGeos=[0,1,2,3,4,5].map(variant=>{
  const g=geo(createKarstGeometry(T,{variant,detail:true,kind:'cliff',aspect:2.5})),p=g.attributes.position,col=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const y=p.getY(i),v=.7+.3*smooth(.03,.58,y);col.set([v,v,v],i*3);}
  g.setAttribute('color',new T.BufferAttribute(col,3));return g;
 });
 const sites=[],trees=[],crownsAt=[];
 function limestone(x,z,rx,rz,height,v,rotation,baseY=Y(x,z)-.5){
  const o=put(rockGeos[v%6],rockMats[v%3],x,baseY,z,rx,height,rz,rotation);
  o.name='Mossy exposed bedrock';tagStaticShadow(o,{solid:true,range:36,extent:Math.max(rx,rz,height*.2)});
  sites.push({x,z,r:Math.max(rx,rz)*.8,h:height});return o;
 }
 const authoredCliffs=[[-25,-21,3.7,3.4,5.6],[-21,-27,3.2,2.6,8.1],[-16,-28,3,2.2,4.3],
 [18,-28,4.5,3.1,6.9],[24,-24,3.1,2.9,7.1],[27,-16,3.4,2.4,4.8],
 [-28,-9,3.6,2.9,3.5],[-29,1,3.2,2.2,3.2],[28,2,3.1,2.2,4.1],[29,12,3.1,2.5,3.2],
 [-25,18,2.1,1.8,1.3],[24,19,2.5,2.0,1.9],[-19,25,1.9,1.7,1.1],[20,26,2.2,1.7,1.5],
 [-15,-18,2.4,1.5,1.4],[13,-18,2.6,1.5,1.8],[-17,7,1.6,1.4,.9],[18.2,5,1.5,1.6,.8]];
 authoredCliffs.forEach((q,i)=>limestone(...q,i,rr(-1,1)));
 // The native cutout silhouettes are identical to the rest of the island.
 // Full trees preserve the authored boughs and roots, rather than grafting
 // bright randomly crossed crowns onto plain cylindrical trunks.
 const cards=new Map(),plane=geo(new T.PlaneGeometry(1,1)),dummy=new T.Object3D();
 const makeCard=key=>{
  if(cards.has(key))return cards.get(key);
  const im=IM[key]||images[key];if(!im)return null;
  const tex=nativeCutoutTexture(T,ren,im,{decontaminate:key.startsWith('fol_')});
  if(!IM[key])owned(tex);
  const kind=key.startsWith('rok_')||key.startsWith('mountain_erratic')?'rock':'foliage';
  const mat=nativeLit(basic({map:tex,side:T.DoubleSide,alphaTest:.43},kind==='rock'?'stone':'green'),kind,1.04,!/tree|banyan/.test(key));
  cards.set(key,{mat,list:[]});return cards.get(key);
 };
 const yaw=.26;
 const queue=(key,x,z,w,h,ry=yaw,y=meshHeight(x,z)+h*.5)=>{const c=makeCard(key);if(c)c.list.push({x,y,z,w,h,ry});};
 // Dense but carefully staged woodland: tall native silhouettes in the
 // distance, full medium trees and mixed shrubs on the side banks, lower
 // foreground to keep the player unobstructed.
 const ridgeLayers=[
  {key:vistaKeys[3],x:9,z:-112,w:137,h:34,y:-46},
  {key:vistaKeys[4],x:-28,z:-91,w:105,h:27,y:-35},
  {key:vistaKeys[2],x:35,z:-72,w:86,h:21,y:-23},
  {key:vistaKeys[0],x:-23,z:-56,w:62,h:13,y:-15},
  {key:vistaKeys[1],x:25,z:-62,w:79,h:16,y:-19},
 ];
 for(const q of ridgeLayers){
  const m=basic({map:createMap(images[q.key]),side:T.DoubleSide,alphaTest:.24,transparent:true,depthWrite:true,color:0xb1c7c7},'vista');
  const o=put(plane,m,q.x,q.y+q.h*.5,q.z,q.w,q.h,1,.16);o.name='Deepwood native ridge';
 }
 const vistaGap=(x,z)=>z<-21&&Math.abs(x-.27*(z-2))<(z<-34?8.8:6.8);
 const crowns=['fol_round_canopy_tree','fol_banyan_tree','fol_wide_branching_tree','fol_slim_canopy_tree','fol_young_tree'];
 const groundPlants=['fol_fern_clump','fol_low_wide_bush','fol_broadleaf_plant','fol_dense_bush','fol_flowering_bush','fol_white_wildflower_patch','fol_yellow_flower_patch','fol_tall_wild_grass','fol_creeping_groundcover'];
 function plantTree(x,z,h,key,baseY=meshHeight(x,z)-.12){
  const im=IM[key]||images[key];if(!im)return;
  const w=h*((im.naturalWidth||im.width)/(im.naturalHeight||im.height));
  queue(key,x,z,w,h,yaw+rr(-.12,.12),baseY+h*.5);
  trees.push({x,z,r:Math.max(.65,w*.14),h,w,y:baseY,key});
  const ancient=key.startsWith('ancient_tree');
  crownsAt.push({x,z,y:baseY+h*(ancient?.72:.39),w:w*.88,h:h*(ancient?.26:.57),ry:yaw});
 }
 for(const [i,q] of [[-24,-17,12],[-17,-21,10],[-20,-31,12.2],[15,-31,13],[20,-22,11],[27,-17,12],[-29,-8,15],[-21.9,-4.5,10.7],[-26,4,9],[-22,13,6.5],[-23,22,4.2],[29,22,3.8],[27,8,7],[24,-1,9]].entries())plantTree(q[0],q[1],q[2],i%3===0?'ancient_tree_'+(Math.floor(i/3)%3):crowns[i%crowns.length]);
 for(let i=0;i<150;i++){
   let x=rr(-34,34),z=rr(-44,29);
   if(x>17&&x<26&&z>6&&z<17)x=Math.min(33,x+8);
   if(x>8&&x<25&&z>16)x=Math.min(33,x+10);
   if(vistaGap(x,z))continue;
   const r=Math.hypot(x,z);
   if(r<20.7||z>10&&Math.abs(x-pathX(z))<13||poolDistance(x,z)<1.13||trees.some(p=>Math.hypot(x-p.x,z-p.z)<3.1))continue;
   const h=z>10?rr(3.1,5.7):rr(4.8,10.5);
   plantTree(x,z,h,pick(crowns),meshHeight(x,z)-.14);
 }
 // Staggered outer stand: grounded on the continuation, with irregular
 // gaps between leafy canopies and a low bank of native ferns behind tarn.
 for(let i=0;i<76;i++){
  const x=rr(-51,51),z=rr(-54,-34.5);
  if(vistaGap(x,z)||trees.some(p=>Math.hypot(x-p.x,z-p.z)<3.8))continue;
  const h=rr(4.8,11.7),key=pick(crowns);
  plantTree(x,z,h,key);
  for(let j=0;j<8;j++){const px=x+rr(-2.8,2.8),pz=z+rr(-2.1,2.1),ph=rr(.46,1.28);
   if(pz<-34)queue(pick(groundPlants),px,pz,ph*rr(1.2,2.1),ph,yaw+rr(-.2,.2),meshHeight(px,pz)+ph*.5);}
 }
 naturalLight.populate(crownsAt,trees);
 const rocks=['rok_01','rok_02','rok_03','rok_04','rok_05','rok_08','rok_09','mountain_erratic_0','mountain_erratic_1'];
 // Cluster rocks in shoreline pockets. Intruding plants and native dark
 // stones visually break the border instead of building a circular fence.
 const pockets=[[-19,-9],[19,-10],[-13,-21],[10,-21],[-22,3],[22,4],[-11,23],[13,24],[-24,13],[25,13]];
 for(const [cx,cz] of pockets)for(let i=0;i<9;i++){
  const x=cx+rr(-3.5,3.5),z=cz+rr(-2.7,2.7),r=Math.hypot(x,z);
  if(r<17.4||poolDistance(x,z)<.90||z>14&&Math.abs(x-pathX(z))<4.5)continue;
  const h=rr(.32,1.35),w=h*rr(1.05,1.65);queue(pick(rocks),x,z,w,h,yaw+rr(-.18,.18));
  sites.push({x,z,r:w*.5,h});
 }
 // Low meadow in the vista window: do not replace the removed canopy with
 // an unpainted bare slope. Native shrubs, reed clusters and dark fragmented
 // rocks follow the actual descending valley mesh, leaving sky visible above.
 for(let i=0;i<720;i++){
  const z=rr(-62,-30.5),x=.27*(z-2)+rr(-11.5,11.5);
  if(!vistaGap(x,z)||poolDistance(x,z)<1.025||R()>.76)continue;
  const h=rr(.25,.92),key=i%19===0?pick(['mountain_erratic_0','mountain_erratic_1']):pick(groundPlants);
  queue(key,x,z,h*rr(1.2,2.0),h,yaw+rr(-.18,.18),meshHeight(x,z)+h*.5);
 }
 // Sparse low vegetation on the extended approach banks hides the edge
 // of the art-only valley terrain while leaving the entry path uninterrupted.
 for(let i=0;i<750;i++){
  const x=rr(-39,39),z=rr(31,47);
  if(Math.abs(x-pathX(z))<5.5||R()>.68)continue;
  const h=rr(.22,.72);queue(pick(groundPlants),x,z,h*rr(1.2,2.2),h,yaw+rr(-.16,.16));
 }
 // Compact native leafy clusters follow the organic meadow edge. Exposed
 // trail remains plain, with occasional low tufts on worn ground. Dense
 // greenery is localized to the sheltered banks and old-growth understory.
 for(let i=0;i<7200;i++){
  const x=rr(-33,33),z=rr(-33,31),r=Math.hypot(x,z),f=arenaFloorWeights(x,z);
  if(z>13&&Math.abs(x-pathX(z))<3.5||padLocal(x,z)<1.7||poolDistance(x,z)<.98)continue;
  if(r<14&&R()>.045*(1-f.worn))continue;
  const outer=r>17.2,canopy=trees.some(p=>Math.hypot(x-p.x,z-p.z)<p.r*3.9);
  const density=outer?(canopy?.93:.72):.44*(1-f.worn)+.04;
  if(R()>density*(.65+.35*Math.sin(x*.62+z*.41)**2))continue;
  const key=outer?pick(groundPlants):pick(['fol_tall_wild_grass','fol_creeping_groundcover','fol_white_wildflower_patch','fol_fern_clump']);
  const h=outer?(z>10?rr(.30,.82):rr(.35,1.28)):rr(.10,.26);
  queue(key,x,z,h*rr(1.2,2.2),h,yaw+rr(-.15,.15));
 }
 // A few authored riparian plant stands put recognizable taller silhouettes
 // among the low native carpets. The shore is not a row of evenly-sized
 // shrubs: reeds and large ferns form asymmetrical pockets on dry land.
 for(const [i,p] of SA_POOLS.entries())for(let j=0;j<55;j++){
  const a=j/55*TAU+rr(-.05,.05),off=rr(1.025,1.24),x=p.x+Math.cos(a)*p.rx*off,z=p.z+Math.sin(a)*p.rz*off,r=Math.hypot(x,z);
  if(r<17.65||poolDistance(x,z)<1.01||z>7&&x>15||R()>.54+.35*Math.sin(a*2.4+i)**2)continue;
  const h=rr(.62,1.46),key=pick(['fol_marsh_reeds','fol_cattails','fol_tall_wild_grass','fol_fern_clump']);
  queue(key,x,z,h*rr(.78,1.22),h,yaw+rr(-.2,.2));
 }
 // Fallen painted branches and very small loose stones make the soil look
 // like a used woodland, but never create a fake collision/roll obstacle.
 for(let i=0;i<64;i++){
  const x=rr(-17,17),z=rr(-17,23),r=Math.hypot(x,z),f=arenaFloorWeights(x,z);
  if(padLocal(x,z)<2||r<8||r<13&&R()>.36||z>13&&Math.abs(x-pathX(z))<2.8||poolDistance(x,z)<1.05)continue;
  const branch=r>16.5&&R()<.37,h=branch?rr(.18,.33):rr(.07,.16),w=branch?h*rr(5,7):h*rr(1.3,1.9);
  queue(branch?'fol_fallen_leafy_branch':pick(['rok_01','rok_02','rok_03','rok_04']),x,z,w,h,yaw+rr(-.18,.17));
 }
 for(const [key,c] of cards){
  if(!c.list.length)continue;const m=new T.InstancedMesh(plane,c.mat,c.list.length);m.name=key;
  for(let i=0;i<c.list.length;i++){const q=c.list[i];dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(0,q.ry,0);dummy.scale.set(q.w,q.h,1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}
  m.computeBoundingSphere();group.add(m);ownInstances.push(m);
 }
 // Reuse Deepwood's physically planted painted grass blades. They fill
 // the meadow margins with actual depth and irregular clusters (never
 // vertical cards everywhere), leaving the combat track clearly readable.
 const bladeImage=IM.fol_tall_wild_grass;
 let grassClumps=0,grassTriangles=0;
 if(bladeImage&&(bladeImage.naturalWidth||bladeImage.width)>=64){
  const source=readTile(bladeImage,Math.max(bladeImage.width,bladeImage.height));
  const strips=extractNativeBladeAtlas(source.data,source.w,source.h);
  const blades=owned(new T.DataTexture(strips.bytes,strips.width,strips.height,T.RGBAFormat,T.UnsignedByteType));
  blades.colorSpace=T.NoColorSpace;blades.magFilter=T.NearestFilter;blades.minFilter=T.NearestMipmapLinearFilter;blades.generateMipmaps=true;blades.needsUpdate=true;
  const mat=nativeLit(basic({map:blades,side:T.DoubleSide,vertexColors:true},'green'),'foliage',.98);
  const gs=dwRand(0x8a193021),uniform=(a,b)=>lerp(a,b,gs()),chunks=new Map();
  for(let z=-32;z<31;z+=.55)for(let x=-32;x<32;x+=.55){
   const px=x+uniform(0,.55),pz=z+uniform(0,.55),r=Math.hypot(px,pz),f=arenaFloorWeights(px,pz);
   if(padLocal(px,pz)<1.6||poolDistance(px,pz)<1.018||pz>13&&Math.abs(px-pathX(pz))<2.2||r<8.8)continue;
   if(trees.some(q=>Math.hypot(px-q.x,pz-q.z)<q.r*.9)||sites.some(q=>Math.hypot(px-q.x,pz-q.z)<q.r*.8))continue;
   const habitat=r>17.1?.78:.52*(1-f.worn),patch=.52+.42*Math.sin(px*.4+pz*.26)**2;
   if(gs()>habitat*patch*(1-f.rock*.68))continue;
   const h=r<17.3?uniform(.10,.23):uniform(.28,.81),spread=r<17.3?uniform(.42,.67):uniform(.83,1.36);
   const ix=Math.floor(px/16),iz=Math.floor(pz/16),key=ix+','+iz;
   if(!chunks.has(key))chunks.set(key,[]);
   chunks.get(key).push({x:px,z:pz,y:meshHeight(px,pz)-.05,h,spread,ry:uniform(0,TAU),shade:uniform(.88,1.08)});
  }
  const grassGeo=geo(createGrassClumpGeometry(T,{variant:1,detail:false})),grassNear=geo(createGrassClumpGeometry(T,{variant:1,detail:true})),tone=new T.Color();
  for(const [k,c] of chunks){
   const [ix,iz]=k.split(',').map(Number),detail=Math.hypot((ix+.5)*16,(iz+.5)*16)<29;
   const clumpGeo=detail?grassNear:grassGeo,obj=new T.InstancedMesh(clumpGeo,mat,c.length);obj.name='Rooted native meadow grass '+k;
   c.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.ry,0);dummy.scale.set(p.spread,p.h,p.spread);dummy.updateMatrix();obj.setMatrixAt(i,dummy.matrix);tone.setRGB(p.shade,p.shade,p.shade);obj.setColorAt(i,tone);});
   obj.computeBoundingSphere();group.add(obj);ownInstances.push(obj);grassClumps+=c.length;grassTriangles+=clumpGeo.index.count/3*c.length;
  }
 }
 // Low weathered resonator slabs set into the dry ground. They are
 // physical affordances but never walls or blockers. Activation is owned
 // by the encounter runtime; visual affordance tracks threat only.
 const anchors=[];
 for(const [i,p] of SA_ANCHORS.entries()){
  const x=p.x-SA_X,z=p.z-SA_Z,y=Y(x,z);
  const plinth=put(rockGeos[3],rockMats[1],x,y-.08,z,1.0,.36,.87,.55+i);
  plinth.name='Low stone resonator';
  const bronze=basic({color:0x55524b},'stone');
  const disc=put(geo(new T.CylinderGeometry(.52,.59,.11,16)),bronze,x,y+.26,z);disc.name='Weathered resonator plate';
  const ring=put(geo(new T.TorusGeometry(.38,.033,6,24)),basic({color:0xa19a7c},'anchor'),x,y+.322,z);ring.rotation.x=-Math.PI/2;
  // Recharge reads as physically broken/incomplete rim, not a color-only
  // indicator. Both meshes are allocated once; exactly one is visible.
  const spentRing=put(geo(new T.TorusGeometry(.36,.028,6,16,Math.PI*1.37)),basic({color:0x746f5e},'anchor'),x,y+.322,z);
  spentRing.rotation.x=-Math.PI/2;spentRing.rotation.z=Math.PI*.31;spentRing.visible=false;
  spentRing.name='Incomplete resonator rim while recovering';
  anchors.push({...p,y,mesh:plinth,ring,spentRing,ready:true});
 }
 function setAnchorStatus(statuses=[]){
  for(let i=0;i<anchors.length;i++){
   const a=anchors[i],s=statuses?.[i],ready=s?.ready!==false;
   a.ready=ready;a.ring.visible=ready;a.spentRing.visible=!ready;
   // A ready but strained resonator gives visibly weaker feedback. Its full
   // rim says it can be used; the smaller dimmer rim says the vibration is
   // diminished, without an RPG damage number or prescribed route.
   const weak=s?.nextYield===1;
   a.ring.scale.setScalar(weak?.75:1);a.ring.material.transparent=true;a.ring.material.opacity=weak?.58:1;
   const strain=Number.isFinite(s?.strain)?sat(s.strain):0;
   a.spentRing.scale.setScalar(1-.12*strain);
  }
 }
 // Sculpted terrain and static contacts share the same local coordinates.
 // Bake once at the actual floor vertices, preserving the painted RGB values
 // and the clear combat region without extra translucent planes/draws.
 const terrainContact={rocks:sites,trees,anchors:SA_ANCHORS.map(p=>({x:p.x-SA_X,z:p.z-SA_Z}))};
 const floorColor=g.attributes.color;
 for(let i=0;i<floorColor.count;i++){
  const x=g.attributes.position.getX(i),z=g.attributes.position.getZ(i),c=arenaGroundContact(x,z,terrainContact);
  floorColor.setXYZ(i,floorColor.getX(i)*c,floorColor.getY(i)*c,floorColor.getZ(i)*c);
 }
 floorColor.needsUpdate=true;
 const exposedGroundRock=nativeLit(basic({map:createMap(images.dw_floor_rock,true),vertexColors:true,color:0xd8cbb5},'stone'),'rock',1.28);
 const exposedGroundCuts=nativeLit(basic({map:groundMap,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1},'ground'),'ground',1.12);
 groundFracture=createSecretGroundFracture(T,{geometry:g,material:floor,chipMaterial:exposedGroundRock,scarMaterial:exposedGroundCuts,group,
  grid:{x0:-34,x1:34,z0:-34,z1:34,cols,rows},
  protectedSites:SA_ANCHORS.map(p=>({x:p.x-SA_X,z:p.z-SA_Z,clear:1.15}))});
 progress(.57,'A wooded tarn…');await tr();
 // Reflection camera is shared because both coves have the same water
 // height. The actual above-water trees, rocks and actors are sampled.
 const mirrorRT=new T.WebGLRenderTarget(384,256,{depthBuffer:true,stencilBuffer:false});
 const mirrorVP=new T.Matrix4(),mirrorReady={value:0};
 const water=createSecretWater(T,{skyU,terrain:ground.geometry,cols,rows,waterY:WATER_Y,origin:[SA_X,SA_Z],mirrorTexture:mirrorRT.texture,mirrorVP,mirrorReady});
 const pools=SA_POOLS.map(p=>{const m=water.material(p);materials.push(m);const o=put(plane,m,p.x,WATER_Y,p.z,p.rx*2.20,p.rz*2.20,1);o.rotation.x=-Math.PI/2;o.renderOrder=4;o.name=p.blood?'Rear reflecting tarn':'Reflecting shaded woodland pool';return o;});
 // An actual dome and local lighting changes; no CSS or global fog filter.
 const sky=createSky(T,skyU);sky.scale.setScalar(.62);geo(sky.geometry);materials.push(sky.material);group.add(sky);
 const mirrorClip=new T.Plane(new T.Vector3(0,1,0),-WATER_Y),mirrorCam=new T.PerspectiveCamera(),forward=new T.Vector3(),up=new T.Vector3(),at=new T.Vector3(),quat=new T.Quaternion(),clipVP=new T.Matrix4(),fr=new T.Frustum(),oldColor=new T.Color();
 function renderReflections(renderer,cam,{quality=2}={}){
  if(quality===0){mirrorReady.value=0;reflectionLast=-Infinity;return;}
  if(!group.visible||performance.now()-reflectionLast<125)return;
  clipVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(clipVP);
  if(!pools.some(p=>{p.updateWorldMatrix(true,false);return fr.intersectsObject(p)}))return;
  reflectionLast=performance.now();
  cam.getWorldPosition(mirrorCam.position);mirrorCam.position.y=2*WATER_Y-mirrorCam.position.y;
  cam.getWorldDirection(forward);forward.y=-forward.y;cam.getWorldQuaternion(quat);up.set(0,1,0).applyQuaternion(quat);up.y=-up.y;mirrorCam.up.copy(up);at.copy(mirrorCam.position).add(forward);mirrorCam.lookAt(at);
  mirrorCam.updateMatrixWorld();mirrorCam.projectionMatrix.copy(cam.projectionMatrix);mirrorCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),xr=renderer.xr.enabled,shadow=renderer.shadowMap.autoUpdate,planes=renderer.clippingPlanes,skyPos=sky.position.clone();renderer.getClearColor(oldColor);
  try{renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.clippingPlanes=[...planes,mirrorClip];pools.forEach(p=>p.visible=false);
   sky.position.set(mirrorCam.position.x-SA_X,mirrorCam.position.y,mirrorCam.position.z-SA_Z);renderer.setRenderTarget(mirrorRT);renderer.render(sc,mirrorCam);mirrorVP.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);mirrorReady.value=1;
  }catch(e){mirrorReady.value=0;}
  finally{pools.forEach(p=>p.visible=true);sky.position.copy(skyPos);renderer.setRenderTarget(target);renderer.setClearColor(oldColor,alpha);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadow;renderer.clippingPlanes=planes;}
 }
 // Flecks of pale gold pollen and tiny petals drift in the sanctuary. They
 // stop during the transformation rather than becoming cheap horror glitter.
 const petalCount=144,positions=new Float32Array(petalCount*3),petalOrigins=[];
 for(let i=0;i<petalCount;i++)petalOrigins.push({x:rr(-18,18),z:rr(-16,26),y:rr(.25,4.4),phase:rr(0,TAU),speed:rr(.18,.5)});
 const petalGeo=geo(new T.BufferGeometry());petalGeo.setAttribute('position',new T.BufferAttribute(positions,3));
 const petalMat=new T.PointsMaterial({color:0xf7ddb1,size:.045,transparent:true,opacity:.69,depthWrite:false});materials.push(petalMat);
 const petals=new T.Points(petalGeo,petalMat);petals.frustumCulled=false;group.add(petals);
 // World-space witnesses: three individually painted, pixel-cluster eye
 // designs. Near-black sclera/iris are picked out by a worn red-grey socket
 // and a tiny dull catchlight, never brilliant HUD-red or a billboard overlay.
 // Their planes stand beyond reachable combat space and can be occluded by
 // actual limestone/foliage. The near-camera hemisphere is omitted so none
 // sit in front of the Drifter or telegraphs.
 const witnessRand=dwRand(0xb07313),wr=(a,b)=>lerp(a,b,witnessRand());
 const witnessGroup=new T.Group();witnessGroup.name='Perimeter witness eyes';group.add(witnessGroup);
 const eyeW=48,eyeH=24,witnessBatches=[],eyeDummy=new T.Object3D();
 function eyeTexture(variant){
  const data=new Uint8Array(eyeW*eyeH*4);
  const ink=(x,y,c,a=255)=>{const i=(y*eyeW+x)*4;data.set([c[0],c[1],c[2],a],i);};
  for(let y=0;y<eyeH;y++)for(let x=0;x<eyeW;x++){
   const u=(x+.5-eyeW*.5)/(eyeW*.45),v=(y+.5-eyeH*.5)/(eyeH*.44);
   const r=Math.abs(u),bend=(variant-1)*u*.13+.08*Math.sin(u*5+variant),d=Math.abs(v-bend);
   // Pointed lid tips, asymmetric inner sockets; irregular edge pixels
   // break repetition across the separate world placements.
   const lid=Math.max(0,1-r*r)*(.88-.15*r),noise=.026*Math.sin(x*1.7+y*2.4+variant*3);
   const iris=Math.hypot((u-(variant-1)*.07)*1.76,(v-bend)*1.02);
   if(r>1.06||d>lid+.135+noise)continue;
   if(r>.98||d>lid+.07+noise){ink(x,y,[24,5,9],120);continue;}
   if(d>lid-.02+noise){ink(x,y,[166,87,79],244);continue;}
   if(d>lid-.155+noise){ink(x,y,[88,38,39],255);continue;}
   if(iris<.56){ink(x,y,[2,2,5]);continue;}
   if(iris<.76){ink(x,y,[14,9,13]);continue;}
   // Embers trapped under the eyelid outline the black eye itself.
   const grain=(x*7+y*11+variant*13)%11;
   ink(x,y,grain<2?[85,49,48]:grain<6?[58,25,30]:[30,12,17]);
  }
  // One muted catchlight just inside the black pupil, independent of
  // direction from the actual sun, reads as a witnessing eye.
  const xx=18+variant*2,yy=8+variant;
  ink(xx,yy,[178,125,111],240);ink(xx+1,yy,[132,86,75],240);ink(xx,yy+1,[98,57,52],240);ink(xx+1,yy+1,[58,35,33],240);
  const t=owned(new T.DataTexture(data,eyeW,eyeH,T.RGBAFormat));t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
 }
 // Arc of low witnesses + sparse, larger sky-watchers. Separation is
 // irregular, not a repeating wall pattern. Floor/corridor stays empty.
 const witnessSites=[];
 for(let i=0;i<32;i++){
  const a=i*TAU/32+wr(-.075,.075),r=wr(19.4,22.5),x=Math.cos(a)*r,z=Math.sin(a)*r;
  if(z>14&&Math.abs(x)<9)continue;
  witnessSites.push({x,z,y:Math.max(.2,Y(x,z))+wr(2.3,5.8),w:wr(1.5,3.1),h:wr(.70,1.28),roll:wr(-.16,.16),phase:wr(0,TAU),period:wr(4.5,8.8),variant:i%3});
 }
 for(let i=0;i<9;i++){
  const a=i*TAU/9+wr(-.17,.17),r=wr(23.1,28.8),x=Math.cos(a)*r,z=Math.sin(a)*r;
  if(z>15&&Math.abs(x)<8)continue;
  witnessSites.push({x,z,y:wr(7.7,13.4),w:wr(2.5,4.4),h:wr(1.05,1.9),roll:wr(-.20,.20),phase:wr(0,TAU),period:wr(6.0,10),variant:(i+1)%3});
 }
 // Irregular witnesses among the far canopy and rock pockets remain visible
 // in the actual duel shot even when the high sky eyes fall outside its frame.
 for(const [i,q] of [[-14.0,-13.5,2.8],[-8.7,-16.8,3.5],[-1.8,-18.7,2.7],[8.5,-16.4,3.2],[15.2,-10.6,2.9]].entries()){
  const [x,z,h]=q;witnessSites.push({x,z,y:meshHeight(x,z)+h,w:wr(1.8,2.8),h:wr(.68,1.05),roll:wr(-.16,.15),phase:wr(0,TAU),period:wr(5.3,9.2),variant:i%3});
 }
 // A handful of low rim witnesses remain visible on narrow/zoomed
 // mobile views, still beyond the collision radius and above vegetation.
 for(let i=0;i<8;i++){
  const a=i*TAU/8+wr(-.045,.045),r=wr(17.9,18.45),x=Math.cos(a)*r,z=Math.sin(a)*r;
  if(z>14&&Math.abs(x)<8)continue;
  witnessSites.push({x,z,y:Math.max(.17,Y(x,z))+wr(1.25,1.80),w:wr(1.9,2.7),h:wr(.75,1.10),roll:wr(-.13,.13),phase:wr(0,TAU),period:wr(5.8,9.4),variant:(i+2)%3});
 }
 let eyeViewX=1,eyeViewZ=1,eyeTime=0,eyePlayerX=0,eyePlayerZ=0;
 function applyWitnesses(t=eyeTime){
  witnessGroup.visible=phase3>.002;
  for(const b of witnessBatches){
   b.mesh.material.opacity=smooth(0,.88,phase3)*.94;
   for(let i=0;i<b.sites.length;i++){
    const q=b.sites[i],dx=q.x-eyePlayerX,dz=q.z-eyePlayerZ,front=(dx*eyeViewX+dz*eyeViewZ)/(Math.hypot(dx,dz)*Math.hypot(eyeViewX,eyeViewZ)||1);
    // Keep only the far and lateral arc; an eye in the foreground would
    // become a gameplay obstruction at the low camera angle.
    const far=smooth(.28,-.05,front);
    const start=(q.phase/TAU)*.34,appear=smooth(start,start+.36,phase3);
    const blink=eyeCalm?1:1-.87*Math.pow(Math.max(0,Math.cos(t*TAU/q.period+q.phase)),32);
    const size=Math.max(.0001,appear*far);
    eyeDummy.position.set(q.x,q.y,q.z);
    const d=Math.hypot(dx,dz)||1,cv=Math.hypot(eyeViewX,eyeViewZ)||1;
    eyeDummy.rotation.set(0,Math.atan2(-dx/d+.72*eyeViewX/cv,-dz/d+.72*eyeViewZ/cv),q.roll);
    eyeDummy.scale.set(q.w*size,q.h*size*blink,1);eyeDummy.updateMatrix();
    b.mesh.setMatrixAt(i,eyeDummy.matrix);
   }
   b.mesh.instanceMatrix.needsUpdate=true;
  }
 }
 for(let v=0;v<3;v++){
  const sites=witnessSites.filter(q=>q.variant===v),mat=new T.MeshBasicMaterial({map:eyeTexture(v),side:T.DoubleSide,transparent:true,depthWrite:false,alphaTest:.03,opacity:0,color:0xffffff});
  materials.push(mat);
  const mesh=new T.InstancedMesh(plane,mat,sites.length);mesh.name='Witness eyes '+v;mesh.renderOrder=7;mesh.frustumCulled=false;
  witnessGroup.add(mesh);ownInstances.push(mesh);witnessBatches.push({mesh,sites});
 }
 applyWitnesses();
 // Color multipliers are local to the arena. Terrain remains legible when
 // the sky and stone turn red, and the anchor plates remain distinct.
 const normalColors={ground:[1,1,1],green:[1,1,1],wood:[1,1,1],stone:[1,1,1],anchor:[1.4,1.31,1.20],vista:[1.07,1.10,1.11]};
 const dangerColors={ground:[.99,.78,.72],green:[.72,.55,.53],wood:[.78,.59,.55],stone:[1.05,.74,.68],anchor:[1.33,.80,.60],vista:[1.06,.58,.62]};
 function applyThreat(){
  for(const [m,baseCol,type] of colorBindings){if(bound.has(m))continue;const n=normalColors[type],d=dangerColors[type],light=lerp(.56,1,day),sceneLight=lerp(light,1,threat);
   // The red pressure rises without reducing the core floor or anchor
   // contrast; the latter stays a warm, distinct interactive affordance.
   const red=type==='anchor'?1:lerp(1,1.09,phase3),cool=type==='anchor'?1:lerp(1,.88,phase3);
   m.color.setRGB(baseCol.r*lerp(n[0],d[0],threat)*sceneLight*red,baseCol.g*lerp(n[1],d[1],threat)*sceneLight*cool,baseCol.b*lerp(n[2],d[2],threat)*sceneLight*cool);
  }
  petalMat.opacity=.71*(1-threat);petals.visible=threat<.985;
 }
 function update(t,cam,W,TOD,fog,opts={}){
  clock=Number.isFinite(t)?t:clock;
  day=sat(TOD?.daylight??1);
  skyU.uEvent.value=0;
  syncSkyUniforms(skyU,TOD,W,clock,fog);
  // Reuse shared cloud model and its time/weather. Red light is local to
  // this map's celestial dome, not a weather flag mutating other maps.
  if(threat>.001){
   skyU.uEvent.value=Math.max(skyU.uEvent.value,threat);
   skyU.uZenith.value.set(lerp(.13,.29,phase3),lerp(.012,.002,phase3),lerp(.019,.006,phase3));skyU.uHorizon.value.set(lerp(.32,.67,phase3),lerp(.023,.008,phase3),lerp(.035,.014,phase3));
   skyU.uSunTint.value.set(lerp(1.20,1.50,phase3),lerp(.095,.032,phase3),lerp(.08,.041,phase3));skyU.uMoonTint.value.set(lerp(.56,.80,phase3),lerp(.07,.018,phase3),lerp(.09,.037,phase3));
   skyU.uCov.value=lerp(skyU.uCov.value,lerp(.88,.96,phase3),threat);skyU.uCloud.value=skyU.uCov.value;skyU.uBlack.value=lerp(skyU.uBlack.value,lerp(.42,.30,phase3),threat);
  }
  naturalLight.update(TOD,W,clock,{...opts,threat,phase3});
  sky.position.set(cam.x-SA_X,cam.y,cam.z-SA_Z);water.update(W,clock,{sway:opts.sway!==false,eventRain:phase3*.82});applyThreat();
  const px=opts.player?.x??SA_X,pz=opts.player?.z??SA_Z,dx=cam.x-px,dz=cam.z-pz;
  eyePlayerX=px-SA_X;eyePlayerZ=pz-SA_Z;if(Math.hypot(dx,dz)>.1){eyeViewX=dx;eyeViewZ=dz;}applyWitnesses(eyeTime);
  for(let i=0;i<petalCount;i++){const p=petalOrigins[i],t=opts.sway===false?0:clock;positions[3*i]=p.x+.85*Math.sin(p.phase+t*p.speed);positions[3*i+1]=Y(p.x,p.z)+p.y+.23*Math.sin(t*.47+p.phase);positions[3*i+2]=p.z+.56*Math.sin(t*p.speed*.66+p.phase);}
  petalGeo.attributes.position.needsUpdate=true;
 }
 const api={
  group,ground,center:SA_CENTER,pond:secretPondSites(SA_CENTER),radius:SA_RADIUS,trigger:SA_TRIGGER,retreat:SA_RETREAT,anchors,spawn:SA_SPAWN,bounds:SA_BOUNDS,exit:SA_EXIT,
  amb:[1.04,1.06,1.02],fog:0x637b78,fogD:.0062,skyYaw:0,air:{shelter:.3,hiss:.68,patter:1.18,roar:.7,wind:.65},shadowCasters:[],weatherTrees:[],
  objects:[{...SA_EXIT,t:'f',to:8,n:'Back along the narrow path'}],
  col:clampArenaWorld,elev:(x,z)=>meshHeight(x-SA_X,z-SA_Z),surfaceAt:arenaSurfaceAt,
  canBossMove(from,to,radius=SECRET_BOSS_CFG.bodyRadius){
   if(!from||!to||![from.x,from.z,to.x,to.z,radius].every(Number.isFinite)||radius<0||radius>2)return false;
   const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.24));
   for(let i=0;i<=n;i++){
    const k=i/n,x=lerp(from.x,to.x,k),z=lerp(from.z,to.z,k);
    // Boss remains on the dry circular floor, never follows the retreat
    // corridor or walks into water. Fractures are low traversable relief.
    if(Math.hypot(x-SA_X,z-SA_Z)>Math.min(SA_RADIUS-radius,SECRET_BOSS_CFG.radius)+1e-5)return false;
    const q=clampArenaWorld({x,z},radius);
    if(Math.hypot(q.x-x,q.z-z)>.02)return false;
   }
   return true;
  },
  get groundRevision(){return groundRevision;},
  fractureGround({x,z,kind='landing',seed,id}={}){
   const result=groundFracture.fracture({x:x-SA_X,z:z-SA_Z,kind,seed,id});
   if(result.applied){groundRevision++;reflectionLast=-Infinity;return {...result,center:{x,z}};}
   return result;
  },
  resetGroundFracture(){if(!groundFracture.reset())return false;groundRevision++;reflectionLast=-Infinity;return true;},
  setAnchorStatus,
  routePoint(x,z,gx=SA_EXIT.x,gz=SA_EXIT.z){if(gz>SA_Z+20&&z<SA_Z+17)return{x:SA_X,z:SA_Z+16,final:false};if(gz>SA_Z+20&&z<SA_Z+22)return{x:SA_X+pathX(22),z:SA_Z+22,final:false};return{x:gx,z:gz,final:true};},
  pose(P,pos,tgt){pos.set(P.x+8,9,P.z+11);tgt.set(P.x-4,1.6,P.z-8);return Math.PI/4;},
  setThreat(n){const target=sat(Number.isFinite(n)?n:0);if(target!==threat){threat=target;water.setThreat(target);applyThreat();}},
  pondDisturbance(kind,x,z){water.disturb(kind,x-SA_X,z-SA_Z);},
  setPhase3(n,{calm=false,reducedMotion=false,time=clock}={}){const target=sat(Number.isFinite(n)?n:0),quiet=!!(calm||reducedMotion);eyeTime=Number.isFinite(time)?time:eyeTime;if(target===phase3&&quiet===eyeCalm)return;phase3=target;eyeCalm=quiet;applyThreat();applyWitnesses(eyeTime);},
  setVisible(v){group.visible=!!v;if(!v){setAnchorStatus();api.setPhase3(0);api.setThreat(0);water.clearDisturbance();mirrorReady.value=0;reflectionLast=-Infinity;}},
  reset(){setAnchorStatus();api.setPhase3(0);api.setThreat(0);water.clearDisturbance();mirrorReady.value=0;reflectionLast=-Infinity;},
  renderReflections,update,
  dispose(){if(disposed)return;disposed=true;groundFracture.dispose();group.removeFromParent();ownInstances.forEach(o=>o.dispose());ownTextures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());ownGeos.forEach(g=>g.dispose());mirrorRT.dispose();water.dispose();naturalLight.dispose();group.clear();},
  _debug:{sites,trees,crownsAt,canopy:naturalLight.canopy,pools,witnessSites,witnessGroup,skyU,triangles:g.index.count/3,geometryCount:ownGeos.length,grassClumps,grassTriangles,cards:[...cards.values()].reduce((n,c)=>n+c.list.length,0),groundFractureStats:()=>groundFracture.stats()}
 };
 applyThreat();sc.add(group);progress(1,'A quiet clearing.');return api;
}
export const buildSecretArea=buildSecretArena;
