// Deepwood Tsingy reference composition. Pure scene layout; no gameplay/collision edits.
// The photographed formation reads as an interconnected bed of jagged limestone
// ridges and narrow fissures, not rows of upright monoliths on bare flat land.
// Every visible object uses an existing native-art sprite family.
import {dwRand,dwElevation} from './deepwood_layout.js';

export function planDeepwoodVistaArt(seed=0x71c6){
 const R=dwRand(seed),rr=(a,b)=>a+(b-a)*R(),out=[];
 const add=(key,x,z,w,h,y,kind='rock',tier='')=>{
  out.push({key,x,z,w,h,y,kind,tier});
 };
 // Long, overlapping ridges with differently sloped silhouettes. Anchor each
 // broad group below the basin terrain; the gap between groups is a fissure,
 // not a patch of flat floor. Stagger the bands, curve them and break their
 // height. Nearest blades should dominate most of the lower vista.
 const bands=[
  {z:-279,step:39,lo:-141,hi:170,bend:8,w:[42,57],h:[27,37]},
  {z:-308,step:40,lo:-156,hi:175,bend:13,w:[46,60],h:[28,43]},
  {z:-343,step:41,lo:-161,hi:180,bend:13,w:[48,64],h:[27,40]},
  {z:-378,step:47,lo:-167,hi:180,bend:16,w:[53,70],h:[28,43]},
 ];
 for(let b=0;b<bands.length;b++){
  const B=bands[b];
  for(let j=0,x0=B.lo;x0<=B.hi;j++,x0+=B.step*rr(.86,1.14)){
   const x=x0+rr(-5,5),z=B.z+Math.sin(x*.036+b*1.43)*B.bend+rr(-4,4);
   const h=rr(...B.h),w=rr(...B.w);
   // First band stays below the playable rim: no invisible colliders at a path.
   // Most of the visible rock mass is a broad fractured skirt supporting sharp
   // ridges above, integrated with the ground under every foot.
   add('mountain_ridge_'+((j+b)%3),x,Math.min(z,-267),w,h,dwElevation(x,Math.min(z,-267))-2,'rock','ridge');
   // Partly interlocked peak pairs in front of each broad formation create
   // jagged individual blades, staggered heights, and darker narrow clefts.
   for(let k=0;k<3;k++){
    const px=x+rr(-w*.38,w*.38),pz=Math.min(-265,z+rr(-7,7));
    const ph=h*rr(.73,1.17),pw=rr(13,27);
    add('mountain_tower_'+Math.floor(R()*6),px,pz,pw,ph,dwElevation(px,pz)-1.7,'rock','blade');
   }
   if(R()<.62){
    const px=x+rr(-w*.26,w*.26),pz=Math.min(-266,z+rr(4,9));
    add('mountain_cliff_'+Math.floor(R()*3),px,pz,w*rr(.45,.74),h*rr(.36,.58),dwElevation(px,pz)-.8,'rock','skirt');
   }
   // Deep fissures contain clustered plants, not evenly spaced trees. The
   // native bushes are tiny relative to limestone. Their placement hugs the
   // base of a formation, leaving bare exposed rock predominant.
   if(R()<.55){
    const px=x+rr(-w*.3,w*.3),pz=Math.min(-266,z+rr(5,10)),ph=rr(1.7,3.9);
    add('fol_creeping_groundcover',px,pz,ph*1.9,ph,dwElevation(px,pz)-.1,'foliage','fissure');
   }
  }
 }
 // Distant forested limestone foothills: two irregular, overlapping rises.
 // Each sprite combines actual native rock shoulders and small native crowns
 // on a painted landform. This hides the beige terrain edge naturally while
 // leaving more of the jagged front formations visible. No isolated bright
 // treetop sprites or gigantic equal-height rear canopy cards.
 for(let layer=0;layer<2;layer++){
  const base=layer===0?-409:-433;
  for(let i=0,x=-169;x<181;i++,x+=rr(49,64)){
   const z=Math.max(-441,base+Math.sin(x*.024+layer*1.8)*8+rr(-3,3));
   const w=rr(68,91),h=layer===0?rr(20,27):rr(23,33);
   add('mountain_forested_ridge_'+((i+layer)%3),x,z,w,h,dwElevation(x,z)-1.3,'rock',layer===0?'horizon':'horizonWooded');
  }
 }
 return out;
}
