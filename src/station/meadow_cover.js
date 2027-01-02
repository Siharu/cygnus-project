// Visual-only ground cover, intentionally leaves no bare grass/flower
// bands between the playable bowl and the distant rolling scenery.
// Base flower and grass placements are retained; this fills gaps with
// inexpensive native sprite cards rather than extra physical flower meshes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const r=(a,b,k)=>{let h=Math.imul(a+317,374761393)^Math.imul(b+911,668265263)^Math.imul(k+23,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
export function meadowCoverRegion(x,z){
 const width=clamp(28+(x-68)*.46,28,55);
 // The meadow is wide without swallowing the village to its west, or
 // covering alpine rock and the open far horizon outside the valley.
 return x>=68&&x<267&&Math.abs(z-25)<width;
}
export function makeMeadowCoverLocations({existing=[],allow=()=>true,nearSpacing=.60,farSpacing=1.18}={}){
 const index=new Map(),cell=1.5,out=[];
 const key=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell);
 const add=p=>{const k=key(p.x,p.z),a=index.get(k)||[];a.push(p);index.set(k,a)};
 for(const p of existing)if(!p.recovery&&meadowCoverRegion(p.x,p.z))add(p);
 function nearSome(x,z,dist){
  const i=Math.floor(x/cell),j=Math.floor(z/cell);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
   const a=index.get((i+dx)+':'+(j+dz));if(a&&a.some(p=>(x-p.x)**2+(z-p.z)**2<dist*dist))return true;
  }
  return false;
 }
 for(const far of [false,true]){
  const step=far?farSpacing:nearSpacing;
  const start=far?124:68, end=far?267:124;
  for(let ix=0;ix<Math.ceil((end-start)/step);ix++)for(let iz=0;iz<Math.ceil(112/step);iz++){
   const x=start+(ix+.5+(r(ix,iz,far?763:761)-.5)*.44)*step;
   const z=-31+(iz+.5+(r(ix,iz,far?765:764)-.5)*.44)*step;
   if(x>=end||!meadowCoverRegion(x,z)||!allow(x,z,far)||nearSome(x,z,step*.47))continue;
   const p={x,z,far,seed:1000003+ix*7349+iz*1117+(far?300001:0)};
   out.push(p);add(p);
  }
 }
 return out;
}

// Second, very low layer for the small gaps BETWEEN the upright sprite
// silhouettes. Even a dense upright meadow has exposed base polygons when
// viewed at ground level, so use native creeping groundcover as living turf.
export function makeMeadowUnderstoryLocations({existing=[],allow=()=>true}={}){
 const cell=1.5,index=new Map(),out=[];
 const key=(x,z)=>Math.floor(x/cell)+':'+Math.floor(z/cell);
 for(const p of existing){
  if(p.recovery)continue;
  const k=key(p.x,p.z),a=index.get(k)||[];a.push(p);index.set(k,a);
 }
 function hasRoot(x,z,radius){
  const i=Math.floor(x/cell),j=Math.floor(z/cell);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
   const a=index.get((i+dx)+':'+(j+dz));if(a&&a.some(p=>(x-p.x)**2+(z-p.z)**2<radius*radius))return true;
  }
  return false;
 }
 for(const far of [false,true]){
  const start=far?124:68,end=far?267:124,step=far?1.03:.51;
  for(let ix=0;ix<Math.ceil((end-start)/step);ix++)for(let iz=0;iz<Math.ceil(131/step);iz++){
   const x=start+(ix+.5+(r(ix,iz,876)-.5)*.40)*step,z=-49+(iz+.5+(r(ix,iz,877)-.5)*.40)*step;
   const width=clamp(34+(x-68)*.55,34,65);
   if(x>=end||z>81||Math.abs(z-25)>width||!allow(x,z,far)||hasRoot(x,z,step*.24))continue;
   out.push({x,z,far,angle:r(ix,iz,878)*Math.PI*2,scale:(far?1.05:.51)*(1+.55*r(ix,iz,879)),tint:.77+.22*r(ix,iz,880)});
  }
 }
 return out;
}
