// Native painted flora in uneven, interlocking drifts. The only "maintained"
// strip is the narrow trampled desire-line; this is not a lawn or an avenue.
// All positions are local to Deepwood; no collision/route state is changed.
import {DW_LAKE,dwElevation,dwLakeDistance,dwNearest,dwRand} from './deepwood_layout.js';

const TAU=2*Math.PI;
const GRASS='fol_tall_wild_grass', CREEP='fol_creeping_groundcover', FERN='fol_fern_clump',
 BROAD='fol_broadleaf_plant', FALLEN='fol_fallen_leafy_branch', SHRUB='fol_low_wide_bush',
 REEDS='fol_marsh_reeds', CATTAIL='fol_cattails', DENSE='fol_dense_bush', SAPLING='fol_sapling';
export const DW_UNDERSTORY_KEYS=[GRASS,CREEP,FERN,BROAD,FALLEN,SHRUB,REEDS,CATTAIL,DENSE,SAPLING];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
// A world-stationary density field, deliberately not bands along the path.
function drift(x,z){
 return clamp(.48+.21*Math.sin(x*.42+z*.31+1.4)+.18*Math.cos(z*.57-x*.28)+
 .14*Math.sin(x*.91-z*.45)*Math.cos(z*.72+x*.68),0,1);
}
function localIndex(records,cell=5){
 const buckets=new Map();
 for(const q of records){const ix=Math.floor(q.x/cell),iz=Math.floor(q.z/cell),key=ix+','+iz;
   if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(q);
 }
 return (x,z,fn)=>{const i=Math.floor(x/cell),j=Math.floor(z/cell);
  for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++)for(const q of buckets.get(a+','+b)||[])if(fn(q,Math.hypot(x-q.x,z-q.z)))return true;
  return false;
 };
}

/**
 * Deterministic placement planner, independent of Three.js. Render as the
 * existing alpha-safe instanced cards; records use center-based Y anchoring.
 * A single crossed pair per plant is sufficient; do not duplicate the drifts.
 */
