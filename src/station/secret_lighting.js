// The concealed clearing's painted surfaces use the same native directional
// lighting as the surrounding Deepwood. Its anomaly modifies *incident light*,
// not the albedo and not the screen, so the player can still read the ground.
import {createDeepwoodNaturalLighting,deepwoodIrradiance} from './deepwood_natural_light.js';
import {projectDeepwoodCrown} from './deepwood_atmosphere.js';
import {canopyLightState} from './day_canopy_shadow.js';

const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const mix=(a,b,w)=>a+(b-a)*w;
const blend=(a,b,w)=>a.map((x,i)=>mix(x,b[i],w));
export const SECRET_SKY_YAW=0;

export function secretIrradiance(tod={},wx={},skyU=null,{threat=0,phase3=0,worldLight=null}={}){
 const native=deepwoodIrradiance(tod,wx,skyU,{skyYaw:SECRET_SKY_YAW,worldLight});
 const phase=sat(phase3),amount=Math.max(sat(threat),phase);
 if(amount===0)return native;
 // Broad red sky fill leaves green/blue channels with contrast, while the
 // direct key carries the more saturated colour. A moonless encounter still
 // gets this supernatural emission (the red dome itself is a light source).
 // Keep lightning separate; attenuating it preserves the silhouette contrast.
 const ambient=blend(native.ambient,[mix(.66,.68,phase),mix(.50,.43,phase),mix(.51,.46,phase)],amount);
 const solar=blend(native.solar,[mix(.72,.90,phase),mix(.42,.32,phase),mix(.39,.31,phase)],amount);
 const lunar=blend(native.lunar,[.12,.055,.07],amount);
 return {...native,ambient,solar,lunar,flash:native.flash*(1-.45*amount)};
}

export function createSecretNaturalLighting(T,{skyU=null,canopy=null,shadeWeight=null,origin=[0,0],field=null}={}){
 const ownedField=field&&!canopy?createSecretCanopyField(T,field):null;
 const weight=shadeWeight||(ownedField?{value:0}:null);
 const native=createDeepwoodNaturalLighting(T,{skyU,canopy:canopy||ownedField,shadeWeight:weight,origin,skyYaw:SECRET_SKY_YAW,correctModelNormals:true});
 function update(tod,wx,time,opts={}){
  native.update(tod,wx,time,opts);
  const I=secretIrradiance(tod,wx,skyU,opts),u=native.uniforms;
  u.uDWNLDiffuseSky.value.fromArray(I.ambient);
  u.uDWNLSolar.value.fromArray(I.solar);
  u.uDWNLunar.value.fromArray(I.lunar);
  u.uDWNLFlash.value=I.flash;
  if(ownedField){
   // Use the same synchronized celestial direction as the material key.
   const v=tod?.activeBody==='moon'?u.uDWNLMoon.value:u.uDWNLSun.value;
   const cast=canopyLightState(tod,v,wx,opts);
   weight.value=cast.weight;ownedField.update(v,time,cast.weight);
  }
  return I;
 }
 return {...native,update,canopy:ownedField||canopy,populate:(crowns,trees)=>ownedField?.populate(crowns,trees),dispose:()=>ownedField?.dispose()};
}

