// Shared MIP-filtered optical wave field for all marine coasts. Texture data
// is deterministic, periodic and world-anchored; never sampled in screen UV.
// R/G encode signed surface slopes, B the wave relief and A a crest breakup.
// Two non-harmonic, differently oriented samples hide repetition; high quality
// adds capillary detail only where the projected texels can be resolved.
import {CLOUD_ALT,CLOUD_UV_SCALE} from '../env/light.js';
const SIZE=256;
const wrap=(x,n)=>(x%n+n)%n;
const lerp=(a,b,t)=>a+(b-a)*t;
const fade=t=>t*t*(3-2*t);
const byte=x=>Math.max(0,Math.min(255,Math.round(x*255)));
function hash(x,y,seed){
 let h=Math.imul(x+seed,0x9e3779b1)^Math.imul(y+seed,0x85ebca77);
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/4294967296;
}
function noise(u,v,nx,ny,seed){
 const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),a=fade(x-i),b=fade(y-j);
 const h=(dx,dy)=>hash(wrap(i+dx,nx),wrap(j+dy,ny),seed);
 return lerp(lerp(h(0,0),h(1,0),a),lerp(h(0,1),h(1,1),a),b);
}
export function oceanWaveData(size=SIZE){
 if(!Number.isInteger(size)||size<16||(size&(size-1))||size>1024)throw new RangeError('Ocean texture size must be a power of two from 16 to 1024.');
 const field=new Float32Array(size*size),pixels=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const u=i/size,v=j/size;
  // Two low-frequency displacement bands curve the small crests. There is
  // no dominant scanline direction, nor fixed ring/cell grid.
  const wu=u+.038*(noise(u,v,4,7,31)-.5),wv=v+.059*(noise(u,v,5,4,53)-.5);
  field[j*size+i]=.43*noise(wu,wv,9,23,7)+.32*noise(wu,wv,17,47,13)+
    .17*noise(wu,wv,37,73,23)+.08*noise(wu,wv,59,113,47);
 }
 const value=(x,y)=>field[wrap(y,size)*size+wrap(x,size)];
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const v=value(i,j),idx=(j*size+i)*4;
  // Signed UV derivative normalized for the optical wave scales below.
  const gx=(value(i+1,j)-value(i-1,j))*size/32;
  const gy=(value(i,j+1)-value(i,j-1))*size/32;
  pixels[idx]=byte(.5+gx*.5);pixels[idx+1]=byte(.5+gy*.5);
  pixels[idx+2]=byte(v);
  pixels[idx+3]=byte(.58*noise(i/size,j/size,29,37,101)+.42*noise(i/size,j/size,83,71,211));
 }
 return pixels;
}
const textures=new WeakMap();
export function createOceanUniforms(T){
 let texture=textures.get(T.DataTexture);
 if(!texture){
  texture=new T.DataTexture(oceanWaveData(),SIZE,SIZE,T.RGBAFormat,T.UnsignedByteType);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.name='shared ocean wave slopes';
  texture.needsUpdate=true;
  textures.set(T.DataTexture,texture);
 }
 return {uOceanWaves:{value:texture}};
}

