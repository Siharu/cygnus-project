// Local scuffs from actual planted support transitions; no cosmetic fake steps.
// The terrain itself is deformed by special impacts, while ordinary gait
// leaves shallow disturbed pigment and a few small kicked grains.
const MAX=24,CELLS=3,PER=CELLS*CELLS*6,clamp=x=>Math.max(0,Math.min(1,x));
export function createSecretFootDisturbance(T,{group,arena,onPlant=()=>{}}){
 const side=32,pix=new Uint8Array(side*side*4);
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  const u=(x-15.5)/15.5,v=(y-15.5)/15.5,r=u*u*.82+v*v;
  const grain=((Math.floor(x/2)*29+Math.floor(y/3)*47)%17)/17;
  const grooves=Math.cos((x+Math.floor(y/5))*1.13)>.36;
  const alpha=r<.88+grain*.16?Math.round(200*clamp((1-r)*3.4)*(.45+grain*.27+(grooves?.19:0))):0;
  pix.set([75+Math.round(grain*17),54+Math.round(grain*12),40+Math.round(grain*10),alpha],(y*side+x)*4);
 }
 const tex=new T.DataTexture(pix,side,side,T.RGBAFormat);tex.magFilter=tex.minFilter=T.NearestFilter;tex.needsUpdate=true;
 const pos=new Float32Array(MAX*PER*3),uv=new Float32Array(MAX*PER*2),col=new Float32Array(MAX*PER*4),geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geo.setAttribute('uv',new T.BufferAttribute(uv,2).setUsage(T.DynamicDrawUsage));
 geo.setAttribute('color',new T.BufferAttribute(col,4).setUsage(T.DynamicDrawUsage));
 geo.setDrawRange(0,0);
 const mat=new T.MeshBasicMaterial({map:tex,vertexColors:true,color:0xffffff,transparent:true,side:T.DoubleSide,depthWrite:false,depthTest:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,fog:true});
 const mesh=new T.Mesh(geo,mat);mesh.name='Actual planted limb soil scuffs';mesh.renderOrder=8;mesh.frustumCulled=false;mesh.visible=false;group.add(mesh);
 let previous=new Map(),scrapePrevious=new Map(),marks=[],lastRev=arena.groundRevision??0,ttl=0;
 const ground=(x,z)=>arena.elev?.(x,z)??0;
 function stamp({id,x,z,heading,calm,scrape=false}){
  const hand=id.startsWith('hand'),m={id,x,z,heading,age:0,life:hand?18:13,width:scrape?.28:hand?.65:.40,length:scrape?.82:hand?.92:.55,scrape};
  marks.push(m);if(marks.length>MAX)marks.shift();
  onPlant({x,z,hand,heading,calm});ttl=1;
 }
 function rebuild(){
  let n=0;
  for(const m of marks){
   const cos=Math.cos(m.heading),sin=Math.sin(m.heading),alpha=(m.scrape?.53:.68)*(1-clamp(m.age/m.life));
   const p=(u,v)=>{const lx=(u-.5)*m.width,lz=(v-.5)*m.length,x=m.x+lx*cos+lz*sin,z=m.z-lx*sin+lz*cos;
     pos.set([x,ground(x,z)+.027,z],n*3);uv.set([u,v],n*2);col.set([1,1,1,alpha],n*4);n++;};
   for(let j=0;j<CELLS;j++)for(let i=0;i<CELLS;i++){const a=i/CELLS,b=j/CELLS,c=(i+1)/CELLS,d=(j+1)/CELLS;p(a,b);p(c,b);p(a,d);p(c,b);p(c,d);p(a,d);}
  }
  geo.setDrawRange(0,n);for(const a of Object.values(geo.attributes))a.needsUpdate=true;mesh.visible=n>0;
 }
 function update(contacts,dt,{calm=false,paused=false,visible=true,scrapes=[]}={}){
  if(!visible){clear();return;}if(paused)return;
  dt=Math.max(0,Math.min(.1,dt||0));ttl-=dt;
  for(const m of marks)m.age+=dt;
  const prevCount=marks.length;marks=marks.filter(m=>m.age<m.life);if(marks.length!==prevCount)ttl=1;
  if(!contacts){previous.clear();}
  else for(const [id,c] of Object.entries(contacts)){
   if(!Number.isFinite(c.worldX)||!Number.isFinite(c.worldZ))continue;
   const old=previous.get(id);
   if(old&&!old.planted&&c.planted&&(Math.hypot(c.worldX-old.lastPlantX,c.worldZ-old.lastPlantZ)>.13)){
     stamp({id,x:c.worldX,z:c.worldZ,heading:c.heading??0,calm});
   }
   previous.set(id,{planted:!!c.planted,lastPlantX:c.planted?c.worldX:old?.lastPlantX??c.worldX,lastPlantZ:c.planted?c.worldZ:old?.lastPlantZ??c.worldZ});
  }
  // Only the shared low, active rake or charge poses provide these. A
 // committed reach leaves a broken trail, not an always-on dust emitter.
 const activeIds=new Set();
 for(const s of scrapes){
  if(!Number.isFinite(s.x)||!Number.isFinite(s.z))continue;activeIds.add(s.id);
  const old=scrapePrevious.get(s.id);
  if(!old||Math.hypot(s.x-old.x,s.z-old.z)>.65){
   const h=old?Math.atan2(s.x-old.x,s.z-old.z):s.heading;
   stamp({id:'hand-scrape:'+s.id,x:s.x,z:s.z,heading:h??0,calm,scrape:true});scrapePrevious.set(s.id,{x:s.x,z:s.z});
  }
 }
 for(const key of scrapePrevious.keys())if(!activeIds.has(key))scrapePrevious.delete(key);
 const rev=arena.groundRevision??0;if(ttl<=0||ttl===1||rev!==lastRev){lastRev=rev;ttl=.1;rebuild();}
 }
 function clear(){previous.clear();scrapePrevious.clear();marks=[];geo.setDrawRange(0,0);mesh.visible=false;ttl=0;}
 return {mesh,update,clear,inspect:()=>marks.map(m=>({...m})),dispose(){clear();group.remove(mesh);geo.dispose();tex.dispose();mat.dispose();}};
}
