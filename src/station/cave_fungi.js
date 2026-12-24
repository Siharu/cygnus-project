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
 veil:[[.19,.26,.28],[.46,.49,.43]],tower:[[.15,.12,.18],[.42,.29,.33]],
 mauve:[[.12,.08,.15],[.38,.25,.35]],mauveGill:[[.16,.10,.22],[.43,.30,.47]],
 gill:[[.075,.23,.22],[.31,.54,.44]],fibre:[[.13,.19,.14],[.40,.43,.27]],
};
class Patch {
 constructor(){this.p=[];this.c=[];this.u=[];this.i=[];this.detail=1;}
 grid(rows,cols,fn,flip=false){
  // Same native surface, irregular pigment and roots, fewer vertices on
  // ordinary clusters. The monumental hero keeps its original tessellation.
  rows=Math.max(1,Math.ceil(rows*this.detail));
  cols=Math.min(cols,Math.max(4,Math.ceil(cols*this.detail)));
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
function giantSkin(T){
 const n=256,buf=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=(x-128)/128,v=(y-128)/128,r=Math.hypot(u,v),a=Math.atan2(v,u);
  // Broad uneven bands of age and thin radial skin fractures. Pigment
  // and micro-height come from the same rough local texture.
  const cloud=.5+.22*Math.sin(u*17+Math.sin(v*7)*2.4)+.17*Math.cos(v*19+Math.sin(u*12)*2);
  const ring=Math.sin(r*48+Math.sin(a*9)*1.8+Math.sin(a*17+r*6)*.9);
  const scar=Math.pow(Math.max(0,Math.cos(a*31+Math.sin(r*13+a*3)*1.4)),16)*clamp((r-.15)*1.7,0,1);
  // Chunked pigments at texture-pixel scale, clustered flakes and aged
  // rippling skin. Keep authored veins broken instead of a smooth neon toy.
  const fine=hash(x*17+y*37),block=hash(Math.floor(x/3)*19+Math.floor(y/4)*11),plate=hash(Math.floor(x/7)*29+Math.floor(y/5)*17);
  const speck=block>.76?.10:block<.18?-.095:0;
  const value=Math.round(clamp(.50+.25*cloud+.045*ring-.17*scar+.09*fine+.095*block+.075*plate+speck,0,1)*18)/18,i=(y*n+x)*4;
  buf[i]=Math.round(value*255);buf[i+1]=Math.round(value*(.92+.065*plate)*255);buf[i+2]=Math.round(value*(.94+.05*block)*255);buf[i+3]=255;
 }
 const t=new T.DataTexture(buf,n,n,T.RGBAFormat);
 t.magFilter=T.NearestFilter;t.minFilter=T.NearestMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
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
// Monumental fruiting body. Its shape is not a scaled-up regular mushroom:
// a sinuous, gently twisted trunk, broad rooting buttresses and a shallow
// umbrella with an irregular rolled lip, actual forked radial lamellae.
const BUTTRESS_ANGLES=[.15,1.58,2.84,4.21,5.32];
function giantTrunk(dst,x,z,h,seed){
 const stemH=h*.76;
 const center=v=>[x+1.65*v+1.18*Math.sin(v*Math.PI*1.35)*Math.sin(v*Math.PI),stemH*v-.27*(1-v)**4,z-.90*v-.74*Math.sin(v*Math.PI*1.55)*Math.sin(v*Math.PI)];
 dst.grid(40,64,(v,aa,j,i)=>{
  const a=aa*TAU,c=center(v);
  // Thick rooting foot, narrow middle, shoulder flares under the crown.
  const radius=1.64+1.10*Math.exp(-v*10)+.69*Math.exp(-(1-v)*7)+.21*Math.sin(v*2.8);
  const spiral=a+v*1.07;
  const ribs=.105*Math.sin(spiral*7+seed)+.053*Math.sin(spiral*13-v*6)+.028*Math.sin(spiral*23+v*4);
  const flare=radius*(1+ribs+.045*Math.sin(v*13+a*4));
  const shade=.37+.23*v+.10*Math.sin(spiral*7+seed)+.10*Math.sin(v*13+a*3)+.07*hash(seed+i*29+j*13);
  return {p:[c[0]+Math.cos(a)*flare,c[1],c[2]+Math.sin(a)*flare],c:col([[.13,.095,.125],[.39,.27,.28]],shade),u:[aa*2,v*4.2]};
 },true);
 // Roots are actual flattened tapering buttress ridges, each following
 // a slightly different arc from ground to trunk; the deepest root
 // texture and rippled ridge are in the same batched bark material.
 BUTTRESS_ANGLES.forEach((a,n)=>{
  const turn=(n%2?.22:-.24),height=3.05+.55*hash(seed+n*17);
  dst.grid(18,22,(v,aa,j,i)=>{
   const ang=a+turn*Math.sin(v*Math.PI),rr=mix(4.65,2.05,v);
   const width=(.12+.70*Math.sin(v*Math.PI*.78))*(1-.20*v);
   const w=aa*TAU,crest=Math.max(0,Math.sin(w))*(.20+height*.39*v);
   const cx=x+Math.cos(ang)*rr,cz=z+Math.sin(ang)*rr;
   const side=Math.cos(w)*width*(1+.12*Math.sin(v*19+w*3+n));
   const y=-.28+height*Math.pow(v,1.78)+crest;
   return {p:[cx-Math.sin(ang)*side,y,cz+Math.cos(ang)*side],c:col([[.10,.075,.11],[.35,.24,.25]],.22+.42*v+.10*Math.sin(w*3+v*11)),u:[aa,v*1.8]};
  },true);
 });
 return center(1);
}
function giantCanopy(dst,gills,base,r,h,seed){
 const [x,y,z]=base;
 // Uneven stretches of mature cap, not a half-sphere. The edge droops
 // in occasional broad lobes, and both upper and lower surfaces share
 // the same exact rim so the shell is solid.
 const edge=a=>1+.061*Math.sin(a*3+seed)+.032*Math.sin(a*7-seed*.42)+.015*Math.cos(a*13+seed*.35);
 const lip=a=>.56*Math.sin(a*5+seed)*.62+.30*Math.sin(a*9-seed*.44)+.12*Math.cos(a*17);
 const footprint=(v,a)=>[x+Math.cos(a)*r*v*edge(a)+.42*v*v*Math.sin(a*2+seed),z+Math.sin(a)*r*v*edge(a)-.38*v*v*Math.cos(a*3)];
 const crown=(v,a)=>h*(.74*Math.pow(Math.max(0,1-v*v),.63)+.26*Math.pow(1-v,1.15))+
   v*v*lip(a)+.11*Math.sin(a*29+v*11+seed)*v;
 dst.grid(32,176,(rr,aa,j,i)=>{
  const v=Math.max(.0003,rr),a=aa*TAU,p=footprint(v,a);
  const grain=.10*Math.sin(a*17+v*11)+.06*Math.sin(a*43-v*17)+.075*hash(seed+j*19+i*5);
  const shade=.32+.34*v+grain;
  const c=col([[.13,.09,.13],[.44,.32,.32]],shade);
  return {p:[p[0],y+crown(v,a),p[1]],c,u:[.5+.5*v*Math.cos(a),.5+.5*v*Math.sin(a)]};
 });
 // 72 full lamellae split at the outer third. Deep folds give the
 // underside an organic radial silhouette even under shallow light.
 gills.grid(30,288,(rr,aa)=>{
  const v=Math.max(.0003,rr),a=aa*TAU,p=footprint(v,a);
  const twist=a+Math.sin(v*3.15)*.018*Math.sin(a*5+seed);
  const major=Math.pow(Math.max(0,Math.cos(twist*72+seed*.07)),5);
  const split=Math.pow(Math.max(0,Math.cos(twist*144+seed*.07+Math.PI)),8)*clamp((v-.48)*2.2,0,1);
  const pleat=(major+.58*split)*Math.pow(Math.sin(v*Math.PI),.64)*.64;
  const belly=1.72*Math.pow(1-v,1.5)-.19*Math.sin(v*Math.PI);
  const edgeY=lip(a)*v*v+.11*Math.sin(a*29+v*11+seed)*v;
  const color=col([[.17,.09,.20],[.53,.31,.38]],.36+.34*v+.20*major+.08*Math.cos(a*8+v*6));
  return {p:[p[0],y+edgeY-belly-pleat,p[1]],c:color,u:[aa*6,v]};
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
function cup(dst,stem,x,z,h,r,seed,detail=true){
 const base=stalk(stem,x,z,h*.63,r*.21,seed,{palette:C.cup,rows:detail?10:6,cols:detail?16:10});
 dst.grid(detail?10:6,detail?36:24,(v,aa)=>{
  const a=aa*TAU,rad=r*Math.pow(Math.max(.025,v),.71)*(1+.09*Math.sin(a*7+seed)*v);
  return {p:[base[0]+rad*Math.cos(a),base[1]+v*v*h*.50+.025*Math.sin(a*5+seed)*v,base[2]+rad*Math.sin(a)],c:col(C.cup,.18+v*.65+.08*Math.sin(aa*14+v*9+seed)),u:[aa,v]};
 });
 // A tiny, almost flat rainwater meniscus sits below the irregular rim.
 dst.grid(3,detail?24:16,(v,aa)=>{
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
// A slow living swell, with longer quiet trough and smoothly changing
// rhythm. Distance is a phase delay, not a separate independent oscillator.
export const CAVE_PULSE_RADIUS=27;
export function fungalPulse(t,delay=0,reducedMotion=false){
 if(reducedMotion)return .33;
 const time=(Number.isFinite(t)?t:0)-(Number.isFinite(delay)?delay:0);
 const phase=TAU*time/8.2+.22*Math.sin(time*.183)+.10*Math.sin(time*.071);
 const swell=.5-.5*Math.cos(phase);
 return .22+.78*swell*swell*(3-2*swell);
}
export function fungalPulseDelay(distance){
 return distance<=CAVE_PULSE_RADIUS?Math.max(0,distance)*.080:null;
}
// Three different emissive masks follow actual UV flow: radial branching
// surface veins, narrow gill ridges and fibrous vertical stem channels.
function pulseTexture(T,kind){
 const n=128,buf=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=(x-64)/64,v=(y-64)/64,r=Math.hypot(u,v),a=Math.atan2(v,u);
  let g=.02;
  if(kind==='cap'){
   const vein=Math.pow(Math.max(0,Math.cos(a*19+Math.sin(r*12+a*3)*1.2)),15);
   const branch=Math.pow(Math.max(0,Math.cos(a*38+Math.sin(r*13+a)*1.6)),21)*clamp((r-.36)*2.3,0,1);
   const edge=Math.exp(-(((r-.92)/.048)**2))*(.2+.8*Math.sin(a*8+r*13)**2);
   const grain=.55+.45*hash(Math.floor(x/2)*11+Math.floor(y/2)*41);
   g=(.022+(.44*vein+.27*branch)*clamp(r*1.8,0,1)+.44*edge)*grain;
  }else if(kind==='gill'||kind==='heroGill'){
   const a=x/n*TAU,grain=.72+.28*hash(x*13+y*29);
   const stripe=Math.pow(Math.max(0,Math.cos(a*12+Math.sin(y*.04)*.27)),10);
   g=(.075+.60*stripe)*grain*(.62+.38*Math.sin(y/n*Math.PI));
  }else{
   const thread=Math.pow(Math.max(0,Math.cos(x/n*TAU*9+Math.sin(y*.042)*.28)),17);
   g=.012+.30*thread*(.55+.45*Math.sin(y*.083+x*.03)**2);
  }
  const b=Math.round(clamp(g,0,1)*255),j=(x+y*n)*4;
  if(kind==='heroGill'){
   const r=y/n,rose=clamp((r-.29)*1.9,0,1),apricot=clamp((r-.74)*2.5,0,1);
   const hue=[mix(.78,.98,rose),mix(.36,.56,rose),mix(1,.62,rose)];
   hue[0]=mix(hue[0],1,apricot*.55);hue[1]=mix(hue[1],.75,apricot*.60);hue[2]=mix(hue[2],.31,apricot*.60);
   buf[j]=Math.round(b*hue[0]);buf[j+1]=Math.round(b*hue[1]);buf[j+2]=Math.round(b*hue[2]);
  }else buf[j]=buf[j+1]=buf[j+2]=b;
  buf[j+3]=255;
 }
 const t=new T.DataTexture(buf,n,n,T.RGBAFormat);t.magFilter=T.NearestFilter;t.minFilter=T.NearestFilter;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;
 return t;
}
// Placement coordinates local to the cave. Tower size is height in metres;
// other sizes scale each cluster. Only three point light slots ever exist.
export function buildCaveFungi(T,parent,placements=[],groundAt=null){
 const group=new T.Group();group.name='cave-fungal-colonies';parent.add(group);
 const P={stems:new Patch(),caps:new Patch(),canopy:new Patch(),canopyStem:new Patch(),canopyGills:new Patch(),dark:new Patch(),gills:new Patch(),cups:new Patch(),amber:new Patch(),fibre:new Patch(),canopyFibre:new Patch()};
 const {stems,caps,canopy,canopyStem,canopyGills,dark,gills,cups,amber,fibre,canopyFibre}=P;
 const hero=placements.find(p=>p.kind==='tower');
 const pulseBatches=new Map();let placementDetail=1;
 function localPatch(kind,bucket){const key='pulse-'+kind+'-'+bucket;if(!P[key]){P[key]=new Patch();P[key].detail=placementDetail;pulseBatches.set(key,{kind,delay:bucket*.42});}return P[key];}
 const map=grain(T,91,false),filament=grain(T,112,true),mapGlow=radial(T),heroSkin=giantSkin(T);
 const capLight=pulseTexture(T,'cap'),gillLight=pulseTexture(T,'gill'),heroGillLight=pulseTexture(T,'heroGill'),stemLight=pulseTexture(T,'stem');
 const spillGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const lightsAt=[],glows=[];let placementGround=0;
 function pool(x,y,z,c,power,range,spread,delay=null){
  const entry={x,y:y+placementGround,z,c,power,range,delay};lightsAt.push(entry);
  const mat=new T.MeshBasicMaterial({map:mapGlow,color:new T.Color(...c),transparent:true,opacity:power>.8?.16:.095,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  let geo=spillGeo,gy=0;if(groundAt){gy=groundAt(x,z);geo=new T.PlaneGeometry(1,1,8,8).rotateX(-Math.PI/2);const a=geo.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,groundAt(x+a.getX(i)*spread,z+a.getZ(i)*spread)-gy);a.needsUpdate=true;geo.computeBoundingSphere();}
  const mesh=new T.Mesh(geo,mat);mesh.position.set(x,gy+.035,z);mesh.scale.set(spread,1,spread);mesh.renderOrder=3;group.add(mesh);glows.push(mesh);entry.spill=mesh;entry.baseOpacity=mat.opacity;
 }
 for(let k=0;k<placements.length;k++){
  const p=placements[k],x=p.x,z=p.z,seed=30+k*57.71;if(!Number.isFinite(x)||!Number.isFinite(z))continue;
  placementDetail=p.kind==='tower'?1:p.decorative?.60:p.kind==='spire'?.82:.72;
  for(const b of Object.values(P))b.detail=placementDetail;
  const s=clamp(Number(p.size)||1,.4,2.3);placementGround=Number(p.groundY)||0;const offsets=new Map(Object.entries(P).map(([k,v])=>[k,v.p.length]));
  const distance=hero?Math.hypot(x-hero.x,z-hero.z):Infinity;
  const delay=p.kind==='tower'?0:fungalPulseDelay(distance),local=delay!==null;
  const bucket=local?Math.min(5,Math.round(delay/.42)):0;
  const localCap=local&&p.kind!=='tower'?localPatch('cap',bucket):caps;
  const localGill=local&&p.kind!=='tower'?localPatch('gill',bucket):gills;
  const localStems=local&&p.kind!=='tower'?localPatch('stem',bucket):stems;
  const localFibre=local&&p.kind!=='tower'?localPatch('fibre',bucket):fibre;
  const localCups=local&&p.kind==='cups'?localPatch('cup',bucket):cups;
  const poolNear=(x,y,z,c,power,range,spread)=>pool(x,y,z,local?[.47,.22,.53]:c,power*(local?1.40:1),range,spread,local?bucket*.42:null);
  const at=(i,r)=>{const a=i*2.39996+seed,d=r*(.30+.70*hash(seed+i*17));return [x+Math.cos(a)*d,z+Math.sin(a)*d];};
  if(p.kind==='tower'){
   const h=clamp(Number(p.size)||22.5,20.5,24),r=h*.54;
   const head=giantTrunk(canopyStem,x,z,h,seed);
   giantCanopy(canopy,canopyGills,head,r,h*.24,seed);
   // Roots are grounded, with threadlike mycelium radiating away from them.
   veins(canopyFibre,x,z,7.1,seed);
   // A high soft source catches the underside and a broad lower bounce
   // lights the trunk, both shared in the fixed point-light pool.
   pool(head[0],head[1]-1.4,head[2],[.57,.30,.64],5.8,28.0,18.0,0);
   pool(x-1.3,2.4,z+.5,[.40,.19,.46],1.0,14.5,10.0,0);
  }else if(p.kind==='spire'){
   const h=Number(p.size)||7.2,r=h*.40;
   const top=stalk(localStems,x,z,h*.76,h*.10,seed,{palette:C.mauve,rows:20,cols:28,leanX:(hash(seed)-.5)*h*.32,leanZ:(hash(seed+2)-.5)*h*.25,y:-.18});
   cap(localCap,localGill,top,r,h*.23,seed,C.mauve,{rows:14,cols:72,wave:.09,thick:h*.025,gillPalette:C.mauveGill});veins(localFibre,x,z,h*.23,seed);
   poolNear(top[0],h*.55,top[2],[.44,.20,.49],1.25,12,6.0);
  }else if(p.kind==='shelf'){
   const a=Number.isFinite(p.angle)?p.angle:Math.PI*.5;
   for(let i=0;i<5;i++){const v=(i-2)*.25*s;shelf(localCap,local?localGill:dark,x+Math.cos(a)*v,(p.y??.44)+i*.22*s,z-Math.sin(a)*v,s*(.4+.27*hash(seed+i)),a,seed+i*3);}
   veins(localFibre,x,z,s*.68,seed);poolNear(x,.65,z,[.38,.42,.29],.32,2.6,2.5*s);
  }else if(p.kind==='coral'){
   for(let i=0;i<(p.decorative?6:12);i++){
    const [px,pz]=at(i,.67*s),h=s*(.33+.62*hash(seed+i*13)),mid=[px+.13*s*(hash(seed+i*6)-.5),h*.51,pz+.14*s*(hash(seed+i*14)-.5)];
    branch(localStems,[px,0,pz],mid,.082*s,seed+i);
    for(let q=0;q<2+i%2;q++){
     const a=q*TAU/(2+i%2)+i*.8,end=[mid[0]+Math.cos(a)*s*.19,h*(.86+hash(seed+i*11+q)*.24),mid[2]+Math.sin(a)*s*.19];
     branch(localStems,mid,end,.044*s,seed+i*3+q);
     if((i+q)%3===0)branch(localStems,end,[end[0]+Math.cos(a+.8)*s*.12,end[1]+s*.16,end[2]+Math.sin(a+.8)*s*.12],.026*s,seed+q);
    }
   }
   veins(localFibre,x,z,s*.82,seed);poolNear(x,.35,z,[.23,.54,.46],.48,2.8,2.9*s);
  }else if(p.kind==='cups'){
   for(let i=0;i<(p.decorative?5:9);i++){const [px,pz]=at(i,.73*s);cup(localCups,localStems,px,pz,s*(.25+.49*hash(seed+i*29)),s*(.16+.13*hash(seed+i*33)),seed+i,!p.decorative);}
   veins(localFibre,x,z,s*.78,seed);poolNear(x,.45,z,[.16,.64,.60],.70,3.4,3.1*s);
  }else if(p.kind==='veil'||p.kind==='stems'){
   for(let i=0;i<(p.decorative?6:12);i++){
    const [px,pz]=at(i,.83*s),h=s*(.48+.76*hash(seed+i*17)),r=s*(.12+.13*hash(seed+i*2.7));
    const top=stalk(localStems,px,pz,h,r*.15,seed+i,{palette:C.veil,rows:p.decorative?6:10,cols:p.decorative?10:16});
    cap(localCap,localGill,top,r,r*.88,seed+i,local?C.mauve:C.veil,{rows:p.decorative?5:8,cols:p.decorative?22:30,wave:.12,thick:r*.10,gillPalette:local?C.mauveGill:C.gill});
    for(let d=0,nn=p.decorative?4:7;d<nn;d++){const a=d*TAU/nn+seed;
     branch(localStems,[top[0]+Math.cos(a)*r*.97,top[1]-.01,top[2]+Math.sin(a)*r*.97],[top[0]+Math.cos(a)*r*.40,top[1]-r*.59,top[2]+Math.sin(a)*r*.40],r*.026,seed+d,C.veil);}
   }
   veins(localFibre,x,z,s,seed);poolNear(x,.7,z,[.28,.58,.51],.51,3.1,3.0*s);
  }else if(p.kind==='mycelium')veins(localFibre,x,z,s,seed);
  else{
   if(p.kind!=='pinheads')for(let i=0;i<(p.decorative?5:10);i++){
    const [px,pz]=at(i,.78*s),h=s*(.28+.64*hash(seed+i*20)),r=s*(.13+.16*hash(seed+i*29));
    const top=stalk(localStems,px,pz,h,r*.19,seed+i,{rows:p.decorative?6:10,cols:p.decorative?10:16});
    cap(localCap,local?localGill:dark,top,r,r*.59,seed+i,local?C.mauve:C.ink,{rows:p.decorative?5:8,cols:p.decorative?24:36,wave:.13,ink:true,gillPalette:local?C.mauveGill:C.rim,thick:r*.14});
   }
   for(let i=0;i<(p.decorative?8:18);i++){
    const [px,pz]=at(i+27,.95*s),h=s*(.09+.23*hash(seed+i*21)),r=s*(.055+.075*hash(seed+i*17));
    const top=stalk(localStems,px,pz,h,r*.24,seed+60+i,{rows:p.decorative?4:5,cols:p.decorative?7:9});
    cap(localCap,local?localGill:amber,top,r,r*.60,seed+60+i,local?C.mauve:C.pin,{rows:p.decorative?4:5,cols:p.decorative?14:18,wave:.09,gillPalette:local?C.mauveGill:C.pin,thick:r*.16});
   }
   veins(localFibre,x,z,1.05*s,seed);poolNear(x,.22,z,[.63,.35,.10],.57,2.65,2.9*s);
  }
  if(placementGround||groundAt)for(const [name,b] of Object.entries(P)){for(let i=offsets.get(name)||0;i<b.p.length;i+=3){const py=b.p[i+1];let dy=placementGround;if(groundAt&&py<.15){const h=groundAt(b.p[i],b.p[i+2]);dy=h+(placementGround-h)*Math.max(0,Math.min(1,py/.15));}b.p[i+1]+=dy;}}
 }
 const mat=(map,opts={})=>new T.MeshStandardMaterial({vertexColors:true,map,bumpMap:map,bumpScale:.055,roughness:.91,metalness:0,side:T.DoubleSide,...opts});
 const M={
  stems:mat(filament,{bumpScale:.035}),
  caps:mat(map,{bumpScale:.065}),
  canopy:mat(heroSkin,{bumpScale:.23,roughness:.86,roughnessMap:heroSkin,emissive:new T.Color(.56,.24,.65),emissiveMap:capLight,emissiveIntensity:.8}),
  canopyStem:mat(filament,{bumpScale:.035,emissive:new T.Color(.36,.15,.48),emissiveMap:stemLight,emissiveIntensity:.2}),
  canopyGills:mat(map,{bumpScale:.065,emissive:new T.Color(.68,.51,.70),emissiveMap:heroGillLight,emissiveIntensity:.8}),
  canopyFibre:mat(filament,{bumpScale:0,emissive:new T.Color(.34,.13,.42),emissiveIntensity:.2}),dark:mat(map,{bumpScale:.045}),
  gills:mat(map,{emissive:new T.Color(.085,.31,.255),emissiveMap:map,emissiveIntensity:.76,bumpScale:.065}),
  cups:mat(map,{roughness:.42,emissive:new T.Color(.045,.17,.148),emissiveMap:map,emissiveIntensity:.54,transparent:true,opacity:.84,depthWrite:true,forceSinglePass:true,bumpScale:.026}),
  amber:mat(map,{emissive:new T.Color(.32,.125,.025),emissiveMap:map,emissiveIntensity:.52,bumpScale:.035}),
  fibre:mat(filament,{emissive:new T.Color(.033,.061,.036),emissiveIntensity:.58,bumpScale:0}),
 };
 const dynamic=[];
 function register(key,kind,delay,hero=false){
  let m=M[key];
  if(!m){
   const opts=kind==='cap'?{emissiveMap:capLight,bumpScale:.065}:kind==='gill'?{emissiveMap:gillLight,bumpScale:.045}:kind==='stem'?{emissiveMap:stemLight,bumpScale:.035}:kind==='cup'?{emissiveMap:gillLight,bumpScale:.026,roughness:.42,transparent:true,opacity:.84,forceSinglePass:true}:{bumpScale:0};
   m=M[key]=mat(kind==='stem'||kind==='fibre'?filament:map,{...opts,emissive:new T.Color(.39,.16,.46),emissiveIntensity:.32});
  }
  const weights=kind==='stem'?[.10,.38]:kind==='fibre'?[.09,.32]:kind==='cup'?[.16,.58]:kind==='gill'?[.19,hero?1.02:.72]:[.19,hero?1.12:.83];
  dynamic.push({mat:m,delay,base:weights[0],amp:weights[1]});
 }
 register('canopy','cap',0,true);register('canopyStem','stem',0,true);register('canopyGills','gill',0,true);register('canopyFibre','fibre',0,true);
 for(const [key,q] of pulseBatches)register(key,q.kind,q.delay);
 M.canopy.userData.caveFade={value:1};
 for(const [name,b] of Object.entries(P)){
  if(!b.p.length)continue;const m=new T.Mesh(b.geom(T),M[name]);m.name='cave-fungi-'+name;m.receiveShadow=true;group.add(m);
 }
 const lights=[];
 for(let i=0;i<Math.min(3,lightsAt.length);i++){const l=new T.PointLight(0xffffff,0,1,1.55);l.visible=false;l.castShadow=false;group.add(l);lights.push(l);}
 const picked=new Int32Array(lights.length),dist=new Float32Array(lights.length);
 function update(t,localPlayer,pathDistance,reducedMotion=false){
  for(const q of dynamic)q.mat.emissiveIntensity=q.base+q.amp*fungalPulse(t,q.delay,reducedMotion);
  for(const q of lightsAt)if(q.delay!==null){const p=fungalPulse(t,q.delay,reducedMotion);q.spill.material.opacity=q.baseOpacity*(.32+.73*p);}
  const px=localPlayer?.x??localPlayer?.[0],pz=localPlayer?.z??localPlayer?.[1];
  if(!Number.isFinite(px)||!Number.isFinite(pz)){for(const l of lights)l.visible=false;return;}
  if(hero)M.canopy.userData.caveFade.value=1; // crown now above the perspective view, never dither its huge silhouette
  picked.fill(-1);dist.fill(Infinity);
  for(let i=0;i<lightsAt.length;i++){
   const c=lightsAt[i],d=pathDistance?Math.max(Math.hypot(px-c.x,pz-c.z),pathDistance(c.x,c.z)):Math.hypot(px-c.x,pz-c.z);c.spill.visible=d<Math.max(c.range+10,px>=38?42:23);
   if(d>c.range+4.3)continue;const influence=d/(1+c.power*1.6);
   for(let j=0;j<lights.length;j++)if(influence<dist[j]){for(let k=lights.length-1;k>j;k--){dist[k]=dist[k-1];picked[k]=picked[k-1];}dist[j]=influence;picked[j]=i;break;}
  }
  for(let i=0;i<lights.length;i++){
   const l=lights[i],idx=picked[i];l.visible=idx>=0;if(idx<0)continue;
   const c=lightsAt[idx];l.position.set(c.x,c.y,c.z);l.color.setRGB(...c.c);l.distance=c.range;l.intensity=c.power*(c.delay!==null?.30+.82*fungalPulse(t,c.delay,reducedMotion):reducedMotion?1:1+.022*Math.sin((Number(t)||0)*.31+idx*2.1));
  }
 }
 return {group,update,lights,colonies:placements.length,dispose(){
  group.removeFromParent();group.traverse(o=>{if(o.isMesh){if(o.geometry!==spillGeo)o.geometry.dispose();if(glows.includes(o))o.material.dispose();}});
  for(const m of Object.values(M))m.dispose();spillGeo.dispose();map.dispose();mapGlow.dispose();filament.dispose();heroSkin.dispose();capLight.dispose();gillLight.dispose();heroGillLight.dispose();stemLight.dispose();
 }};
}
