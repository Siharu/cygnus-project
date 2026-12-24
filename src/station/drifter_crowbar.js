import {CROWN_SHARD_ID,crownShardPixels} from './secret_weapon.js';
// Pixel-registered crowbar, composed onto the existing player plane. Coordinates
// below refer to the original 64x96 art (before the one-pixel outline padding).
// The fist is drawn over the handle; the back-facing body occludes the metal.
const IDLE=[
 [[18,59],[18,59],[18,58],[18,59],[18,59],[18,59]],
 [[43,61],[43,60],[43,60],[43,61],[43,61],[43,61]],
 [[35,62],[36,62],[36,62],[36,62],[36,62],[35,62]],
 [[25,61],[25,61],[25,61],[25,62],[25,62],[25,62]],
 [[18,60],[18,60],[18,60],[19,60],[18,60],[18,60]],
 [[38,62],[38,61],[38,61],[38,61],[38,62],[38,62]],
 [[27,62],[27,62],[27,61],[27,62],[27,62],[27,62]],
 [[19,61],[19,61],[19,61],[19,61],[20,61],[20,61]],
];
const WALK=[
 [[18,59],[18,61],[18,64],[18,64],[18,59],[18,54],[18,52],[18,54]],
 [[43,61],[49,57],[51,57],[49,59],[43,61],[39,61],[37,62],[39,62]],
 [[35,62],[42,59],[45,59],[42,61],[35,62],[30,61],[27,62],[30,64]],
 [[25,62],[30,60],[32,60],[30,62],[25,62],[21,60],[19,61],[21,62]],
 [[18,60],[19,56],[18,55],[18,57],[18,60],[18,60],[18,63],[18,63]],
 [[38,61],[42,60],[43,61],[42,62],[38,61],[33,60],[31,60],[33,61]],
 [[27,62],[33,61],[36,62],[33,63],[27,62],[21,59],[18,59],[21,61]],
 [[19,61],[24,61],[25,62],[24,62],[19,61],[14,57],[12,57],[14,59]],
];
const RUN=[
 [[16,48],[14,53],[15,57],[14,55],[16,48],[15,42],[15,48],[15,45]],
 [[55,50],[58,41],[57,42],[58,43],[55,50],[45,55],[40,59],[45,57]],
 [[47,53],[56,46],[57,47],[56,48],[47,53],[33,56],[27,59],[33,58]],
 [[31,54],[40,49],[42,50],[40,51],[31,54],[21,55],[17,58],[21,57]],
 [[16,53],[20,48],[22,50],[20,50],[16,53],[15,52],[15,56],[15,54]],
 [[31,54],[42,55],[46,58],[42,57],[31,54],[22,49],[19,50],[20,51]],
 [[15,53],[30,56],[35,59],[30,58],[15,53],[7,46],[6,47],[7,48]],
 [[8,50],[18,55],[23,59],[18,57],[8,50],[4,41],[7,42],[4,43]],
];
// Attack frames are not mirrored because the original painted punch/swing art
// turns through a different silhouette each way. Follow the active fist arc.
const SWING=[
 [[20,32,-125],[58,30,-42],[50,38,-8],[12,37,195],[11,36,143],[17,32,95]],
 [[52,35,-52],[50,34,-67],[61,37,-6],[46,38,35],[45,36,65],[51,36,72]],
 [[48,39,-49],[54,32,-45],[55,42,4],[49,43,38],[46,44,63],[54,41,63]],
 [[35,40,152],[12,34,-144],[34,44,10],[59,44,15],[57,38,50],[45,44,70]],
 [[20,40,-145],[5,31,-145],[11,43,160],[49,48,26],[50,41,55],[28,45,77]],
 [[27,41,151],[11,28,-124],[9,36,180],[36,44,206],[39,42,145],[30,41,110]],
 [[13,39,-137],[9,34,-140],[11,39,190],[20,44,159],[23,42,137],[10,42,110]],
 [[10,35,-110],[11,31,-145],[9,35,198],[4,44,171],[10,40,135],[9,36,104]],
];
const SETS={idle:IDLE,walking:WALK,running:RUN,swinging:SWING};
const CARRY_ANGLE=[108,64,62,112,108,66,118,140];
const DIAGONAL_AIM={walking:{3:[122,105,89,105,122,135,142,135],5:[58,44,36,44,58,92,108,92]},running:{3:[138,43,28,43,128,145,158,145],5:[38,30,20,30,38,146,165,146]}};
export const CROWBAR_SIDE_PAD=28;
export function crowbarPose(state,dir,frame){
 const row=SETS[state]?.[dir];if(!row)return null;
 const i=((Math.floor(frame)%row.length)+row.length)%row.length;
 const p=row[i];
 // Small wrist swing follows stride; running keeps the tool a little closer.
 const swing=state==='walking'?Math.sin(i*Math.PI/4)*13:state==='running'?Math.sin(i*Math.PI/4)*17:0;
 const angle=p[2]??DIAGONAL_AIM[state]?.[dir]?.[i]??(CARRY_ANGLE[dir]+swing*(dir>=5?-1:1)+(state==='running'?(CARRY_ANGLE[dir]<90?-12:12):0));
 return {x:p[0]+1,y:p[1]+1,angle,length:state==='running'?24:state==='swinging'?28:26,behind:dir===0||dir===1||dir===7};
}
const edge=[27,24,24,255],iron=[80,72,63,255],high=[137,119,95,255],rust=[99,54,39,255],dark=[48,42,38,255];
const distSeg=(x,y,a,b)=>{
 const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy;
 const t=d?Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/d)):0;
 return Math.hypot(x-a.x-dx*t,y-a.y-dy*t);
};
// Pure integer-pixel graphic. A forged straight shaft, slightly flattened
// lever tip and recognisable curved claw; no canvas AA/white neon pixels.
export function crowbarMetal(width,height,pose){
 const out=new Uint8ClampedArray(width*height*4);
 const a=pose.angle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),vx=-uy,vy=ux;
 const pt=(t,s=0)=>({x:pose.x+ux*t+vx*s,y:pose.y+uy*t+vy*s});
 const L=pose.length;
 const segments=[[pt(-5),pt(L-5)],[pt(L-5),pt(L-1,1)],[pt(L-1,1),pt(L,4)],[pt(L,4),pt(L-4,7)]];
 const x0=Math.max(0,Math.floor(pose.x-L-10)),x1=Math.min(width-1,Math.ceil(pose.x+L+10));
 const y0=Math.max(0,Math.floor(pose.y-L-10)),y1=Math.min(height-1,Math.ceil(pose.y+L+10));
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  let d=Infinity;for(const [p,q] of segments)d=Math.min(d,distSeg(x,y,p,q));
  if(d>2.05)continue;
  const t=(x-pose.x)*ux+(y-pose.y)*uy,s=(x-pose.x)*vx+(y-pose.y)*vy;
  let color=edge;
  if(d<=1.15){
   const worn=((x*19+y*13+Math.floor(t)*5)%13+13)%13;
   color=worn<3?rust:s<-.18&&worn>5?high:iron;
   if(t>2&&t<7&&worn<6)color=dark;
  }
  out.set(color,(y*width+x)*4);
 }
 return out;
}
export function composeCrowbarPixels(source,width,height,state,dir,frame,override=null,weaponId='crowbar'){
 const pose=override||crowbarPose(state,dir,frame);
 if(!pose||width!==66||height!==98)return null;
 const pad=CROWBAR_SIDE_PAD,w=width+pad*2;
 const grip={...pose,x:pose.x+pad};
 const metal=weaponId===CROWN_SHARD_ID?crownShardPixels(w,height,grip):crowbarMetal(w,height,grip),out=new Uint8ClampedArray(metal);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,j=(y*w+x+pad)*4;
  if(!source[i+3])continue;
  // Preserve the hand over its grip and head silhouette. Near-side iron
  // may cross the coat; behind-facing iron naturally disappears behind it.
  const palm=Math.abs(x-pose.x)<=3&&Math.abs(y-pose.y)<=4;
  const head=y<36&&x>15&&x<49;
  if(!metal[j+3]||((pose.behind||palm||head)&&source[i+3]>=128))out.set(source.subarray(i,i+4),j);
 }
 return {pixels:out,width:w,height,pose:grip};
}
export function createCrowbarFrame(T){
 let texture,canvas,ctx,lastSource,lastVersion,lastKey;
 return function crowbarFrame(source,state,dir,frame,override=null,weaponId='crowbar'){
  if(!source?.image||!crowbarPose(state,dir,frame))return source;
  const {width,height}=source.image,key=weaponId+':'+state+':'+dir+':'+frame+(override?':'+override.x+':'+override.y+':'+override.angle+':'+override.length+':'+(+override.behind):'');
  if(width!==66||height!==98)return source;
  if(source===lastSource&&source.version===lastVersion&&key===lastKey)return texture;
  const src=source.image.getContext('2d',{willReadFrequently:true}).getImageData(0,0,width,height).data;
  const result=composeCrowbarPixels(src,width,height,state,dir,frame,override,weaponId);if(!result)return source;
  if(!texture){
   canvas=document.createElement('canvas');canvas.width=result.width;canvas.height=result.height;
   ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
   texture=new T.CanvasTexture(canvas);texture.magFilter=texture.minFilter=T.NearestFilter;texture.generateMipmaps=false;
   texture.userData.crowbar=true;
  }
  const id=ctx.createImageData(result.width,result.height);id.data.set(result.pixels);ctx.putImageData(id,0,0);
  texture.needsUpdate=true;
  lastSource=source;lastVersion=source.version;lastKey=key;
  return texture;
 };
}