// Tiny terrain-local coverage and directional shadow maps. Unlike a black
// screen-space decal, this field follows the real crowns and slope beneath
// them. DataTexture makes it independent of DOM canvas implementations.
const smooth=(a,b,x)=>{const k=sat((x-a)/(b-a));return k*k*(3-2*k);};
export function createSecretCanopyField(T,{x0=-34,z0=-34,x1=34,z1=34,width=192,height=192,elev=()=>0}={}){
 const direct=new Uint8Array(width*height*4),cover=new Uint8Array(width*height*4);
 for(let i=0;i<cover.length;i+=4)cover[i+3]=255;
 const texture=new T.DataTexture(direct,width,height),coverTexture=new T.DataTexture(cover,width,height);
 for(const t of [texture,coverTexture]){t.flipY=false;t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;}
 const bounds=new T.Vector4(x0,z0,1/(x1-x0),1/(z1-z0)),sx=(x1-x0)/width,sz=(z1-z0)/height;
 let crowns=[],last=null,lastTime=-Infinity;
 // Cache granular crown opacity in normalized space. Runtime stamping then
 // needs only transforms + texture lookup, not trigonometry per receiver.
 const N=64,maskExtent=1.35;
 const masks=Array.from({length:6},(_,i)=>{
  const mask=new Uint8Array(N*N),seed=i*7.11,soft=i===5;
  for(let j=0;j<N;j++)for(let k=0;k<N;k++){
   const u=((k+.5)/N*2-1)*maskExtent,v=((j+.5)/N*2-1)*maskExtent;
   const radial=Math.hypot(u,v),theta=Math.atan2(v,u);
   const radius=soft?1:1+.13*Math.sin(theta*5+seed)+.10*Math.cos(theta*8-seed*.7);
   const outline=1-smooth(radius*.55,radius+.08,radial);
   const grain=soft?1:.68+.16*Math.sin(u*19+v*11+seed)+.16*Math.cos(v*27-u*17+seed*1.7);
   mask[j*N+k]=Math.round(sat(outline*grain)*255);
  }
  return mask;
 });
 function stamp(data,channel,x,z,w,d,angle,power,seed,soft=false){
  if(!(w>.1&&d>.1))return;
  const half=Math.max(w,d)*.69,c=Math.cos(angle),s=Math.sin(angle),mask=masks[soft?5:Math.round(seed/7.11)%5];
  const a=Math.max(0,Math.floor((x-half-x0)/sx)),b=Math.min(width-1,Math.ceil((x+half-x0)/sx));
  const q=Math.max(0,Math.floor((z-half-z0)/sz)),r=Math.min(height-1,Math.ceil((z+half-z0)/sz));
  for(let j=q;j<=r;j++)for(let i=a;i<=b;i++){
   const dx=x0+(i+.5)*sx-x,dz=z0+(j+.5)*sz-z;
   const u=(c*dx+s*dz)*2/w,v=(-s*dx+c*dz)*2/d;
   const mx=Math.floor((u/maskExtent*.5+.5)*N),my=Math.floor((v/maskExtent*.5+.5)*N);
   if(mx<0||my<0||mx>=N||my>=N)continue;
   const alpha=mask[my*N+mx]/255*power;if(alpha<.001)continue;
   const idx=(j*width+i)*4+channel;
   data[idx]=Math.round(255*(1-(1-data[idx]/255)*(1-alpha)));
  }
 }
 function populate(actualCrowns=[],trees=[]){
  crowns=actualCrowns.filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.z)&&q.w>.5&&q.h>.5);
  cover.fill(0);for(let i=0;i<cover.length;i+=4)cover[i+3]=255;
  crowns.forEach((q,i)=>stamp(cover,0,q.x,q.z,q.w*.96,q.w*.78,q.ry||0,.70,i*7.11));
  trees.forEach(q=>stamp(cover,1,q.x,q.z,q.r*3.6,q.r*3.1,0,.92,0,true));
  coverTexture.needsUpdate=true;last=null;
 }
 function update(dir,t,weight){
  if(weight<=.001||!dir||dir.y<=.025){last=null;return;}
  const changed=!last||Math.abs(dir.y-last.y)>.018||dir.x*last.x+dir.y*last.y+dir.z*last.z<.9996;
  if(!changed||(last&&t>=lastTime&&t-lastTime<.38))return;
  last={x:dir.x,y:dir.y,z:dir.z};lastTime=t;direct.fill(0);
  crowns.forEach((q,i)=>{const p=projectDeepwoodCrown(q,dir,elev);if(p)stamp(direct,3,p.x,p.z,p.width,p.depth,p.angle,.84,i*7.11);});
  texture.needsUpdate=true;
 }
 function sample(x,z){
  const i=Math.floor((x-x0)/sx),j=Math.floor((z-z0)/sz);
  if(i<0||j<0||i>=width||j>=height)return{shadow:0,cover:0,contact:0};
  const k=(j*width+i)*4;return{shadow:last?direct[k+3]/255:0,cover:cover[k]/255,contact:cover[k+1]/255};
 }
 return {texture,coverTexture,bounds,populate,update,sample,dispose(){texture.dispose();coverTexture.dispose();},get count(){return crowns.length;}};
}
