import {tagStaticShadow} from '../env/shadow_casters.js';
// Native, grounded street-prop volumes. Rectify actual painted sprite faces,
// rather than project the isometric artwork onto a camera-facing billboard.
export const WRAPPED_CITY_PROPS = new Set(['p63','p66','p71']);
export const wrappedPropRadius=(k,w,base)=>WRAPPED_CITY_PROPS.has(k)?Math.max(base,.48*w):base;
// Original retouched PNG, pre-isometric straightening: TL,TR,BR,BL.
const FACE = {
 p63:{front:[[9,44],[42,55],[42,98],[11,87]],side:[[48,55],[92,38],[91,83],[48,99]],top:[[12,36],[62,11],[89,29],[42,48]],wheel:[[44,100],[49,100],[49,105],[44,105]]},
 p66:{front:[[12,30],[61,47],[61,76],[12,59]],side:[[66,47],[91,31],[91,67],[66,77]],top:[[10,21],[39,10],[88,25],[61,41]],wheel:[[59,80],[65,80],[65,86],[59,86]]},
 p71:{can:[[25,25],[44,25],[44,39],[25,39]],rim:[[26,15],[40,15],[40,21],[26,21]],left:[[15,49],[29,47],[32,70],[14,72]],right:[[51,47],[65,48],[70,65],[51,69]]}
};
export function quadPoint(q,u,v){const a=(1-u)*(1-v),b=u*(1-v),c=u*v,d=(1-u)*v;return [q[0][0]*a+q[1][0]*b+q[2][0]*c+q[3][0]*d,q[0][1]*a+q[1][1]*b+q[2][1]*c+q[3][1]*d];}
function faceTexture(T,src,q,w=32,h=32){
 const s=document.createElement('canvas');s.width=src.width;s.height=src.height;const sg=s.getContext('2d',{willReadFrequently:true});sg.drawImage(src,0,0);const data=sg.getImageData(0,0,s.width,s.height).data;
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d'),out=g.createImageData(w,h);
 const idx=(x,y)=>(Math.max(0,Math.min(s.width-1,x))+Math.max(0,Math.min(s.height-1,y))*s.width)*4;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const p=quadPoint(q,(x+.5)/w,(y+.5)/h),sx=Math.round(p[0]),sy=Math.round(p[1]);let j=idx(sx,sy);
  if(data[j+3]<128){let found=false;for(let r=1;r<=4&&!found;r++)for(let dy=-r;dy<=r&&!found;dy++)for(let dx=-r;dx<=r&&!found;dx++){const q=idx(sx+dx,sy+dy);if(data[q+3]>=128){j=q;found=true;}}}
  const i=(x+y*w)*4;out.data[i]=data[j+3]>=128?data[j]:30;out.data[i+1]=data[j+3]>=128?data[j+1]:29;out.data[i+2]=data[j+3]>=128?data[j+2]:29;out.data[i+3]=255;
 }
 g.putImageData(out,0,0);const t=new T.CanvasTexture(cv);t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.generateMipmaps=false;return t;
}
export function createCityPropWraps(T,raw){
 const materials={},templates=new Map();
 const dark=new T.MeshLambertMaterial({color:0x252324,fog:true});
 const get=k=>materials[k]||=(Object.fromEntries(Object.entries(FACE[k]).map(([name,q])=>[name,new T.MeshLambertMaterial({map:faceTexture(T,raw[k],q),fog:true})])));
 const mesh=(g,geo,mat,x,y,z)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.receiveShadow=true;g.add(m);return m;};
 const box=(g,mat,w,h,d,x,y,z)=>mesh(g,new T.BoxGeometry(w,h,d),mat,x,y,z);
 function dumpster(g,k,w,h){
  const m=get(k),closed=k==='p66',a=w*.84,b=w*(closed?.55:.64),H=h*.68,y=h*.075,wall=H-y,rim=w*.045;
  const mat=[m.side,m.side,m.top,dark,m.front,m.front];
  if(closed){box(g,mat,a,wall,b,0,y+wall/2,0);box(g,mat,a+rim*2,rim*1.4,b+rim*2,0,H+rim*.7,0);}
  else {box(g,dark,a-rim*2,rim,b-rim*2,0,y+rim/2,0);for(const s of [-1,1]){box(g,mat,a,wall,rim,0,y+wall/2,s*(b-rim)/2);box(g,mat,rim,wall,b-rim*2,s*(a-rim)/2,y+wall/2,0);box(g,m.front,a+rim*2,rim*1.4,rim*1.1,0,H,s*b/2);box(g,m.side,rim*1.1,rim*1.4,b+rim*2,s*a/2,H,0);}}
  for(const sx of [-1,1])for(const sz of [-1,1]){const rad=y*.62;const wh=mesh(g,new T.CylinderGeometry(rad,rad,rad*.63,10),m.wheel,sx*a*.37,rad,sz*b*.37);wh.rotation.z=Math.PI/2;}
 }
 function trash(g,w,h){
  const m=get('p71'),r=w*.21,H=h*.78,cx=-w*.09,cz=-w*.15;
  const can=mesh(g,new T.CylinderGeometry(r,r*.9,H,12,1,true),m.can,cx,H/2,cz);can.material.side=T.DoubleSide;
  mesh(g,new T.RingGeometry(r*.78,r,12),m.rim,cx,H,cz).rotation.x=-Math.PI/2;
  mesh(g,new T.CylinderGeometry(r*.78,r*.78,.025,12),dark,cx,H*.73,cz);
  for(const [x,z,s,mat] of [[-w*.20,w*.21,1,m.left],[w*.25,w*.06,.91,m.right]]){
   const B=h*.26*s,bag=mesh(g,new T.SphereGeometry(1,10,7),mat,x,B,z);bag.scale.set(w*.265*s,B,w*.245*s);bag.rotation.y=x>0?.4:-.2;
   const knot=mesh(g,new T.SphereGeometry(1,7,5),mat,x,B*1.78,z);knot.scale.set(w*.07*s,B*.27,w*.06*s);
  }
 }
 return (k,w,h,r=0)=>{
  if(!WRAPPED_CITY_PROPS.has(k)||!raw[k])return null;
  const id=[k,w,h,r].join(':');
  if(!templates.has(id)){
   const group=new T.Group();if(k==='p71')trash(group,w,h);else dumpster(group,k,w,h);
   const floor=new T.Box3().setFromObject(group).min.y;for(const child of group.children)child.position.y-=floor;
   // Keep geometry in the same conservative circular street collision footprint.
   // Bounds include wheels, rims, and the bags' actual rotated extent.
   if(r>0){const b=new T.Box3().setFromObject(group),extent=Math.hypot(Math.max(Math.abs(b.min.x),Math.abs(b.max.x)),Math.max(Math.abs(b.min.z),Math.abs(b.max.z)));const fac=Math.min(1,r/extent);group.scale.set(fac,1,fac);}
   group.userData={cityPropWrap:k};tagStaticShadow(group,{solid:true,range:38});templates.set(id,group);
  }
  return templates.get(id).clone(true);
 };
}