// Requires WATER_MOTION_GLSL (integrated wind direction and drift), uOctaves
// from the shared sky quality tier, and highp fragment precision. Wet/black
// weather stays authoritative in each existing map's lighting adapter.
export const OCEAN_SURFACE_GLSL=`
uniform sampler2D uOceanWaves;
mat2 oceanTurn(float c,float s){return mat2(c,-s,s,c);}
vec4 oceanSample(vec2 p,float t,float scale,float nearDetail,float tier){
 // Cross-swell bends fine ripples into coherent bands. Wind advection
 // remains in world coordinates when the camera changes direction.
 vec2 drift=p-uWaterDrift*.33;
 float train=dot(drift,vec2(.46,-.27))-.78*t+.71*sin(dot(drift,vec2(.16,.09))+.39*t);
 float crossSea=dot(drift,vec2(.13,.69))+.52*t+.46*sin(train);
 vec2 bend=vec2(sin(train),sin(crossSea));
 vec2 q=(drift+.31*bend)*scale;
 mat2 r=oceanTurn(.8660254,.5),s=oceanTurn(.4067366,-.9135455);
 vec4 a=texture2D(uOceanWaves,r*q*.041+vec2(-.014,.023)*t);
 vec4 b=texture2D(uOceanWaves,s*q*.087+vec2(.027,-.016)*t+vec2(.19,.43));
 // Rotate encoded slopes back into local world X/Z (transpose is inverse).
 vec2 na=(a.rg-.5)*2.,nb=(b.rg-.5)*2.;
 vec2 slope=(na*r)*.30+(nb*s)*.19;
 float relief=.58*a.b+.42*b.b;
 float lace=.59*a.a+.41*b.a;
 if(tier>1.5&&nearDetail>.015){
  mat2 e=oceanTurn(.7071068,-.7071068);
  vec4 c=texture2D(uOceanWaves,e*q*.193+vec2(.021,.044)*t+vec2(.29,.84));
  slope+=((c.rg-.5)*2.*e)*.10*nearDetail;
  lace=mix(lace,c.a,.25*nearDetail);
 }
 slope+=vec2(.042,-.023)*cos(train)+vec2(.011,.036)*cos(crossSea);
 relief=clamp(relief+.069*bend.x+.045*bend.y,0.,1.);
 lace=clamp(lace+.084*(bend.x-bend.y),0.,1.);
 return vec4(slope*(.31+.45*nearDetail),relief,lace);
}
// Marine surfaces share the same advected world cloud field as the land.
float oceanCloudTransmission(vec3 world,vec3 sun,float cov,vec2 offset,float tier){
 if(cov<.14||cov>.96||sun.y<.035||tier<1.5)return 1.;
 vec2 uv=(world.xz+sun.xz*(${CLOUD_ALT.toFixed(1)}-world.y)/max(.25,sun.y))*${CLOUD_UV_SCALE}-offset;
 float cloud=cfCloudDensity(uv,0.,cov,vec2(1.,0.),0.,min(3.,tier));
 return 1.-.39*smoothstep(.08,.65,cloud);
}
// Steep but bounded microfacet lobe: optical reflection rotates with the
// actual world-space sun and moon and the current camera, not a drawn streak.
float oceanSpecular(vec3 normal,vec3 eye,vec3 body,float rough,float breakup){
 vec3 halfVec=normalize(normalize(body)+eye+vec3(0.,.0001,0.));
 float nDotH=max(dot(normal,halfVec),0.);
 float viewUp=smoothstep(-.04,.03,eye.y);
 float core=pow(nDotH,mix(246.,68.,rough));
 float halo=pow(nDotH,mix(32.,15.,rough));
 float fresnel=pow(1.-clamp(dot(normal,eye),0.,1.),4.);
 halo+=fresnel*(.24+.26*breakup);
 float crest=smoothstep(.34,.78,breakup);
 return viewUp*smoothstep(-.018,.075,body.y)*
   (core*(.22+.78*crest)*.86+halo*(.024+.076*crest))*(1.-.34*rough);
}
vec3 oceanBody(float off,float shelf,float day,float cloud,float relief,float lunar){
 // Navy/teal in deep sea, progressively translucent blue-green over
 // shallows. Muted palette, not luminous aqua; shadows preserve blue.
 vec3 deep=mix(vec3(.027,.056,.090)*(0.72+.28*lunar),vec3(.069,.148,.226),day);
 vec3 shoal=mix(vec3(.049,.096,.109),vec3(.135,.327,.362),day);
 float shallow=1.-smoothstep(.15,max(.16,shelf),off);
 float shelfBand=4.*shallow*(1.-shallow);
 vec3 col=mix(deep,shoal,shallow);
 col+=shelfBand*vec3(-.012,.051,.033)*(.26+.74*day)*(.65+.35*relief);
 col+=vec3(.009,.019,.034)*lunar*(1.-day)*smoothstep(.42,.8,relief);
 col+=vec3(.045,.070,.084)*(relief-.5)*(1.+.45*day);
 return col*mix(vec3(1.),vec3(.83,.87,.91),cloud*.68);
}
// Intermittent lacy shore wash: follows signed distance to the actual shore,
// approaching land as time increases. Near edge darkens through refraction;
// thin crests lie inside broad subsurface foam, not a continuous white line.
float oceanWash(float off,float along,float clock,float rough,float relief,float lace,float scale){
 // Each group runs forward quickly and drains more slowly. A second,
 // fraying waterline lingers over the wet sand as the first pulls back.
 float phase=clock*1.39+.41*sin(along*.58)+.54*sin(along*.21-clock*.26)+.91*(relief-.5);
 float group=.72+.24*sin(clock*.51+along*.18);
 float runup=sin(phase)+.27*sin(2.*phase-.18);

 float reach=scale*(.38-.52*group*runup+.12*(lace-.5));
 float front=abs(off-reach+scale*.42*(lace-.5));
 float lip=1.-smoothstep(scale*.022,scale*(.25+.19*rough),front);
 float skirt=1.-smoothstep(scale*.3,scale*(1.25+.47*rough),max(0.,off));
 float fizz=smoothstep(.30,.72,lace+.37*(relief-.5));
 // The repeating pulse alone would draw a neon contour. Break lip opacity
 // into intermittent wash patches and retain a faint, translucent skirt.
 float drain=off/max(.001,scale)+.11*sin(along*.41-clock*.27)+.23*(lace-.5);
 float returnLip=(1.-smoothstep(.025,.16,abs(drain-.87+.38*group*sin(phase-.87))))*smoothstep(.37,.69,lace);
 skirt+=returnLip*(.65+.72*rough);
 float washPatch=smoothstep(.27,.67,lace+.16*sin(along*.92+clock*.24)+.29*(relief-.5));
 return clamp((lip*(.17+.72*fizz)*(.43+.57*washPatch)+skirt*(.047+.23*fizz))*
   smoothstep(-scale*.35,scale*.08,off),0.,1.);
}
`;
