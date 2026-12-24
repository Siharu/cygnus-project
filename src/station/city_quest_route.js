// Quest guidance in the city must point to walkable pavement rather than
// through the mast, a building, or an alley's solid facade. This bounded
// navigator samples the existing collision footprints only; it does not
// move the player, reveal an unseen actor or grant story evidence.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const STEP=2.5,RADIUS=.43,PROBE=.75,LOOK=18;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
class Heap{
 constructor(){this.q=[];}
 push(e){let i=this.q.push(e)-1;while(i>0){const p=(i-1)>>1;if(this.q[p].f<=e.f)break;this.q[i]=this.q[p];i=p;}this.q[i]=e;}
 pop(){const q=this.q,top=q[0],last=q.pop();if(q.length){let i=0;while(i*2+1<q.length){let c=i*2+1;if(c+1<q.length&&q[c+1].f<q[c].f)c++;if(q[c].f>=last.f)break;q[i]=q[c];i=c;}q[i]=last;}return top;}
 get length(){return this.q.length;}
}
export function createCityQuestNavigator({bounds,boxes=[],circles=[]}={}){
 if(!bounds||![bounds.x0,bounds.x1,bounds.z0,bounds.z1].every(Number.isFinite))return null;
 const bx=bounds.x0+RADIUS,bz=bounds.z0+RADIUS,nx=Math.floor((bounds.x1-bounds.x0-2*RADIUS)/STEP)+1,nz=Math.floor((bounds.z1-bounds.z0-2*RADIUS)/STEP)+1;
 if(nx<=0||nz<=0||nx*nz>40000)return null;
 const CELL=8,grid=new Map(),cell=v=>Math.floor(v/CELL),bucket=(i,j)=>i+','+j;
 function add(o,x0,z0,x1,z1){for(let i=cell(x0);i<=cell(x1);i++)for(let j=cell(z0);j<=cell(z1);j++){const k=bucket(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(o);}}
 for(const b of boxes){if(!finite(b)||!(b.rx>=0)||!(b.rz>=0))continue;const o={x:b.x,z:b.z,rx:b.rx+RADIUS,rz:b.rz+RADIUS};add(o,o.x-o.rx,o.z-o.rz,o.x+o.rx,o.z+o.rz);}
 for(const c of circles){if(!finite(c)||!(c.r>0))continue;const o={x:c.x,z:c.z,r:c.r+RADIUS};add(o,o.x-o.r,o.z-o.r,o.x+o.r,o.z+o.r);}
 function walk(p){
  if(!finite(p)||p.x<bounds.x0-.05||p.x>bounds.x1+.05||p.z<bounds.z0-.05||p.z>bounds.z1+.05)return false;
  return !(grid.get(bucket(cell(p.x),cell(p.z)))||[]).some(o=>o.r?Math.hypot(p.x-o.x,p.z-o.z)<o.r-.015:Math.abs(p.x-o.x)<o.rx-.015&&Math.abs(p.z-o.z)<o.rz-.015);
 }
 function clear(a,b){
  const n=Math.max(1,Math.ceil(dist(a,b)/PROBE));
  for(let i=0;i<=n;i++){const k=i/n;if(!walk({x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k}))return false;}
  return true;
 }
 const id=(i,j)=>j*nx+i,point=k=>({x:bx+(k%nx)*STEP,z:bz+Math.floor(k/nx)*STEP}),valid=(i,j)=>i>=0&&j>=0&&i<nx&&j<nz;
 const occupied=new Int8Array(nx*nz);
 const free=k=>{if(!occupied[k])occupied[k]=walk(point(k))?1:-1;return occupied[k]>0;};
 function connect(p,limit=4){
  const ci=clamp(Math.round((p.x-bx)/STEP),0,nx-1),cj=clamp(Math.round((p.z-bz)/STEP),0,nz-1);
  let best=-1,d=Infinity;
  for(let i=ci-limit;i<=ci+limit;i++)for(let j=cj-limit;j<=cj+limit;j++)if(valid(i,j)){
   const k=id(i,j),q=point(k),l=dist(p,q);if(l<d&&free(k)&&clear(p,q)){d=l;best=k;}
  }return best;
 }
 function search(a,b){
  if(clear(a,b))return {points:[a,b],reachable:true};
  let adjusted=false;
  if(!walk(b)){
   let best=null,bestDistance=Infinity;
   const ci=clamp(Math.round((b.x-bx)/STEP),0,nx-1),cj=clamp(Math.round((b.z-bz)/STEP),0,nz-1);
   for(let i=ci-4;i<=ci+4;i++)for(let j=cj-4;j<=cj+4;j++)if(valid(i,j)){
    const k=id(i,j),q=point(k),l=dist(b,q);if(l<bestDistance&&free(k)){best=q;bestDistance=l;}
   }
   if(!best)return null;b=best;adjusted=true;
  }
  const start=connect(a),end=connect(b);
  if(start<0||end<0)return null;
  if(start===end)return {points:[a,point(start),b],reachable:!adjusted};
  const cost=new Float64Array(nx*nz);cost.fill(Infinity);const prev=new Int32Array(nx*nz);prev.fill(-1);
  const closed=new Uint8Array(nx*nz),heap=new Heap();cost[start]=0;heap.push({k:start,f:dist(point(start),b)});
  let nearest=start,nearDist=dist(point(start),b);
  while(heap.length){
   const {k}=heap.pop();if(closed[k])continue;closed[k]=1;
   const p=point(k),d=dist(p,b);if(d<nearDist){nearDist=d;nearest=k;}
   if(k===end){nearest=end;break;}
   const i=k%nx,j=Math.floor(k/nx);
   for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    const ii=i+di,jj=j+dj;if(!valid(ii,jj))continue;
    const n=id(ii,jj);if(closed[n]||!free(n)||!clear(p,point(n)))continue;
    const g=cost[k]+STEP*Math.hypot(di,dj);if(g>=cost[n])continue;cost[n]=g;prev[n]=k;heap.push({k:n,f:g+dist(point(n),b)});
   }
  }
  if(nearest===start&&!closed[end])return null;
  const p=[];for(let k=nearest;k>=0;k=prev[k]){p.push(point(k));if(k===start)break;}p.reverse();p.unshift(a);
  if(nearest===end)p.push(b);
  return {points:p,reachable:nearest===end&&!adjusted};
 }
 let cache=null;
 function route(from,to){
  if(!finite(from)||!finite(to))return null;
  // Marker frames reuse the same route until the player steps off it or the
  // real objective moves substantially. Do not rerun graph search per frame.
  if(!cache||dist(cache.goal,to)>3){
   const path=search(from,to);if(!path){cache=null;return null;}
   cache={...path,goal:{x:to.x,z:to.z},last:{x:from.x,z:from.z},index:1};
  }
  const p=cache.points;
  while(cache.index<p.length-1&&dist(from,p[cache.index])<2)cache.index++;
  let at=cache.index;
  const leg=(q)=>{const d=dist(from,q);return d>LOOK?{x:from.x+(q.x-from.x)*LOOK/d,z:from.z+(q.z-from.z)*LOOK/d}:q;};
  // Walk along the route, choosing a visible nearby corner. Never point at
  // a distant node across a solid, even if the straight-line distance is short.
  for(let i=at;i<p.length;i++){
   if(i>at&&dist(from,p[i])>LOOK)break;
   if(clear(from,leg(p[i])))at=i;
  }
  if(!clear(from,leg(p[at]))){
   const path=search(from,to);if(!path){cache=null;return null;}
   cache={...path,goal:{x:to.x,z:to.z},last:{x:from.x,z:from.z},index:1};
   at=1;
  }
  const points=cache.points,q=points[at],way=q&&leg(q);
  if(!q||!clear(from,way))return null;
  cache.index=at;
  let remaining=dist(from,q);for(let i=at+1;i<points.length;i++)remaining+=dist(points[i-1],points[i]);
  return {...way,final:cache.reachable&&at===points.length-1&&dist(way,q)<.1,distance:remaining};
 }
 return {route,walk,clear,search};
}
