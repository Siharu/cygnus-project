// The uncharted branch from Silvan. Coordinates are local metres, +Z back to Silvan.
export const DEEPWOOD_MAP=8, DW_X=7000,DW_Z=7000;
export const DW_BOUNDS={x0:DW_X-78,x1:DW_X+84,z0:DW_Z-247,z1:DW_Z+25};
export const DW_PATHS=[
 {id:'tunnel',width:2.35,walk:5.6,points:[[0,20],[0,4],[-1,-15],[2,-36],[4,-52]]},
 {id:'grove',width:3.0,walk:9.2,points:[[4,-52],[1,-72],[5,-91],[10,-109],[8,-133]]},
 {id:'ravine',width:1.85,walk:4.2,points:[[5,-91],[-11,-97],[-28,-98],[-44,-105],[-54,-117]]},
 {id:'lake',width:2.65,walk:6.4,points:[[10,-109],[29,-103],[47,-113],[59,-126]]},
 {id:'ridge',width:2.4,walk:7.2,points:[[8,-133],[0,-155],[-5,-179],[5,-199],[15,-223],[14,-240]]},
 {id:'balance',width:2.0,walk:5.6,points:[[0,-155],[-17,-156],[-34,-165],[-38,-179],[-26,-189],[-5,-179]]}
];
export const DW_LANDMARKS={
 tunnel:{x:0,z:9},grove:{x:2,z:-68},ravine:{x:-52,z:-115},
 lake:{x:57,z:-125},balance:{x:-35,z:-165},vista:{x:14,z:-240}
};
export const DW_LAKE={x:87,z:-143,rx:27,rz:26,y:0.35};
export const DW_SPAWN={x:DW_X,z:DW_Z+11}, DW_EXIT={x:DW_X,z:DW_Z+20};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const dwRand=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
const segments=DW_PATHS.flatMap(path=>path.points.slice(1).map(([bx,bz],i)=>{
 const [ax,az]=path.points[i],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
 return {path,ax,az,bx,bz,dx,dz,len};
}));
export function dwNearest(x,z){
 let best=null;
 for(const s of segments){
  const t=clamp(((x-s.ax)*s.dx+(z-s.az)*s.dz)/(s.len*s.len),0,1);
  const px=s.ax+t*s.dx,pz=s.az+t*s.dz,d=Math.hypot(x-px,z-pz);
  if(!best||d<best.d)best={...s,px,pz,d,t};
 }
 return best;
}
export function dwLakeDistance(x,z){
 const dx=(x-DW_LAKE.x)/DW_LAKE.rx,dz=(z-DW_LAKE.z)/DW_LAKE.rz;
 const a=Math.atan2(dz,dx);return (Math.hypot(dx,dz)-1-.04*Math.sin(a*5)-.028*Math.cos(a*9))*25;
}
export function dwElevation(x,z){
 const d=dwNearest(x,z).d;
 let y=.65+.34*Math.sin(x*.09+z*.095)+.24*Math.cos(z*.19-x*.12);
 y+=(.40*Math.sin(x*.21+z*.3)+.3*Math.cos(z*.13-x*.29))*smooth(2.5,8,d);
 // Long, walkable ascent; rock basin drops away after the last natural lip.
 y+=22*smooth(-140,-240,z)-37*smooth(-247,-272,z)+22*smooth(-390,-435,z);
 // Actual shallow rock ribs and weathered hummocks on the rising plateau.
 // Keep the central walkable route gently undulating, with stronger relief off-trail.
 const rocky=smooth(-185,-226,z),edge=smooth(1.7,5.5,d);
 y+=rocky*(.11+.24*edge)*(Math.sin(x*.61+z*.24)+.58*Math.cos(z*.52-x*.21));
 const lake=dwLakeDistance(x,z);
 if(lake<3.8)y=DW_LAKE.y+Math.min(1.6,lake*.25)-1.3*(1-smooth(-8,0,lake));
 return y;
}
// Actual walkable network with wide glades and physical footprint checks.
export function dwClampLocal(o,r=.4){
 let x=o.x,z=o.z,best=null;
 for(const s of segments){
  const t=clamp(((x-s.ax)*s.dx+(z-s.az)*s.dz)/(s.len*s.len),0,1),px=s.ax+t*s.dx,pz=s.az+t*s.dz,d=Math.hypot(x-px,z-pz);
  const lim=s.path.walk-r,excess=d-lim;
  if(!best||excess<best.excess)best={px,pz,d,lim,excess};
 }
 if(best.excess>0){x=best.px+(x-best.px)*best.lim/best.d;z=best.pz+(z-best.pz)*best.lim/best.d;}
 const ld=dwLakeDistance(x,z);
 if(ld<1.0){const dx=x-DW_LAKE.x,dz=z-DW_LAKE.z,l=Math.hypot(dx,dz)||1;x+=dx/l*(1-ld);z+=dz/l*(1-ld);}
 o.x=clamp(x,-78,84);o.z=clamp(z,-244.5,24.5);return o;
}
export function dwCameraHeading(x,z){
 const q=dwNearest(x,z);
 // The camera follows authored branch direction, not each tiny player input.
 if(q.path.id==='ravine')return Math.atan2(-q.dx,-q.dz);
 if(q.path.id==='lake')return Math.atan2(-q.dx,-q.dz);
 if(q.path.id==='balance')return Math.atan2(-q.dx,-q.dz);
 return Math.atan2(-q.dx,-q.dz)*.65;
}
// Independent evidence clauses; reaching Overlook only earns a skyline, not
// a city visit, a pursuit, a report, or the later local radio acknowledgement.
export function deepwoodThoughtParts(flags={}){
 const parts=[{id:'vista',text:"I thought this was supposed to be a small island in the Pacific. Look at the size of this place. What the hell is happening?"}];
 if(flags.cityVisited||flags.beyond)parts.push({id:'skyline',text:'An entire city.'});
 if(flags.cityCall&&(flags.erinaReacted||flags.receiverChecked||flags.signalTraced))
   parts.push({id:'voice',text:"The operators are missing, yet they're talking like they're still here."});
 if(flags.cityCall)parts.push({id:'hq',text:"WNCORE's survey doesn't show the city."});
 if(flags.chase&&flags.escaped)parts.push({id:'pursuit',text:flags.treeLine?'That pack of Husks. They stopped at the trees.':'That pack of Husks in the city.'});
 parts.push({id:'vacation',text:"Ha… If the world hadn't gone to hell, this would've been a great vacation."});
 return parts;
}
export function deepwoodThought(flags={}){return deepwoodThoughtParts(flags).map(p=>p.text).join(' ');}
export function nextDeepwoodThought(state){
 const f=state.flags,parts=deepwoodThoughtParts(f);
 // Legacy saves cannot unhear a previously generated line. Preserve the note
 // and suppress all still-known clauses, but allow legitimately new thoughts.
 const old=Array.isArray(f.deepwoodThoughtParts)?f.deepwoodThoughtParts
   : f.deepwoodThoughtStage>=2 ? parts.map(p=>p.id)
     : f.deepwoodThoughtStage===1 ? ['vista','vacation'] : [];
 const unseen=parts.filter(p=>!old.includes(p.id));
 if(!unseen.length)return Array.isArray(f.deepwoodThoughtParts)?null:{parts:old,id:null,text:null};
 return {parts:[...new Set([...old,...unseen.map(p=>p.id)])],
   id:old.length?'deepwood-vista-'+unseen.map(p=>p.id).join('-'):'deepwood-vista',
   text:unseen.map(p=>p.text).join(' ')};
}

