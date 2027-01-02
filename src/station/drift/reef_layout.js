// Local metres, shared by scene geometry, motor and transitions.
export const REEF_ID=26;
export const REEF_ORIGIN=27000;
export const REEF_RADIUS=54;
export const REEF_SURFACE_Y=9.5;
export const REEF_SPAWN=Object.freeze({x:REEF_ORIGIN,z:REEF_ORIGIN+45.65});
export const REEF_BOUNDS=Object.freeze({x0:REEF_ORIGIN-56,x1:REEF_ORIGIN+56,z0:REEF_ORIGIN-56,z1:REEF_ORIGIN+56});
export const ISLAND_REEF_GATE=Object.freeze({x:18000,z:18101});
export const ISLAND_REEF_RETURN=Object.freeze({x:18000,z:18103.65});
export function reefNaturalEdgeAllowed(from,to,p,portalAllowed){
 if(from!==REEF_ID&&to!==REEF_ID)return true;
 if(from===17&&to===REEF_ID)return !!p&&Math.hypot(p.x-ISLAND_REEF_GATE.x,p.z-ISLAND_REEF_GATE.z)<=3.4;
 return from===REEF_ID&&to===17&&portalAllowed?.(17,p)===true;
}
export const REEF_LINKS=Object.freeze([
 Object.freeze({id:'island-landing',x:0,z:43,to:17,other:[0,101],arrival:[0,45.65],name:'Surface at the island landing',bottom:false}),
 Object.freeze({id:'submerged-gallery',x:-28,z:-39,to:25,other:[117,-50],arrival:[-28,-36.35],name:'Swim into the lower galleries',bottom:true})
]);
export const REEF_SITES=Object.freeze([
 [5,34,'reefNursery','Turtle nursery','Small shells tucked under the coral. The current is warmer here.'],
 [11,16,'reefBell','Sound the bell','The clapper is missing. Something rings below the keel.'],
 [-18,10,'reefVent','Trace the bubbles','Warm water. The bubbles pull northwest, against the current.'],
 [18,-15,'reefCable','Read the cable tag','The tag is blank. There are teeth marks in the copper.'],
 [-20,-26,'reefGlass','Inspect the glass','Salt inside the glass. A light is moving in the rock.']
]);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const tau=Math.PI*2;
const sq=v=>v*v;
const center=(x,z,X,Z)=>Math.hypot(x-X,z-Z);
export function reefFloor(x,z){
 const r=Math.hypot(x,z);
 const bowl=.36*Math.sin(x*.15+z*.12)+.31*Math.cos(z*.24-x*.09)+.16*Math.sin(x*.35-z*.27);
 // Continuous traversable bottom, shallower shelf at the edge; leave gateways accessible.
 return -.38+bowl+Math.max(0,r-38)*.024;
}
export const REEF_REEFS=Object.freeze([
 // Rounded rock spurs along the edges rather than blocking the two access shafts
 [-13,34,2.25,2.1],[13,31,2.2,1.9],[-14,17,2.8,2.5],[1,18,1.7,1.6],
 [21,23,3,2.4],[35,4,3.1,3.0],[-37,0,3.4,2.5],[9,-22,2.7,2.7],
 [-14,-14,2.8,2.3],[-33,-21,2.3,2.7],[33,-28,3.0,3.1],[-39,29,2.4,2.4],
 [0,-45,2.7,1.9],[39,31,2.6,2.4],[-34,39,1.9,1.6],[24,-43,2.2,2.2]
].map(Object.freeze));
export const REEF_WRECK=Object.freeze({x:11,z:12,yaw:-Math.PI/4,halfX:6.5,halfZ:1.6,height:2.75});
function wreckLocal(x,z){
 const {x:X,z:Z,yaw}=REEF_WRECK,c=Math.cos(yaw),s=Math.sin(yaw),dx=x-X,dz=z-Z;
 return [c*dx+s*dz,-s*dx+c*dz];
}
export function reefObstacleAt(x,z,y,r=.4){
 if(Math.hypot(x,z)>REEF_RADIUS-r)return true;
 for(const [X,Z,rr,h] of REEF_REEFS){
  if(center(x,z,X,Z)<rr+r && y<reefFloor(X,Z)+h+r)return true;
 }
 const [u,v]=wreckLocal(x,z),w=REEF_WRECK;
 return Math.abs(u)<w.halfX+r&&Math.abs(v)<w.halfZ+r&&y<reefFloor(w.x,w.z)+w.height+r;
}
export function resolveReefSwim(x,z,y,r=.4){
 if(!Number.isFinite(x+z+y))return {x:0,z:45.65};
 for(let i=0;i<4;i++){
  const d=Math.hypot(x,z);
  if(d>REEF_RADIUS-r){x*=((REEF_RADIUS-r)/d);z*=((REEF_RADIUS-r)/d);}
  for(const [X,Z,rr,h] of REEF_REEFS){
   if(y>=reefFloor(X,Z)+h+r)continue;
   const dx=x-X,dz=z-Z,d=center(x,z,X,Z),limit=rr+r+.015;
   if(d<limit){x=X+(d?dx/d:1)*limit;z=Z+(d?dz/d:0)*limit;}
  }
  const w=REEF_WRECK,[u,v]=wreckLocal(x,z);
  if(y<reefFloor(w.x,w.z)+w.height+r && Math.abs(u)<w.halfX+r && Math.abs(v)<w.halfZ+r){
   let u1=u,v1=v;const a=w.halfX+r-Math.abs(u),b=w.halfZ+r-Math.abs(v);
   if(a<b)u1=Math.sign(u||1)*(w.halfX+r+.02);else v1=Math.sign(v||1)*(w.halfZ+r+.02);
   const c=Math.cos(w.yaw),s=Math.sin(w.yaw);
   x=w.x+c*u1-s*v1;z=w.z+s*u1+c*v1;
  }
 }
 return {x,z};
}
export const reefOpenHeight=(x,z)=>Math.max(reefFloor(x,z)+2.8,6.55);
export const reefBottomHeight=(x,z)=>reefFloor(x,z)+1.65;
export function createReefDive(){
 let deep=false, y=reefOpenHeight(0,45.65), oxygen=1, moving=0, angle=-2.18, tilt=0, elapsed=0;
 const state={deep,y,oxygen,moving,angle,tilt,elapsed};
 function reset(x=0,z=45.65,atBottom=false){
  deep=!!atBottom;y=deep?reefBottomHeight(x,z):reefOpenHeight(x,z);oxygen=1;moving=0;tilt=0;elapsed=0; angle=-2.18;
  Object.assign(state,{deep,y,oxygen,moving,angle,tilt,elapsed});
 }
 function setDeep(v){deep=!!v&&oxygen>.08;state.deep=deep;return deep;}
 function step(dt,{x=0,z=0,vx=0,vz=0,hx=0,hz=1}={}){
  dt=clamp(Number.isFinite(dt)?dt:0,0,.1);
  x=Number.isFinite(x)?x:0;z=Number.isFinite(z)?z:0;
  if(!dt)return state;
  elapsed+=dt;
  // Breath is a local nonlethal safety reserve. Main survival remains untouched.
  oxygen=clamp(oxygen+(deep?-dt/92:dt/13),0,1);
  if(oxygen<=0)deep=false;
  const target=deep?reefBottomHeight(x,z):reefOpenHeight(x,z),delta=target-y;
  y+=Math.sign(delta)*Math.min(Math.abs(delta)*(1-Math.exp(-3.2*dt)),dt*3.2);
  // Collision also runs after depth change, keeping floor and hull clearance physical.
  const speed=Math.hypot(vx,vz),targetMoving=speed>.1?1:Math.min(1,Math.abs(delta)*.7);
  moving+=(targetMoving-moving)*(1-Math.exp(-7*dt));
  if(speed>.1||Math.hypot(hx,hz)>.01){
   const next=Math.atan2(hx-hz,-hx-hz);
   angle+=Math.atan2(Math.sin(next-angle),Math.cos(next-angle))*(1-Math.exp(-10*dt));
  }
  tilt+=(Math.tanh(delta)*.63-tilt)*(1-Math.exp(-6*dt));
  Object.assign(state,{deep,y,oxygen,moving,angle,tilt,elapsed});
  return state;
 }
 return {state,reset,setDeep,step,toggle:()=>setDeep(!deep)};
}
export function reefPortal(from,previous){
 const e=REEF_LINKS.find(l=>l.to===from);
 return e?{x:REEF_ORIGIN+e.arrival[0],z:REEF_ORIGIN+e.arrival[1]}:{...REEF_SPAWN};
}
export function reefRng(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function generateReefColonies(count=390,seed=584){
 const rng=reefRng(seed),out=[];
 // Native authored reef plates with clustered gardens; clear the routes and notes.
 const featured=[[-12,42,11,7],[11,42,9,11],[-8,31,12,6],[13,34,8,4],[-19,5,10,13],[23,-7,9,6],[-18,-24,11,8],[8,-32,12,9],[-32,20,8,12],[33,10,9,7],[-26,39,7,4],[32,-25,8,6],[5,22,6,8]];
 for(let i=0;i<count*8&&out.length<count;i++){
  let x,z;
  if(i%5!==0){const p=featured[Math.floor(rng()*featured.length)],a=rng()*tau,r=Math.sqrt(rng());x=p[0]+Math.cos(a)*p[2]*r;z=p[1]+Math.sin(a)*p[3]*r;}
  else{x=(rng()-.5)*108;z=(rng()-.5)*108;}
  if(Math.hypot(x,z)>53||REEF_LINKS.some(p=>center(x,z,p.x,p.z)<5.2)
   ||REEF_SITES.some(p=>center(x,z,p[0],p[1])<2.65)
   ||center(x,z,11,12)<9.5||reefObstacleAt(x,z,reefFloor(x,z)+.4,.15)
   ||(Math.abs(x)<2.1&&z>35))continue;
  if(out.some(p=>center(x,z,p.x,p.z)<1.25))continue;
  const kind=x<-8&&z>-20&&rng()<.55?3:Math.floor(rng()*5);
  out.push({x,z,kind,variant:kind+5*Math.floor(rng()*3),height:.8+rng()*(kind===3?4.1:2.6),phase:rng()*tau});
 }
 return out;
}
export function generateReefSchools(count=29,seed=0x51cfa){
 const rng=reefRng(seed),out=[];
 const front=[[-4,39],[5,44],[8,35],[-9,30],[-2,48],[11,19],[-19,8]];
 for(let i=0;i<count;i++){
  const [x,z]=front[i]||[(rng()-.5)*90,(rng()-.5)*90];
  out.push({id:i,x,z,kind:i%5,y:1.35+rng()*5.9,phase:rng()*tau,rx:1.5+rng()*4.5,rz:1.5+rng()*3.8,n:6+Math.floor(rng()*7),pace:.19+rng()*.12});
 }
 return out;
}
export function reefFishPose(s,i,t,P){
 const p=t*s.pace+s.phase+i*.067;
 const swirl=i*2.399963;
 const d=.35+Math.sqrt(i)*.5;
 let x=s.x+s.rx*Math.sin(p)+d*Math.sin(swirl+t*.28),z=s.z+s.rz*Math.cos(p*.91)+d*Math.cos(swirl+t*.28);
 let y=s.y+.55*Math.sin(t*.7+swirl)+reefFloor(x,z)*.15;
 let steer=0;
 if(P){
  const dx=x-P.x,dz=z-P.z,dy=y-(P.y??y),dist=Math.hypot(dx,dz,dy);
  if(dist<4.6&&dist>.00001){
   const response=(1-dist/4.6)**2;
   const f=response*(2.9+.55*Math.sin(swirl));
   steer=response;
   x+=.72*response*Math.sin(swirl);z+=.72*response*Math.cos(swirl);x+=dx/dist*f;z+=dz/dist*f;y+=dy/dist*f;}
 }
 y=clamp(y,reefFloor(x,z)+.65,REEF_SURFACE_Y-.9);
 const resolved=resolveReefSwim(x,z,y,.22);x=resolved.x;z=resolved.z;
 y=clamp(y,reefFloor(x,z)+.65,REEF_SURFACE_Y-.9);
 return {x,z,y,heading:Math.atan2(-s.rz*.91*Math.sin(p*.91)+steer*5*(z-(P?.z??z)),s.rx*Math.cos(p)+steer*5*(x-(P?.x??x))),frame:Math.floor(t*8+i*.6)%4};
}
