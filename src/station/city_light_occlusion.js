// Static city shadows for artificial lights. Coordinates are in world metres.
// The same height-aware ray is used to bake the pool, street sheen and
// static sprite light lists. No per-sprite ray casts in the animation loop.
export const CITY_LIGHT_RES=64, CITY_LIGHT_EXTENT=16, CITY_LIGHT_SLOTS=6;
function intersects(o,dx,dz,dy,box){
 let lo=0,hi=1;
 if(Math.abs(dx)<1e-8){if(Math.abs(o.x-box.x)>=box.rx)return false}
 else {let a=(box.x-box.rx-o.x)/dx,b=(box.x+box.rx-o.x)/dx;if(a>b){const t=a;a=b;b=t}lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false}
 if(Math.abs(dz)<1e-8){if(Math.abs(o.z-box.z)>=box.rz)return false}
 else {let a=(box.z-box.rz-o.z)/dz,b=(box.z+box.rz-o.z)/dz;if(a>b){const t=a;a=b;b=t}lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false}
 if(hi<.0001||lo>1)return false;
 const y0=o.y+dy*Math.max(.0001,lo),y1=o.y+dy*hi;
 return Math.min(y0,y1)<box.ht-.025&&Math.max(y0,y1)>.035;
}
export function nearbyCityOccluders(light,boxes,extent=CITY_LIGHT_EXTENT){
 return boxes.filter(b=>Math.abs(light.x-b.x)<=extent+b.rx&&Math.abs(light.z-b.z)<=extent+b.rz&&b.ht>.12&&!b.disabled);
}
export function cityLightVisible(light,x,z,y,boxes,receiver=null){
 const dx=x-light.x,dz=z-light.z,dy=y-light.y;
 for(const box of boxes){
  if(box===receiver)continue;
  if(!box.disabled&&intersects(light,dx,dz,dy,box))return 0;
 }
 return 1;
}
export function bakeCityLight(light,boxes,res=CITY_LIGHT_RES,extent=CITY_LIGHT_EXTENT){
 const candidates=nearbyCityOccluders(light,boxes,extent);
 const data=new Uint8Array(res*res),cell=2*extent/res;
 for(let row=0;row<res;row++)for(let col=0;col<res;col++){
  const x=light.x-extent+(col+.5)*cell,z=light.z+extent-(row+.5)*cell;
  // Four quarter-cell samples soften a boundary without light spilling
  // through an entire wall. This is static, not a real-time shadow map.
  let sum=0;
  for(const a of [-.22,.22])for(const b of [-.22,.22])sum+=cityLightVisible(light,x+a*cell,z+b*cell,.04,candidates);
  data[row*res+col]=Math.round(255*sum/4);
 }
 return {light,boxes:candidates,data,res,extent,visible:(x,z,y,receiver)=>cityLightVisible(light,x,z,y,candidates,receiver)};
}
export function cityVisibilityAt(field,x,z){
 if(!field)return 1;
 const {light,res,extent,data}=field;
 const u=(x-light.x)/(2*extent)+.5,v=.5-(z-light.z)/(2*extent);
 if(u<=0||u>=1||v<=0||v>=1)return 0;
 return data[Math.min(res-1,Math.floor(v*res))*res+Math.min(res-1,Math.floor(u*res))]/255;
}
export function makeCityPoolMask(T,field,size,centerX=field.light.x,centerZ=field.light.z){
 const rgba=new Uint8Array(field.data.length*4);
 for(let i=0;i<field.data.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=field.data[i];rgba[i*4+3]=255;}
 const tex=new T.DataTexture(rgba,field.res,field.res,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 const scale=size/(2*field.extent);
 tex.repeat.set(scale,scale);tex.offset.set(.5+(centerX-field.light.x)/(2*field.extent)-scale/2,.5-(centerZ-field.light.z)/(2*field.extent)-scale/2);
 return tex;
}
// Pack selected nearest lights in horizontal strips; slot updates are
// triggered only when the ordered nearest list changes.
export function createCityRoadOcclusion(T){
 const n=CITY_LIGHT_RES, data=new Uint8Array(n*n*CITY_LIGHT_SLOTS);
 data.fill(255);
 const tex=new T.DataTexture(data,n,n*CITY_LIGHT_SLOTS,T.RedFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 tex.userData.selected=[];
 return tex;
}
export function updateCityRoadOcclusion(tex,lights){
 if(!tex)return;
 const keys=lights.map(l=>l?.occlusion?.data||null);
 if(keys.length===tex.userData.selected.length&&keys.every((k,i)=>k===tex.userData.selected[i]))return;
 const n=CITY_LIGHT_RES, stride=n*n, data=tex.image.data;
 for(let i=0;i<CITY_LIGHT_SLOTS;i++){const block=keys[i];if(block)data.set(block,i*stride);else data.fill(255,i*stride,(i+1)*stride);}
 tex.userData.selected=keys;tex.needsUpdate=true;
}