// The route network shares exact nodes at its junctions. Dijkstra keeps the
// compass on the visible trail when taking a side path back to Silvan.
export function dwRoutePoint(x,z,gx,gz){
 const a=dwNearest(x,z),b=dwNearest(gx,gz);
 if(a.path===b.path&&a.ax===b.ax&&a.az===b.az)return {x:gx,z:gz,final:true};
 const key=(x,z)=>x+','+z, nodes=new Map(),links=new Map();
 const add=(x,z)=>{const id=key(x,z);nodes.set(id,{x,z});if(!links.has(id))links.set(id,[]);return id;};
 const edge=(a,b,d)=>{links.get(a).push([b,d]);links.get(b).push([a,d]);};
 for(const s of segments)edge(add(s.ax,s.az),add(s.bx,s.bz),s.len);
 const start='start',end='end';nodes.set(start,{x:a.px,z:a.pz});nodes.set(end,{x:b.px,z:b.pz});links.set(start,[]);links.set(end,[]);
 for(const [id,s] of [[start,a],[end,b]]){edge(id,key(s.ax,s.az),s.t*s.len);edge(id,key(s.bx,s.bz),(1-s.t)*s.len);}
 const dist=new Map([[start,0]]),prev=new Map(),seen=new Set();
 for(let i=0;i<nodes.size;i++){
  let u=null,v=Infinity;for(const [id,d] of dist)if(!seen.has(id)&&d<v){u=id;v=d;}
  if(u===null||u===end)break;seen.add(u);
  for(const [id,len] of links.get(u)){const d=v+len;if(d<(dist.get(id)??Infinity)){dist.set(id,d);prev.set(id,u);}}
 }
 const path=[];for(let u=end;u&&u!==start;u=prev.get(u))path.unshift(u);
 if(!path.length)return {x:gx,z:gz,final:true};
 const next=path.find(k=>{const n=nodes.get(k);return Math.hypot(x-n.x,z-n.z)>2.5;});
 if(!next||next===end)return {x:gx,z:gz,final:true};
 return {...nodes.get(next),final:false};
}
