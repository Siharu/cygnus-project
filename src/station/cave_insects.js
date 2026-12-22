// Sparse, grounded cave invertebrates. Noninteractive, no glow, no particle swarm.
import {CAVE_GROWTH_PATCHES} from './cave_ecosystem.js';
import {caveCanStand} from './cave_layout.js';
import {caveFloorHeight} from './cave_terrain.js';
const TAU=Math.PI*2,fract=x=>x-Math.floor(x);
const rnd=n=>fract(Math.sin(n*127.1+311.7)*43758.5453);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// A few individuals in wet pockets, rather than one on every patch.
const PREFERRED=new Set(['sill-cups','north-rosettes','north-bells','east-cups','east-rosettes','south-cups','terrace-rosettes','western-root-bells','hero-east-cups','near-south-tendrils']);
export function caveInsectSites(patches=CAVE_GROWTH_PATCHES){
 const pockets=[{id:'seep',x:-25.6,z:-12.8,r:.8},{id:'grotto',x:17.4,z:-23.6,r:.9},...patches.filter(p=>PREFERRED.has(p.id))];
 const sites=[];
 for(let i=0;i<pockets.length;i++){
  const p=pockets[i],seed=43+i*79,kind=i%3===0?'crawler':'beetle';
  for(let j=0;j<12;j++){
   const a=rnd(seed+j*13)*TAU,r=(p.r??1)*(.45+.48*rnd(seed+j*19));
   const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
   if(!caveCanStand(x,z,.2))continue;
   sites.push({id:p.id,x,z,kind,seed,size:.11+rnd(seed+11)*.055});break;
  }
 }
 return sites;
}
export function buildCaveInsects(T,parent,{ground=caveFloorHeight,patches=CAVE_GROWTH_PATCHES}={}){
 const group=new T.Group();group.name='sparse cave arthropods';parent.add(group);
 const sites=caveInsectSites(patches),bugs=sites.map(s=>({...s,hx:s.x,hz:s.z,heading:rnd(s.seed+5)*TAU,phase:rnd(s.seed)*TAU}));
 // Real low-poly silhouettes. Each matrix packs one repeated small body part.
 const m=(color,roughness)=>new T.MeshStandardMaterial({color,roughness,metalness:.025,fog:false});
 const bodyMat=m(0xffffff,.66),legMat=m(0xffffff,.85),wingMat=m(0x74706b,.72);
 const ellipsoid=new T.SphereGeometry(1,7,5),legGeo=new T.CylinderGeometry(.86,1,1,5,1),wingGeo=new T.SphereGeometry(1,5,3);
 const body=new T.InstancedMesh(ellipsoid,bodyMat,bugs.length*3+3);
 const legs=new T.InstancedMesh(legGeo,legMat,bugs.length*8);
 const wings=new T.InstancedMesh(wingGeo,wingMat,6);
 for(const mesh of [body,legs,wings]){
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;group.add(mesh);
 }
 body.name='tiny beetles and pale cave crawlers';legs.name='jointed arthropod legs and antennae';wings.name='rare winged cave gnats';
 const gnats=sites.filter((s,i)=>i===1||i===sites.length-2).map(s=>({...s,phase:rnd(s.seed+1)*TAU}));
 const dummy=new T.Object3D(),aV=new T.Vector3(),bV=new T.Vector3(),axis=new T.Vector3(0,1,0),col=new T.Color();
 let last=null;
 function matrix(mesh,idx,x,y,z,sx,sy,sz,heading=0){
  dummy.position.set(x,y,z);dummy.rotation.set(0,-heading,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();mesh.setMatrixAt(idx,dummy.matrix);
 }
 function segment(mesh,idx,a,b,r){
  aV.set(...a);bV.set(...b);dummy.position.copy(aV).add(bV).multiplyScalar(.5);
  bV.sub(aV);dummy.scale.set(r,bV.length(),r);dummy.quaternion.setFromUnitVectors(axis,bV.normalize());dummy.updateMatrix();mesh.setMatrixAt(idx,dummy.matrix);
 }
 function tint(mesh,i,c){mesh.setColorAt(i,col.setHex(c));}
 function update(t,player,quality=1,reducedMotion=false){
  t=Number.isFinite(t)?t:0;
  const dt=last===null?0:clamp(t-last,0,.10);last=t;
  group.visible=quality>0;
  if(quality<=0)return;
  if(reducedMotion) {
   // Keep a static environmental detail rather than animate at a lower frame rate.
   for(const s of bugs){s.x=s.hx;s.z=s.hz;s.heading=rnd(s.seed+5)*TAU;}
  }
  let bi=0,li=0,wi=0;
  for(const s of bugs){
   const dist=player&&Number.isFinite(player.x)&&Number.isFinite(player.z)?Math.hypot(player.x-s.x,player.z-s.z):Infinity;
   const flee=dist<1.65;
   if(!reducedMotion&&dt>0){
    // Calm intermittently feeding at a wet root; disturbed animals retreat along ground.
    const homeDist=Math.hypot(s.x-s.hx,s.z-s.hz),moving=flee||homeDist>1.45||Math.sin(t*.65+s.phase)>.12;
    const desired=flee?Math.atan2(s.z-player.z,s.x-player.x):homeDist>1.45?Math.atan2(s.hz-s.z,s.hx-s.x):s.heading+.38*Math.sin(t*.81+s.phase);
    const speed=flee?.56:.075;
    let h=s.heading+Math.atan2(Math.sin(desired-s.heading),Math.cos(desired-s.heading))*Math.min(1,dt*(flee?12:2.1));
    if(moving){
     for(const turn of [0,.65,-.65,1.25,-1.25,Math.PI]){
      const nx=s.x+Math.cos(h+turn)*speed*dt,nz=s.z+Math.sin(h+turn)*speed*dt;
      if(caveCanStand(nx,nz,.13)){s.x=nx;s.z=nz;h+=turn;break;}
     }
    }
    s.heading=h;
   }
   const crawler=s.kind==='crawler',size=s.size,h=s.heading,cs=Math.cos(h),sn=Math.sin(h),y=ground(s.x,s.z),height=size*(crawler?.20:.26);
   const point=(front,side,yy)=>[s.x+front*cs-side*sn,y+yy,s.z+front*sn+side*cs];
   const color=crawler?0x959280:0x4d3d31,head=crawler?0x6b6d60:0x2c2927;
   for(const [front,sx,sy,sz,c] of [[-.19,.46,.20,.26,color],[.14,.26,.18,.20,head],[.42,.18,.14,.15,head]]){
    const p=point(front*size,0,height);matrix(body,bi,...p,sx*size,sy*size,sz*size,h);tint(body,bi++,c);
   }
   const phase=reducedMotion?0:t*(flee?22:6.5)+s.phase;
   for(let side of [-1,1]){
    for(let j=0;j<3;j++){
     const f=(.22-j*.28)*size,offset=(j-1)*.22*size+Math.sin(phase+j*Math.PI+side)*(flee?.16:.065)*size;
     const foot=point(f+offset,side*size*.60,0);
     foot[1]=ground(foot[0],foot[2])+.006;
     segment(legs,li,point(f,side*size*.14,height*.9),foot,size*.032);tint(legs,li++,crawler?0x858175:0x43362c);
    }
    const tip=point(size*.72,side*size*.28,height*1.10);
    segment(legs,li,point(size*.41,side*size*.08,height),tip,size*.018);tint(legs,li++,head);
   }
  }
  if(quality>=2&&!reducedMotion)for(const s of gnats){
    // Solitary brief flutter near a food source; long intervals without movement.
    const v=t*.70+s.phase;if(Math.sin(v*.38)<.05)continue;
    const x=s.x+.36*Math.sin(v*1.8),z=s.z+.42*Math.cos(v*1.31),y=ground(x,z)+.28+.20*Math.sin(v*.92);
    matrix(body,bi,x,y,z,.026,.015,.012,v);tint(body,bi++,0x53504b);
    for(const side of [-1,1]){const flap=side*(.018+.009*Math.sin(t*37+s.phase));matrix(wings,wi++,x,y+.008,z+flap,.025,.004,.017,v);}
  }
  body.count=bi;legs.count=li;wings.count=wi;
  for(const mesh of [body,legs,wings]){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
 }
 update(0,null);
 return {group,sites,bugs,update,stats:{groundInsects:bugs.length,gnats:gnats.length,batches:3}};
}
