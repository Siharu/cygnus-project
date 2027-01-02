// Terrain-conforming directional silhouettes from the existing tree images.
// The field is local to a landscape, not a screen overlay. Draw it only when
// the sun or its angle changes noticeably; one filtered texture read per pixel.
export const CANOPY_REGION = {x0:-132,z0:-360,x1:132,z1:85,width:640,height:1024};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k);};
export function canopySunWeight(y,cloud=0,rain=0,black=0) {
  return smooth(.065,.18,y)*(1-smooth(.53,.94,cloud))*(1-smooth(.08,.7,rain))*(1-clamp(black,0,1));
}
export const isCanopyTree=(key,h)=>/^fol_.*(?:tree|sapling)/.test(key)&&h>=1.35;
// Blend owns the transition between legacy stencil and terrain field.
export function canopyLightState(tod,dir,W={},options={}){
  if(options.worldLight?.ready){
    const key=options.worldLight.key;
    const blend=options.shadows===false||!key.up?0:smooth(.065,.18,key.dir.y);
    return {blend,weight:blend*key.shadowStrength*Math.sqrt(Math.max(0,key.direct))};
  }
  const blend=!tod||!dir||options?.shadows===false||options?.specialSky?0:
    canopySunWeight(dir.y,W.cloud??0,W.rain??0,W.black??0);
  const strength=clamp(tod?.shadowStrength??0,0,1);
  return {blend,weight:blend*strength*(tod?.activeBody==='moon'?.55:1)};
}
export function canopyProjection(x,z,w,h,dir) {
  const horizontal=Math.hypot(dir.x,dir.z);
  if(horizontal<1e-5||dir.y<=0)return null;
  const ax=-dir.x/horizontal,az=-dir.z/horizontal;
  const len=h*clamp(horizontal/dir.y,.12,3.15), width=w*.84;
  const xx=-az*width, xz=ax*width;
  return [xx,xz,-ax*len,-az*len,x+ax*len-xx*.5,z+az*len-xz*.5];
}
export function createCanopyShadowField(T,region=CANOPY_REGION) {
  const {x0,z0,x1,z1,width,height}=region;
  const cv=document.createElement('canvas');cv.width=width;cv.height=height;
  const c=cv.getContext('2d');
  const texture=new T.CanvasTexture(cv);texture.flipY=false;
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;
  const bounds=new T.Vector4(x0,z0,1/(x1-x0),1/(z1-z0));
  const sx=width/(x1-x0),sz=height/(z1-z0),trees=[];
  let last=null,lastTime=-Infinity;
  function add(image,x,z,w,h,flip=false){
    // Ignore horizon-only cards outside the playable region plus the maximum
    // projected length. Preserve original tree placements and sprite silhouettes.
    if(x<x0-h*3.2-w||x>x1+h*3.2+w||z<z0-h*3.2-w||z>z1+h*3.2+w)return false;
    trees.push({image,x,z,w,h,flip});return true;
  }
  function update(dir,t,weight){
    if(weight<=.001||dir.y<=0){last=null;return;}
    const changed=!last||Math.abs(dir.y-last.y)>.018||dir.x*last.x+dir.y*last.y+dir.z*last.z<.99985;
    if(!changed||(last&&t>=lastTime&&t-lastTime<.3))return;
    last={x:dir.x,y:dir.y,z:dir.z};lastTime=t;
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,width,height);
    for(const q of trees){
      const p=canopyProjection(q.x,q.z,q.w,q.h,dir);
      if(!p)continue;
      const f=q.flip?-1:1, shift=q.flip?1:0;
      c.setTransform(f*p[0]*sx,f*p[1]*sz,p[2]*sx,p[3]*sz,(p[4]+shift*p[0]-x0)*sx,(p[5]+shift*p[1]-z0)*sz);
      c.drawImage(q.image,0,0,1,1);
    }
    c.setTransform(1,0,0,1,0,0);texture.needsUpdate=true;
  }
  return {texture,bounds,add,update,get count(){return trees.length;}};
}
export const CANOPY_SHADOW_GLSL=`
uniform sampler2D uCanopyShadow;
uniform vec4 uCanopyRegion;
uniform float uCanopyWeight;
float canopyShade(vec2 p){
  vec2 uv=(p-uCanopyRegion.xy)*uCanopyRegion.zw;
  if(uCanopyWeight<.001||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
  return texture2D(uCanopyShadow,uv).a*uCanopyWeight;
}
`;
