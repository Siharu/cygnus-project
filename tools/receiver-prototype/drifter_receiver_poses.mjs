// Articulated native pixel rig. Every visible limb is cut from the existing authored
// idle direction; no procedural solid-colour body pieces. All positions are in
// 98px pose space, x relative to the actor's centre and y from the top.
const frames={
 lookUp:[0,.25,.65,1,1,1,1,1,.75,.45,.15,0],
 crouch:[0,.25,.5,.75,1],sneak:[0,1,2,3,4,5,6,7],
 eat:[0,.22,.55,.8,1,1,.9,1,.96,.72,.4,.18,0],
 drink:[0,.22,.55,.82,1,1,1,1,1,.85,.62,.36,.15,0],
 reach:[0,.3,.7,1,1,.75,.4,0],gather:[0,.22,.55,.85,1,1,.85,.55,.22,0],
 lift:Array.from({length:18},(_,i)=>i/17),hold:[1],lower:Array.from({length:18},(_,i)=>(17-i)/17),
 pet:[0,.22,.55,.85,1,1,1,1,1,1,1,1,.85,.55,.22,0]
};
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const mix=(a,b,u)=>a+(b-a)*u;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const p=(x,y)=>({x,y});
const lerp=(a,b,t)=>p(mix(a.x,b.x,t),mix(a.y,b.y,t));
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const rotate=(a,o,r)=>p(o.x+(a.x-o.x)*Math.cos(r)-(a.y-o.y)*Math.sin(r),o.y+(a.x-o.x)*Math.sin(r)+(a.y-o.y)*Math.cos(r));
const M=a=>a.map(q=>p(-q.x,q.y));
const arm=(sx,sy,ex,ey,wx,wy,hx,hy)=>[p(sx,sy),p(ex,ey),p(wx,wy),p(hx,hy)];
const leg=(hx,hy,kx,ky,ax,ay,fx,fy)=>[p(hx,hy),p(kx,ky),p(ax,ay),p(fx,fy)];
// Native anchors sampled against the existing, individually painted 8D idle sheet.
// Far profile limbs are reconstructed from the same direction's visible fabric
// and boot pixels, rather than inventing a foreign palette or silhouette.
const A0=[arm(-12,41,-13,49,-13,56,-13,59),arm(12,41,13,49,13,56,13,59)];
const A1=[arm(-7,42,-8,50,-9,58,-9,61),arm(9,41,10,50,12,57,12,61)];
const A2=[arm(0,41,1,50,3,58,3,62),arm(5,41,6,50,7,58,7,62)];
const A3=[arm(-9,41,-11,50,-10,57,-10,60),arm(11,44,12,51,13,56,13,59)];
const A4=[arm(-12,41,-14,50,-14,57,-14,60),arm(12,41,14,50,14,57,14,60)];
const L0=[leg(-6,63,-6,73,-6,83,-6,92),leg(6,63,6,73,6,83,6,92)];
const L1=[leg(-6,63,-5,73,-4,82,-4,91),leg(5,63,5,74,7,84,7,93)];
const L2=[leg(0,63,0,74,1,84,2,93),leg(2,63,2,74,3,83,3,92)];
const L3=[leg(-6,63,-6,73,-6,83,-6,92),leg(5,63,6,74,6,84,6,93)];
const mirrorPair=a=>[M(a[1]),M(a[0])];
const NATIVE=[
 {arms:A0,legs:L0,near:1,ac:[0,1],lc:[0,1],body:[-10,10]},
 {arms:A1,legs:L1,near:1,ac:[1,1],lc:[0,1],body:[-9,9]},
 {arms:A2,legs:L2,near:0,ac:[0,0],lc:[0,0],body:[-8,10]},
 {arms:A3,legs:L3,near:0,ac:[0,1],lc:[0,1],body:[-9,10]},
 {arms:A4,legs:L0,near:1,ac:[0,1],lc:[0,1],body:[-10,10]},
 {arms:mirrorPair(A3),legs:mirrorPair(L3),near:1,ac:[0,1],lc:[0,1],body:[-10,9]},
 {arms:mirrorPair(A2),legs:mirrorPair(L2),near:1,ac:[1,1],lc:[1,1],body:[-10,8]},
 {arms:mirrorPair(A1),legs:mirrorPair(L1),near:0,ac:[0,0],lc:[0,1],body:[-9,9]}
];
export function poseAt(action,age){
 if(action==='hold')return age>=0?0:-1;
 const frame=Math.floor(age*(action==='pet'?8:12));
 return frame>=0&&frame<(frames[action]?.length||0)?frame:-1;
}
// Public compatibility helper used by existing tests. The actual rig below
// derives its segment lengths from the eight native source skeletons.
export function armJoints(sx,sy,x,y,side){
 const dx=x-sx,dy=y-sy,d=Math.hypot(dx,dy)||1;
 const length=Math.min(d,19.5),ux=dx/d,uy=dy/d;
 const offset=Math.sqrt(100-length*length*.25)*side;
 return {tx:sx+ux*length,ty:sy+uy*length,ex:sx+ux*length*.5-uy*offset,ey:sy+uy*length*.5+ux*offset};
}
function solveBone(a,wanted,l1,l2,side){
 const dx=wanted.x-a.x,dy=wanted.y-a.y,d=Math.hypot(dx,dy),ux=d>1e-6?dx/d:0,uy=d>1e-6?dy/d:1;
 const len=clamp(d,Math.abs(l1-l2)+.07,l1+l2-.07);
 const along=(l1*l1-l2*l2+len*len)/(2*len),offset=Math.sqrt(Math.max(0,l1*l1-along*along))*side;
 return [p(a.x,a.y),p(a.x+ux*along-uy*offset,a.y+uy*along+ux*offset),p(a.x+ux*len,a.y+uy*len)];
}
function cleanTarget(t,dx,y){
 return p(clamp(Number.isFinite(t?.x)?t.x:dx*13,-35,35),clamp(Number.isFinite(t?.y)?t.y:y,33,88));
}
// Shared pose/socket computation for rendering, approach, animal attachment
// and animation tests. Both wrists/ankles are solved before drawing a pixel.
export function interactionPoseRig(dir,action,frame,target){
 dir=((dir%8)+8)%8;const n=NATIVE[dir],angle=dir*Math.PI/4,dx=Math.sin(angle),dy=-Math.cos(angle),near=n.near;
 const radio=['receiverDraw','receiverHold','receiverStow'].includes(action),radioU=radio?(action==='receiverHold'?1:action==='receiverStow'?1-clamp(frame/15,0,1):clamp(frame/15,0,1)):0;
 const grab=radio?smooth(radioU/.34):0,draw=radio?smooth((radioU-.34)/.66):0,check=radio?smooth((radioU-.73)/.27):0;
 const carry=['lift','hold','lower'].includes(action),lower=action==='lower';
 const f=action==='hold'?17:lower?17-clamp(frame,0,17):clamp(frame,0,17);
 const carryWeight=carry?smooth((f-5)/12):0;
 const effort=radio?radioU*.24:carry?smooth(f/5)*(1-carryWeight):action==='sneak'?1:clamp(frames[action]?.[frame]??0,0,1);
 const low=action==='pet'||action==='gather'||carry||action==='crouch'||action==='sneak';
 const sip=action==='drink',eat=action==='eat',consuming=sip||eat;
 const ground=cleanTarget(target,dx,carry?77:action==='pet'?76:action==='gather'?84:action==='reach'?49:61);
 const reachLow=carry?clamp(ground.y-54,8,22):action==='pet'||action==='gather'?clamp(ground.y-55,4,22):action==='crouch'||action==='sneak'?13:0;
 const stride=action==='sneak'?Math.sin(frame*Math.PI/4):0;
 // Root and planted ankles remain stable during non-locomotive animations.
 const hip=p(dx*(low?effort*2:effort*.8),63+effort*reachLow);
 const lean=dx*effort*(low?.34:.14);
 const worldJoint=q=>rotate(p(q.x+hip.x,q.y+hip.y-63),hip,lean);
 const armOut=[],legOut=[];
 const chest=worldJoint(p(0,45)),neck=worldJoint(p(0,37));
 const chestCarry=p(dx*6,53),requestedCenter=carry?lerp(ground,chestCarry,carryWeight):ground;
 const hands=[]; const nearSide=near===0?-1:1;
 // Reach to the worn pack, then draw to chest. The physical prop travels with the grasp, never floats.
 const bagPoint=p(n.arms[near][0].x-dx*9+nearSide*3,49);
 const checkPoint=p(dx*11+nearSide*3,51);
 const supportPoint=p(dx*11-nearSide*4,54);
 for(let i=0;i<2;i++){
  const side=i===0?-1:1,a=n.arms[i],shoulder=worldJoint(a[0]),rest=worldJoint(a[3]);
  let hand=rest;
  if(radio){
   if(i===near){const reach=lerp(rest,bagPoint,grab);hand=lerp(reach,checkPoint,draw);}
   else hand=lerp(rest,supportPoint,smooth((radioU-.49)/.51));
  }else if(carry){
   const desired=p(requestedCenter.x+side*13,requestedCenter.y+5);
   const engage=smooth(f/5);
   hand=lerp(rest,desired,engage);
  }else if((action==='pet'||action==='gather'||action==='reach'||consuming)&&i===near){
   const petStroke=action==='pet'&&frame>=4&&frame<=11?Math.sin((frame-4)*Math.PI/2)*2:0;
   const wanted=consuming?p(neck.x+dx*(sip?8:5),neck.y+2):p(ground.x+petStroke,ground.y);
   hand=lerp(rest,wanted,effort);
  }else if(low){
   // Free hand braces on thigh/near knee instead of disappearing into the torso.
   hand=lerp(rest,p(hip.x+side*8+dx*5,Math.min(86,hip.y+5)),effort*.75);
  }
  const handLen=distance(a[2],a[3]);
  const vx=hand.x-shoulder.x,vy=hand.y-shoulder.y,vl=Math.hypot(vx,vy)||1;
  const wristWanted=p(hand.x-vx/vl*handLen,hand.y-vy/vl*handLen);
  const bend=side*(dy<-.7?-1:1),j=solveBone(shoulder,wristWanted,distance(a[0],a[1]),distance(a[1],a[2]),bend);
  const actual=p(j[2].x+vx/vl*handLen,j[2].y+vy/vl*handLen);
  armOut.push([...j,actual]);hands.push(actual);
  const l=n.legs[i],h=p(l[0].x+hip.x,hip.y),ankle=p(l[2].x+dx*side*stride*6,l[2].y-Math.max(0,side*stride)*4);
  // Standing legs use their authored knee. When kneeling the two length-preserving
  // bones fold toward the action rather than telescoping or sliding a planted boot.
  const flex=solveBone(h,ankle,distance(l[0],l[1]),distance(l[1],l[2]),Math.abs(dx)>.2?-Math.sign(dx):side);
  const knee=(effort>0||Math.abs(stride)>0)?flex[1]:l[1];
  const sole=p(ankle.x+l[3].x-l[2].x,ankle.y+l[3].y-l[2].y);
  legOut.push([h,knee,ankle,sole]);
 }
 const gripCenter=p((hands[0].x+hands[1].x)/2,(hands[0].y+hands[1].y)/2-5);
 return {dir,action,frame,width:98,height:98,hip,chest,neck,lean,effort,near,arms:armOut,legs:legOut,leftHand:hands[0],rightHand:hands[1],gripCenter,carryWeight,feet:legOut.map(l=>l[3]),target:ground,radio,radioU,radioVisible:radio&&radioU>=.34,radioCheck:check,radioSocket:radio?p(hands[near].x+dx*4.4-nearSide*2.4*check,hands[near].y-4.5):null};
}
// Build reusable transparent, per-direction native art pieces from the painted
// cell. Slot labels keep exposed sleeves, skin/cuffs and trousers independent
// from the scarf and backpack. The cuts overlap at their native joints.
const artCache=new WeakMap();
function strip(q,a,b,w){
 const dx=b.x-a.x,dy=b.y-a.y,dd=dx*dx+dy*dy,t=dd?clamp(((q.x-a.x)*dx+(q.y-a.y)*dy)/dd,0,1):0;
 return Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy)<=w/2;
}
function getNativeArt(source,dir,slots){
 let map=artCache.get(source);if(!map){map=new Map();artCache.set(source,map);}
 if(map.has(dir))return map.get(dir);
 const n=NATIVE[dir],w=source.width||66,h=source.height||98,cx=w/2;
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const g=cv.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.drawImage(source,0,0);
 const data=g.getImageData(0,0,w,h).data;
 const slotAt=i=>slots&&slots.length===w*h?slots[i]:-1;
 const armSlot=i=>[-1,0,1,3,4].includes(slotAt(i));
 const legSlot=i=>[-1,0,3,6,7].includes(slotAt(i));
 const isArm=(q,i,a)=>q.y>=37&&q.y<=65&&armSlot(i)&&(strip(q,a[0],a[1],10)||strip(q,a[1],a[2],9)||strip(q,a[2],a[3],8));
 const visible=[...new Set(n.ac)];
 function visibleArm(q,i){return visible.some(k=>isArm(q,i,n.arms[k]));}
 function piece(test,{shade=1,repair=false}={}){
  const out=document.createElement('canvas');out.width=w;out.height=h;const c=out.getContext('2d'),id=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x,k=i*4,q=p(x-cx,y);if(!data[k+3]||!test(q,i))continue;
   let j=k;
   if(repair&&visibleArm(q,i)){
    // A profile idle sprite paints its visible sleeve over the chest. Behind
    // that sleeve reconstruct only the covered jacket surface from real
    // neighbouring jacket pixels, retaining its native colour/texture.
    if(q.x<n.body[0]||q.x>n.body[1]||q.y>62)continue;
    let nearest=Infinity;
    for(let oy=-4;oy<=4;oy++)for(let ox=-12;ox<=12;ox++){
     const xx=x+ox,yy=y+oy;if(xx<1||xx>=w-1||yy<38||yy>62)continue;
     const si=yy*w+xx,sk=si*4;if(data[sk+3]<150||slotAt(si)!==4||visibleArm(p(xx-cx,yy),si))continue;
     const d=Math.abs(ox)+Math.abs(oy)*2;if(d<nearest){nearest=d;j=sk;}
    }
    // On the narrowest profiles the native idle has no uncovered chest
    // pixels. Take the native sleeve's interior cloth rather than a flat fill.
    if(nearest===Infinity){
     for(let oy=-3;oy<=3;oy++)for(let ox=-7;ox<=7;ox++){
      const xx=x+ox,yy=y+oy;if(xx<1||xx>=w-1||yy<39||yy>56)continue;
      const si=yy*w+xx,sk=si*4;if(data[sk+3]<150||slotAt(si)!==4)continue;
      const d=Math.abs(ox)+Math.abs(oy);if(d<nearest){nearest=d;j=sk;}
     }
    }
   }
   for(let m=0;m<3;m++)id.data[k+m]=Math.round(data[j+m]*shade);
   id.data[k+3]=data[j+3];
  }
  c.putImageData(id,0,0);return out;
 }
 const torso=piece(q=>q.y>=36&&q.y<=65,{repair:true}),head=piece(q=>q.y<=39);
 const arms=n.arms.map((a,i)=>{
  const from=n.arms[n.ac[i]],shade=n.ac[i]!==i?.8:1;
  return [0,1,2].map(k=>({from:from[k],to:from[k+1],image:piece((q,j)=>q.y>=37&&q.y<=66&&armSlot(j)&&strip(q,from[k],from[k+1],[10,9,8][k]),{shade})}));
 });
 const legs=n.legs.map((a,i)=>{
  const from=n.legs[n.lc[i]],shade=n.lc[i]!==i?.84:1;
  return [0,1,2].map(k=>({from:from[k],to:from[k+1],image:piece((q,j)=>q.y>=62&&q.y<=96&&legSlot(j)&&strip(q,from[k],from[k+1],[12,11,15][k]),{shade})}));
 });
 const out={torso,head,arms,legs,w,h};map.set(dir,out);return out;
}
// Map the original native pixels from a source bone to the resolved skeleton.
// Only the joint's rigid orientation changes; bone lengths cannot telescope.
function drawBone(g,part,a,b,{foot=false}={}){
 const sa=part.from,sb=part.to,srcLen=distance(sa,sb),dstLen=distance(a,b);
 if(!srcLen||!dstLen)return;
 g.save();g.translate(a.x,a.y);
 if(!foot){
  const th=Math.atan2(b.y-a.y,b.x-a.x),sh=Math.atan2(sb.y-sa.y,sb.x-sa.x);
  g.rotate(th);g.scale(dstLen/srcLen,1);g.rotate(-sh);
 }
 g.translate(-sa.x,-sa.y);g.drawImage(part.image,-part.image.width/2,0);g.restore();
}
function drawLayer(g,image,sourceAnchor,anchor,angle){
 g.save();g.translate(anchor.x,anchor.y);g.rotate(angle);g.translate(-sourceAnchor.x,-sourceAnchor.y);
 g.drawImage(image,-image.width/2,0);g.restore();
}
function drawPaired(g,paired,rig){
 if(!paired?.image||!(rig.carryWeight>0))return;
 const w=clamp(Number.isFinite(paired.width)?paired.width:39,1,70),h=clamp(Number.isFinite(paired.height)?paired.height:30,1,70);
 g.save();g.translate(rig.gripCenter.x+(Number.isFinite(paired.offsetX)?paired.offsetX:0),rig.gripCenter.y+(Number.isFinite(paired.offsetY)?paired.offsetY:0));if(paired.mirror)g.scale(-1,1);
 g.drawImage(paired.image,-w/2,-h/2,w,h);g.fillStyle='#a2a671';g.fillRect(-w*.34,-h*.24,w*.52,h*.20);g.fillStyle='#3b4230';g.fillRect(-w*.18,-h*.20,w*.11,h*.13);g.restore();
}
function drawReceiver(g,paired,rig){
 if(!paired?.image||!rig.radioSocket)return;
 const dx=Math.sin(rig.dir*Math.PI/4),w=15-3*Math.abs(dx),h=9;
 g.save();g.translate(rig.radioSocket.x,rig.radioSocket.y);g.rotate(dx*.20);g.imageSmoothingEnabled=false;g.drawImage(paired.image,-w/2,-h/2,w,h);g.fillStyle='#a2a671';g.fillRect(-w*.34,-h*.24,w*.52,h*.20);g.fillStyle='#3b4230';g.fillRect(-w*.18,-h*.20,w*.11,h*.13);g.restore();
}
function heldSupply(g,hand,direction,sip){
 if(direction===0||direction===1||direction===7)return;
 g.save();g.translate(hand.x,hand.y);g.rotate(Math.sin(direction*Math.PI/4)*.3);
 // Small held item, intentionally NOT an anatomical layer.
 g.beginPath();g.moveTo(-4,-6);g.lineTo(4,-6);g.lineTo(4,7);g.lineTo(-4,7);g.closePath();g.fillStyle='#191918';g.fill();
 g.beginPath();g.moveTo(-3,-5);g.lineTo(3,-5);g.lineTo(3,6);g.lineTo(-3,6);g.closePath();g.fillStyle=sip?'#557181':'#9c6942';g.fill();
 g.beginPath();g.moveTo(-2,-4);g.lineTo(0,-4);g.lineTo(0,3);g.lineTo(-2,3);g.closePath();g.fillStyle=sip?'#afc3bf':'#e4bb76';g.fill();g.restore();
}
export function drawPose(source,dir,action,frame,outfit,target,paired,slots){
 const cv=document.createElement('canvas');cv.width=cv.height=98;
 const g=cv.getContext('2d');g.imageSmoothingEnabled=false;g.translate(49,0);
 const a=frames[action]?.[frame]??0,dx=Math.sin(dir*Math.PI/4),sourceCx=(source.width||66)/2;
 if(action==='lookUp'){
  if(!a){g.drawImage(source,-sourceCx,0);return cv;}
  g.drawImage(source,0,40,66,58,-33,40,66,58);
  g.save();g.translate(Math.round(dx*a),40-Math.round(2*a));g.rotate(-dx*a*.13);
  g.drawImage(source,0,0,66,41,-33,-40,66,41);g.restore();return cv;
 }
 const r=interactionPoseRig(dir,action,frame,target);
 if(!r.effort&&!r.carryWeight&&action!=='sneak'){
  g.drawImage(source,-sourceCx,0);return cv;
 }
 const native=getNativeArt(source,r.dir,slots),near=r.near,far=1-near,away=[0,1,7].includes(r.dir),carry=['lift','hold','lower'].includes(action);
 function drawArm(i,parts=[0,1,2]){for(const k of parts)drawBone(g,native.arms[i][k],r.arms[i][k],r.arms[i][k+1]);}
 // Feet planted on the original sole lines; hidden profile limb drawn first.
 for(const i of [far,near])for(let k=0;k<3;k++)drawBone(g,native.legs[i][k],r.legs[i][k],r.legs[i][k+1],{foot:k===2});
 drawArm(far,(carry||r.radioVisible)&&!away?[0]:[0,1,2]);
 if(away){if(carry)drawPaired(g,paired,r);if(r.radioVisible)drawReceiver(g,paired,r);drawArm(near);}
 drawLayer(g,native.torso,p(0,63),r.hip,r.lean);
 drawLayer(g,native.head,p(0,37),r.radio?p(r.neck.x+dx*r.radioCheck,r.neck.y+r.radioCheck*1.5):r.neck,r.lean*.72+(r.radio?r.radioCheck*dx*.12:0));
 if(!away){
  if(carry){drawPaired(g,paired,r);drawArm(far,[1,2]);}
  drawArm(near);
 }
 if(action==='eat'||action==='drink')heldSupply(g,r.arms[near][3],r.dir,action==='drink');
 return cv;
}
const poses=new WeakMap(),pairedIds=new WeakMap();let nextPairedId=1;
export function disposePoseTextures(source){
 const cache=poses.get(source);if(cache){for(const texture of cache.values())texture.dispose();poses.delete(source);}
 if(source?.image)artCache.delete(source.image);
}
export function poseTexture(T,source,dir,action,frame,target,paired){
 if(!poses.has(source))poses.set(source,new Map());const cache=poses.get(source);
 const q=target&&{x:Math.round(target.x*2)/2,y:Math.round(target.y*2)/2};
 let pairKey='';if(paired?.image){
  if(!pairedIds.has(paired.image))pairedIds.set(paired.image,nextPairedId++);
  paired={...paired,offsetX:Math.round((paired.offsetX||0)*2)/2,offsetY:Math.round((paired.offsetY||0)*2)/2};
  pairKey=[pairedIds.get(paired.image),paired.width,paired.height,!!paired.mirror,paired.offsetX,paired.offsetY].join('/');
 }
 const key=[dir,action,frame,q?.x,q?.y,pairKey].join(':');
 if(!cache.has(key)){
  const tex=new T.CanvasTexture(drawPose(source.image,dir,action,frame,source.userData?.outfit,q,paired,source.userData?.wardrobeSlots));
  tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;cache.set(key,tex);
  // Targets can shift by a pixel between interactions; keep a finite cache.
  while(cache.size>320){const first=cache.keys().next().value;cache.get(first).dispose();cache.delete(first);}
 }
 return cache.get(key);
}
