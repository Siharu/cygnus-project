// Room light fields derived from the very same deck room/prop plan that builds
// the walls. No manually painted gradients per map. Light leaks are blocked
// by room membership and furniture height; a low ambient floor preserves
// the pixel silhouettes. Actual window sunlight remains its separate system.
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
function inside(r,x,z){return x>=r[0]&&x<=r[0]+r[2]&&z>=r[1]&&z<=r[1]+r[3]}
function distBox(x,z,b){return Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w/2),Math.max(0,Math.abs(z-b.z)-b.d/2))}
function blocked(x,z,l,b){
 // Sample the segment at the entry into the footprint; approximate vertical
 // shadow on the ground by comparing line height to real prop height.
 const dx=l.x-x,dz=l.z-z;let lo=.001,hi=.999;
 for(const [p,d,min,max] of [[x,dx,b.x-b.w/2,b.x+b.w/2],[z,dz,b.z-b.d/2,b.z+b.d/2]]){
  if(Math.abs(d)<1e-6){if(p<min||p>max)return false;continue}
  let a=(min-p)/d,c=(max-p)/d;if(a>c)[a,c]=[c,a];
  lo=Math.max(lo,a);hi=Math.min(hi,c);if(lo>hi)return false;
 }
 return l.y*lo < b.h-.08;
}
export function deriveShipLights(deck){
 if(!deck||deck.roof)return {rooms:[],lamps:[],props:[]};
 const [x,z,w,d]=deck.rect,rooms=deck.rooms.map((r,i)=>({rect:r.rect,id:i,
  lamp:{x:r.rect[0]+r.rect[2]/2,z:r.rect[1]+.32,y:2.4,R:Math.max(3.4,Math.min(6.2,r.rect[2]*.72)),power:1,room:i},
  props:r.props.map(p=>({x:r.rect[0]+p.x,z:r.rect[1]+p.z,w:p.turn?p.d:p.w,d:p.turn?p.w:p.d,h:p.h-(p.id==='main_propulsion_engine'?1.3:0)}))}));
 const lamps=rooms.map(r=>r.lamp),props=rooms.flatMap(r=>r.props);
 if(deck.hold){
  for(const a of [-17,-3,9,21,33])for(const s of [-1,1])lamps.push({x:a,z:s*7.0,y:3.75,R:8.2,power:1.0,room:-1});
  for(const [a,b] of [[-15,4],[-9,4],[-9,-4],[9,4],[18,4],[27,4],[31,4]])props.push({x:a,z:b,w:3,d:1.3,h:1.4});
 }else if(deck.catwalk){
  for(let a=x+3;a<x+w-1;a+=8)lamps.push({x:a,z:z+d*.5,y:2.35,R:5.6,power:.85,room:-1});
 }else{
  // Corridor light comes only from along the real walkable central aisle.
  // Room pools never pass through bulkheads.
  for(let a=x+2.5;a<x+w-1;a+=5.1){const b=deck.id===19?2.15:.8;if(!rooms.some(r=>inside(r.rect,a,b)))lamps.push({x:a,z:b,y:2.55,R:4.1,power:.72,room:-1});}
 }
 return {rooms,lamps,props};
}
export function sampleShipField(deck,plan,x,z){
 const [a,b,w,d]=deck.rect;
 if(!inside(deck.rect,x,z))return {level:1,warm:0,occlusion:0,covered:0};
 const cover=!(deck.id===18&&(z<-6.8||z>3.8)||deck.id===19&&(z<-6.2||z>3));
 if(!cover)return {level:1,warm:0,occlusion:0,covered:0};
 const room=plan.rooms.find(r=>inside(r.rect,x,z));const rid=room?.id??-1;
 let warm=0,occ=0;
 for(const l of plan.lamps){
  if(l.room!==rid)continue;
  // The central cargo bulkhead separates the lamp pools.
  if(deck.hold&&((x<-1.9)!==(l.x<-1.9))&&Math.abs(z)>2.4)continue;
  const dist=Math.hypot(x-l.x,z-l.z),f=clamp(1-dist/l.R);if(!f)continue;
  const hit=(room?.props??plan.props).some(p=>distBox(x,z,p)>.015&&blocked(x,z,l,p));
  warm+=l.power*f*f*(hit?.19:1);
 }
 for(const p of room?.props??plan.props)occ=Math.max(occ,clamp(1-distBox(x,z,p)/.45));
 // Contact shadows on wall bases complement actual room light blocking.
 const rect=room?.rect??deck.rect;
 const edge=Math.min(x-rect[0],rect[0]+rect[2]-x,z-rect[1],rect[1]+rect[3]-z);
 occ=Math.max(occ,clamp(1-edge/.46)*.68);
 const level=clamp(.45+warm*.79-occ*.15,.31,1.22);
 return {level,warm:clamp(warm),occlusion:occ,covered:1};
}
export function createShipInteriorLighting(T,deck){
 if(!deck||deck.roof)return null;
 const plan=deriveShipLights(deck),[x,z,w,d]=deck.rect,W=Math.ceil(w*11),H=Math.ceil(d*11),bytes=new Uint8Array(W*H*4);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const s=sampleShipField(deck,plan,x+(i+.5)/W*w,z+(j+.5)/H*d),o=(j*W+i)*4;
  bytes[o]=Math.round(clamp(s.level/1.25)*255);bytes[o+1]=Math.round(s.warm*255);bytes[o+2]=Math.round(s.occlusion*255);bytes[o+3]=s.covered*255;
 }
 const tex=new T.DataTexture(bytes,W,H,T.RGBAFormat);tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 const rect=new T.Vector4(x,z,w,d);
 function bind(mat){
  if(!mat||mat.transparent||!mat.color)return;
  const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'|ship-practical-light-v1';
  mat.onBeforeCompile=function(s,r){prior?.call(this,s,r);s.uniforms.uShipPractical={value:tex};s.uniforms.uShipRect={value:rect};s.uniforms.uShipCurrentTint={value:mat.color};
   s.vertexShader='varying vec3 vShipPractical;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vShipPractical=position;');
   s.fragmentShader='uniform sampler2D uShipPractical;uniform vec4 uShipRect;uniform vec3 uShipCurrentTint;varying vec3 vShipPractical;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 suv=(vShipPractical.xz-uShipRect.xy)/uShipRect.zw;
    if(all(greaterThanEqual(suv,vec2(0.)))&&all(lessThanEqual(suv,vec2(1.)))){
     vec4 field=texture2D(uShipPractical,suv);
     float lit=field.r*1.25, height=smoothstep(.05,1.85,vShipPractical.y);
     lit=mix(lit,max(lit,.52+field.g*.44),height*.72);
     vec3 mood=mix(vec3(.72,.79,.86),vec3(1.16,.96,.73),field.g);
     vec3 result=diffuseColor.rgb/max(uShipCurrentTint,vec3(.08))*mood*lit;
     diffuseColor.rgb=mix(diffuseColor.rgb,result,field.a);
    }`);
  };mat.needsUpdate=true;
 }
 return {bind,sample:(a,b)=>sampleShipField(deck,plan,a,b),texture:tex,plan};
}
