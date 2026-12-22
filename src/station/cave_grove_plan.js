// Deterministic mycelium woodland layout. Coordinates are cave-local metres.
// A dense mantle surrounds the mother fungus; the same veins feed a looser
// understory throughout the huge chamber, with real paths and water left open.
import { CAVE_FUNGI, CAVE_DECOR, CAVE_SOLIDS, caveWalkable } from './cave_layout.js';
import { CAVE_GROWTH_PATCHES, CAVE_ROOT_RUNS } from './cave_ecosystem.js';
import { CAVERN_DRIPS } from './cave_cavern_fx.js';
export const CAVERN_CREVICE_RUNS=Object.freeze([[[52,-19],[49.5,-18.5],[47.5,-20.5]],[[78,-24],[75.5,-26],[74,-29]],[[83,-19],[86,-17],[88,-15]],[[91,-3],[93.5,-4.5],[95,-2]],[[83,13],[80.5,15.5],[78,17]]]);
const hero=CAVE_FUNGI.find(f=>f.kind==='tower');
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
const hash=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
function field(x,z){const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);}
function segmentsDistance(x,z,paths){let d=Infinity;for(const p of paths)for(let i=1;i<p.length;i++){const [a,b]=p[i-1],[c,e]=p[i],u=clamp(((x-a)*(c-a)+(z-b)*(e-b))/((c-a)**2+(e-b)**2));d=Math.min(d,Math.hypot(x-mix(a,c,u),z-mix(b,e,u)));}return d;}
const roots=CAVE_ROOT_RUNS.map(r=>r.points);
// Leave generous natural aisles between the patches, including the old main
// arrival and all inspection prompts. The low substrate may grow on the path
// edges, not the larger fruiting bodies.
const aisles=[[[34,-7],[44,-10],[53,-10.1],[63.5,-9]],[[63.5,-9],[63.2,-4],[65.7,3],[69,7],[75,9.5]],[[64,-11],[66,-16],[70,-19],[78.5,-20]],[[75,9.5],[77.5,9.5],[85,5.5],[94,0.5]]];
const avoidAuthored=CAVE_GROWTH_PATCHES.map(p=>({x:p.x,z:p.z,r:p.r+.19})).concat(CAVE_DECOR.map(p=>({x:p.x,z:p.z,r:Math.max(.46,p.size*.56)})));
export function groveAisleDistance(x,z){return segmentsDistance(x,z,aisles);}
export function groveRootDistance(x,z){return segmentsDistance(x,z,roots);}
export function grovePoolClear(x,z,r=0){return !CAVERN_DRIPS.some(p=>Math.hypot(x-p.x,(z-p.z)/.83)<p.r+r/.83+.11)&&segmentsDistance(x,z,CAVERN_CREVICE_RUNS)>.28+r;}
export function groveAffinity(x,z){
 if(x<37||!caveWalkable(x,z))return 0;
 const d=Math.hypot(x-hero.x,z-hero.z),near=1-smooth(clamp((d-10)/24)),vein=1-smooth(clamp(groveRootDistance(x,z)/5.8));
 const pigment=field(x*.16+8,z*.15-7)*.68+field(x*.44,z*.42)*.32;
 return clamp(.20+.49*near+.28*vein+.40*(pigment-.48));
}
export function groveSiteSafe(x,z,r=.3,{carpet=false}={}){
 return x>37&&caveWalkable(x,z,r+.18)&&grovePoolClear(x,z,r)&&
 !CAVE_SOLIDS.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+r+.08)&&
 !CAVE_FUNGI.some(p=>p.inspect&&Math.hypot(x-p.inspect.x,z-p.inspect.z)<1.32+r)&&
 !CAVE_FUNGI.some(p=>p.kind!=='tower'&&Math.hypot(x-p.x,z-p.z)<Math.max(.9,p.size*.23)+r+.12)&&
 (!carpet?groveAisleDistance(x,z)>1.35+r:groveAisleDistance(x,z)>.62+r)&&
 (carpet||!avoidAuthored.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+r));
}
function nearWall(x,z){return !caveWalkable(x,z,2.2);}
let cached=null;
export function groveSites(){
 if(cached)return cached;
 const sites=[],buckets=new Map();
 const cell=1.7;
 const code=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
 // Spatial bucket spacing includes cap/petal radii. No repeated grid stamps:
 // centres jitter, local fans are elongated, and seed choice follows veins.
 function add(site){
  if(!groveSiteSafe(site.x,site.z,site.r,{carpet:site.kind==='moss'}))return false;
  const ix=Math.floor(site.x/cell),iz=Math.floor(site.z/cell);
  for(let a=ix-2;a<=ix+2;a++)for(let b=iz-2;b<=iz+2;b++)for(const v of buckets.get(a+','+b)||[]){
   const soft=site.kind==='moss'||v.kind==='moss',gap=(site.r+v.r)*(soft?.42:.72)+(soft?.035:.08);
   if(Math.hypot(v.x-site.x,v.z-site.z)<gap)return false;
  }
  const k=code(site.x,site.z);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(site);sites.push(Object.freeze(site));return true;
 }
 let id=0;
 for(let gx=39;gx<101;gx+=2.42)for(let gz=-34;gz<25;gz+=2.42){
  const seed=id++ +19,cx=gx+(hash(seed,3)-.5)*2.25,cz=gz+(hash(seed,7)-.5)*2.25;
  const affinity=groveAffinity(cx,cz);
  if(!affinity||hash(seed,19)>Math.min(.97,affinity*1.26))continue;
  const d=Math.hypot(cx-hero.x,cz-hero.z),near=d<15,edge=nearWall(cx,cz)||d>27;
  const order=field(cx*.20,cz*.19),a=hash(seed,13)*Math.PI*2;
  const n=near?8:5;
  for(let j=0;j<n;j++){
   const t=j*2.399963+a,range=j===0?0:.20+1.14*hash(seed,j+53),x=cx+Math.cos(t)*range*1.18,z=cz+Math.sin(t)*range*.86;
   const h0=hash(seed,j+77),kind=j===0||h0<.38?'cap':h0<.68?'flower':h0<.79?'cup':'moss';
   const sizeRoll=hash(seed,j+113),tall=kind==='cap'&&j===0&&near&&sizeRoll>.62;
   const s=kind==='cap'?(tall?1.15+sizeRoll*.70:.20+sizeRoll*.69)*(edge?.69:1):kind==='flower'?.28+sizeRoll*.53:kind==='cup'?.25+sizeRoll*.42:.25+sizeRoll*.48;
   const r=kind==='cap'?s*.75:kind==='moss'?s*.68:kind==='cup'?s*.44:s*.68;
   add({x,z,kind,s,r,a:t,seed:seed*31+j,variant:Math.floor(order*3.99),band:Math.min(3,Math.floor(d/7)),hero:d<27});
  }
 }
 // Secondary pin mushroom sprouts and low cushion moss around every root
 // seam add organic density without placing any geometry in the wet pools.
 for(const run of roots)for(let i=1;i<run.length;i++){
  const [ax,az]=run[i-1],[bx,bz]=run[i],d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/1.45);
  for(let k=1;k<=n;k++){
   const t=k/n,sid=id++ + 2200,a=Math.atan2(bz-az,bx-ax)+(k%2?1:-1)*Math.PI*.5,offset=.43+hash(sid,13)*1.18;
   const x=mix(ax,bx,t)+Math.cos(a)*offset,z=mix(az,bz,t)+Math.sin(a)*offset,r0=Math.hypot(x-hero.x,z-hero.z),s=.14+hash(sid,7)*.40;
   const kind=k%3===0?'cap':'moss',r=s*(kind==='cap'?.75:.65);
   add({x,z,kind,s,r,a,seed:sid,variant:sid%4,band:Math.min(3,Math.floor(r0/7)),hero:r0<27});
  }
 }
 cached=Object.freeze(sites);return cached;
}
// Pigment beneath the geometry: the oldest floor has an almost continuous
// organic loam, while bare stone, clear aisles and puddles remain readable.
export function groveGroundCover(x,z){
 const affinity=groveAffinity(x,z);if(affinity<.12||!grovePoolClear(x,z,.03))return 0;
 const n=field(x*.86,z*.77),path=smooth(clamp((groveAisleDistance(x,z)-.5)/1.75));
 return clamp((affinity-.23)*1.68*path*(.55+.66*n));
}
