import {grassPigment} from './grass_layers.js';
// HD-2D ground art treatment. Preserve native material clusters in albedo: world
// splat boundaries, marks, rain/reflective maps, lighting and camera stay intact.
// Keep original JPG/PNG assets untouched; captures use the original revision as baseline.
export const TERRAIN_PIXELS_PER_UNIT=Object.freeze({grass:16,soil:16,sand:16,asphalt:18,pave:20,moss:16,rock:18});
export function terrainTileSide(kind,worldSpan=7) {
  if(!Number.isFinite(worldSpan)||worldSpan<=0)throw new RangeError('Invalid terrain tile span');
  return Math.max(1,Math.round((TERRAIN_PIXELS_PER_UNIT[kind]??16)*worldSpan));
}

// Weighted area sample, not point decimation. Coherent broad values survive,
// while distance mips avoid aliasing. Keep the native gravel and leaf clusters.
export function terrainAreaSample(src,w,h,ow,oh) {
  if(![w,h,ow,oh].every(v=>Number.isInteger(v)&&v>0)||src.length!==w*h*4||ow>w||oh>h)throw new RangeError('Invalid terrain source');
  const data=new Uint8ClampedArray(ow*oh*4);
  const sx=w/ow,sy=h/oh;
  for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){
    const x0=x*sx,x1=(x+1)*sx,y0=y*sy,y1=(y+1)*sy;
    let r=0,g=0,b=0,a=0;
    for(let j=Math.floor(y0);j<Math.min(h,Math.ceil(y1));j++)for(let i=Math.floor(x0);i<Math.min(w,Math.ceil(x1));i++){
      const weight=Math.min(i+1,x1)-Math.max(i,x0),weightY=Math.min(j+1,y1)-Math.max(j,y0);
      const k=(j*w+i)*4,m=weight*weightY;
      r+=m*src[k];g+=m*src[k+1];b+=m*src[k+2];a+=m*src[k+3];
    }
    const k=(y*ow+x)*4,area=sx*sy;
    data[k]=r/area;data[k+1]=g/area;data[k+2]=b/area;data[k+3]=a/area;
  }
  return data;
}
const cache=new WeakMap();
export function terrainTileSource(image,kind,worldSpan=7) {
  const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
  const scale=Math.min(1,terrainTileSide(kind,worldSpan)/Math.max(w,h));
  const ow=Math.max(1,Math.round(w*scale)),oh=Math.max(1,Math.round(h*scale));
  if(w===ow&&h===oh&&kind!=='grass')return image;
  let entries=cache.get(image);if(!entries){entries=new Map();cache.set(image,entries);}
  const key=kind+':'+ow+'x'+oh;if(entries.has(key))return entries.get(key);
  const full=document.createElement('canvas');full.width=w;full.height=h;
  const g=full.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);
  const pixels=terrainAreaSample(g.getImageData(0,0,w,h).data,w,h,ow,oh);
  if(kind==='grass')grassPigment(pixels,ow,oh);
  const tile=document.createElement('canvas');tile.width=ow;tile.height=oh;
  const out=tile.getContext('2d'),id=out.createImageData(ow,oh);id.data.set(pixels);out.putImageData(id,0,0);
  entries.set(key,tile);return tile;
}
export function drawTerrainTile(g,image,kind,x,y,w,h,worldSpan=7) {
  const before=g.imageSmoothingEnabled;
  g.imageSmoothingEnabled=false;
  g.drawImage(terrainTileSource(image,kind,worldSpan),x,y,w,h);
  g.imageSmoothingEnabled=before;
}
// Preserve trilinear far sampling (and anisotropy chosen by each scene).
export function setTerrainFilters(T,tex) {
  tex.magFilter=T.NearestFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  return tex;
}
// Compact per-material atlas; each cell is sampled at its authored density.
export function terrainAtlasCanvas(IM,kind,worldSpan=7) {
  const side=terrainTileSide(kind,worldSpan);
  const c=document.createElement('canvas');c.width=c.height=side*2;
  const g=c.getContext('2d');g.imageSmoothingQuality='high';
  for(let i=0;i<4;i++)drawTerrainTile(g,IM['tile_'+kind+i],kind,(i%2)*side,(i>>1)*side,side,side,worldSpan);
  return c;
}
