// Living understory under the colossal fruiting body. Procedural, smooth
// three-dimensional anatomy rather than billboards or faceted primitives.
// Batched meshes use terrain-local positions so existing cave haze/planar
// reflections apply without new draw passes or lights.
import { groveSites } from './cave_grove_plan.js';
import { caveFloorHeight } from './cave_terrain.js';
import { fungalPulse } from './cave_fungi.js';
const TAU=Math.PI*2,clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),mix=(a,b,t)=>a+(b-a)*t;
const rnd=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const P=[
 [[.17,.10,.19],[.47,.27,.40]],     // violet fleshy umbrellas
 [[.21,.12,.10],[.54,.31,.23]],     // ochre-russet
 [[.09,.19,.21],[.28,.43,.43]],     // cool blue-green
 [[.23,.12,.19],[.60,.34,.40]],     // dusty mauve
];
const STEM=[[.12,.13,.12],[.34,.31,.26]],MOSS=[[.075,.14,.13],[.22,.35,.27]];
const tint=(p,t)=>p[0].map((v,i)=>mix(v,p[1][i],clamp(t)));
class Batch{
 constructor(){this.p=[];this.c=[];this.u=[];this.i=[];this.detail=1;}
 surface(rows,cols,fn,flip=false){
  rows=Math.max(1,Math.ceil(rows*this.detail));
  cols=Math.min(cols,Math.max(4,Math.ceil(cols*this.detail)));
  const base=this.p.length/3;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const q=fn(j/rows,i/cols,j,i);this.p.push(...q.p);this.c.push(...q.c);this.u.push(...q.u);
   if(j<rows&&i<cols){const a=base+j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;this.i.push(...(flip?[a,c,b,b,c,d]:[a,b,c,b,d,c]));}
  }
 }
 geom(T){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g;}
}
function stalk(B,p,y,h,r,seed,ground){
 const bend=h*(.13+.23*rnd(seed+3)),rot=p.a,twist=.33*(rnd(seed+5)-.5);
 const rows=h>1?9:4,cols=h>1?16:8;
 const center=t=>[p.x+Math.cos(rot+twist*t)*bend*t*t,y+h*t,p.z+Math.sin(rot+twist*t)*bend*t*t];
 B.surface(rows,cols,(t,u)=>{
  const q=center(t),a=u*TAU,rr=r*(1-.39*t+.43*Math.exp(-t*10))*(1+.08*Math.sin(a*5+t*8+seed)+.035*Math.cos(a*11-t*5));
  const x=q[0]+Math.cos(a)*rr,z=q[2]+Math.sin(a)*rr;
  // root flare sinks slightly into limestone and follows the actual floor
  const gy=mix(ground(x,z)-.024,q[1],clamp(t*rows));
  return {p:[x,gy,z],c:tint(STEM,.31+.29*t+.16*Math.cos(a*5+t*6+seed)+.14*rnd(seed+u*33)),u:[u,t]};
 },true);
 return center(1);
}
function mushroom(crown,stem,p,y,ground){
 const seed=p.seed,pal=P[p.variant],s=p.s;
 // Four biological silhouettes: parasol, squat fruiting body, long bell
 // and scalloped violet cap. Height and radius vary independently by seed.
 const profile=[[.32,.68,.42],[.35,.46,.68],[.25,.74,.91],[.31,.60,.48]][p.variant];
 const r=s*(profile[0]+.035*rnd(seed+91)),h=s*(profile[1]+.14*rnd(seed+2));
 const head=stalk(stem,p,y,h,r*.17,seed,ground);
 const deep=r*(.13+.11*rnd(seed+14)),dome=r*(profile[2]+.12*rnd(seed+15));
 const n=s>1?32:s>.52?20:12,rows=s>1?7:3,inner=s>1?5:2;
 const rim=a=>1+(.06+.022*(p.variant===3))*Math.sin(3*a+seed)+.045*Math.sin((p.variant===3?6:7)*a+seed*.6)+.024*Math.sin(13*a-seed);
 const lip=a=>r*(.085*Math.sin(a*5+seed)+.036*Math.sin(a*9+seed*2));
 const tilt=a=>r*.17*Math.cos(a-p.a);
 const xy=(v,a)=>[head[0]+Math.cos(a)*r*v*rim(a),head[2]+Math.sin(a)*r*v*rim(a)];
 // Rounded crown, thick curved rim and genuinely ribbed underside. The
 // radial pleats follow the cap's asymmetrically bent perimeter.
 crown.surface(rows,n,(t,u,j,i)=>{
  const v=Math.max(.001,t),a=u*TAU,[x,z]=xy(v,a);
  const yy=head[1]+dome*Math.pow(Math.max(0,1-v*v),.69)+(lip(a)+tilt(a))*v*v;
  const color=tint(pal,.30+.43*v+.10*Math.cos(a*9+v*5+seed)+.07*rnd(seed+i*13+j*29));
  return {p:[x,yy,z],c:color,u:[.5+.5*v*Math.cos(a),.5+.5*v*Math.sin(a)]};
 });
 crown.surface(inner,n,(t,u)=>{
  const a=u*TAU,v=Math.max(.001,t),[x,z]=xy(v,a);
  // Same angular sample topology as the crown; alternating ridge and fold.
  const ribs=Math.pow(Math.max(0,Math.cos(a*(n/2))),4);
  const yy=head[1]+(lip(a)+tilt(a))*v*v-deep*(1-v*v)-r*.12*ribs*Math.sin(v*Math.PI);
  const c=tint(pal,.44+.28*v+.21*ribs).map((n,i)=>n*[1.20,1.12,1.10][i]);
  return {p:[x,yy,z],c,u:[.50+.5*v*Math.cos(a),.50+.5*v*Math.sin(a)]};
 },true);
}
function flower(crown,stem,p,y,ground){
 const s=p.s,pal=P[(p.variant+2)%4],a=p.a,seed=p.seed,h=s*(.45+.33*rnd(seed+1));
 const head=stalk(stem,p,y,h,s*.035,seed,ground);
 const petals=5+seed%2;
 for(let i=0;i<petals;i++){
  const th=a+i*TAU/petals+(rnd(seed+i*37)-.5)*.24,r=s*(.27+.08*rnd(seed+i*13)),w=r*(.34+.09*rnd(seed+i*61));
  // Individual soft lobes: petal ribs rise at the midvein, edges curl,
  // adjacent petals differ in size and pitch. No facing plane decals.
  crown.surface(4,3,(t,u)=>{
   const side=u*2-1,rad=r*t,width=w*Math.pow(Math.sin(Math.PI*t),.72),cx=head[0]+Math.cos(th)*rad-Math.sin(th)*width*side,cz=head[2]+Math.sin(th)*rad+Math.cos(th)*width*side;
   const veining=(1-side*side)*.04*r*Math.sin(t*Math.PI);
   const yy=head[1]+r*(.42*Math.sin(t*Math.PI*.76)+.20*t*t)+r*.20*side*side*t+veining;
   const c=tint(pal,.32+.41*t+.20*(1-Math.abs(side))+.08*Math.sin(t*17+seed));
   return {p:[cx,yy,cz],c,u:[u,t]};
  });
 }
 // Raised golden reproductive centre, not a glowing flat dot.
 crown.surface(2,10,(t,u)=>{
  const v=Math.max(.001,t),th=u*TAU,rad=s*.075*v;
  return {p:[head[0]+Math.cos(th)*rad,head[1]+s*.065*(1-v*v)+.009*Math.sin(th*6)*v,head[2]+Math.sin(th)*rad],u:[.5+.5*v*Math.cos(th),.5+.5*v*Math.sin(th)],c:tint([[.30,.16,.095],[.70,.46,.25]],.53+.20*v+.19*Math.cos(th*6))};
 });
}
function cup(crown,stem,p,y,ground){
 const seed=p.seed,s=p.s,h=s*.43,r=s*.24,pal=P[(p.variant+1)%4],tip=stalk(stem,p,y,h,r*.22,seed,ground);
 const n=14;
 for(const inner of [false,true])crown.surface(3,n,(t,u)=>{
  const a=u*TAU,rad=r*(.10+.90*t**.72)*(1+.10*Math.sin(a*5+seed)*t)*(inner?.91:1);
  const yy=tip[1]+s*.29*t*t+s*.033*Math.sin(a*7+seed)*t+(inner?.016:0);
  return {p:[tip[0]+Math.cos(a)*rad,yy,tip[2]+Math.sin(a)*rad],c:tint(pal,.28+.43*t+.16*Math.cos(a*6+seed)+(inner?.13:0)),u:[u,t]};
 },inner);
}
function moss(B,p,ground){
 // Small loamy hummocks have variable outlines and rise from the local rock,
 // blending into cap/stem roots. Their slight volume catches cave bounce.
 const seed=p.seed,r=p.r*.77,height=p.s*(.16+.10*rnd(seed));
 B.surface(2,12,(t,u)=>{
  const v=Math.max(.001,t),a=u*TAU,rad=r*v*(1+.17*Math.sin(a*5+seed)+.09*Math.cos(a*9+seed));
  const x=p.x+Math.cos(a)*rad,z=p.z+Math.sin(a)*rad;
  const yy=ground(x,z)+.013+height*Math.pow(Math.max(0,1-v*v),1.8)*(.90+.10*Math.cos(a*7+v*8+seed));
  return {p:[x,yy,z],c:tint(MOSS,.25+.38*(1-v)+.16*Math.sin(a*7+v*6+seed)+.14*rnd(seed+u*48+t*13)),u:[x*1.4,z*1.4]};
 });
}
function texture(T,kind){
 const n=128,b=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=(x-n/2)/n*2,v=(y-n/2)/n*2,r=Math.hypot(u,v),a=Math.atan2(v,u);
  const fine=rnd(x*31+y*17+5),block=rnd(Math.floor(x/3)*19+Math.floor(y/4)*17),coarse=rnd(Math.floor(x/9)*13+Math.floor(y/7)*29);
  const streak=.5+.5*Math.cos(a*24+Math.sin(r*10+a*3)*1.3);
  const filament=Math.pow(streak,10)*clamp(r*1.6),ring=Math.sin(r*31+Math.sin(a*7)*1.1);
  let q=kind==='skin'?.64+.12*coarse+.10*block+.09*fine-.13*filament+.036*ring:kind==='base'?.58+.16*coarse+.17*block+.08*fine+.064*Math.sin(x*.52+Math.sin(y*.08)):.028+.42*filament+.13*Math.exp(-((r-.87)**2)/.009)*(.6+.4*Math.sin(a*9)**2)+.07*block;
  q=Math.round(clamp(q)*22)/22;
  const i=(x+y*n)*4;b[i]=Math.round(q*255);b[i+1]=Math.round(q*255);b[i+2]=Math.round(q*255);b[i+3]=255;
 }
 const tex=new T.DataTexture(b,n,n,T.RGBAFormat);tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex;
}
export function buildCaveGrove(T,parent,{ground=caveFloorHeight,sites=groveSites()}={}){
 const group=new T.Group();group.name='living mushroom grove';parent.add(group);
 const batches=Array.from({length:5},()=>new Batch()),stems=new Batch(),carpet=new Batch();
 const stats={plants:sites.length,kinds:{},triangles:0,vertices:0,draws:0};
 for(const p of sites){
  const y=ground(p.x,p.z),crown=batches[p.hero?p.band:4];
  // The small understory is seen at native game scale, retain every
  // planted site and exact height/rim but use efficient smooth anatomy.
  crown.detail=stems.detail=carpet.detail=p.s>1?.82:.64;
  stats.kinds[p.kind]=(stats.kinds[p.kind]||0)+1;
  if(p.kind==='cap')mushroom(crown,stems,p,y,ground);
  else if(p.kind==='flower')flower(crown,stems,p,y,ground);
  else if(p.kind==='cup')cup(crown,stems,p,y,ground);
  else moss(carpet,p,ground);
 }
 const skin=texture(T,'skin'),base=texture(T,'base'),mask=texture(T,'pulse'),dynamic=[],materials=[];
 const mk=(map,opts)=>{const m=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.69,metalness:.008,bumpMap:map,bumpScale:.024,side:T.DoubleSide,fog:false,...opts});materials.push(m);return m;};
 const emit=(batch,mat,name)=>{if(!batch.p.length)return;const g=batch.geom(T),m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;group.add(m);stats.vertices+=g.attributes.position.count;stats.triangles+=g.index.count/3;stats.draws++;};
 for(let i=0;i<batches.length;i++){
  const m=mk(skin,{emissive:new T.Color(.39,.18,.43),emissiveMap:mask,emissiveIntensity:.12,roughness:.60,bumpScale:.036});
  if(i<4)dynamic.push({mat:m,delay:i*7*.080+.16});
  emit(batches[i],m,'grove curved caps and flowers '+i);
 }
 emit(stems,mk(base,{emissive:new T.Color(.13,.12,.12),emissiveIntensity:.12}),'grove bent rooted stems');
 emit(carpet,mk(base,{emissive:new T.Color(.11,.17,.15),emissiveIntensity:.10,roughness:.85}),'grove moss hummocks');
 function update(t,player,quality=1,reducedMotion=false){
  group.visible=!player||!Number.isFinite(player.x)||player.x>29;
  for(const {mat,delay} of dynamic)mat.emissiveIntensity=.11+.45*fungalPulse(t,delay,reducedMotion);
 }
 update(0);
 return {group,sites,stats,materials,update,dynamic,dispose(){group.removeFromParent();group.traverse(o=>o.geometry?.dispose());materials.forEach(m=>m.dispose());skin.dispose();base.dispose();mask.dispose();}};
}
