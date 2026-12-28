// A collision-only navigator. It is fed an already-authorized objective; it
// cannot discover objects, move actors, or change story state.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
class Heap {
 constructor(){this.q=[];}
 push(e){let i=this.q.push(e)-1;while(i){const p=(i-1)>>1;if(this.q[p].f<=e.f)break;this.q[i]=this.q[p];i=p;}this.q[i]=e;}
 pop(){const q=this.q,top=q[0],last=q.pop();if(q.length){let i=0;while(i*2+1<q.length){let c=i*2+1;if(c+1<q.length&&q[c+1].f<q[c].f)c++;if(q[c].f>=last.f)break;q[i]=q[c];i=c;}q[i]=last;}return top;}
}
// Exact segment collision against the same expanded rectangle/circle used
// for movement. A tangency is allowed, penetration is not.
export function collisionSegmentClear(a,b,boxes,circles,r=.4){
 const dx=b.x-a.x,dz=b.z-a.z,eps=1e-7;
 for(const o of boxes){
  let lo=0,hi=1;
  for(const [p,d,c,w] of [[a.x,dx,o.x,o.rx+r-eps],[a.z,dz,o.z,o.rz+r-eps]]){
   if(Math.abs(d)<eps){if(Math.abs(p-c)>=w){lo=1;hi=0;break;}}
   else {let t0=(c-w-p)/d,t1=(c+w-p)/d;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);}
  }
  if(lo<=hi)return false;
 }
 for(const o of circles){
  const t=clamp(((o.x-a.x)*dx+(o.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  if(Math.hypot(a.x+t*dx-o.x,a.z+t*dz-o.z)<o.r+r-eps)return false;
 }
 return true;
}
export function createCollisionNavigator({bounds,boxes=[],circles=[],radius=.4,step=.25}){
 const {x0,x1,z0,z1}=bounds,nx=Math.floor((x1-x0)/step)+1,nz=Math.floor((z1-z0)/step)+1;
 const inBounds=p=>finite(p)&&p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1;
 const bs=boxes.filter(o=>o.x+o.rx+radius>=x0&&o.x-o.rx-radius<=x1&&o.z+o.rz+radius>=z0&&o.z-o.rz-radius<=z1);
 const cs=circles.filter(o=>o.x+o.r+radius>=x0&&o.x-o.r-radius<=x1&&o.z+o.r+radius>=z0&&o.z-o.r-radius<=z1);
 // Spatial cells confine collision checks to the route's swept AABB.
 const bucketSize=4,buckets=new Map(),cell=v=>Math.floor(v/bucketSize);
 function insert(o,rx,rz,kind){for(let i=cell(o.x-rx-radius);i<=cell(o.x+rx+radius);i++)for(let j=cell(o.z-rz-radius);j<=cell(o.z+rz+radius);j++){const key=i+','+j;if(!buckets.has(key))buckets.set(key,[[],[]]);buckets.get(key)[kind].push(o);}}
 bs.forEach(o=>insert(o,o.rx,o.rz,0));cs.forEach(o=>insert(o,o.r,o.r,1));
 function clear(a,b){
  if(!inBounds(a)||!inBounds(b))return false;
  for(let i=cell(Math.min(a.x,b.x));i<=cell(Math.max(a.x,b.x));i++)for(let j=cell(Math.min(a.z,b.z));j<=cell(Math.max(a.z,b.z));j++){const v=buckets.get(i+','+j);if(v&&!collisionSegmentClear(a,b,...v,radius))return false;}
  return true;
 }
 const id=(i,j)=>j*nx+i,point=k=>({x:x0+(k%nx)*step,z:z0+Math.floor(k/nx)*step}),valid=(i,j)=>i>=0&&j>=0&&i<nx&&j<nz;
 const occupancy=new Int8Array(nx*nz);
 const free=k=>{if(!occupancy[k]){const p=point(k);occupancy[k]=clear(p,p)?1:-1;}return occupancy[k]>0;};
 function nearby(p,limit=3){const ci=Math.round((p.x-x0)/step),cj=Math.round((p.z-z0)/step),a=[];for(let i=ci-limit;i<=ci+limit;i++)for(let j=cj-limit;j<=cj+limit;j++)if(valid(i,j)){const k=id(i,j),q=point(k);if(free(k)&&clear(p,q))a.push([k,distance(p,q)]);}return a.sort((a,b)=>a[1]-b[1]);}
 function search(from,to,reach=2.65,forceApproach=false){
  if(!inBounds(from)||!finite(to)||!clear(from,from))return null;
  if(clear(from,to))return [from,to];
  const goals=new Map(),stand=!forceApproach&&clear(to,to);
  if(stand){for(const [k,len] of nearby(to))goals.set(k,{p:to,len});}
  // A solid interaction anchor is NOT a stand point. Search jointly for any
  // reachable cell within interaction range (strictly <3 metres in game).
  // An unobstructed target prefers its exact location.
  if(!goals.size&&reach>0){
   const ci=Math.round((to.x-x0)/step),cj=Math.round((to.z-z0)/step),n=Math.ceil(reach/step);
   for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++)if(valid(i,j)){
    const k=id(i,j),p=point(k),d=distance(p,to);if(d<=reach&&free(k))goals.set(k,{p,len:0});
   }
  }
  if(!goals.size)return null;
  const starts=nearby(from);if(!starts.length)return null;
  const cost=new Float64Array(nx*nz);cost.fill(Infinity);const prev=new Int32Array(nx*nz);prev.fill(-1);
  const heap=new Heap(),closed=new Uint8Array(nx*nz),h=p=>Math.max(0,distance(p,to)-(stand?0:reach));
  for(const [k,g] of starts){cost[k]=g;heap.push({k,f:g+h(point(k))});}
  let end=-1,best=Infinity;
  while(heap.q.length){const {k,f}=heap.pop();if(f>=best)break;if(closed[k])continue;closed[k]=1;
   if(goals.has(k)){const g=cost[k]+goals.get(k).len;if(g<best){end=k;best=g;}continue;}
   const p=point(k),i=k%nx,j=Math.floor(k/nx);
   for(const [di,dj] of dirs){const ii=i+di,jj=j+dj;if(!valid(ii,jj))continue;const v=id(ii,jj);if(closed[v]||!free(v)||!clear(p,point(v)))continue;
    const g=cost[k]+step*Math.hypot(di,dj);if(g>=cost[v])continue;cost[v]=g;prev[v]=k;heap.push({k:v,f:g+h(point(v))});}
  }
  if(end<0)return stand&&reach>0?search(from,to,reach,true):null;
  const path=[];for(let k=end;k>=0;k=prev[k])path.push(point(k));path.reverse();path.unshift(from);path.push(goals.get(end).p);
  // Smooth against exact geometry (not sample-only probes).
  const out=[path[0]];for(let i=0;i<path.length-1;){let j=path.length-1;while(j>i+1&&!clear(path[i],path[j]))j--;out.push(path[j]);i=j;}
  return out;
 }
 const caches=new Map();
 function route(from,to,{reach=2.65}={}){
  if(!finite(from)||!finite(to))return null;
  const key=[to.x,to.z,reach].join(',');let c=caches.get(key);
  if(caches.size>8)caches.clear();
  // A short corner may be only one grid cell away, but proximity does not
  // make the following segment walkable. Advance solely on swept visibility,
  // keeping the current corner stable until a later one is actually reachable.
  if(c&&c.path){let seen=-1;for(let i=c.path.length-1;i>=c.index;i--)if(clear(from,c.path[i])){seen=i;break;}if(seen>=0)c.index=seen;else c=null;}
  else if(c){if(distance(from,c.from)<.65)return null;c=null;}
  if(!c){const path=search(from,to,reach);c={path,index:1,from:{...from}};caches.set(key,c);}
  if(!c.path)return null;
  const q=c.path[c.index];let d=distance(from,q);for(let i=c.index+1;i<c.path.length;i++)d+=distance(c.path[i-1],c.path[i]);
  return {...q,final:c.index===c.path.length-1,distance:d};
 }
 return {search,route,clear};
}
