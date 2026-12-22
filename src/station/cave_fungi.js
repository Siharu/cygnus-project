// Batched, metre-scale cave colonies with modeled radial gills, irregular
// caps, cartilage-like stems, translucent cups and branching ground fibres.
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const hash=s=>{const v=Math.sin(s*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const col=(ab,t)=>ab[0].map((v,i)=>mix(v,ab[1][i],clamp(t,0,1)));
const C={
 stem:[[.13,.135,.115],[.48,.42,.30]],ink:[[.035,.045,.045],[.31,.31,.24]],
 rim:[[.021,.028,.029],[.15,.17,.15]],pin:[[.22,.10,.035],[.58,.35,.095]],
 shelf:[[.12,.20,.22],[.39,.45,.40]],shelfRim:[[.21,.23,.19],[.49,.40,.27]],
 coral:[[.19,.24,.23],[.47,.49,.37]],cup:[[.10,.26,.28],[.31,.45,.43]],
 veil:[[.19,.26,.28],[.46,.49,.43]],tower:[[.16,.20,.15],[.44,.38,.25]],
 gill:[[.075,.23,.22],[.31,.54,.44]],fibre:[[.13,.19,.14],[.40,.43,.27]],
};
class Patch {
 constructor(){this.p=[];this.c=[];this.u=[];this.i=[];}
 grid(rows,cols,fn,flip=false){
  const start=this.p.length/3;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const v=fn(j/rows,i/cols,j,i);this.p.push(...v.p);this.c.push(...v.c);this.u.push(...v.u);
   if(j<rows&&i<cols){const a=start+j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;this.i.push(...(flip?[a,c,b,b,c,d]:[a,b,c,b,d,c]));}
  }
 }
 geom(T){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));
  g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
}
function grain(T,seed,fibre){
 const s=128,data=new Uint8Array(s*s*4);
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){
  const a=hash(Math.floor(x/8)*31+Math.floor(y/9)*5+seed),b=hash(x*11+y*17+seed),c=hash(Math.floor(x/2)*13+Math.floor(y/3)*47+seed);
  const band=fibre?Math.sin(x*.51+Math.sin(y*.09)*.4)*.08:Math.sin(x*.07+y*.11)*.045;
  const v=Math.round(clamp(.64+a*.18+b*.10+c*.12+band,0,1)*255),q=(y*s+x)*4;
  data[q]=data[q+1]=data[q+2]=v;data[q+3]=255;
 }
 const t=new T.DataTexture(data,s,s,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function cap(dst,under,base,r,h,seed,palette,opt={}){
 const rows=opt.rows||10,cols=opt.cols||44,wave=opt.wave??.08,[x,y,z]=base;
 const rim=a=>1+wave*(Math.sin(a*5+seed)+.48*Math.sin(a*9-seed*.6)+.32*Math.cos(a*13+seed*.2));
 const top=(v,a)=>h*Math.pow(Math.max(0,1-v*v),.70)+r*.043*Math.sin(a*6+seed)*v*v+r*.024*Math.sin(a*11+seed*.5)*v*v;
 dst.grid(rows,cols,(rr,aa,j,i)=>{
  const a=aa*TAU,v=Math.max(.001,rr),rad=r*v*rim(a);
  const c=opt.ink&&v>.77?col(C.rim,(1-v)*3.5):col(palette,.25+.41*v+.19*hash(seed+j*37+i*11)+.08*Math.sin(a*15+v*3+seed));
  return {p:[x+Math.cos(a)*rad,y+top(v,a),z+Math.sin(a)*rad],c,u:[.5+.5*v*Math.cos(a),.5+.5*v*Math.sin(a)]};
 });
 const gc=opt.gills||cols,ribs=opt.ribs||Math.floor(gc/3),deep=opt.thick??r*.12;
 under.grid(Math.max(5,Math.round(rows*.75)),gc,(rr,aa)=>{
  const a=aa*TAU,v=Math.max(.001,rr),rad=r*v*rim(a);
  const main=Math.pow(Math.max(0,Math.cos(a*ribs+seed*.07)),6),other=Math.pow(Math.max(0,Math.cos(a*ribs*2+seed*.07)),9)*v*.55;
  const rib=(main+other*.4)*Math.sin(v*Math.PI)*deep*.66;
  const c=col(opt.gillPalette||C.gill,.29+v*.36+main*.23+.08*Math.sin(v*12+aa*9+seed));
  return {p:[x+Math.cos(a)*rad,y+top(1,a)-deep*(1-v**2.8)-rib,z+Math.sin(a)*rad],c,u:[aa*3,v]};
 },true);
}
function stalk(dst,x,z,h,r,seed,opt={}){
 const y=opt.y||0,sx=opt.leanX??(hash(seed+9)-.5)*h*.12,sz=opt.leanZ??(hash(seed+18)-.5)*h*.12;
 dst.grid(opt.rows||10,opt.cols||16,(v,aa,j,i)=>{
  const a=aa*TAU,rad=r*(1-.36*v)*(1+.32*Math.exp(-v*10)+.17*Math.exp(-(1-v)*11))*(1+.065*Math.sin(a*7+seed+v*4)+.045*Math.sin(a*13+v*3));
  return {p:[x+sx*v*v+Math.cos(a)*rad,y+h*v,z+sz*v*v+Math.sin(a)*rad],
    c:col(opt.palette||C.stem,.23+.39*v+.13*Math.sin(a*5+v*3)+.23*hash(seed+i*29+j*13)),u:[aa,v*Math.max(.55,h)]};
 },true);
 return [x+sx,y+h,z+sz];
}
function branch(dst,a,b,r,seed,pal=C.coral){
 const delta=b.map((x,i)=>x-a[i]),len=Math.hypot(...delta)||1,axis=delta.map(x=>x/len);
 const bx=Math.abs(axis[1])>.93?1:0,by=bx?0:1;
 const cross=[-axis[2]*by,axis[2]*bx,axis[0]*by-axis[1]*bx],l=Math.hypot(...cross)||1,v=cross.map(x=>x/l);
 const w=[axis[1]*v[2]-axis[2]*v[1],axis[2]*v[0]-axis[0]*v[2],axis[0]*v[1]-axis[1]*v[0]];
 dst.grid(5,9,(t,aa)=>{
  const ang=aa*TAU,rad=r*(1-t*.73)*(1+.1*Math.sin(ang*3+seed)),bend=Math.sin(t*Math.PI)*r*.24;
  return {p:a.map((x,i)=>mix(x,b[i],t)+v[i]*(Math.cos(ang)*rad+bend)+w[i]*Math.sin(ang)*rad),c:col(pal,.28+t*.5+hash(seed+Math.floor(aa*9)*7)*.16),u:[aa,t]};
 },true);
}
function cup(dst,stem,x,z,h,r,seed){
 const base=stalk(stem,x,z,h*.63,r*.21,seed,{palette:C.cup});
 dst.grid(10,36,(v,aa)=>{
  const a=aa*TAU,rad=r*Math.pow(Math.max(.025,v),.71)*(1+.09*Math.sin(a*7+seed)*v);
  return {p:[base[0]+rad*Math.cos(a),base[1]+v*v*h*.50+.025*Math.sin(a*5+seed)*v,base[2]+rad*Math.sin(a)],c:col(C.cup,.18+v*.65+.08*Math.sin(aa*14+v*9+seed)),u:[aa,v]};
 });
 // A tiny, almost flat rainwater meniscus sits below the irregular rim.
 dst.grid(3,24,(v,aa)=>{
  const a=aa*TAU,rad=r*.72*Math.max(.001,v);
  return {p:[base[0]+rad*Math.cos(a),base[1]+h*.28+.009*v*v,base[2]+rad*Math.sin(a)],
   c:col(C.cup,.65-.18*v+.08*Math.cos(a)),u:[.5+.5*v*Math.cos(a),.5+.5*v*Math.sin(a)]};
 });
}
function shelf(dst,under,x,y,z,s,angle,seed){
 const f=[Math.sin(angle),Math.cos(angle)],t=[Math.cos(angle),-Math.sin(angle)];
 const top=(v,a)=>s*(.10+.26*(1-v*v))+.035*s*Math.sin(a*6+seed)*v;
 const point=(v,aa,lower)=>{
  const a=-Math.PI/2+aa*Math.PI,r=s*v*(1+.10*Math.sin(a*8+seed)+.04*Math.sin(a*13+seed));
  const rx=x+(t[0]*Math.sin(a)*1.22+f[0]*Math.cos(a)*.75)*r,rz=z+(t[1]*Math.sin(a)*1.22+f[1]*Math.cos(a)*.75)*r;
  const layers=.5+.5*Math.sin(v*31+Math.sin(a*5)*.4+seed),c=lower||v>.79?col(C.shelfRim,lower?.28+layers*.3:(v-.79)*4.2):col(C.shelf,.24+layers*.52);
  return {p:[rx,y+(lower?top(1,a)-s*.14*(1-v):top(v,a)),rz],c,u:[aa,v]};
 };
 dst.grid(9,30,(v,a)=>point(v,a,false),true);under.grid(6,30,(v,a)=>point(v,a,true));
}
function veins(dst,x,z,s,seed){
 const ribbon=(px,pz,xx,zz,w,a,c)=>dst.grid(1,1,(v,t)=>({
  p:[mix(px,xx,v)-Math.sin(a)*(2*t-1)*w*(1-.62*v),.018,mix(pz,zz,v)+Math.cos(a)*(2*t-1)*w*(1-.62*v)],c,u:[t,v]}));
 for(let i=0;i<8;i++){
  let a=hash(seed+i*17)*TAU,px=x+(hash(seed+i*7)-.5)*s*.14,pz=z+(hash(seed+i*13)-.5)*s*.14;
  for(let n=0;n<5;n++){
   a+=(hash(seed+i*155+n*9)-.5)*.62;const len=s*(.13+.10*hash(seed+i*19+n*17));
   const xx=px+Math.cos(a)*len,zz=pz+Math.sin(a)*len,w=.017*s*(1-n*.13);
   ribbon(px,pz,xx,zz,w,a,col(C.fibre,.51-n*.07));
   if(n>0&&n<4){const a2=a+(i%2?1.03:-.93);ribbon(xx,zz,xx+Math.cos(a2)*len*.61,zz+Math.sin(a2)*len*.61,w*.54,a2,col(C.fibre,.42-n*.05));}
   px=xx;pz=zz;
  }
 }
}
function radial(T){
 const n=48,b=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const d=Math.hypot((x+.5)/n-.5,(y+.5)/n-.5)*2,i=(y*n+x)*4;
  b[i]=b[i+1]=b[i+2]=255;b[i+3]=Math.round(Math.max(0,1-d)**2*220);
 }
 const t=new T.DataTexture(b,n,n,T.RGBAFormat);t.needsUpdate=true;t.minFilter=t.magFilter=T.LinearFilter;return t;
}
// Placement coordinates local to the cave. Tower size is height in metres;
// other sizes scale each cluster. Only three point light slots ever exist.
export function buildCaveFungi(T,parent,placements=[]){
 const group=new T.Group();group.name='cave-fungal-colonies';parent.add(group);
 const P={stems:new Patch(),caps:new Patch(),canopy:new Patch(),dark:new Patch(),gills:new Patch(),cups:new Patch(),amber:new Patch(),fibre:new Patch()};
 const {stems,caps,canopy,dark,gills,cups,amber,fibre}=P;
 const map=grain(T,91,false),filament=grain(T,112,true),mapGlow=radial(T);
 const capLightData=new Uint8Array(128*128*4);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const u=(x-64)/64,v=(y-64)/64,r=Math.hypot(u,v),a=Math.atan2(v,u),rib=Math.pow(Math.max(0,Math.cos(a*34+Math.sin(r*11)*1.5)),12),edge=Math.exp(-(((r-.92)/.075)**2)),speck=hash(x*7+y*41)>.96?1:0;const g=clamp(.16+.32*rib*r+.54*edge+.12*speck,0,1)*255,j=(x+y*128)*4;capLightData[j]=capLightData[j+1]=capLightData[j+2]=g;capLightData[j+3]=255;}
 const capLight=new T.DataTexture(capLightData,128,128,T.RGBAFormat);capLight.magFilter=T.NearestFilter;capLight.minFilter=T.LinearFilter;capLight.needsUpdate=true;
 const spillGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const lightsAt=[],glows=[];
 function pool(x,y,z,c,power,range,spread){
  lightsAt.push({x,y,z,c,power,range});
  const mat=new T.MeshBasicMaterial({map:mapGlow,color:new T.Color(...c),transparent:true,opacity:power>.8?.31:.16,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  const mesh=new T.Mesh(spillGeo,mat);mesh.position.set(x,.027,z);mesh.scale.set(spread,1,spread);mesh.renderOrder=3;group.add(mesh);glows.push(mesh);
 }
 for(let k=0;k<placements.length;k++){
  const p=placements[k],x=p.x,z=p.z,seed=30+k*57.71;if(!Number.isFinite(x)||!Number.isFinite(z))continue;
  const s=clamp(Number(p.size)||1,.4,2.3);
  const at=(i,r)=>{const a=i*2.39996+seed,d=r*(.30+.70*hash(seed+i*17));return [x+Math.cos(a)*d,z+Math.sin(a)*d];};
  if(p.kind==='tower'){
   const h=clamp(Number(p.size)||5.15,3.6,6.3),r=h*.445;
   const head=stalk(stems,x,z,h*.77,h*.143,seed,{rows:18,cols:32,leanX:.23,leanZ:-.14,palette:[[.11,.14,.12],[.48,.41,.28]]});
   cap(canopy,gills,head,r,h*.21,seed,C.tower,{rows:18,cols:100,gills:144,ribs:36,wave:.085,thick:r*.19});
   const small=stalk(stems,x-.77,z+.57,h*.43,h*.068,seed+14,{rows:12,cols:20,leanX:-.35,leanZ:.24});
   cap(canopy,gills,small,r*.50,h*.095,seed+14,C.tower,{rows:12,cols:60,gills:88,ribs:22,wave:.105,thick:r*.12});
   veins(fibre,x,z,2.1,seed);pool(head[0],head[1]-.33,head[2],[.20,.75,.61],2.4,8.3,7.4);
   pool(x-.5,.55,z+.35,[.15,.51,.40],.76,4.0,3.2);
  }else if(p.kind==='shelf'){
   const a=Number.isFinite(p.angle)?p.angle:Math.PI*.5;
   for(let i=0;i<5;i++){const v=(i-2)*.25*s;shelf(caps,dark,x+Math.cos(a)*v,(p.y??.44)+i*.22*s,z-Math.sin(a)*v,s*(.4+.27*hash(seed+i)),a,seed+i*3);}
   veins(fibre,x,z,s*.68,seed);pool(x,.65,z,[.38,.42,.29],.32,2.6,2.5*s);
  }else if(p.kind==='coral'){
   for(let i=0;i<(p.decorative?6:12);i++){
    const [px,pz]=at(i,.67*s),h=s*(.33+.62*hash(seed+i*13)),mid=[px+.13*s*(hash(seed+i*6)-.5),h*.51,pz+.14*s*(hash(seed+i*14)-.5)];
    branch(stems,[px,0,pz],mid,.082*s,seed+i);
    for(let q=0;q<2+i%2;q++){
     const a=q*TAU/(2+i%2)+i*.8,end=[mid[0]+Math.cos(a)*s*.19,h*(.86+hash(seed+i*11+q)*.24),mid[2]+Math.sin(a)*s*.19];
     branch(stems,mid,end,.044*s,seed+i*3+q);
     if((i+q)%3===0)branch(stems,end,[end[0]+Math.cos(a+.8)*s*.12,end[1]+s*.16,end[2]+Math.sin(a+.8)*s*.12],.026*s,seed+q);
    }
   }
   veins(fibre,x,z,s*.82,seed);pool(x,.35,z,[.23,.54,.46],.48,2.8,2.9*s);
  }else if(p.kind==='cups'){
   for(let i=0;i<(p.decorative?5:9);i++){const [px,pz]=at(i,.73*s);cup(cups,stems,px,pz,s*(.25+.49*hash(seed+i*29)),s*(.16+.13*hash(seed+i*33)),seed+i);}
   veins(fibre,x,z,s*.78,seed);pool(x,.45,z,[.16,.64,.60],.70,3.4,3.1*s);
  }else if(p.kind==='veil'||p.kind==='stems'){
   for(let i=0;i<(p.decorative?6:12);i++){
    const [px,pz]=at(i,.83*s),h=s*(.48+.76*hash(seed+i*17)),r=s*(.12+.13*hash(seed+i*2.7));
    const top=stalk(stems,px,pz,h,r*.15,seed+i,{palette:C.veil});
    cap(caps,gills,top,r,r*.88,seed+i,C.veil,{rows:8,cols:30,wave:.12,thick:r*.10});
    for(let d=0;d<7;d++){const a=d*TAU/7+seed;
     branch(stems,[top[0]+Math.cos(a)*r*.97,top[1]-.01,top[2]+Math.sin(a)*r*.97],[top[0]+Math.cos(a)*r*.40,top[1]-r*.59,top[2]+Math.sin(a)*r*.40],r*.026,seed+d,C.veil);}
   }
   veins(fibre,x,z,s,seed);pool(x,.7,z,[.28,.58,.51],.51,3.1,3.0*s);
  }else if(p.kind==='mycelium')veins(fibre,x,z,s,seed);
  else{
   if(p.kind!=='pinheads')for(let i=0;i<(p.decorative?5:10);i++){
    const [px,pz]=at(i,.78*s),h=s*(.28+.64*hash(seed+i*20)),r=s*(.13+.16*hash(seed+i*29));
    const top=stalk(stems,px,pz,h,r*.19,seed+i);
    cap(caps,dark,top,r,r*.59,seed+i,C.ink,{rows:8,cols:36,wave:.13,ink:true,gillPalette:C.rim,thick:r*.14});
   }
   for(let i=0;i<(p.decorative?8:18);i++){
    const [px,pz]=at(i+27,.95*s),h=s*(.09+.23*hash(seed+i*21)),r=s*(.055+.075*hash(seed+i*17));
    const top=stalk(stems,px,pz,h,r*.24,seed+60+i,{rows:5,cols:9});
    cap(caps,amber,top,r,r*.60,seed+60+i,C.pin,{rows:5,cols:18,wave:.09,gillPalette:C.pin,thick:r*.16});
   }
   veins(fibre,x,z,1.05*s,seed);pool(x,.22,z,[.63,.35,.10],.57,2.65,2.9*s);
  }
 }
 const mat=(map,opts={})=>new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:map,bumpScale:.055,roughness:.91,metalness:0,side:T.DoubleSide,...opts});
 const M={
  stems:mat(filament,{bumpScale:.035}),
  caps:mat(map,{bumpScale:.065}),
  canopy:mat(map,{bumpScale:.09,emissive:new T.Color(.16,.30,.21),emissiveMap:capLight,emissiveIntensity:.91}),dark:mat(map,{bumpScale:.045}),
  gills:mat(map,{emissive:new T.Color(.085,.31,.255),emissiveMap:map,emissiveIntensity:.76,bumpScale:.065}),
  cups:mat(map,{roughness:.42,emissive:new T.Color(.045,.17,.148),emissiveMap:map,emissiveIntensity:.54,transparent:true,opacity:.84,depthWrite:true,forceSinglePass:true,bumpScale:.026}),
  amber:mat(map,{emissive:new T.Color(.32,.125,.025),emissiveMap:map,emissiveIntensity:.52,bumpScale:.035}),
  fibre:mat(filament,{emissive:new T.Color(.033,.061,.036),emissiveIntensity:.58,bumpScale:0}),
 };
 for(const [name,b] of Object.entries(P)){
  if(!b.p.length)continue;const m=new T.Mesh(b.geom(T),M[name]);m.name='cave-fungi-'+name;m.receiveShadow=true;group.add(m);
 }
 const lights=[];
 for(let i=0;i<Math.min(3,lightsAt.length);i++){const l=new T.PointLight(0xffffff,0,1,1.55);l.visible=false;l.castShadow=false;group.add(l);lights.push(l);}
 const picked=new Int32Array(lights.length),dist=new Float32Array(lights.length);
 function update(t,localPlayer,pathDistance){
  const px=localPlayer?.x??localPlayer?.[0],pz=localPlayer?.z??localPlayer?.[1];
  if(!Number.isFinite(px)||!Number.isFinite(pz)){for(const l of lights)l.visible=false;return;}
  picked.fill(-1);dist.fill(Infinity);
  for(let i=0;i<lightsAt.length;i++){
   const c=lightsAt[i],d=pathDistance?Math.max(Math.hypot(px-c.x,pz-c.z),pathDistance(c.x,c.z)):Math.hypot(px-c.x,pz-c.z);if(d>c.range+4.3)continue;const influence=d/(1+c.power*1.6);
   for(let j=0;j<lights.length;j++)if(influence<dist[j]){for(let k=lights.length-1;k>j;k--){dist[k]=dist[k-1];picked[k]=picked[k-1];}dist[j]=influence;picked[j]=i;break;}
  }
  for(let i=0;i<lights.length;i++){
   const l=lights[i],idx=picked[i];l.visible=idx>=0;if(idx<0)continue;
   const c=lightsAt[idx];l.position.set(c.x,c.y,c.z);l.color.setRGB(...c.c);l.distance=c.range;l.intensity=c.power*(1+.022*Math.sin((Number(t)||0)*.31+idx*2.1));
  }
 }
 return {group,update,lights,colonies:placements.length,dispose(){
  group.removeFromParent();group.traverse(o=>{if(o.isMesh){if(o.geometry!==spillGeo)o.geometry.dispose();if(glows.includes(o))o.material.dispose();}});
  for(const m of Object.values(M))m.dispose();spillGeo.dispose();map.dispose();mapGlow.dispose();filament.dispose();capLight.dispose();
 }};
}
