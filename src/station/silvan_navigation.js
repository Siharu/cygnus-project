// Trail-following local compass for Silvan. The forest's own polyline and bridge
// frames are the source of truth: no invented shortcut across the water.
const hypot=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const BRIDGE_NAMES=['PLANK BRIDGE','ROPE BRIDGE','OLD CROSSING'];

export function createSilvanNavigator({terrain,origin={x:1000,z:0},circles=[],bounds=null,look=8}={}){
  const {trail=[],riverD,BR=[]}=terrain||{};
  const points=trail.map(([x,z])=>({x:x+origin.x,z:z+origin.z}));
  if(points.length<2||typeof riverD!=='function')return null;
  const arc=[0];
  for(let i=1;i<points.length;i++)arc.push(arc[i-1]+hypot(points[i-1],points[i]));
  const length=arc.at(-1);
  // A fixed, local obstacle index; no scanning the entire scene each compass frame.
  const CELL=5,grid=new Map(),cell=v=>Math.floor(v/CELL),key=(x,z)=>x+','+z;
  for(const c of circles){
    if(!Number.isFinite(c.r)||c.r<=0)continue;
    const r=c.r+.44;
    for(let i=cell(c.x-r);i<=cell(c.x+r);i++)for(let j=cell(c.z-r);j<=cell(c.z+r);j++){
      const k=key(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(c);
    }
  }
  function bridgeAt(p,margin=0){
    const x=p.x-origin.x,z=p.z-origin.z;
    return BR.findIndex(b=>{
      const dx=x-b.cx,dz=z-b.cz,u=dx*b.tx+dz*b.tz,v=dx*b.nx+dz*b.nz;
      return Math.abs(u)<1.35+margin&&Math.abs(v)<b.half+1.05+margin;
    });
  }
  function walkable(p,waterOnly=false){
    if(bounds&&(p.x<bounds.x0-.01||p.x>bounds.x1+.01||p.z<bounds.z0-.01||p.z>bounds.z1+.01))return false;
    if(riverD(p.x-origin.x,p.z-origin.z)<-.05&&bridgeAt(p)<0)return false;
    if(!waterOnly)for(const c of grid.get(key(cell(p.x),cell(p.z)))||[])
      if(Math.hypot(p.x-c.x,p.z-c.z)<c.r+.39)return false;
    return true;
  }
  function clear(a,b,{skipStart=0,skipEnd=0,waterOnly=false}={}){
    const len=hypot(a,b);
    const lo=Math.min(len,skipStart),hi=Math.max(lo,len-skipEnd);
    if(len<1e-8)return walkable(a,waterOnly);
    const n=Math.max(1,Math.ceil((hi-lo)/.24));
    for(let i=0;i<=n;i++){
      const u=(lo+(hi-lo)*i/n)/len;
      if(!walkable({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u},waterOnly))return false;
    }
    return true;
  }
  function at(s){
    s=clamp(s,0,length);
    let lo=0,hi=arc.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(arc[m]<=s)lo=m;else hi=m;}
    const p=points[lo],q=points[hi],u=(s-arc[lo])/Math.max(.001,arc[hi]-arc[lo]);
    return {x:p.x+(q.x-p.x)*u,z:p.z+(q.z-p.z)*u,s};
  }
  function projection(p,skipStart=0){
    const candidates=[];
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
      const u=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/l2,0,1),x=a.x+dx*u,z=a.z+dz*u;
      candidates.push({x,z,s:arc[i]+Math.sqrt(l2)*u,d:Math.hypot(p.x-x,p.z-z)});
    }
    candidates.sort((a,b)=>a.d-b.d);
    for(const c of candidates)if(clear(p,c,{skipStart}))return c;
    return null;
  }
  // A route beside the spine is only useful if a player can physically walk
  // it. For obstructed projections/landmarks use a small cached A* grid.
  // Edges require sampled clearance, including diagonal edges beside trunks.
  const STEP=1, lim=bounds||{
    x0:Math.min(...points.map(p=>p.x))-16,x1:Math.max(...points.map(p=>p.x))+16,
    z0:Math.min(...points.map(p=>p.z))-16,z1:Math.max(...points.map(p=>p.z))+16
  };
  const nx=Math.floor((lim.x1-lim.x0)/STEP)+1,nz=Math.floor((lim.z1-lim.z0)/STEP)+1;
  const world=(i)=>({x:lim.x0+(i%nx)*STEP,z:lim.z0+Math.floor(i/nx)*STEP});
  const idx=(x,z)=>z*nx+x;
  const cellOf=p=>[clamp(Math.round((p.x-lim.x0)/STEP),0,nx-1),clamp(Math.round((p.z-lim.z0)/STEP),0,nz-1)];
  const pass=new Int8Array(nx*nz);
  const valid=i=>pass[i]===1||pass[i]!==-1&&(pass[i]=walkable(world(i))?1:-1)===1;
  function nearby(p,connect,r=3){
    const [x,z]=cellOf(p),out=[];
    for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
      const a=x+dx,b=z+dz;
      if(a<0||a>=nx||b<0||b>=nz)continue;
      const i=idx(a,b),q=world(i),d=hypot(p,q);
      if(valid(i)&&d<=r&&(!connect||clear(p,q,{skipStart:.08})))out.push({i,d});
    }
    return out.sort((a,b)=>a.d-b.d);
  }
  const dirs=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
  function heapPush(a,v){a.push(v);for(let i=a.length-1;i>0;){const j=(i-1)>>1;if(a[j].f<=v.f)break;a[i]=a[j];i=j;a[i]=v;}}
  function heapPop(a){const root=a[0],v=a.pop();if(a.length){let i=0;while(2*i+1<a.length){let j=2*i+1;if(j+1<a.length&&a[j+1].f<a[j].f)j++;if(a[j].f>=v.f)break;a[i]=a[j];i=j;}a[i]=v;}return root;}
  let cached=null,failed=null;
  function plan(start,target){
    const starts=nearby(start,true),ends=nearby(target,false,3).filter(e=>e.d<=2.35);
    const endsClear=ends.filter(e=>clear(world(e.i),target,{skipEnd:.12}));
    const goals=(walkable(target)?endsClear:ends).map(e=>e.i);
    if(!starts.length||!goals.length)return null;
    const goalSet=new Set(goals),g=new Float64Array(nx*nz),parents=new Int32Array(nx*nz),heap=[];
    g.fill(Infinity);parents.fill(-1);
    const h=i=>Math.max(0,hypot(world(i),target)-2.35);
    for(const e of starts.slice(0,8)){g[e.i]=e.d;heapPush(heap,{i:e.i,g:e.d,f:e.d+h(e.i)});}
    let found=-1;
    while(heap.length){
      const q=heapPop(heap),i=q.i;
      if(q.g>g[i]+.001)continue;
      if(goalSet.has(i)){found=i;break;}
      const x=i%nx,z=Math.floor(i/nx),a=world(i);
      for(const [dx,dz] of dirs){
        const u=x+dx,v=z+dz;if(u<0||u>=nx||v<0||v>=nz)continue;
        const j=idx(u,v),next=g[i]+Math.hypot(dx,dz);
        if(next>=g[j]||!valid(j)||!clear(a,world(j)))continue;
        g[j]=next;parents[j]=i;heapPush(heap,{i:j,g:next,f:next+h(j)});
      }
    }
    if(found<0)return null;
    const path=[];for(let i=found;i>=0;i=parents[i])path.push(world(i));path.reverse();
    if(walkable(target)&&clear(path.at(-1),target))path.push({...target});
    return path;
  }
  function detour(start,target){
    const id=target.x+','+target.z;
    if(cached?.id!==id)cached=null;
    // A fixed impossible request (e.g. a legacy waypoint inside scenery)
    // should not spend a full graph search every render frame. Re-evaluate
    // after the player moves away or chooses another goal.
    if(failed?.id===id&&hypot(failed.start,start)<.75)return null;
    let path=cached?.path;
    if(path){
      // Choose the furthest still-visible ahead node, without jumping
      // through a tree or cutting a bridge; reset if actor walked off route.
      let near=-1;for(let i=path.length-1;i>=0;i--)if(hypot(start,path[i])<look&&clear(start,path[i],{skipStart:.08})){near=i;break;}
      if(near>=0)path=path.slice(near);else path=null;
    }
    if(!path)path=plan(start,target);
    if(!path){cached=null;failed={id,start:{...start}};return null;}
    failed=null;cached={id,path};
    let i=0;for(let k=path.length-1;k>=0;k--)if(hypot(start,path[k])<=look&&clear(start,path[k],{skipStart:.08})){i=k;break;}
    const p=path[i],rem=path.slice(i).reduce((d,q,j,a)=>d+(j?hypot(a[j-1],q):0),hypot(start,p));
    const end=i===path.length-1,bridge=bridgeAt(p,1.1);
    // If the endpoint is the actual object's reachable approach, keep the
    // final marker there rather than inside a collidable prop.
    return {...p,label:end?target.label||'APPROACH':bridge>=0?BRIDGE_NAMES[bridge]||'CROSS THE BRIDGE':'AROUND THE OBSTRUCTION',distance:rem,final:end};
  }
  function route(start,target){
    if(!Number.isFinite(start?.x)||!Number.isFinite(start?.z)||!Number.isFinite(target?.x)||!Number.isFinite(target?.z))return null;
    const direct=hypot(start,target);
    const endTol=Math.min(1.7,direct*.40); // examine prompts may sit inside a rock or plant
    const final=()=>({...target,label:target.label||'',distance:direct,final:true});
    if(direct<2.6&&clear(start,target,{skipStart:.08,skipEnd:endTol}))return final();
    if(direct<=look&&clear(start,target,{skipStart:.08})){cached=null;return final();}
    // Stay with a viable obstacle detour until the local route reaches its
    // destination; switching to the trail projection mid-detour can send
    // the actor back into the same blocked junction.
    if(cached?.id===target.x+','+target.z){const r=detour(start,target);if(r&&hypot(start,r)>.1)return r;cached=null;}
    const from=projection(start,.35),to=projection(target,1.7);
    if(!from||!to)return detour(start,target);
    const distance=from.d+Math.abs(to.s-from.s)+to.d;
    const stage=(p,label)=>({x:p.x,z:p.z,label,distance,final:false});
    if(from.d>1.8)return stage(from,'JOIN THE TRAIL');
    const delta=to.s-from.s,sign=Math.sign(delta),along=Math.abs(delta);
    if(along<=look&&clear(start,target,{skipStart:.08}))return final();
    for(let d=Math.min(look,along);d>=.4;d-=.4){
      const p=at(from.s+sign*d);
      if(!clear(start,p,{skipStart:.35}))continue;
      const bridge=bridgeAt(p,1.1);
      if(hypot(start,p)>.55)return stage(p,bridge>=0?BRIDGE_NAMES[bridge]||'CROSS THE BRIDGE':'FOLLOW THE TRAIL');
    }
    // Last dry approach: the destination can be just to the side of the trail,
    // often with a collider at the examination point itself.
    if(clear(start,target,{skipStart:.08}))return final();
    const safe=detour(start,target);if(safe)return safe;
    // No dry route found: avoid inventing a waypoint through a collider.
    return null;
  }
  return {route,walkable,clear,length};
}
