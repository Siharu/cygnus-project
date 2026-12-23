// Deepwood-only canopy transport: crown volumes project their own footprint
// onto the terrain. Independent sky cover and root contact let sheltered
// foliage remain dark even on an overcast day, without a screen-space grade.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
export function projectDeepwoodCrown(q,dir,elev=()=>0){
 const cy=q.y+q.h*.52,dy=dir.y;if(dy<=.025)return null;
 // Trace the sunlight ray from actual crown centre down to real terrain.
 // At the lowest solar angles soft shadow weight fades; cap long ray lengths.
 const ax=dir.x/dy,az=dir.z/dy;let height=clamp(cy-elev(q.x,q.z),0,78);
 let x=q.x,z=q.z;for(let i=0;i<3;i++){x=q.x-ax*height;z=q.z-az*height;height=clamp(cy-elev(x,z),0,78);}
 const horizontal=Math.hypot(dir.x,dir.z),stretch=clamp(horizontal/dy,0,2.8);
 const width=q.w*.85,depth=q.w*.71+q.h*.52*stretch;
 return {x,z,width,depth,angle:horizontal>.001?Math.atan2(-dir.x,-dir.z):q.ry||0};
}
// Build tiny reusable optical masks, not flat dark circles. Larger overlapping
// lobes model the shape of the canopy; small clumps and holes model leaf gaps.
function maskCanvas(seed){
 const cv=document.createElement('canvas');cv.width=cv.height=112;const c=cv.getContext('2d');const R=rng(seed);const b=cv.width*.5;
 const ellipse=(x,y,rx,ry,a,alpha)=>{c.beginPath();c.ellipse(x,y,rx,ry,a,0,Math.PI*2);c.fillStyle='rgba(0,0,0,'+alpha+')';c.fill();};
 // Diffuse body and about two dozen uneven overlapping branch clusters.
 for(let i=0;i<29;i++){
  const a=R()*Math.PI*2,d=Math.sqrt(R())*.75,px=b+Math.cos(a)*b*d,py=b+Math.sin(a)*b*d;
  ellipse(px,py,6+R()*16,4+R()*13,R()*Math.PI,.22+R()*.34);
 }
 // Broken silhouette and granular foliage groups varying in scale.
 for(let i=0;i<320;i++){
  const a=R()*Math.PI*2,d=Math.sqrt(R())*.96,px=b+Math.cos(a)*b*d,py=b+Math.sin(a)*b*d;
  if(R()>.28+d*.35)ellipse(px,py,1+R()*5,1+R()*4,R()*Math.PI,.25+R()*.45);
 }
 c.globalCompositeOperation='destination-out';
 for(let i=0;i<79;i++){
  const a=R()*Math.PI*2,d=Math.sqrt(R())*.85;ellipse(b+Math.cos(a)*b*d,b+Math.sin(a)*b*d,1+R()*5,1+R()*4,R()*Math.PI,.35+R()*.35);
 }
 c.globalCompositeOperation='source-over';return cv;
}
export function createDeepwoodForestField(T,{x0=-125,z0=-285,x1=135,z1=45,width=768,height=960,elev=()=>0}={}){
 const make=()=>{const cv=document.createElement('canvas');cv.width=width;cv.height=height;return cv;};
 const cv=make(),cover=make(),roots=make(),packed=make();
 const c=cv.getContext('2d',{willReadFrequently:true}),sc=cover.getContext('2d',{willReadFrequently:true}),rc=roots.getContext('2d',{willReadFrequently:true}),pc=packed.getContext('2d');
 const texture=new T.CanvasTexture(cv),coverTexture=new T.CanvasTexture(packed);
 for(const t of [texture,coverTexture]){t.flipY=false;t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;}
 const bounds=new T.Vector4(x0,z0,1/(x1-x0),1/(z1-z0));
 const mx=width/(x1-x0),mz=height/(z1-z0),masks=Array.from({length:5},(_,i)=>maskCanvas(20719+i*19991));
 let crowns=[],last=null,lastTime=-Infinity,directPixels=null,coverPixels=null;
 const clear=ctx=>{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);};
 function stamp(ctx,mask,x,z,w,d,a,alpha){
  if(x+w+d<x0||x-w-d>x1||z+w+d<z0||z-w-d>z1)return;
  const co=Math.cos(a),si=Math.sin(a);ctx.setTransform(co*w*mx,si*w*mz,-si*d*mx,co*d*mz,(x-x0)*mx,(z-z0)*mz);ctx.globalAlpha=alpha;ctx.drawImage(mask,-.5,-.5,1,1);
 }
 // Keep .add compatible with the old build loop, but do not project old 2D
 // tree silhouettes. The real 3D branch anchors replace that list at populate.
 function add(){return false;}
 function populate(realCrowns,trees){
  crowns=realCrowns.filter(q=>q.w>.5&&q.h>.5&&q.y+q.h*.5>elev(q.x,q.z)+1.4).filter(q=>q.z>-291&&q.z<45);
  clear(sc);clear(rc);
  for(let i=0;i<crowns.length;i++){const q=crowns[i];stamp(sc,masks[i%5],q.x,q.z,q.w*.91,q.w*.78,q.ry||0,.61);}
  sc.globalAlpha=1;sc.setTransform(1,0,0,1,0,0);
  // Root contact remains at the base even at midnight; no sunlight multiplier.
  for(const q of trees){const rx=q.r*mx*1.8,rz=q.r*mz*1.55;if(rx<.2||rz<.2)continue;rc.setTransform(rx,0,0,rz,(q.x-x0)*mx,(q.z-z0)*mz);const grad=rc.createRadialGradient(0,0,.07,0,0,1.);grad.addColorStop(0,'rgba(0,0,0,.91)');grad.addColorStop(.43,'rgba(0,0,0,.70)');grad.addColorStop(1,'rgba(0,0,0,0)');rc.fillStyle=grad;rc.fillRect(-1,-1,2,2);}
  const ca=sc.getImageData(0,0,width,height).data,ra=rc.getImageData(0,0,width,height).data,pa=pc.createImageData(width,height);
  for(let i=0;i<pa.data.length;i+=4){pa.data[i]=ca[i+3];pa.data[i+1]=ra[i+3];pa.data[i+2]=0;pa.data[i+3]=255;}
  pc.putImageData(pa,0,0);coverPixels=pa.data;coverTexture.needsUpdate=true;last=null;
 }
 function update(dir,t,weight){
  if(weight<=.001||dir.y<=.025){last=null;return;}
  const changed=!last||Math.abs(dir.y-last.y)>.021||dir.x*last.x+dir.y*last.y+dir.z*last.z<.9997;
  if(!changed||(last&&t>=lastTime&&t-lastTime<.38))return;
  last={x:dir.x,y:dir.y,z:dir.z};lastTime=t;clear(c);
  for(let i=0;i<crowns.length;i++){
   const q=crowns[i],v=projectDeepwoodCrown(q,dir,elev);if(!v)continue;
   stamp(c,masks[i%5],v.x,v.z,v.width,v.depth,v.angle,.74);
  }
  c.globalAlpha=1;c.setTransform(1,0,0,1,0,0);directPixels=c.getImageData(0,0,width,height).data;texture.needsUpdate=true;
 }
 function sample(x,z){const ix=Math.floor((x-x0)*mx),iz=Math.floor((z-z0)*mz);if(ix<0||iz<0||ix>=width||iz>=height)return {shadow:0,cover:0,contact:0};const k=(iz*width+ix)*4;return {shadow:last&&directPixels?directPixels[k+3]/255:0,cover:coverPixels?coverPixels[k]/255:0,contact:coverPixels?coverPixels[k+1]/255:0};}
 return {texture,coverTexture,bounds,add,populate,update,sample,get count(){return crowns.length;}};
}
