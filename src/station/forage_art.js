// Small, readable pixel clusters that use the existing Silvan foliage sprites as
// their base. Art and placement helpers are intentionally independent from Three.js
// until the scene asks for a texture.
import { FORAGE_SITES } from './story/resources.js';

export function resolveForageSites({px=116,pz=40,trailAtX,trailD,riverD,riverCenter,avoid=()=>false}) {
  const placed=[];
  for(const def of FORAGE_SITES) {
    let hit=null;
    search: for(const dx of [0,-3,3,-6,6]) {
      const [x,z]=trailAtX(def.anchorX+dx);
      const outward=Math.sign(z-riverCenter(x))||1;
      for(const side of [outward,-outward])for(const off of [4.2,5.3,6.4]) {
        const lx=x,lz=z+side*off, ix=lx,iz=lz-side*1.5;
        if(Math.abs(lx)>px-2||Math.abs(lz)>pz-3||riverD(lx,lz)<2.2||riverD(ix,iz)<1.7||trailD(ix,iz)>6||trailD(lx,lz)<2.5||avoid(lx,lz)||avoid(ix,iz)||placed.some(q=>Math.hypot(q.lx-lx,q.lz-lz)<9))continue;
        hit={...def,lx,lz,ix,iz,side};break search;
      }
    }
    if(hit)placed.push(hit);
  }
  return placed;
}

function berry(g,x,y,s=1){
  g.fillStyle='#352b32';g.fillRect(x+s,y,4*s,5*s);g.fillRect(x,y+s,6*s,3*s);
  g.fillStyle='#784052';g.fillRect(x+s,y+s,4*s,3*s);
  g.fillStyle='#ae626c';g.fillRect(x+2*s,y+s,2*s,s);
  g.fillStyle='#432d40';g.fillRect(x+2*s,y+4*s,2*s,s);
}
function fruit(g,x,y,s=1){
  g.fillStyle='#3d4b32';g.fillRect(x+3*s,y,2*s,3*s);
  g.fillStyle='#473d26';g.fillRect(x+s,y+2*s,6*s,6*s);g.fillRect(x,y+3*s,8*s,4*s);
  g.fillStyle='#b78a44';g.fillRect(x+s,y+3*s,6*s,4*s);
  g.fillStyle='#d1a96a';g.fillRect(x+2*s,y+3*s,3*s,s);
  g.fillStyle='#71543a';g.fillRect(x+2*s,y+7*s,4*s,s);
}
function cap(g,x,y,s=1,cooked=false){
  g.fillStyle='#4c4539';g.fillRect(x+3*s,y+4*s,4*s,8*s);
  g.fillStyle='#a99c83';g.fillRect(x+4*s,y+5*s,2*s,6*s);
  g.fillStyle=cooked?'#625039':'#4d4539';g.fillRect(x+2*s,y,6*s,5*s);g.fillRect(x+s,y+s,8*s,5*s);g.fillRect(x,y+3*s,10*s,3*s);
  g.fillStyle=cooked?'#9a6c3e':'#9d8566';g.fillRect(x+2*s,y+s,6*s,4*s);g.fillRect(x+s,y+3*s,8*s,2*s);
  g.fillStyle=cooked?'#b68b54':'#bfaa89';g.fillRect(x+3*s,y+s,3*s,s);
  g.fillStyle='#695744';g.fillRect(x+s,y+5*s,8*s,s);
}
export const FORAGE_ART_IDS=['silvan_berries','silvan_fruit','silvan_mushrooms','silvan_cooked_mushrooms','camp_kindling'];
export function forageIcon(id){
  const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');
  if(id==='silvan_berries'){
    g.fillStyle='#44523b';g.fillRect(7,4,17,2);g.fillRect(10,6,2,7);g.fillRect(20,6,2,7);
    berry(g,4,10,2);berry(g,15,7,2);berry(g,12,19,2);
  } else if(id==='silvan_fruit'){
    fruit(g,7,2,2);fruit(g,1,14,2);fruit(g,17,16,1);
  } else if(id==='camp_kindling'){
    // Tied uneven cedar sticks, shaded like the worn forest timber.
    const sticks=[[3,12,22,9],[5,7,23,12],[2,17,24,6],[8,3,17,18]];
    for(const [x,y,dx,dy] of sticks){
      for(let n=0;n<=Math.max(dx,dy);n++){
        const f=n/Math.max(dx,dy),px=Math.round(x+dx*f),py=Math.round(y+dy*f);
        g.fillStyle='#332b25';g.fillRect(px,py,4,4);g.fillStyle='#896648';g.fillRect(px,py,3,2);
        g.fillStyle='#b08a5d';g.fillRect(px,py,2,1);
      }
    }
    g.fillStyle='#c4b291';g.fillRect(13,12,3,11);g.fillRect(16,13,2,10);
    g.fillStyle='#73664f';g.fillRect(15,15,4,2);
  } else {
    const cooked=id==='silvan_cooked_mushrooms';
    cap(g,3,8,2,cooked);cap(g,19,14,1,cooked);cap(g,17,3,1,cooked);
  }
  return c;
}
// Decorate a private copy of the native plant texture where existing opaque green
// leaves support fruit. Pixel geometry follows the source art's scale.
export function fruitingMap(T,base,type,seed=1){
  const im=base.image,c=document.createElement('canvas');c.width=im.naturalWidth||im.width;c.height=im.naturalHeight||im.height;
  const g=c.getContext('2d');g.drawImage(im,0,0);const w=c.width,h=c.height,pixels=g.getImageData(0,0,w,h).data;
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const n=type==='fruit'?11:18,s=Math.max(1,Math.round(w/(type==='fruit'?95:155)));
  const used=[];
  for(let k=0;k<440&&used.length<n;k++){
    const x=Math.round(w*(.09+.80*rng())),y=Math.round(h*((type==='fruit'?.09:.18)+.54*rng()));
    const i=(y*w+x)*4;
    if(pixels[i+3]<225||pixels[i+1]<35||pixels[i+1]<pixels[i]*.8||pixels[i+1]<pixels[i+2]||used.some(p=>Math.hypot(p[0]-x,p[1]-y)<8*s))continue;
    used.push([x,y]);if(type==='fruit')fruit(g,x-3*s,y-2*s,s);else berry(g,x-3*s,y-2*s,s);
  }
  const tex=new T.CanvasTexture(c);tex.magFilter=T.NearestFilter;tex.minFilter=base.minFilter;
  tex.generateMipmaps=false;tex.wrapS=base.wrapS;tex.wrapT=base.wrapT;
  tex.repeat.copy(base.repeat);tex.offset.copy(base.offset);tex.center.copy(base.center);tex.rotation=base.rotation;
  return tex;
}
export function mushroomPatch(T){
  const c=document.createElement('canvas');c.width=48;c.height=32;const g=c.getContext('2d');
  cap(g,7,15,1);cap(g,20,2,2);cap(g,36,15,1);
  const tex=new T.CanvasTexture(c);tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;
  const s=new T.Sprite(new T.SpriteMaterial({map:tex,alphaTest:.35,transparent:false,fog:true}));
  s.scale.set(1.7,1.13,1);s.center.set(.5,.03);return s;
}
