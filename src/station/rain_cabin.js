import {tagStaticShadow} from '../env/shadow_casters.js';
// Rain Road's planned lit hut, a weather refuge built from the native cottage turnaround.
// World coordinates anchor the stilt deck, collision, and ENV shelter to the same site.
import { buildGableGeometry } from './city_modular.js';
import { loadImage } from './safe_img.js';

const OX=4000,OZ=4000,CZ=-30,CX=9*Math.sin(CZ*.05+.4)+3.6*Math.sin(CZ*.12+2)-11;
export const CABIN = Object.freeze({
  x:OX+CX,z:OZ+CZ,halfX:2.15,halfZ:2.9,
  entrance:{x:OX+CX+3.05,z:OZ+CZ},
  porch:{x0:OX+CX+2.15,x1:OX+CX+3.9,z0:OZ+CZ-1.55,z1:OZ+CZ+1.55},
  walk:{x0:OX+CX+2.15,x1:OX+CX+6.15,z0:OZ+CZ-1.25,z1:OZ+CZ+1.25}
});
export const CABIN_ENV={
  id:'rain_cabin',name:'Rain Road shelter',roofKind:'wood',baseOpenness:.08,
  windows:[],leaks:[],door:{pos:[2.25,0,2.77],exterior:true,ajar:.12,facing:[0,0,1]}
};
export const cabinDeckContains=(x,z)=>x>=CABIN.walk.x0&&x<=CABIN.walk.x1&&z>=CABIN.walk.z0&&z<=CABIN.walk.z1;

// Include the deck in the narrow road walk bounds, only at its actual location.
// Collision keeps the character a small distance off the edge and solid cabin face.
export function cabinClamp(o,roadCenter,walkRadius,r=.38){
  const baseLeft=roadCenter-walkRadius;
  // A step along the railing is blocked in Z rather than teleporting sideways.
  if(o.x<baseLeft-.15&&o.z>CABIN.walk.z0-.8&&o.z<CABIN.walk.z1+.8) o.z=Math.max(CABIN.walk.z0+r,Math.min(CABIN.walk.z1-r,o.z));
  const left=o.z>=CABIN.walk.z0+r&&o.z<=CABIN.walk.z1-r&&baseLeft<=CABIN.walk.x1
      ? Math.min(baseLeft,CABIN.walk.x0+r):baseLeft;
  o.x=Math.max(left,Math.min(roadCenter+walkRadius,o.x));
}
export function isCabinKeepClear(x,z){return Math.abs(x-(CABIN.x-OX))<6.7&&Math.abs(z-(CABIN.z-OZ))<5.6;}

export async function buildRoadCabin(T,grp,casters,roadY,groundY) {
  const x=CABIN.x-OX,z=CABIN.z-OZ,y=roadY(z)+.02;
  // Face images are authored full elevations with silhouette. Crop front/back to the
  // eave-wall body, retain the side gables, and use the original roof texture.
  const faces=['right','left','roof','front','back'];
  const maps=await Promise.all(faces.map(async name=>{
    const im=await loadImage(new URL('../../assets/game/architecture/cottage/'+name+'.png',import.meta.url).href,
      {label:'road_cabin_'+name,w:168,h:142});
    const tex=new T.Texture(im); tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;
    if(name==='front'||name==='back'){tex.offset.set(.08,0);tex.repeat.set(.84,.54);}
    if(name==='right'){tex.offset.set(0,0);tex.repeat.set(1,.83);}
    tex.needsUpdate=true;return tex;
  }));
  const mats=maps.map(map=>new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.45,color:0xc7beb1}));
  const shellGeo=buildGableGeometry(T,{eaveRatio:.67,ridgeAxis:'x',overhang:.055});
  shellGeo.scale(CABIN.halfZ*2,4.65,CABIN.halfX*2).rotateY(Math.PI*.5).translate(x,y+2.325,z);
  const shell=new T.Mesh(shellGeo,[mats[0],mats[1],mats[2],new T.MeshLambertMaterial({color:0x25201b}),mats[3],mats[4]]);
  shell.receiveShadow=true; shell.userData.modularType='cottage';tagStaticShadow(shell,{solid:true,range:48,extent:10});grp.add(shell);casters.push([shell,null]);
  const dark=new T.MeshLambertMaterial({color:0x3d3024}), aged=new T.MeshLambertMaterial({color:0x665344});
  const box=(w,h,d,px,py,pz,mat=dark)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(px,py,pz);grp.add(m);casters.push([m,null]);return m;};
  // Stilts sit on the real terrain down the bank. Cross members and deck planks remain
  // at one navigable height even though the road curves above the valley.
  for(const dx of [-1.65,1.65,4.4]) for(const dz of [-1.05,1.05]){
    const sx=x+dx,sz=z+dz,gy=groundY(sx,sz)-.15;
    if(y>gy)box(.20,y-gy,.20,sx,(y+gy)/2-.08,sz);
  }
  box(CABIN.halfX*2,.20,CABIN.halfZ*2,x,y-.10,z);
  const walk0=CABIN.walk.x0-OX,walk1=CABIN.walk.x1-OX,walkW=walk1-walk0;
  for(let i=0;i<Math.ceil(walkW/.23);i++){const lo=walk0+i*.23,w=Math.min(.225,walk1-lo);if(w>0)box(w,.115,2.5,lo+w/2,y-.058,z,i%3===0?dark:aged);}
  // Handrails prevent a visually implausible plunge, leaving a wide clear walkway.
  for(const dz of [-1.22,1.22]){
    box(walkW,.10,.10,(walk0+walk1)/2,y+.88,z+dz,aged);
    for(const px of [walk0+.1,walk0+walkW*.55,walk1-.1])box(.10,.88,.10,px,y+.44,z+dz);
  }
  // Small dark corrugated porch cap, open at the road side. Two glowing panes sit
  // within the native image's window openings on the road-facing exterior.
  box(1.75,.13,3.4,x+CABIN.halfX+.875,y+2.95,z,new T.MeshLambertMaterial({color:0x343a38}));
  for(const dz of [-1.58,1.58])box(.12,2.9,.12,x+CABIN.halfX+1.62,y+1.45,z+dz);
  const paneMats=[];
  for(const dz of [-1.65,1.62]){
    const mat=new T.MeshBasicMaterial({color:0x8a6536}), pane=box(.028,.94,.94,x+CABIN.halfX+.012,y+1.9,z+dz,mat);paneMats.push(mat);
    box(.06,1.05,.06,pane.position.x+.03,pane.position.y,pane.position.z);
    box(.06,.07,1.04,pane.position.x+.03,pane.position.y,pane.position.z);
  }
  return {y,update(lamp){for(const m of paneMats)m.color.setRGB(.39+.45*lamp,.27+.30*lamp,.15+.12*lamp);}};
}
