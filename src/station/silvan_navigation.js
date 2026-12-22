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
    const r=c.r+.30;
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
      if(Math.hypot(p.x-c.x,p.z-c.z)<c.r+.22)return false;
    return true;
  }
  function clear(a,b,{skipStart=0,skipEnd=0,waterOnly=false}={}){
    const len=hypot(a,b);
    const lo=Math.min(len,skipStart),hi=Math.max(lo,len-skipEnd);
    if(len<1e-8)return walkable(a,waterOnly);
    const n=Math.max(1,Math.ceil((hi-lo)/.45));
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
    // An obstruction off the marked walk may require a few manual steps. We still
    // never give an arrow through the river; the fallback must be dry.
    for(const c of candidates)if(clear(p,c,{skipStart,waterOnly:true}))return c;
    return null;
  }
  function route(start,target){
    if(!Number.isFinite(start?.x)||!Number.isFinite(start?.z)||!Number.isFinite(target?.x)||!Number.isFinite(target?.z))return null;
    const direct=hypot(start,target);
    const endTol=Math.min(1.7,direct*.40); // examine prompts may sit inside a rock or plant
    const final=()=>({...target,label:target.label||'',distance:direct,final:true});
    if(direct<2.6)return final();
    if(direct<=look&&clear(start,target,{skipStart:.35,skipEnd:endTol}))return final();
    const from=projection(start,.35),to=projection(target,1.7);
    if(!from||!to)return null;
    const distance=from.d+Math.abs(to.s-from.s)+to.d;
    const stage=(p,label)=>({x:p.x,z:p.z,label,distance,final:false});
    if(from.d>1.8)return stage(from,'JOIN THE TRAIL');
    const delta=to.s-from.s,sign=Math.sign(delta),along=Math.abs(delta);
    if(along<=look&&clear(start,target,{skipStart:.35,skipEnd:endTol}))return final();
    for(let d=Math.min(look,along);d>=.4;d-=.4){
      const p=at(from.s+sign*d);
      if(!clear(start,p,{skipStart:.35}))continue;
      const bridge=bridgeAt(p,1.1);
      if(hypot(start,p)>.55)return stage(p,bridge>=0?BRIDGE_NAMES[bridge]||'CROSS THE BRIDGE':'FOLLOW THE TRAIL');
    }
    // Last dry approach: the destination can be just to the side of the trail,
    // often with a collider at the examination point itself.
    if(clear(start,target,{skipStart:.35,skipEnd:endTol,waterOnly:true}))return final();
    if(hypot(start,from)>.2)return stage(from,'JOIN THE TRAIL');
    return null;
  }
  return {route,walkable,clear,length};
}
