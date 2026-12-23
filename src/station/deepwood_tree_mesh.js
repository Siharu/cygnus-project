// Actual closed, world-anchored tree geometry with native painted bark UV wraps.
// Bodies and branch roots are not camera-facing art. Only the layered crown
// cutouts use native alpha foliage, at fixed branch-anchor orientations.
import {dwElevation,dwLakeDistance,dwNearest,dwRand} from './deepwood_layout.js';
const TAU=Math.PI*2;
const texBase=new URL('../../assets/game/deepwood_art/',import.meta.url);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function treeSpine(t,variant=0,giant=true){
 const p=variant*2.37,s=giant?.17:.29;
 return [s*(Math.sin(t*4.2+p)-Math.sin(p))*t,s*.66*(Math.cos(t*5.4+p)-Math.cos(p))*t];
}
// Wild apple is a low, crooked broadleaf scaffold, not a scaled sapling.
// Only orchard geometry uses this spine. The old-growth/perch spine above
// remains byte-identical, including its root and weather-tree coordinates.
function orchardSpine(t,v){
 const p=v*2.37,[x,z]=treeSpine(t,v,false);
 const lower=Math.min(1,t/.67)**2;
 return [(x*1.45+.46*t*t*Math.sin(p+t*2.9))*lower,(z*1.35+.40*t*t*Math.cos(p+t*3.3))*lower];
}
const orchardBoleHeight=q=>q.h*.59;
export function orchardCurvePoint(b,t){
 const c=b.curve,u=1-t;
 return c[0].map((v,k)=>u*u*u*v+3*u*u*t*c[1][k]+3*u*t*t*c[2][k]+t*t*t*c[3][k]);
}
export function orchardCurveRadius(b,t){
 return b.radius*(.95*Math.pow(1-t,.65)+.035);
}
function finishTube(T,pos,uv,ix,ringCount,segments,centers){
 // Closed ends use separate vertices so cap normals do not flatten the side.
 for(const top of [false,true]){
  const ring=top?ringCount-1:0,start=pos.length/3,c=centers[ring];pos.push(...c);uv.push(.5,top?1:0);
  for(let k=0;k<=segments;k++){
   const a=(ring*(segments+1)+k)*3;pos.push(pos[a],pos[a+1],pos[a+2]);uv.push(.5+.5*Math.cos(k/segments*TAU),.5+.5*Math.sin(k/segments*TAU));
   if(k<segments)top?ix.push(start,start+k+2,start+k+1):ix.push(start,start+k+1,start+k+2);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
 const n=g.attributes.normal;
 // Two geometrically identical vertices at the wrap seam require a single
 // smooth normal despite separate U=0/1. Otherwise an obvious lighting seam.
 for(let j=0;j<ringCount;j++){
  const a=j*(segments+1),b=a+segments,nn=new T.Vector3(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();
  n.setXYZ(a,nn.x,nn.y,nn.z);n.setXYZ(b,nn.x,nn.y,nn.z);
 }
 n.needsUpdate=true;g.computeBoundingSphere();return g;
}
export function createTreeTrunkGeometry(T,{variant=0,giant=true,detail=true,orchard=false}={}){
 const segments=detail?24:14,rings=detail?22:12,pos=[],uv=[],ix=[],centers=[];
 const p=variant*2.37;
 // Denser near-foot rings describe buttress flare, then gradually separate
 // along a mostly upright, subtly bending old-growth shaft.
 for(let j=0;j<rings;j++){
  const f=j/(rings-1),t=Math.pow(f,1.65),[cx,cz]=orchard?orchardSpine(t,variant):treeSpine(t,variant,giant);
  centers.push([cx,t,cz]);
  const taper=orchard?(.94*Math.pow(Math.max(0,1-t),.47)+.06)*(1-.65*clamp((t-.82)/.18,0,1)):(.94*Math.pow(Math.max(0,1-t),giant?.46:.56)+.06)*(giant?1:1-.52*clamp((t-.72)/.28,0,1));
  const flare=.34*Math.exp(-t*31),base=taper+flare;
  for(let k=0;k<=segments;k++){
   const a=k/segments*TAU;
   // Long flutes and buttress lobes, not smooth or straight-walled cylinders.
   const ridges=.072*Math.sin(5*a+p+t*3.0)+.035*Math.sin(9*a-p+t*7.0)+.026*Math.cos(13*a+t*18+p);
   const foot=.15*Math.sin(4*a+p)*Math.exp(-t*26);
   const swell=.045*Math.sin(t*TAU*2.1+p)+.025*Math.sin(t*TAU*6.3+p)+(!giant?.060*Math.exp(-(((t-.735)/.075)**2)):.025*Math.exp(-(((t-.77)/.065)**2)));
   const rad=base*(1+ridges+foot+swell);
   pos.push(cx+Math.cos(a)*rad,t,cz+Math.sin(a)*rad*(.92+.05*Math.cos(p)));
   uv.push(k/segments,t*(giant?3:1.30));
   if(j<rings-1&&k<segments){const q=j*(segments+1)+k,b=q+segments+1;ix.push(q,b,q+1,q+1,b,b+1);}
  }
 }
 return finishTube(T,pos,uv,ix,rings,segments,centers);
}
function limbSpine(t,variant,root,axialMetric){
 const p=variant*1.93;
 const arch=Math.sin(Math.PI*t);
 // The transform scales cross-section coordinates by limb radius, not its
 // length. A larger normalized bend is essential for metre-long limbs.
 // Roots turn sideways and descend quickly into the earth; upper branches
 // bow outward and disappear down to their taper inside the foliage.
 // Upper forks must be bent without pointing down as they meet the leaf.
 // Squared sine gives zero local end slope; the endpoint tangent therefore
 // follows the actual ascending branch axis, not a dangling hooked spike.
 const bend=axialMetric&&!root?clamp(1+axialMetric*.055,1.25,2.9):1;
 const x=root?.55*arch*Math.sin(Math.PI*t+p+.3):.80*bend*arch*arch*Math.sin(Math.PI*t+p+.3);
 const y=root?-.66*arch*(1-.28*t):.64*bend*arch*arch;
 return [x,y,t];
}
export function createTreeLimbGeometry(T,{variant=0,root=false,detail=true,giant=false,snag=false,axialMetric}={}){
 const segments=detail?12:8,rings=detail?9:6,pos=[],uv=[],ix=[],centers=[];
 // The centerline is expressed as radial metres in XY and fraction of the
 // segment length in Z. Ring frames *must* be calculated in the matching
 // physical metric before mapping back into instance coordinates. Using
 // a unit-length tangent here stretches its transverse Z component by the
 // full length at runtime, creating the user's triangular bark flaps.
 const metric=axialMetric||(root?5.4:giant?7.0:5.5);
 for(let j=0;j<rings;j++){
  const t=j/(rings-1),pt=limbSpine(t,variant,root,axialMetric),p0=limbSpine(Math.max(0,t-.001),variant,root,axialMetric),p1=limbSpine(Math.min(1,t+.001),variant,root,axialMetric);
  centers.push(pt);const along=new T.Vector3(p1[0]-p0[0],p1[1]-p0[1],(p1[2]-p0[2])*metric).normalize();
  const right=new T.Vector3(0,1,0).cross(along).normalize(),up=new T.Vector3().crossVectors(along,right).normalize();
  const taper=root?1.06*Math.pow(1-t,.85):.76*Math.pow(1-t,.53)+.24*Math.pow(1-t,1.45);
  // Rounder upper forks retain a substantial shoulder; their covered tips
  // quietly taper to a small closed cap rather than a long needle/cone.
  const radius=taper*(1+(root?.10:.075)*Math.sin(t*TAU*1.5+variant*1.3)*Math.sin(t*Math.PI))+(root?.022:snag?.20:axialMetric?.036:.065);
  for(let k=0;k<=segments;k++){
   const a=k/segments*TAU,f=radius*(1+.095*Math.sin(a*5+variant*1.7+t*5)+.045*Math.cos(a*3-t*4));
   const off=new T.Vector3().addScaledVector(right,Math.cos(a)*f).addScaledVector(up,-Math.sin(a)*f*(root?.56:1));
   // Rings remain round in the actual aspect-correct tube; only their center
   // travels along the long limb axis.
   pos.push(pt[0]+off.x,pt[1]+off.y,pt[2]+off.z/metric);uv.push(k/segments,t*(root?.22:giant?.38:.145));
   if(j<rings-1&&k<segments){const q=j*(segments+1)+k,b=q+segments+1;ix.push(q,b,q+1,q+1,b,b+1);}
  }
 }
 const g=finishTube(T,pos,uv,ix,rings,segments,centers);g.userData.axialMetric=metric;g.userData.rings=rings;g.userData.segments=segments;return g;
}
function centerAt(q,t,v,yaw){
 const apple=q.species==='apple',[x,z]=apple?orchardSpine(t,v):treeSpine(t,v,q.type==='giant'),s=Math.sin(yaw),c=Math.cos(yaw);
 if(apple)return [q.x+(x*c+z*s)*q.r*.78,q.gy-.23+t*(orchardBoleHeight(q)+.23),q.z+(-x*s+z*c)*q.r*.78];
 return [q.x+(x*c+z*s)*q.r*.84,q.gy-.23+t*(q.h+.23),q.z+(-x*s+z*c)*q.r*.84];
}
export function branchCenterAt(limb,t){
  if(limb.curve)return orchardCurvePoint(limb,t);
  const d=limb.end.map((x,k)=>x-limb.start[k]),len=Math.hypot(...d);
  const dir=d.map(x=>x/len),side=Math.hypot(dir[0],dir[2]);
  const right=side>.001?[dir[2]/side,0,-dir[0]/side]:[1,0,0];
  const up=[dir[1]*right[2]-dir[2]*right[1],dir[2]*right[0]-dir[0]*right[2],dir[0]*right[1]-dir[1]*right[0]];
  const [x,y,z]=limbSpine(t,limb.variant,false,limb.metric);
  return limb.start.map((s,k)=>s+d[k]*z+limb.radius*(right[k]*x+up[k]*y));
 }

/** Closed 3D scaffold on a continuous cubic curve, with radial ring frames
 * in world metres; no flat branch slices or disconnected tapered elbows. */
export function createOrchardLimbGeometry(T,b,boleHeight,groundY){
 const rings=20,segments=16,pos=[],uv=[],ix=[],centers=[];let length=0;
 for(let j=0;j<rings;j++){
  const t=j/(rings-1),pt=orchardCurvePoint(b,t),p0=orchardCurvePoint(b,Math.max(0,t-.001)),p1=orchardCurvePoint(b,Math.min(1,t+.001));
  if(j)length+=Math.hypot(...pt.map((x,k)=>x-centers[j-1][k]));centers.push(pt);
  const along=new T.Vector3(...p1.map((x,k)=>x-p0[k])).normalize();
  const right=new T.Vector3(0,1,0).cross(along);
  if(right.lengthSq()<.001)right.set(1,0,0);else right.normalize();
  const up=new T.Vector3().crossVectors(along,right).normalize(),rad=orchardCurveRadius(b,t);
  for(let k=0;k<=segments;k++){
   const a=k/segments*TAU,r=rad*(1+.09*Math.sin(a*5+b.variant*1.7+t*7)+.04*Math.cos(a*3-t*5));
   const o=new T.Vector3().addScaledVector(right,Math.cos(a)*r).addScaledVector(up,-Math.sin(a)*r);
   pos.push(pt[0]+o.x,pt[1]+o.y,pt[2]+o.z);
   // Exact parent's native bark texture density, following actual arc length.
   uv.push(k/segments,(length+b.start[1]-groundY+.23)*1.30/(boleHeight+.23));
   if(j<rings-1&&k<segments){const n=j*(segments+1)+k,c=n+segments+1;ix.push(n,c,n+1,n+1,c,c+1);}
  }
 }
 const g=finishTube(T,pos,uv,ix,rings,segments,centers);
 g.userData.rings=rings;g.userData.segments=segments;return g;
}
// Low portions are entirely within the existing trunk collision radius.
// Any lateral wood that enters the walk corridor must clear actual terrain.
export function orchardLimbClear(q,b){
 for(let j=0;j<=40;j++){
  const t=j/40,[x,y,z]=orchardCurvePoint(b,t),r=orchardCurveRadius(b,t)*1.16;
  if(Math.hypot(x-q.x,z-q.z)+r<=q.r*.78+.015)continue;
  const n=dwNearest(x,z);
  if(n.d<=n.path.walk+r+.15&&y-r-dwElevation(x,z)<2.28)return false;
 }
 return true;
}
function planOrchard(q,i,v,yaw,detail,roots){
 const R=dwRand(0xad4267+i*3791),rr=(a,b)=>a+(b-a)*R(),h=q.h,n=dwNearest(q.x,q.z);
 const away=Math.atan2(q.z-n.pz,q.x-n.px),boleHeight=orchardBoleHeight(q),branches=[];
 const top=centerAt(q,.96,v,yaw),ch=h*rr(.30,.34);
 // The upper mass is a wide, naturally split native bough, not a round cap.
 // Its shadow record is enlarged later to cover all four real leaf masses.
 const whole={key:'ancient_crown_'+v,x:top[0],z:top[2],y:top[1]-.04*h,
  h:ch,w:h*.88,renderW:ch*1.36,ry:yaw,rx:0,fixed:true,young:true,atlasCell:0,fruitLobes:[]};
 // A low, outward-facing scaffold; two unequal laterals curl around the
 // centre at different heights/angles. Off-trail low limbs are preferential.
 for(let j=0;j<3;j++){
  const a=j===0?away+rr(-.65,.65):away+(j===1?1:-1)*rr(1.80,2.52),dx=Math.cos(a),dz=Math.sin(a);
  const reach=h*(j===0?rr(.29,.34):j===1?rr(.23,.30):rr(.22,.29)),key=(v+j)%3;
  const radius=q.r*(j===0?rr(.56,.64):j===1?rr(.44,.53):rr(.35,.44));
  let t0=(j===0?rr(.40,.47):j===1?rr(.55,.60):rr(.68,.75));
  // Real broad apple limbs grow upward very near the trunk before sweeping
  // horizontally; this retains the existing physical walking collider.
  let b;
  // The proximal fork is recessed in the existing bole collision before
  // sweeping away. Restrict its radial shoulder only if the crooked stem
  // already sits close to the collar's edge.
  const start0=centerAt(q,t0,v,yaw),radial=Math.hypot(start0[0]-q.x,start0[2]-q.z);
  const safeRadius=Math.min(radius,Math.max(q.r*.25,(q.r*.78+.005-radial)/1.16));
  for(let attempt=0;attempt<21;attempt++){
   const start=centerAt(q,t0,v,yaw),end=[q.x+dx*reach,q.gy+h*(j===0?.62:j===1?.67:.72),q.z+dz*reach];
   const firstY=Math.max(start[1]+.35,q.gy+(j===0?2.78:2.88)+attempt*.18);
   const c1=[start[0],firstY,start[2]];
   const lead=Math.max(.14,.34-attempt*.012);
   const c2=[q.x+dx*reach*lead,q.gy+h*(j===0?.51:j===1?.55:.60)+attempt*.035,q.z+dz*reach*lead];
   b={start,end,curve:[start,c1,c2,end],radius:safeRadius,variant:key,parent:null,snag:false,orchard:true};
   if(orchardLimbClear(q,b))break;
  }
  if(!orchardLimbClear(q,b)){
   // Deterministic verified high scaffold fallback. Never emit a branch
   // below walking clearance merely because the lower curve was rejected.
   const start=centerAt(q,.96,v,yaw),end=[q.x+dx*reach,Math.max(q.gy+3.5,q.gy+h*(j===0?.62:j===1?.67:.72)),q.z+dz*reach];
   const c1=[start[0],Math.max(start[1]+.3,q.gy+3.6),start[2]],c2=[q.x+dx*reach*.45,Math.max(q.gy+3.6,end[1]),q.z+dz*reach*.45];
   b={start,end,curve:[start,c1,c2,end],radius:safeRadius,variant:key,parent:null,snag:false,orchard:true};
   // A very steep local slope can still demand a shorter branch; retain
   // the real branch/leaf anchor and grow away from that obstacle instead.
   for(let a=0;a<10&&!orchardLimbClear(q,b);a++){
    for(const k of [0,2]){c2[k]=start[k]+(c2[k]-start[k])*.80;end[k]=start[k]+(end[k]-start[k])*.80;}
    c1[1]+=.18;c2[1]+=.18;end[1]+=.18;
   }
   if(!orchardLimbClear(q,b))continue;
  }
  const h2=h*(j===0?rr(.265,.29):j===1?rr(.23,.255):rr(.185,.22));
  const w2=h2*(j===0?rr(1.36,1.44):j===1?rr(1.03,1.12):rr(1.23,1.32));
  // The stem grows into the leaf mass, leaving open wood at the underside
  // and unequal branch-specific foliage silhouettes. No crown repeats.
  const c={key:'ancient_crown_'+key,x:b.end[0],z:b.end[2],y:b.end[1]-h2*.45,w:w2,h:h2,
   ry:a+rr(-.48,.48),fixed:true,young:true,atlasCell:j+1};
  b.cover=c;whole.fruitLobes.push(c);branches.push(b);
 }
 // One slim upward lateral branches off the biggest woody scaffold toward
 // the inner canopy; real visible secondary structure, not another leaf card.
 if(!branches.length)return {v,yaw,giant:false,detail,orchard:true,boleHeight,roots,branches,crowns:[whole]};
 const p=branches[0],start=orchardCurvePoint(p,.63),a=away+rr(.7,1.2),r=p.radius*.43;
 const end=[start[0]+Math.cos(a)*h*.07,start[1]+h*.15,start[2]+Math.sin(a)*h*.07];
 const c1=start.map((v,k)=>v+(end[k]-v)*.26),c2=start.map((v,k)=>v+(end[k]-v)*.68);
 const twig={start,end,curve:[start,c1,c2,end],radius:r,variant:(v+1)%3,parent:p,snag:false,orchard:true,cover:whole};
 // Tuck twig under the broad leader foliage, rather than a free spike.
 twig.end[0]=whole.x+(twig.end[0]-whole.x)*.35;twig.end[2]=whole.z+(twig.end[2]-whole.z)*.35;
 twig.end[1]=whole.y+whole.h*.48;
 twig.curve[2]=[twig.end[0]*.62+start[0]*.38,twig.end[1]*.62+start[1]*.38,twig.end[2]*.62+start[2]*.38];
 if(orchardLimbClear(q,twig))branches.push(twig);
 whole.w=2*Math.max(...whole.fruitLobes.map(c=>Math.hypot(c.x-whole.x,c.z-whole.z)+c.w*.5));
 return {v,yaw,giant:false,detail,orchard:true,boleHeight,roots,branches,crowns:[whole]};
}
// Pure anchor plan, reproducibly derives all tree limbs/roots from old collider
// centres. Root endpoints are below actual terrain; branches never project
// low hazardous invisible geometry into the walking route.
export function planSolidTree(q,i){
 const R=dwRand(0x7e113+i*313),rr=(a,b)=>a+(b-a)*R(),v=i%3,giant=q.type==='giant',tunnel=q.type==='tunnel',sapling=q.type==='sapling';
 const yaw=rr(0,TAU),detail=dwNearest(q.x,q.z).d<(sapling?10.5:23),roots=[],branches=[],crowns=[];
 let crownN=0;
 const crown=(x,y,z,w,h,angle,key,lean=.10)=>{
  // Keep the native 704×688 crown art close to original proportions. Broad
  // compressed cards read as repeated horizontal leaf sheets, especially in
  // the tunnel. A branch lobe instead has one substantial rounded leaf mass
  // and smaller non-coplanar masses at distinct heights/depths.
  // Separate randomness keeps all already-reviewed wood and root coordinates
  // exactly stable when we revise canopy composition.
  const C=dwRand(0x9b614+i*1297+(crownN++)*5723),cr=(a,b)=>a+(b-a)*C();
  const aspect=cr(.93,1.16),area=w*h*.98,W=Math.sqrt(area*aspect),H=Math.sqrt(area/aspect);
  const a=angle+cr(-.32,.32),tilt=clamp(lean+cr(-.20,.20),-.34,.34);
  const primary={key:'ancient_crown_'+key,x,z,y:y-H*.43,w:W,h:H,ry:a,rx:tilt,fixed:true};
  crowns.push(primary);
  if(detail){
   // Stagger the secondary lobe around the physical branch in all three
   // dimensions, rather than stacking two identically wide silhouettes.
   const b=a+cr(1.00,1.78),r=W*cr(.15,.23),s=cr(.70,.88),dy=H*cr(-.14,.21);
   const ww=W*s*cr(.94,1.07),hh=H*s*cr(.98,1.12);
   crowns.push({key:'ancient_crown_'+((key+1)%3),x:x+Math.cos(b)*r,z:z+Math.sin(b)*r,y:y+dy-hh*.44,w:ww,h:hh,ry:b+cr(-.24,.25),rx:cr(-.36,.34),fixed:true});
   // The near tunnel needs a dense overhead arch. A small third uneven lobe
   // only on alternating tunnel branch clusters adds actual layered volume
   // without a large new draw/instance workload across the whole forest.
   if(tunnel&&crownN%2===1){
    const c=b+cr(.85,1.50),s2=cr(.52,.67),r2=W*cr(.22,.32),ww2=W*s2,hh2=H*s2*cr(1.02,1.18);
    crowns.push({key:'ancient_crown_'+((key+2)%3),x:x+Math.cos(c)*r2,z:z+Math.sin(c)*r2,y:y+H*cr(.11,.29)-hh2*.47,w:ww2,h:hh2,ry:c,rx:cr(-.28,.29),fixed:true});
   }
  }
 };
 // Buttress roots splay around the bole. Avoid overhanging water and shortening
 // roots near the walked track so a visual root does not become a fake step.
 const count=giant?(detail?(R()<.64?5:6):4):sapling?(detail?2:1):(detail?(R()<.48?3:4):2);
 for(let j=0;j<count;j++){
  const a=yaw+j*TAU/count+rr(-.43,.43),dx=Math.cos(a),dz=Math.sin(a);
  let dist=q.r*rr(giant?1.48:1.30,giant?2.60:2.08);const closest=dwNearest(q.x+dx*dist,q.z+dz*dist);
  if(closest.d<closest.path.width+.15)dist*=.67;
  const ex=q.x+dx*dist,ez=q.z+dz*dist;
  if(dwLakeDistance(ex,ez)<.12)dist*=.65;
  const sx=q.x+dx*q.r*.38,sz=q.z+dz*q.r*.38,baseY=q.gy+q.r*rr(.38,.64);
  const x=q.x+dx*dist,z=q.z+dz*dist;
  roots.push({start:[sx,baseY,sz],end:[x,dwElevation(x,z)-.10,z],radius:q.r*rr(.27,.45),variant:(v+j)%3});
 }
 if(q.species==='apple')return planOrchard(q,i,v,yaw,detail,roots);
 // Independent growth seed keeps buttresses, bole position, yaw and all
 // saved fauna anchors exactly as they were. Branches originate INSIDE the
 // solid stem and actually reach the leaf mass instead of vanishing halfway.
 const B=dwRand(0x8cc614+i*1733),br=(a,b)=>a+(b-a)*B();
 const addWood=(start,end,radius,key,cover=null,parent=null,snag=false)=>{
  const length=Math.hypot(...end.map((x,k)=>x-start[k]));
  const ratio=length/radius,metric=ratio<9?6:ratio<18?12:ratio<30?24:36;
  const b={start,end,radius,variant:key,cover,parent,snag,metric};
  branches.push(b);return b;
 };
 // Child origin tracks the true curved centreline of the parent tube,
 // using exactly the same radial basis as limbMatrix. No floating twigs.
 const shaftR=t=>q.r*.84*(.94*Math.pow(1-t,giant?.46:.56)+.06);
 const forkFrom=(t,a,horiz,rise,radius,key,cover=null,snag=false)=>{
  const start=centerAt(q,t,v,yaw),end=[start[0]+Math.cos(a)*horiz,start[1]+rise,start[2]+Math.sin(a)*horiz];
  return addWood(start,end,Math.min(radius,shaftR(t)*.80),key,cover,null,snag);
 };
 const secondary=(p,t,a,horiz,rise,key,cover=null,snag=false)=>{
  const start=branchCenterAt(p,t),end=[start[0]+Math.cos(a)*horiz,start[1]+rise,start[2]+Math.sin(a)*horiz];
  return addWood(start,end,p.radius*br(.43,.58),key,cover,p,snag);
 };
 if(!giant){
  // A sapling or broadleaf tree has a terminal leader and upward forks with
  // leaves gathered around their tips. The trunk runs between the branches;
  // do not use the old single leaf umbrella halfway down a bare pole.
  const apple=q.species==='apple',C=dwRand(0x490bc2+i*173),center=centerAt(q,apple?.92:.88,v,yaw);
  const h=q.h*(apple?.405:tunnel?.49:detail?.45:.49)*(1+C()*.10),kind=C();
  const youngVariant=apple?0:sapling?(kind<.36?3:0):(kind<.21?1:kind<.36?3:0);
  const w=h*(apple?1.33:youngVariant===1?315/246:youngVariant===3?194/156:tunnel?1.15:1.08);
  const whole={key:'ancient_crown_'+v,x:center[0],z:center[2],y:center[1]-h*.5,w,h,
   ry:yaw,rx:0,fixed:true,young:true,youngVariant};
  if(apple)whole.fruitLobes=[];
  crowns.push(whole);
  const count=apple?3:detail?(B()<.48?3:2):2,origin=yaw+br(-1,1);
  for(let j=0;j<count;j++){
   let a=origin+j*TAU/count+br(-.55,.55);const key=(v+j)%3;
   if(tunnel&&j===0){const path=dwNearest(q.x,q.z);a=Math.atan2(path.pz-q.z,path.px-q.x)+br(-.30,.30);}
   // Even the short apple trees leave normal walking head clearance.
   const lowerT=(apple?.46:.39)+j*.065;
   const t=clamp(br(lowerT,lowerT+.060),(2.85+.23)/(q.h+.23),.67);
   const topT=apple?(j===0?br(.82,.86):br(.745,.80)):br(.755,.80),rise=(topT-t)*(q.h+.23);
   const horizontal=q.h*(tunnel&&j===0?br(.165,.205):br(apple?.12:.09,apple?.163:.145));
   // One dominant leader fork, smaller laterals progressively set higher up.
   // Equal stout parallel ascenders produced the fan-shaped bark silhouette.
   const thickness=j===0?br(.64,.78):j===1?br(.48,.60):br(.34,.47);
   const p=forkFrom(t,a,horizontal,rise,shaftR(t)*thickness,key,whole);
   if(apple&&j>0){
    // Two unequal real fork-supported fruit leaf lobes overlap the central
    // leader's crown. Nested descriptors preserve the existing single
    // orchard crown record/index and don't create extra harvest objects.
    const ch=q.h*(j===1?br(.255,.285):br(.205,.245)),cw=ch*270/262;
    const c={x:p.end[0],z:p.end[2],y:p.end[1]-ch*.40,w:cw,h:ch,ry:a+.31*j,
     key:'ancient_crown_'+key,young:true,fixed:true};
    whole.fruitLobes.push(c);p.cover=c;
   }
   // One or two connected subordinate leaf lobes break the obvious round
   // pasted-head silhouette. Each has its own thinner woody fork and a
   // substantial overlap with the terminal leader. Apples retain exactly
   // one crown record so the existing fruit sprite remains aligned.
   if(!apple&&j<(detail?2:1)){
    const twist=a+br(-.55,.55),child=secondary(p,br(.50,.65),twist,q.h*br(.045,.075),q.h*br(.085,.145),(key+1)%3);
    const ch=q.h*(tunnel&&j===0?br(.29,.335):br(.235,.30)),cw=ch*br(1.05,1.16);
    const c={key:'ancient_crown_'+((key+1)%3),x:child.end[0],z:child.end[2],y:child.end[1]-ch*.40,w:cw,h:ch,
     ry:twist,rx:0,fixed:true,young:true,youngVariant:B()<.38?3:0};
    child.cover=c;crowns.push(c);
   }
  }
 }else{
  const top=centerAt(q,.93,v,yaw);crown(...top,q.h*.25,q.h*.21,yaw+br(-.7,.7),v,.12);
  const n=detail?4:3;
  for(let j=0;j<n;j++){
   const a=yaw+j*TAU/n+br(-.62,.62),t=br(.70,.82),key=(v+j)%3;
   const limb=forkFrom(t,a,q.h*br(.088,.137),q.h*br(.085,.13),q.r*br(.27,.41),key);
   const before=crowns.length;
   crown(...limb.end,q.h*br(.22,.31),q.h*br(.18,.24),a+Math.PI*.2,key,br(-.15,.14));
   limb.cover=crowns[before];
  }
  // Old-growth lower architecture: some limbs persist and some are
  // broken weathered snags. Unlike the dedicated owl/macaw perch these
  // occur at several irregular heights and compass directions, well above
  // ground/player head clearance. Some have asymmetric smaller forks.
  const lower=detail?(B()<.86?1+(B()<.40?1:0):0):(B()<.30?1:0);
  for(let j=0;j<lower;j++){
   let a=yaw+br(0,TAU);const height=j===0?br(5.55,9.3):br(9.5,Math.max(10.5,q.h*.40));
   const t=clamp((height+.23)/(q.h+.23),(5.45+.23)/(q.h+.23),.52);
   const key=(v+j+1)%3,live=B()<.44,horiz=q.r*br(1.8,3.5),rise=live?q.r*br(1.3,2.7):q.r*br(.05,1.45);
   // Living low limbs reach the natural light gap toward the trail.
   // Only strongly away-facing candidates are redirected to its side;
   // dead limbs retain their original random compass bearing.
   if(live&&detail){
    const n=dwNearest(q.x,q.z),toward=Math.atan2(n.pz-q.z,n.px-q.x),d=Math.atan2(Math.sin(a-toward),Math.cos(a-toward));
    if(Math.abs(d)>1.55)a=toward+Math.sign(d)*(.68+(Math.abs(d)% .65));
   }
   const p=forkFrom(t,a,horiz,rise,q.r*br(.24,.39),key,null,!live);
   if(live){
    const ch=Math.max(q.r*2.3,q.h*.105),cw=ch*1.10;
    const before=crowns.length;
    crown(...p.end,cw,ch,a,key,.12);p.cover=crowns[before];
   }
   if(detail&&B()<.66){
    const b=secondary(p,br(.47,.66),a+br(.55,1.3)*(B()<.5?-1:1),q.r*br(.59,1.16),q.r*br(.46,1.26),(key+1)%3,p.cover,!live);
    if(live){
     const ch=Math.max(q.r*1.3,q.h*.065),ww=ch*1.1;
     const before=crowns.length;
     crown(...b.end,ww,ch,a+.75,(key+1)%3,.05);b.cover=crowns[before];
    }
   }
  }
 }
 return {v,yaw,giant,detail,roots,branches,crowns};
}
function limbMatrix(T,record){
 const A=new T.Vector3(...record.start),B=new T.Vector3(...record.end),dir=new T.Vector3().subVectors(B,A),length=dir.length();if(length<.01)return null;
 dir.multiplyScalar(1/length);
 let right=new T.Vector3(0,1,0).cross(dir);if(right.lengthSq()<.001)right.set(1,0,0);else right.normalize();
 const up=new T.Vector3().crossVectors(dir,right).normalize(),m=new T.Matrix4().makeBasis(right,up,dir);
 m.scale(new T.Vector3(record.radius,record.radius,length));m.setPosition(A);return m;
}
/** Build one material/tile draw from exact per-branch transformed closed tubes.
 * This retains each curved limb's original variant and physical ring metric;
 * no silhouette compromise to get smaller variant draw batches. */
export function mergeTreeLimbs(T,list){
 let vertices=0,indices=0;
 for(const {g} of list){vertices+=g.attributes.position.count;indices+=g.index.count;}
 const positions=new Float32Array(vertices*3),normals=new Float32Array(vertices*3),uvs=new Float32Array(vertices*2);
 const ix=vertices>65535?new Uint32Array(indices):new Uint16Array(indices);
 const p=new T.Vector3(),n=new T.Vector3(),N=new T.Matrix3();let start=0,k=0;
 for(const {g,matrix,vScale=1,vOffset=0} of list){
  N.getNormalMatrix(matrix);
  const a=g.attributes,v=a.position.count,sideCount=g.userData.rings*(g.userData.segments+1);
  for(let j=0;j<v;j++){
   p.fromBufferAttribute(a.position,j).applyMatrix4(matrix);
   n.fromBufferAttribute(a.normal,j).applyMatrix3(N).normalize();
   p.toArray(positions,(start+j)*3);n.toArray(normals,(start+j)*3);
   uvs[(start+j)*2]=a.uv.getX(j);
   uvs[(start+j)*2+1]=j<sideCount?a.uv.getY(j)*vScale+vOffset:a.uv.getY(j);
  }
  for(let j=0;j<g.index.count;j++)ix[k++]=start+g.index.array[j];
  start+=v;
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setAttribute('uv',new T.BufferAttribute(uvs,2));g.setIndex(new T.BufferAttribute(ix,1));
 g.computeBoundingSphere();return g;
}
export async function attachSolidDeepwoodTrees({T,group,trees,ren,naturalLight}){
 const loader=new T.TextureLoader(),materials=await Promise.all(Array.from({length:3},async(_,v)=>{
  const map=await loader.loadAsync(new URL('deepwood_bark_wrap_'+v+'.png',texBase).href);map.colorSpace=T.NoColorSpace;map.magFilter=T.NearestFilter;map.minFilter=T.NearestMipmapLinearFilter;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=Math.min(2,ren.capabilities.getMaxAnisotropy());map.needsUpdate=true;
  const mat=new T.MeshBasicMaterial({map,fog:true,color:0xffffff});naturalLight.bind(mat,{kind:'bark',receiveCanopy:true,gain:.9});return mat;
 }));
 const sets=new Map(),limbSets=new Map(),geos=new Map(),crowns=[],dummy=new T.Object3D();
 const add=(type,v,variant,detail,giant,matrix,x,z,metric,vScale=1,vOffset=0)=>{
  if(!matrix)return;const geomKey=[type,variant,detail,giant,metric].join('|');
  let g=geos.get(geomKey);if(!g){g=(type==='bole'||type==='orchard bole')?createTreeTrunkGeometry(T,{variant,detail,giant,orchard:type==='orchard bole'}):createTreeLimbGeometry(T,{variant,detail,root:type==='root',giant,snag:type==='snag',axialMetric:metric});geos.set(geomKey,g);}
  if(type==='branch'||type==='snag'){
   const key=[v,Math.floor(x/80),Math.floor(z/80)].join('/');
   if(!limbSets.has(key))limbSets.set(key,{mat:materials[v],list:[]});
   limbSets.get(key).list.push({g,matrix:matrix.clone(),vScale,vOffset});return;
  }
  // Spatially chunk static instances; offscreen trees do not cost the frame.
  // Six materials/geometries times many trees remain a small number of draws.
  const groupKey=[geomKey,v,Math.floor(x/80),Math.floor(z/80)].join('/');
  if(!sets.has(groupKey))sets.set(groupKey,{g,mat:materials[v],type,matrices:[]});
  sets.get(groupKey).matrices.push(matrix.clone());
 };
 for(let i=0;i<trees.length;i++){
  const q=trees[i],p=planSolidTree(q,i);
  dummy.position.set(q.x,q.gy-.23,q.z);dummy.rotation.set(0,p.yaw,0);const boleRadius=q.r*(p.orchard?.78:.84);dummy.scale.set(boleRadius,(p.orchard?p.boleHeight:q.h)+.23,boleRadius);dummy.updateMatrix();
  add(p.orchard?'orchard bole':'bole',p.v,p.v,p.detail,p.giant,dummy.matrix,q.x,q.z);
  for(const r of p.roots)add('root',p.v,p.v,p.detail,false,limbMatrix(T,r),q.x,q.z);
  for(const b of p.branches){
   if(p.orchard){
    const key=[p.v,Math.floor(q.x/80),Math.floor(q.z/80)].join('/');
    if(!limbSets.has(key))limbSets.set(key,{mat:materials[p.v],list:[]});
    limbSets.get(key).list.push({g:createOrchardLimbGeometry(T,b,p.boleHeight,q.gy),matrix:new T.Matrix4()});
    continue;
   }
   // Match bark texels per physical metre on the parent bole, even for the
   // long ascenders. Continue the UV phase at the insertion height instead
   // of stretching a small .145 fraction of texture across a four-metre fork.
   const cycles=p.giant?3:1.30,len=Math.hypot(...b.end.map((x,k)=>x-b.start[k]));
   const vScale=len*cycles/(q.h+.23)/(p.giant?.38:.145),vOffset=(b.start[1]-q.gy+.23)*cycles/(q.h+.23);
   add(b.snag?'snag':'branch',p.v,b.variant,p.detail,p.giant,limbMatrix(T,b),q.x,q.z,b.metric,vScale,vOffset);
  }
  crowns.push(...p.crowns);
 }
 let meshes=0,instances=0;
 for(const s of sets.values()){
  const m=new T.InstancedMesh(s.g,s.mat,s.matrices.length);m.name='Deepwood solid '+s.type;
  for(let i=0;i<s.matrices.length;i++)m.setMatrixAt(i,s.matrices[i]);
  m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.frustumCulled=true;group.add(m);meshes++;instances+=s.matrices.length;
 }
 for(const s of limbSets.values()){
  const m=new T.Mesh(mergeTreeLimbs(T,s.list),s.mat);m.name='Deepwood solid branch batch';m.frustumCulled=true;group.add(m);meshes++;instances+=s.list.length;
 }
 return {crowns,meshes,instances,geometries:geos.size};
}
