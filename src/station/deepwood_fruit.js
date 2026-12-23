// Deepwood fruit populations: real rooted apple tree geometry with painted
// crown sprites, and low, irregular native berry growth. Each harvestable
// plant has a separate walk-side interaction point and visible ripe/bare art.
import {DEEPWOOD_FRUIT_SITES,deepwoodForageType} from './deepwood_fruit_data.js';
import {DW_X,DW_Z,dwRand,dwNearest,dwElevation,dwLakeDistance,dwClampLocal} from './deepwood_layout.js';
import {attachSolidDeepwoodTrees} from './deepwood_tree_mesh.js';
import {nativeCutoutTexture,paintedRelief} from './deepwood_native_art.js';
import {DEEPWOOD_APPLE_ATLAS} from './deepwood_apple_atlas.js';
const BASE=new URL('../../assets/game/deepwood_art/',import.meta.url), TAU=2*Math.PI;
const rr=(r,a,b)=>a+(b-a)*r();
export function planDeepwoodFruit({trees=[],rockSites=[],pillars=[],seed=0x4fa2e}={}){
 const R=dwRand(seed),sites=[];
 const room=(x,z,r)=>{
  if(dwLakeDistance(x,z)<r+1.7||x<-77||x>83||z<-243||z>23)return false;
  if(trees.some(t=>Math.hypot(x-t.x,z-t.z)<r+t.r*1.07+.28))return false;
  if(rockSites.some(t=>Math.hypot(x-t.x,z-t.z)<r+t.r+.3))return false;
  if(pillars.some(t=>Math.hypot(x-t.x,z-t.z)<r+Math.max(t.sx,t.sz)*.78))return false;
  return !sites.some(t=>Math.hypot(x-t.x,z-t.z)<r+t.r+.65);
 };
 for(const def of DEEPWOOD_FRUIT_SITES){
  const apple=def.species==='apple',h=apple?rr(R,5.4,7.1):rr(R,.92,1.48);
  const r=apple?rr(R,.32,.52):rr(R,.50,.80),w=h*(def.species==='redberry'?1.73:1.3);
  let best=null;
  // Search irregular along-trail locations but insist on the intended path.
  // Plant on the shoulder, never in the travel tread; the approach point is
  // in the player's actual clampable corridor, not inside the trunk/bush.
  for(let j=0;j<220;j++){
   const ang=R()*TAU,d=def.search*Math.sqrt(R()),near=dwNearest(def.x+Math.cos(ang)*d,def.z+Math.sin(ang)*d);
   if(near.path.id!==def.path)continue;
   const side=R()<.5?-1:1,nx=-near.dz/near.len,nz=near.dx/near.len;
   const off=rr(R,near.path.width+r+.5,near.path.walk+(apple?.15:.35));
   const x=near.px+nx*off*side,z=near.pz+nz*off*side;
   if(!room(x,z,r))continue;
   const p=dwNearest(x,z);
   if(p.d<p.path.width+r+.29)continue;
   const reach=apple?1.15:.95,ax=x+(p.px-x)*reach/p.d,az=z+(p.pz-z)*reach/p.d;
   const c=dwClampLocal({x:ax,z:az},.41);
   if(Math.hypot(c.x-ax,c.z-az)>.025||!room(ax,az,.41)||Math.hypot(x-def.x,z-def.z)>def.search+10)continue;
   // A connected approach, not merely a collision-free isolated point.
   if(![0,.2,.4,.6,.8,1].every(t=>room(p.px+(ax-p.px)*t,p.pz+(az-p.pz)*t,.41)))continue;
   const gy=dwElevation(x,z);
   // Avoid near cliff/rock faces and very steep slopes. Prefer dappled gaps
   // rather than putting fruit on exposed mountain stone.
   if(Math.abs(gy-dwElevation(ax,az))>.52)continue;
   best={...def,x,z,gy,r,h,w,ix:ax,iz:az,yaw:R()*TAU};break;
  }
  if(best)sites.push(best);
 }
 return sites;
}
// Same angular cutout rule as existing small canopy heads: retain irregular
// native leaves, suppress edge-on sprite ribbons without rotating a tree.
function bindViewCoverage(material){
 const prior=material.onBeforeCompile,priorKey=material.customProgramCacheKey;
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
    vec2 dwFruitView=cameraPosition.xz-vDWNLWorld.xz;
    float dwFruitFacing=abs(dot(normalize(vDWNLNormal.xz),normalize(dwFruitView+vec2(0.00001))));
    diffuseColor.a*=smoothstep(.60,.80,dwFruitFacing);
    #include <alphatest_fragment>
  `);
 };
 material.customProgramCacheKey=function(){return priorKey.call(this)+'|fruit-view-alpha';};
 material.needsUpdate=true;
}
/** One resource site and one material, with exact fork-supported crown
 * sub-lobes. The same ripe/bare texture state applies to every part. */
export function planDeepwoodFruitCrownParts(site,c){
 if(site.species!=='apple'||!c)return [{x:site.x,y:site.gy-.045,z:site.z,w:site.w,h:site.h,yaw:site.yaw,atlasCell:0}];
 const primary={x:c.x,y:c.y,z:c.z,w:c.renderW??c.h*(270/262),h:c.h,yaw:site.yaw,atlasCell:c.atlasCell??0};
 return [primary,...(c.fruitLobes||[]).map(l=>({x:l.x,y:l.y,z:l.z,w:l.w,h:l.h,yaw:l.ry,atlasCell:l.atlasCell}))];
}
/** Per-region vertex UVs allow different native leaf silhouettes with
 * exactly one ripe/bare material per tree. DataTexture UVs are bottom-up. */
export function createAppleLeafRegionGeometry(T,cell){
 const geometry=paintedRelief(T,.065,6,6),[W,H]=DEEPWOOD_APPLE_ATLAS.size,[x,y,w,h]=DEEPWOOD_APPLE_ATLAS.cells[cell],uv=geometry.attributes.uv;
 for(let i=0;i<uv.count;i++){
  const u=(x+.5+uv.getX(i)*(w-1))/W,v=1-(y+h-.5-uv.getY(i)*(h-1))/H;
  uv.setXY(i,u,v);
 }
 uv.needsUpdate=true;return geometry;
}
export async function attachDeepwoodFruit({T,ren,group,naturalLight,sites=[]}){
 const loader=new T.TextureLoader(),species=['apple','redberry','blueberry'],maps={};
 await Promise.all(species.flatMap(k=>['bare','ripe'].map(async stage=>{
  const loaded=await loader.loadAsync(new URL('deepwood_'+(k==='apple'?'apple_spreading':k)+'_'+stage+'.png',BASE).href);
  maps[k+'-'+stage]=nativeCutoutTexture(T,ren,loaded.image,{decontaminate:true});
  loaded.dispose();
 })));
 const orchard=sites.filter(s=>s.species==='apple');
 const solid=orchard.length?await attachSolidDeepwoodTrees({T,group,trees:orchard.map(q=>({...q,type:'sapling'})),ren,naturalLight}):{crowns:[]};
 const geo=paintedRelief(T,.065,6,6),appleGeos=DEEPWOOD_APPLE_ATLAS.cells.map((_,i)=>createAppleLeafRegionGeometry(T,i)),records=[],objects=[];
 for(const p of sites){
  const type=deepwoodForageType(p.id),apple=p.species==='apple';
  const q={x:DW_X+p.ix,z:DW_Z+p.iz,n:type.label,kind:'resource',resource:'forage',forageId:p.id,t:'resource',deepwood:p.id};
  objects.push(q);
  const mat=new T.MeshBasicMaterial({map:maps[p.species+'-ripe'],side:T.DoubleSide,alphaTest:.40,color:0xffffff,fog:true});
  naturalLight.bind(mat,{kind:'foliage',wind:!apple,receiveCanopy:!apple,gain:apple?.88:.96});
  bindViewCoverage(mat);
  const crown=apple?solid.crowns[orchard.indexOf(p)]:null,parts=planDeepwoodFruitCrownParts(p,crown);
  for(const part of parts)for(let j=0;j<3;j++){
   const a=part.yaw+j*Math.PI/3,s=.97+.03*Math.sin(p.x+j*1.7);
   const mesh=new T.Mesh(apple?appleGeos[part.atlasCell]:geo,mat);
   mesh.name='Deepwood '+p.species+' native fruit';
   mesh.position.set(part.x,part.y,part.z);mesh.rotation.y=a;mesh.scale.set(part.w*s,part.h*s,Math.min(part.w,part.h)*.72);group.add(mesh);
  }
  records.push({site:p,mat,ripe:true});
 }
 const solids=sites.filter(s=>s.species==='apple').map(s=>({x:s.x,z:s.z,r:s.r*.78}));
 return {objects,solids,crowns:solid.crowns,sites,isRipe:id=>records.find(q=>q.site.id===id)?.ripe,
  update(story,tod){
   const s=story?.S??story,day=Math.max(0,Math.floor(tod?.save?.().day??tod?.day??s?.time?.day??0)||0);
   for(const r of records){
    const last=s?.flags?.['forage:'+r.site.id],type=deepwoodForageType(r.site.id);
    const ripe=!Number.isFinite(last)||day>=Math.max(0,Math.floor(last))+type.days;
    if(ripe!==r.ripe){r.ripe=ripe;r.mat.map=maps[r.site.species+(ripe?'-ripe':'-bare')];r.mat.needsUpdate=true;}
   }
  }
 };
}
