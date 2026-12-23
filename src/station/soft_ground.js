import {terrainTileSource,setTerrainFilters} from './terrain_pixels.js';
// Native soil texture regrading: mineral fines, mottled organic earth, loose grains.
// Only called by explicit dirt/sand surfaces; never recolours grass, asphalt or paving.
// Four original soil tiles provide all broad texture (no artificial stone cracks).
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const byte=v=>clamp(Math.round(v),0,255);
function hash(x,y,seed) {
  let k=Math.imul(x+11,374761393)^Math.imul(y+37,668265263)^Math.imul(seed+71,1597334677);
  k=Math.imul(k^(k>>>13),1274126177);
  return ((k^(k>>>16))>>>0)/4294967295;
}
export function buildSoftGroundPixels(src,width,height,kind='soil',variant=0) {
  if(!['soil','sand'].includes(kind)||width<1||height<1||src.length!==width*height*4)throw new RangeError('Invalid soft ground tile');
  const out=new Uint8ClampedArray(src.length),sand=kind==='sand';
  // Average the immediate neighbourhood once per pixel. This suppresses isolated
  // black rock edges while preserving the hand-painted native's broad variations.
  const lum=(x,y)=>{const i=((y+height)%height*width+(x+width)%width)*4;return .299*src[i]+.587*src[i+1]+.114*src[i+2]};
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4, l=lum(x,y);
    const low=(lum(x-1,y)+lum(x+1,y)+lum(x,y-1)+lum(x,y+1)+l*2)/6;
    const material=(clamp(low,24,130)-70)*(sand?.30:.56);
    const nativeFine=clamp(l-low,-30,30)*(sand?.22:.40);
    const fine=(hash(x,y,variant)-.5)*(sand?18:22);
    const fleck=hash(x,y,variant+19),grain=fleck>.96?12:fleck<.06?-9:0;
    const light=material+nativeFine+fine+grain;
    const warmth=clamp((src[i]-src[i+2])*.12,-6,8);
    // Subtle organic moss tint remains only in the darker source regions;
    // no green grade is applied globally.
    const organic=sand?0:clamp(src[i+1]-src[i]+9,0,18)*.34;
    const base=sand?[139,119,91]:[91,75,59];
    out[i]=byte(base[0]+light+warmth*.65-organic*.28);
    out[i+1]=byte(base[1]+light+organic*.6);
    out[i+2]=byte(base[2]+light*.91-warmth*.36);
    out[i+3]=255;
  }
  return out;
}
const sourceCache=new WeakMap();
export function softGroundTile(IM,variant,kind='soil',size=192) {
  const src=IM['tile_soil'+(variant&3)];
  if(!src)throw new Error('Native soil tile missing');
  let cache=sourceCache.get(src);if(!cache){cache=new Map();sourceCache.set(src,cache);}
  const key=kind+':'+size;if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const g=canvas.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';
  g.drawImage(src,0,0,size,size);const image=g.getImageData(0,0,size,size);
  image.data.set(buildSoftGroundPixels(image.data,size,size,kind,variant));g.putImageData(image,0,0);
  cache.set(key,canvas);return canvas;
}
const detailedCache=new WeakMap();
export function detailedSoilTile(IM,variant,size=192) {
  const src=IM['tile_soil'+(variant&3)];
  if(!src)throw new Error('Native soil tile missing');
  let sizes=detailedCache.get(src);if(!sizes){sizes=new Map();detailedCache.set(src,sizes);}
  if(sizes.has(size))return sizes.get(size);
  const cv=document.createElement('canvas');cv.width=cv.height=size;
  const ctx=cv.getContext('2d');ctx.imageSmoothingQuality='high';
  ctx.drawImage(softGroundTile(IM,variant,'soil',size),0,0,size,size);
  // Preserve actual native grains/vegetation, not invented noise. Compact
  // footpaths still blend more fines, aggregate retains more native contrast.
  ctx.globalAlpha=[.65,.72,.84,.58][variant&3];
  ctx.drawImage(src,0,0,size,size);ctx.globalAlpha=1;sizes.set(size,cv);return cv;
}
export function softGroundTexture(T,IM,kind='soil',ren=null) {
  // One small derived tile; repeat is blended in shader at two spatial scales.
  const tex=new T.CanvasTexture(terrainTileSource(kind==='soil'?detailedSoilTile(IM,0,256):softGroundTile(IM,0,kind,256),kind,5));
  tex.wrapS=tex.wrapT=T.RepeatWrapping;setTerrainFilters(T,tex);
  tex.anisotropy=ren?Math.min(4,ren.capabilities.getMaxAnisotropy()):1;
  return tex;
}
// Two inexpensive native texture taps; the micrograin contribution fades with
// distance. Distinct damp ruts remain matte, not mirror-like.
export const SOFT_GROUND_GLSL=`
uniform sampler2D uSoil;
vec3 mineralGround(vec2 p,float dist,float damp,float sand){
 vec3 macro=texture2D(uSoil,p*.19+vec2(.23,.61)).rgb;
 float close=1.-smoothstep(14.,55.,dist);
 vec3 micro=texture2D(uSoil,p*.31+vec2(.49,.17)).rgb;
 vec3 c=mix(macro,mix(macro,micro,.54),close);
 c*=mix(vec3(1.19,1.16,1.13),vec3(1.16,1.14,1.12),sand);
 c*=mix(vec3(1.),vec3(.73,.73,.71),clamp(damp,0.,1.)*.7);
 return c;
}
float soilEdge(vec2 p){return (texture2D(uSoil,p*.12+vec2(.71,.18)).r-.35)*1.45;}
`;
