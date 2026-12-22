// Map7 runoff from real field.glb model dimensions (+Z front).
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const finite=(x,f=0)=>Number.isFinite(x)?x:f;
const frac=x=>x-Math.floor(x);
const hash=x=>frac(Math.sin(x*127.1+311.7)*43758.5453);
const inRect=(x,z,x0,x1,z0,z1)=>x>=x0&&x<=x1&&z>=z0&&z<=z1;
const ROOF_TYPES=new Set(['command_post','mess_hut','ridge_tent']);
export const hasBaseRoof=key=>ROOF_TYPES.has(key);
const rotate=(x,z,turn)=>{const a=turn*Math.PI/2,c=Math.cos(a),s=Math.sin(a);return [x*c+z*s,-x*s+z*c];};
export function localRoofHeight(key,x,z){
 let h=0;
 if(key==='command_post'){
  if(inRect(x,z,-5.165,5.165,-4.165,4.165))h=3.34;
  if(h&&(Math.abs(x)>4.91||Math.abs(z)>3.91))h=3.71;
  if(inRect(x,z,.825,4.375,-2.35,.35))h=Math.max(h,4.96);
  for(const q of [-3,-1])if(inRect(x,z,q-.76,q+.76,-1.81,-.19))h=Math.max(h,4.41);
  if(inRect(x,z,-1.71,1.71,3.78,5.68))h=Math.max(h,2.78);
 }else if(key==='mess_hut'){
  if(inRect(x,z,-3.48,3.48,-3.56,3.56))h=4.87-1.59*Math.min(1,Math.abs(z)/3.48);
  if(inRect(x,z,1.075,2.285,.455,1.545))h=Math.max(h,5.73);
  if(inRect(x,z,-1.74,1.74,2.73,4.705))h=Math.max(h,2.85);
 }else if(key==='ridge_tent'&&inRect(x,z,-2.14,2.14,-2.60,2.60))h=2.74-1.64*Math.abs(x)/2.14;
 return h;
}
export function baseRoofHeightAt(placements,x,z){
 let h=0;for(const p of placements){const scale=p.scale??1,a=-(p.turn??0)*Math.PI/2,c=Math.cos(a),s=Math.sin(a),dx=(x-p.x)/scale,dz=(z-p.z)/scale;h=Math.max(h,localRoofHeight(p.key,dx*c+dz*s,-dx*s+dz*c)*scale);}return h;
}
// Identical quarter-metre byte encoding/world-region transform to roof_height.js.
export function rasterBaseRoof(placements,bounds,width=512,height=512,origin=6000){
 const data=new Uint8Array(width*height),dx=(bounds.x1-bounds.x0)/width,dz=(bounds.z1-bounds.z0)/height;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){const x=bounds.x0-origin+(i+.5)*dx,z=bounds.z0-origin+(j+.5)*dz;data[j*width+i]=clamp(Math.round(baseRoofHeightAt(placements,x,z)*4),0,255);}
 return {data,region:new Float32Array([bounds.x0,bounds.z0,1/(width*dx),1/(height*dz)]),width,height};
}
export function createBaseRoofAtlas(T,placements,bounds,origin){
 const {data,region,width,height}=rasterBaseRoof(placements,bounds,512,512,origin),texture=new T.DataTexture(data,width,height,T.RedFormat);texture.magFilter=texture.minFilter=T.NearestFilter;texture.unpackAlignment=1;texture.generateMipmaps=false;texture.needsUpdate=true;return {texture,region};
}
// Front hut eaves above porch are omitted: the lower porch lip gets that water.
export function baseRunoffEmitters(placements){
 const sites=[];
 for(const p of placements){
  const s=p.scale??1,r=p.turn??0;
  function add(x,z,y,nx,nz,rate){const [rx,rz]=rotate(x,z,r),[dx,dz]=rotate(nx,nz,r),id=sites.length;sites.push({x:p.x+rx*s,z:p.z+rz*s,y:y*s,nx:dx,nz:dz,rate,id,key:p.key});}
  if(p.key==='command_post'){
   for(const x of [-1.42,-.73,.13,.89,1.48])add(x,5.80,2.77,0,1,.88);
   for(const z of [-2.9,1.7]){add(-5.34,z,3.32,-1,0,.56);add(5.34,z,3.32,1,0,.56);}
   for(const x of [-2.8,2.5])add(x,-4.34,3.32,0,-1,.50);
   for(const x of [-4.76,4.76])add(x,4.46,.36,0,1,.75);
  }else if(p.key==='mess_hut'){
   for(let i=0;i<10;i++){const x=-3.12+i*.69;add(x,-3.67,3.30,0,-1,.78);if(Math.abs(x)>1.82)add(x,3.67,3.30,0,1,.78);}
   for(const x of [-1.47,-.79,.08,.83,1.46])add(x,4.83,2.83,0,1,.94);
  }else if(p.key==='ridge_tent'){
   for(let i=0;i<6;i++){const z=-2.27+i*.87;add(-2.27,z,1.11,-1,0,.52);add(2.27,z,1.11,1,0,.52);}
  }
 }
 return sites;
}
export function runoffWeather(W={},tod={},enabled=true,density=1){
 const rain=enabled?clamp(finite(W.rain)*clamp(finite(density,1),0,1),0,1):0;let dx=finite(W.wdx,1),dz=finite(W.wdz),len=Math.hypot(dx,dz);if(len<.0001){dx=1;dz=0;len=1;}
 return {rain:rain>.025?rain:0,speed:clamp(finite(W.windNow,finite(W.wind,1)),0,5),dx:dx/len,dz:dz/len,daylight:clamp(finite(tod?.daylight,.75),0,1),black:clamp(finite(W.black),0,1),flash:clamp(finite(W.flash),0,1)};
}
const G=9.81,V0=.30,GROUND=.035;
export const runoffFallTime=e=>(Math.sqrt(V0*V0+2*G*Math.max(0,e.y-GROUND))-V0)/G;
export function runoffPoint(e,t,w,out={}){
 const age=clamp(t,0,runoffFallTime(e)),inward=Math.min(0,w.dx*e.nx+w.dz*e.nz),wind=.09*w.speed*age*age,drift=.17*age;
 out.x=e.x+e.nx*drift+(w.dx-inward*e.nx)*wind;out.z=e.z+e.nz*drift+(w.dz-inward*e.nz)*wind;out.y=Math.max(GROUND,e.y-V0*age-.5*G*age*age);return out;
}
// Fixed periodic release opportunities, rain gates frequency; no phase jumps as intensity varies.
export function sampleRunoff(sites,placements,t,state,visit){
 if(!state.rain||!Number.isFinite(t))return;const p={},hit={};
 for(const e of sites){const fall=runoffFallTime(e);
  for(let lane=0;lane<2;lane++){
   const salt=e.id*19.31+lane*61.17,period=.64+.48*hash(salt+.5),clock=t+hash(salt+8.19)*period,cycle=Math.floor(clock/period),age0=clock-cycle*period,probability=e.rate*(lane?state.rain*state.rain*.90:state.rain);
   for(let back=0;back<3;back++){
    const age=age0+back*period;if(age>fall+.20)break;if(hash(salt+(cycle-back)*17.71+2.9)>probability)continue;
    runoffPoint(e,Math.min(age,fall),state,p);if(baseRoofHeightAt(placements,p.x,p.z)>p.y+.06)continue;
    if(age<fall)visit('drop',e,age,fall,p,state);
    else{runoffPoint(e,fall,state,hit);if(baseRoofHeightAt(placements,hit.x,hit.z)>.09)continue;visit('impact',e,age-fall,fall,hit,state);}
   }
  }
 }
}
function rainBatch(T,maxSegments){
 const geo=new T.BufferGeometry(),positions=new Float32Array(maxSegments*6),colors=new Float32Array(maxSegments*8),p=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage),c=new T.BufferAttribute(colors,4).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',p);geo.setAttribute('color',c);geo.setDrawRange(0,0);
 const line=new T.LineSegments(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthTest:true,depthWrite:false,fog:true}));line.frustumCulled=false;line.visible=false;line.renderOrder=8;let count=0;
 return {line,reset(){count=0;},add(ax,ay,az,bx,by,bz,r,g,b,a0,a1){if(count>=maxSegments)return;const j=count*6,k=count*8;positions[j]=ax;positions[j+1]=ay;positions[j+2]=az;positions[j+3]=bx;positions[j+4]=by;positions[j+5]=bz;colors[k]=colors[k+4]=r;colors[k+1]=colors[k+5]=g;colors[k+2]=colors[k+6]=b;colors[k+3]=a0;colors[k+7]=a1;count++;},finish(){geo.setDrawRange(0,count*2);line.visible=count>0;if(count){p.needsUpdate=true;c.needsUpdate=true;}return count;}};
}
export function createBaseRoofRain(T,placements,group){
 const sites=baseRunoffEmitters(placements),drips=rainBatch(T,sites.length*6),splashes=rainBatch(T,sites.length*6*12);group.add(drips.line,splashes.line);const tail={};let count=0,impactCount=0;
 return {get dropCount(){return count;},get impactCount(){return impactCount;},update(t,W,tod,enabled=true,density=1){
  const w=runoffWeather(W,tod,enabled,density);drips.reset();splashes.reset();impactCount=0;
  const r=(.50+.22*w.daylight)*(1-.77*w.black),g=(.61+.19*w.daylight)*(1-.75*w.black),b=(.69+.18*w.daylight)*(1-.73*w.black),a=(.46+.28*w.rain+.12*w.flash)*(.76+.24*w.daylight);
  sampleRunoff(sites,placements,t,w,(kind,e,age,fall,p)=>{
   if(kind==='drop'){runoffPoint(e,Math.max(0,age-.058),w,tail);drips.add(tail.x,tail.y,tail.z,p.x,p.y,p.z,r,g,b,a*.14,a);}
   else{impactCount++;const f=clamp(age/.20,0,1),fade=(1-f)*a*.74,rad=.035+.27*f;
    for(let j=0;j<4;j++){const a0=j*Math.PI/2+e.id*.47,dx=Math.cos(a0),dz=Math.sin(a0);splashes.add(p.x+dx*rad*.42,GROUND,p.z+dz*rad*.42,p.x+dx*rad,GROUND+.10*(1-f)*Math.sin(f*Math.PI),p.z+dz*rad,r,g,b,fade,0);}
    for(let j=0;j<8;j++){const a0=j*Math.PI/4,a1=(j+1)*Math.PI/4;splashes.add(p.x+Math.cos(a0)*rad,GROUND,p.z+Math.sin(a0)*rad,p.x+Math.cos(a1)*rad,GROUND,p.z+Math.sin(a1)*rad,r,g,b,fade*.45,fade*.45);}
   }
  });count=drips.finish();splashes.finish();
 }};
}
