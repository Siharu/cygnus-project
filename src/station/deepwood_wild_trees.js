// Reconcile the authored route with natural regeneration: young stems grow
// in colonies, old trees leave irregular gaps. Authored initial tree count
// and regional habitat are retained; only local placement is changed.
import {dwNearest,dwLakeDistance,dwElevation,dwRand} from './deepwood_layout.js';
const TAU=2*Math.PI;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const distance=(x,z,p)=>Math.hypot(x-p.x,z-p.z);
export function wildTreeClear(q,index,trees,rocks=[],pillars=[]){
 const {x,z,r,type}=q,n=dwNearest(x,z);
 if(x < -108||x>125||z< -251||z>30)return false;
 // The actual trail tread always stays unobstructed; off-trail exploration
 // and woodland arch remain possible. Young growth beyond the road verge.
 const margin=type==='sapling'?Math.max(n.path.walk+.65,n.path.width+r+.75):n.path.width+r+.75;
 if(n.d<margin||dwLakeDistance(x,z)<(type==='sapling'?4:r+1.3))return false;
 if(z< -221&&Math.abs(x-14)<37)return false;
 if(Math.hypot(x+35,z+165)<12||Math.hypot(x+53,z+115)<10)return false;
 if(trees.some((t,i)=>i!==index&&distance(x,z,t)<r+t.r+.55))return false;
 if(rocks.some(t=>distance(x,z,t)<r+t.r+.55))return false;
 if(pillars.some(p=>p.z>-260&&distance(x,z,p)<Math.max(p.sx,p.sz)*.96+r))return false;
 return true;
}
function habitat(x,z){
 // Two scales, no single regular grid. Arbitrary low-frequency phase
 // offsets group neighbouring stems and leave variable-sized clearings.
 return .48*Math.sin(x*.123+z*.079+1.6)*Math.cos(z*.137-x*.041)
      +.30*Math.cos(x*.251-z*.183-.6)
      +.18*Math.sin(z*.327+x*.203+1.2);
}
export function planWildTreePlacement(original,rocks=[],pillars=[],seed=0x7D88A){
 const out=original.map(t=>({...t})),R=dwRand(seed);
 // Seed centres derive from actual broad woodland, not a regular lattice.
 // Using fixed selected stems retains regional density without copying
 // the evenly spaced row along the walk.
 const seeds=original.filter(q=>q.type!=='tunnel'&&R()<.145).map(q=>({...q,spread:3+R()*7}));
 const tunnelSeeds={
  '-1': [18,4,-15,-29,-45],
  '1': [10,-5,-20,-36,-48]
 };
 const order=original.map((t,i)=>i);
 // Shuffle traversal to avoid laying a visible front-to-back sequence.
 for(let i=order.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 for(const i of order){
  const old=original[i],n=dwNearest(old.x,old.z),near=n.d<18,tunnel=old.type==='tunnel',young=old.type==='sapling';
  const local=dwRand(seed^(i*0x9e3779b1)),rand=(a,b)=>a+(b-a)*local();
  const side=Math.sign(old.x-n.px)||1;
  const radius=tunnel?10:near?12:young?10:13;
  let best=old,score=-Infinity;
  // Neighbour size and nearest distance are both mixed; avoid forcing each
  // pair to an identical ideal spacing. Most trees are pulled toward a
  // patch, a few remain isolated older stems or pioneers.
  const pioneer=local()<.14;
  const preferred=young?rand(1.9,5.8):old.type==='giant'?rand(3.4,9.8):rand(2.1,6.7);
  for(let k=0;k<34;k++){
   let x,z;
   if(k===0){x=old.x;z=old.z}
   else if(tunnel){
    const centers=tunnelSeeds[side],anchor=centers.reduce((a,b)=>Math.abs(b-old.z)<Math.abs(a-old.z)?b:a,centers[0]);
    z=clamp(anchor+rand(-5.1,5.1),-49,23);
    const path=dwNearest(0,z);
    x=path.px+side*rand(3.7,10.3);
    if(Math.hypot(x-old.x,z-old.z)>radius)continue;
   } else {
    const a=local()*TAU,d=Math.sqrt(local())*radius;
    x=old.x+Math.cos(a)*d;z=old.z+Math.sin(a)*d;
   }
   const q={...old,x,z};
   if(!wildTreeClear(q,i,out,rocks,pillars))continue;
   const d=Math.hypot(x-old.x,z-old.z),path=dwNearest(x,z);
   // Keep the tunnel's local arch and old-growth glade from drifting;
   // let trunks on a given side back off or approach independently.
   if(tunnel&&(path.path.id!=='tunnel'||Math.sign(x-path.px)!==side||path.d>10.6))continue;
   if(!tunnel&&n.d<22&&path.d>n.d+10)continue;
   let closest=Infinity,close=0;
   for(let j=0;j<out.length;j++)if(i!==j){
    const m=distance(x,z,out[j]);closest=Math.min(closest,m);if(m<8)close++;
   }
   let colony=0;
   for(const s of seeds){
    const m=distance(x,z,s);
    if(m<17)colony=Math.max(colony,Math.exp(-((m/s.spread)**2)*.7));
   }
   // Not a blue-noise orchard: permit both near neighbours and loners.
   // A small displacement tax maintains existing world region and skyline.
   const neighbor=Math.exp(-(((closest-preferred)/4)**2));
   const s=(pioneer?-.6:1.0)*colony + (pioneer?-.65:.85)*neighbor
     +habitat(x,z)*.86 + (pioneer?-.16:.075)*Math.min(close,6)
     -d/radius*.40 + (local()-.5)*.70 + (k===0?-.36:0);
   if(s>score){score=s;best=q;}
  }
  // Modest non-uniform size variation within the already assigned age type.
  // Preserve exact radii and collisions so moving positions cannot create
  // larger invisible obstacles. Only height shifts independently.
  const h=old.h*(tunnel?rand(.87,1.18):old.type==='sapling'?rand(.81,1.20):rand(.91,1.10));
  out[i]={...best,h,gy:dwElevation(best.x,best.z)};
 }
 return out;
}
