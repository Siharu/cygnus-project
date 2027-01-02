// Bounded light-space visibility for scenic woodland that is outside the
// player's 46 m high-resolution depth atlas. Rasterize actual tree envelopes
// once (including their rendered size, height, and site), then raymarch toward
// the same world sun. No prepainted or camera-facing shadows.
export const CANOPY_BOUNDS={x:52,z:-172,w:330,h:350,size:512,height:96,offset:4};
export function buildCanopyHeight(T,sites){
 const b=CANOPY_BOUNDS, data=new Uint8Array(b.size*b.size*4);
 const sx=b.size/b.w,sz=b.size/b.h;
 for(const site of sites){
  const {x,z,y,width,height}=site;
  if(!Number.isFinite(x+z+y+width+height)||height<1.1)continue;
  const rx=Math.max(.30,width*.43),rz=rx*.82,cx=(x-b.x)*sx,cz=(z-b.z)*sz;
  const loX=Math.max(0,Math.floor(cx-rx*sx)),hiX=Math.min(b.size-1,Math.ceil(cx+rx*sx));
  const loZ=Math.max(0,Math.floor(cz-rz*sz)),hiZ=Math.min(b.size-1,Math.ceil(cz+rz*sz));
  for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
   const r=Math.hypot((i+.5-cx)/(rx*sx),(j+.5-cz)/(rz*sz));
   if(r>=1)continue;
   // Rounded tree crown, not a rectangular occluder; taper at the edge.
   const top=y+height*(.54+.46*Math.sqrt(1-r*r));
   const packed=Math.max(1,Math.min(255,Math.round((top+b.offset)/b.height*255)));
   const k=(j*b.size+i)*4,coverage=Math.round(255*Math.min(1,(1-r)*4));
   const lower=y+height*(site.key?.endsWith('_tree')?.29:.08)+height*.19*r;
   const bottom=Math.max(1,Math.min(255,Math.round((lower+b.offset)/b.height*255)));
   if(packed>=data[k]){data[k]=packed;data[k+1]=coverage;data[k+2]=bottom;}
   data[k+3]=255;
  }
 }
 const tex=new T.DataTexture(data,b.size,b.size,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;return tex;
}
export const MEADOW_CANOPY_GLSL=`
uniform sampler2D uMeadowCanopy;
uniform float uMeadowCanopyActive;
float meadowCanopyVisibility(vec3 p,vec3 sun){
 if(uMeadowCanopyActive<.5||sun.y<=.015)return 1.;
 float horizontal=length(sun.xz);
 if(horizontal<.025)return 1.;
 vec2 axis=sun.xz/horizontal;
 float rise=sun.y/horizontal;
 // Start outside the receiving leaf's own infinitesimal surface. Trace
 // actual height of intervening crowns in world coordinates.
 float shade=0.;
 for(int j=0;j<12;j++){
  float k=float(j),d=.85+k*.84+k*k*.28;
  vec2 uv=(p.xz+axis*d-vec2(52.,-172.))/vec2(330.,350.);
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
  vec3 crown=texture2D(uMeadowCanopy,uv).rgb;
  float top=crown.r*96.-4.;
  float rayY=p.y+rise*d,base=crown.b*96.-4.;
  shade=max(shade,crown.g*smoothstep(.15,.85,top-rayY)*smoothstep(-.35,.28,rayY-base));
 }
 return 1.-shade*.90;
}
`;