export function planDeepwoodUnderstory({IM={},trees=[],rockSites=[],seed=0x427dec,maxPlants=23000}={}){
 const R=dwRand(seed),rr=(a,b)=>a+(b-a)*R(),out=[];
 const nearestTree=localIndex(trees),nearestRock=localIndex(rockSites);
 const available=new Set(DW_UNDERSTORY_KEYS.filter(k=>IM[k]?.width>0&&IM[k]?.height>0));
 const nearRoot=(x,z)=>nearestTree(x,z,(q,d)=>d>q.r*.98&&d<q.r*2.8+.45);
 const blocked=(x,z)=>nearestTree(x,z,(q,d)=>d<q.r*1.02)||nearestRock(x,z,(q,d)=>d<q.r*.76);
 const heightAt=(x,z)=>dwElevation(x,z);
 const emit=(k,x,z,h,wScale=1,zone='forest')=>{
  if(!available.has(k))return;
  const lake=dwLakeDistance(x,z),y=heightAt(x,z);
  // Root is below the bottom of the cutout, never visibly suspended over lake.
  if(lake<.55||y<DW_LAKE.y+.10&&lake<3.8||blocked(x,z))return;
  const im=IM[k],w=clamp(im.width/im.height,.65,2.6)*h*wScale;
  out.push({k,x,z,y:y+h*.5-.055,sx:w,sy:h,sz:1,ry:rr(0,TAU),zone});
 };
 const lessTall=(v)=>v<.42?GRASS:v<.70?CREEP:v<.91?FERN:BROAD;
 // Fine-scale jittered cells, resampled with continuous world-space drift
 // weights. Two or three neighbouring dense cells form real grassy patches;
 // sparse cells between them expose broken duff and create small clearings.
 // Far background uses larger cells to avoid excessive overdraw.
 const addForest=(step,limitNear,limitFar)=>{
  for(let z=-246;z<26;z+=step)for(let x=-92;x<93;x+=step){
   const xx=x+rr(0,step),zz=z+rr(0,step),q=dwNearest(xx,zz);
   if(q.d<limitNear||q.d>limitFar||blocked(xx,zz)||dwLakeDistance(xx,zz)<.80)continue;
   const lip=zz<-221&&Math.abs(xx-14)<34;
   // The ravine and exposed vista lip are rocky, the shaded old-growth floor
   // is richer, and shelter under the roots creates its own small fern habitat.
   const root=nearRoot(xx,zz),p=drift(xx,zz),edge=q.d-q.path.width;
   const isRock=q.path.id==='ravine'||lip;
   const corridor=clamp((q.d-0.5)/(q.path.width+.65),0,1);
   let chance=(.42+.50*p+(root?.21:0))*(.30+.70*corridor);
   if(isRock)chance*=lip?.38:.56;
   // A modest central tread stays visible; irregular margin tongues and
   // seedling grass wander into the old path rather than a crisp mown edge.
   if(q.d<q.path.width*.64)chance*=q.path.id==='tunnel'?.47:.20;
   if(q.d<1.2)chance*=q.path.id==='tunnel'?.30:.045;
   if(R()>chance)continue;
   let v=R(),k=lessTall(v);
   if(root&&edge<8&&v>.48&&v<.77)k=FERN;
   if(v>.96&&edge>1.35&&!lip)k=R()<.55?SHRUB:FALLEN;
   if(q.d<q.path.width*.88&&k!==GRASS&&k!==CREEP)k=GRASS;
   const shortness=smooth(.6,q.path.width+1.20,q.d),rootSize=root?1.16:1;
   let h=k===SHRUB?rr(.55,1.25):k===FALLEN?rr(.10,.27):k===FERN?rr(.25,.78):k===BROAD?rr(.24,.70):rr(.19,.62);
   h*=rootSize*(.34+.66*shortness)*(isRock?.72:1);
   if(q.d<1.2)h=Math.min(h,.16);
   // Tufts spread wider at ground level, not as isolated thin blades.
   const wScale=k===FALLEN?rr(1.5,2.1):k===CREEP?rr(1.05,1.46):rr(1,1.22);
   emit(k,xx,zz,h,wScale,isRock?'rock':'forest');
  }
 };
 addForest(.88,0,24);
 addForest(1.70,24,51);
 // Roots break up the bare spacing between trees with compact, irregular
 // crescent colonies. Centre of each trunk is explicitly excluded.
 for(const t of trees){
  if(t.z<-222&&Math.abs(t.x-14)<35)continue;
  if(dwNearest(t.x,t.z).d>33)continue;
  const a=rr(0,TAU),n=Math.round(rr(4,t.type==='giant'?10:7));
  for(let j=0;j<n;j++){
   const th=a+rr(-1.2,1.2),rad=t.r*rr(1.12,2.34)+rr(.1,.55),
   x=t.x+Math.cos(th)*rad,z=t.z+Math.sin(th)*rad,q=dwNearest(x,z);
   if(q.d<q.path.width*.88||q.d<1.2)continue;
   emit(R()<.54?FERN:CREEP,x,z,rr(.25,.74),rr(1,1.32),'root');
  }
 }
 // Actual irregular bank, both visible near margin and far side. Multiple
 // intermingled concentric drifts follow dwLakeDistance (not a continuous
 // exact ellipse); occasional low reeds stand immediately above the water,
 // higher ferns and creeping plants are backed by wild grass into the slope.
 // Preserve pockets of bare stone and the lake view from the approach.
 for(let a=0;a<TAU;a+=.021+R()*.012){
  const thick=drift(DW_LAKE.x+Math.cos(a)*DW_LAKE.rx,DW_LAKE.z+Math.sin(a)*DW_LAKE.rz);
  if(R()>.74+.23*thick)continue;
  for(let j=0;j<7;j++){
   const ang=a+rr(-.024,.024),off=rr(.85,1.7)+j*rr(.68,1.08),
   x=DW_LAKE.x+Math.cos(ang)*(DW_LAKE.rx+off),z=DW_LAKE.z+Math.sin(ang)*(DW_LAKE.rz+off),
   ld=dwLakeDistance(x,z),q=dwNearest(x,z);
   if(ld<.62||ld>8.8||q.d<q.path.width-.5||R()>.62+.32*thick)continue;
   const near=ld<2.45,v=R();
   let k=near?(v<.28?REEDS:v<.40?CATTAIL:v<.65?GRASS:CREEP):lessTall(v);
   if(!near&&ld>2.7&&v>.83)k=v>.94?DENSE:SHRUB;
   // Let the lake be seen from the approach; the far and side banks have
   // readable natural variation but no tall continuous visual screen.
   const facingApproach=Math.hypot(x-59,z+126)<11;
   let h=k===REEDS||k===CATTAIL?rr(.55,1.42):k===SHRUB||k===DENSE?rr(.88,1.75):rr(.36,.97);
   if(facingApproach)h=Math.min(h,.45);
   emit(k,x,z,h,rr(.97,1.29),'shore');
  }
 }
 // The far lake shore is seen from 30–65 metres away. Tiny floor tufts
 // alone disappear at that distance and make a mown lawn. Plant irregular
 // thickets of larger ferns, reeds and scrub on the exposed banks and the
 // adjoining hillside, with low greenery at the approach itself.
 for(let a=0;a<TAU;a+=rr(.035,.095)){
  const ux=Math.cos(a),uz=Math.sin(a),anchorX=DW_LAKE.x+ux*DW_LAKE.rx,anchorZ=DW_LAKE.z+uz*DW_LAKE.rz;
  const approach=Math.hypot(anchorX-59,anchorZ+126)<11;
  if(approach||R()<.13)continue;
  const n=5+Math.floor(rr(0,8)),mid=a+rr(-.035,.035);
  for(let j=0;j<n;j++){
   const ang=mid+rr(-.075,.075),off=rr(1.16,15.4),x=DW_LAKE.x+Math.cos(ang)*(DW_LAKE.rx+off),z=DW_LAKE.z+Math.sin(ang)*(DW_LAKE.rz+off);
   const ld=dwLakeDistance(x,z),nq=dwNearest(x,z);
   if(ld<.9||ld>16||nq.d<Math.max(2.2,nq.path.width*.92)||Math.hypot(x-59,z+126)<10)continue;
   const v=R(),k=ld<3?(v<.46?REEDS:v<.62?FERN:SHRUB):(v<.32?DENSE:v<.58?SHRUB:v<.83?FERN:CREEP);
   const h=k===REEDS?rr(.75,1.48):k===SHRUB||k===DENSE?rr(1.05,2.25):rr(.63,1.44);
   emit(k,x,z,h,rr(1.15,1.65),'shore');
  }
 }
 // The north/west wooded slope is a separate habitat, not the shoreline
 // ring. Camera views look up into 10–45 m of exposed soil behind the
 // mature trunks. Reclaim it with layered thickets of natural bracken,
 // native young saplings, small ferns and low scrub, not a wider mown lawn.
 const woodedLake=(x,z,ld)=>ld>9.5&&ld<45.5&&
   ((x<DW_LAKE.x+10&&z<DW_LAKE.z+22)||(z<DW_LAKE.z-12&&x<DW_LAKE.x+24));
 for(let z=-222;z<-87;z+=1.18)for(let x=12;x<115;x+=1.18){
  const xx=x+rr(0,1.18),zz=z+rr(0,1.18),ld=dwLakeDistance(xx,zz),nq=dwNearest(xx,zz);
  if(!woodedLake(xx,zz,ld)||nq.d<Math.max(2.2,nq.path.width*.91)||Math.hypot(xx-59,zz+126)<12)continue;
  const d=drift(xx,zz),layer=drift(xx*.68+18,zz*.72-41);
  if(R()>.58+.40*d)continue;
  const v=R(),k=v<.23?DENSE:v<.47?SHRUB:v<.70?FERN:v<.82?BROAD:v<.94?CREEP:SAPLING;
  let h=k===DENSE||k===SHRUB?rr(1.15,2.15):k===SAPLING?rr(1.55,2.95):k===FERN?rr(.65,1.35):rr(.48,.98);
  h*=.83+.28*layer;
  // Larger overlapping foliage drifts, with exposed tree stems visible.
  // Preserve irregular gaps for the native rocks and blades beneath them.
  emit(k,xx,zz,h,rr(1.08,1.50),'lakeslope');
 }
 // Broader old-growth woodland outside the 51 m corridor. These records
 // create a midsize far-understory stratum rather than cloning hero trees.
 // More spread at low height reads from the path; no new collision mesh.
 for(let z=-218;z<25;z+=1.75)for(let x=-114;x<115;x+=1.75){
  const xx=x+rr(0,1.75),zz=z+rr(0,1.75),nq=dwNearest(xx,zz),ld=dwLakeDistance(xx,zz);
  if(nq.d<24||nq.d>79||ld<9.8||woodedLake(xx,zz,ld)||nq.path.id==='ravine'&&zz<-102)continue;
  const d=drift(xx,zz);
  if(R()>.42+.45*d)continue;
  const v=R(),k=v<.29?SHRUB:v<.45?DENSE:v<.68?FERN:v<.81?BROAD:v<.93?CREEP:SAPLING,
   h=k===SAPLING?rr(1.3,2.45):k===SHRUB||k===DENSE?rr(.92,1.65):rr(.48,1.01);
  emit(k,xx,zz,h,rr(1.08,1.42),'woodland');
 }
 // Preserve shoreline, lake-slope thickets & root colonies while thinning ordinary drifts
 // across the entire area, rather than a scan-order cap that leaves a bare
 // northern half. Shuffle deterministically, retaining each selected record.
 if(out.length<=maxPlants)return out;
 const priority=out.filter(q=>q.zone==='shore'||q.zone==='root'||q.zone==='lakeslope');
 const field=out.filter(q=>q.zone!=='shore'&&q.zone!=='root'&&q.zone!=='lakeslope');
 for(let i=field.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[field[i],field[j]]=[field[j],field[i]];}
 return [...priority,...field.slice(0,Math.max(0,maxPlants-priority.length))].slice(0,maxPlants);
}
