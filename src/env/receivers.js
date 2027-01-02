// Active exterior in world metres. R throughfall blocker, G contact Y,
// B canopy/awning ceiling, A opaque volume top. Open volumes use -10000.
// Exact modular roof footprints stay in their original high resolution atlas.
import {roofUniforms} from './roof_height.js';
import {createGroundingField,groundingFootprint} from './environment_grounding.js';

let active;
export const receiverUniforms={
  uSiteBounds:{value:new Float32Array(4)},uRoofMask:{value:null},
  uGroundingField:{value:null},uGroundingRegion:{value:new Float32Array(4)},uGroundingSize:{value:new Float32Array(2)}
};
function pixel(region,w,h,x,z){
  const i=Math.floor((x-region[0])*region[2]*w), j=Math.floor((z-region[1])*region[3]*h);
  return i>=0&&j>=0&&i<w&&j<h?j*w+i:-1;
}
export function roofAt(x,z){
  const img=roofUniforms.uRoofHeight.value?.image;
  if(!img)return 0;
  const k=pixel(roofUniforms.uRoofRegion.value,img.width,img.height,x,z);
  return k<0?0:img.data[k]*.25;
}
export function coverAt(id,x,z,y){
  if(!active||active.id!==id)return 0;
  const {region,w,h,data}=active,k=4*pixel(region,w,h,x,z);
  const roof=roofAt(x,z);
  if(roof>0&&(y===undefined||y<roof))return 1;
  return k>=0&&(y===undefined||y<data[k+2])?data[k]:0;
}
export function contactAt(x,z){
  if(!active)return 0;
  const {region,w,h,data}=active,k=4*pixel(region,w,h,x,z);
  return k<0?0:data[k+1];
}
export function lightVisible(l,x,z,y){
  if(l.occlusion&&!l.occlusion.visible(x,z,y))return false;
  if(!active)return true;
  const {region,w,h,data}=active;
  const dx=l.x-x,dz=l.z-z,dy=(l.y??2.5)-y;
  const start=4*pixel(region,w,h,x,z);
  const base=start>=0?data[start+3]:-10000;
  const n=Math.min(20,Math.ceil(Math.hypot(dx,dz)*2));
  for(let i=1;i<n;i++){
    const t=i/n,k=4*pixel(region,w,h,x+t*dx,z+t*dz);
    if(k>=0&&data[k+3]>y+t*dy+.08){
      // Skip the receiving sprite's own contiguous solid at the ray origin.
      if(base>y&&data[k+3]===base&&t<.4)continue;
      return false;
    }
  }
  return true;
}
export function activateReceivers(T,map,zone,sprites=[],buildings=[],site=()=>0){
  const revision=zone?.environmentRevision??0;
  if(active&&active.map===map&&active.zone===zone&&active.revision===revision)return;
  const {x0,x1,z0,z1}=map.bounds;
  if(!Number.isInteger(map.id)||![x0,x1,z0,z1].every(Number.isFinite)||x1<=x0||z1<=z0)throw Error('Invalid exterior bounds');
  const size=d=>Math.min(384,Math.max(64,Math.ceil(d*3)));
  const w=size(x1-x0),h=size(z1-z0),dx=(x1-x0)/w,dz=(z1-z0)/h;
  const terrain=new Float32Array(w*h);
  const data=new Float32Array(w*h*4),region=new Float32Array([x0,z0,1/(x1-x0),1/(z1-z0)]);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=x0+(i+.5)*dx,z=z0+(j+.5)*dz,k=4*(j*w+i);
    const floor=zone?.elev?.(x,z)??0;
    terrain[j*w+i]=floor;
    const y=Math.max(floor,zone?.waterAt?.(x,z)??-Infinity);
    if(!Number.isFinite(y))throw Error('Invalid terrain height');
    data[k]=Math.max(site(x,z),zone?.campAt?.(x,z) ? .94 : 0);
    data[k+1]=y;data[k+2]=y+3;data[k+3]=-10000;
  }
  const proxies=[], grounding=[];
  function stamp({x,z,rx,rz,height,kind,cover=1}){
    if(![x,z,rx,rz,height,cover].every(Number.isFinite)||rx<=0||rz<=0||height<=0||cover<0||cover>1||
       !['solid','canopy','awning'].includes(kind))throw Error('Invalid environment footprint');
    const top=(zone?.elev?.(x,z)??0)+height;
    for(let j=Math.max(0,Math.floor((z-rz-z0)/dz));j<h&&z0+(j+.5)*dz<=z+rz;j++)
    for(let i=Math.max(0,Math.floor((x-rx-x0)/dx));i<w&&x0+(i+.5)*dx<=x+rx;i++){
      const a=(x0+(i+.5)*dx-x)/rx,b=(z0+(j+.5)*dz-z)/rz;
      if(Math.abs(a)>1||Math.abs(b)>1)continue;
      const k=4*(j*w+i);
      const strength=kind==='canopy'?cover*Math.min(1,Math.max(0,2*(1-a*a-b*b))):cover;
      if(kind==='solid'){
        data[k+3]=Math.max(data[k+3],top);
        data[k+1]=Math.max(data[k+1],top);
      }
      if(strength>=data[k]&&strength>0){
        data[k+2]=strength===data[k]?Math.max(top,data[k+2]):top;
        data[k]=strength;
      }
    }
  }
  for(const b of buildings){stamp({...b,height:b.h,kind:'solid'});grounding.push({...b,kind:'foundation'});}
  for(const b of zone?.environmentObjects??[]){
    stamp(b);
    if(b.kind==='solid')grounding.push({...b,kind:b.groundKind??'foundation'});
    if(!b.nativeShadow&&b.kind==='solid')proxies.push({...b,y:zone?.elev?.(b.x,b.z)??0});
  }
  function collect(s){
    const u=s.userData||{},key=u.key||'';
    const footprint=groundingFootprint(key,u.x??s.position.x,u.z??s.position.z,Math.abs(u.w||s.scale?.x||0),u.h||s.scale?.y||0);
    if(!u.hide){if(u.grounding)grounding.push(u.grounding);else if(footprint)grounding.push(footprint); }
    if(u.environment){stamp(u.environment);return;}
    const tree=/tree|pine|banyan|sapling/.test(key);
    if(!tree&&!/^(rok_|crate|barrel|truck|car_|rock_|boulder)/.test(key))return;
    const width=Math.abs(u.w||s.scale?.x||0),height=u.h||s.scale?.y||width*1.6;
    const r=width*(tree ? .34 : .30);
    if(!(r>.12&&height>.25))return;
    stamp({x:u.x??s.position.x,z:u.z??s.position.z,rx:r,rz:r,height,kind:tree?'canopy':'solid',cover:tree ? .58 : 1});
  }
  for(const s of sprites)collect(s);
  for(const s of zone?.environmentCards??[])collect(s);
  for(const s of zone?.weatherTrees??zone?.shadowCasters??[])collect(s);
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  tex.magFilter=tex.minFilter=T.NearestFilter;tex.needsUpdate=true;
  receiverUniforms.uRoofMask.value?.dispose();
  receiverUniforms.uRoofMask.value=tex;
  receiverUniforms.uSiteBounds.value.set(region);
  // Native batch factories provide the same immutable physical anchor records.
  // These do not become weather blockers, colliders or light-depth proxies.
  grounding.push(...(zone?.groundingFootprints??[]));
  const field=createGroundingField(T,map.bounds,(x,z)=>zone?.elev?.(x,z)??0,grounding,{w,h,terrain});
  receiverUniforms.uGroundingField.value?.dispose();
  receiverUniforms.uGroundingField.value=field.texture;
  receiverUniforms.uGroundingRegion.value.set(field.region);
  receiverUniforms.uGroundingSize.value.set([field.w,field.h]);
  active={id:map.id,map,zone,revision,w,h,data,region,proxies,grounding:field.count};
}
export const receiverProxies=id=>active?.id===id?active?.proxies:null;

// Sample upwind at chest height. Obstructions shelter the near side of the
// wake most strongly. A porous crown contributes less drag than a solid wall.
export function windLee(id,x,z,wind){
  if(!active||active.id!==id||!wind?.speed)return 0;
  const {region,w,h,data}=active;
  const y=contactAt(x,z)+1.15;
  let lee=0;
  for(let i=1;i<=6;i++){
    const k=4*pixel(region,w,h,x-wind.dirx*i,z-wind.dirz*i);
    if(k<0)continue;
    const strength=data[k+3]>y ? .84 : data[k+2]>y ? data[k]*.32 : 0;
    lee=Math.max(lee,strength*(1-i/8));
  }
  return lee;
}

export const groundingDiagnostics=()=>active?{map:active.id,footprints:active.grounding,size:[...receiverUniforms.uGroundingSize.value]}:null;
