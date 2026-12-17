import { createCanopyDrips } from './canopy_drips.js';
// Local, transient litter. One draw, no physics bodies or save state.
import { moisture } from './moisture.js';

const MAX = 144;
const foliage = /tree|banyan|sapling|bush|shrub|broadleaf|banana/;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function riverAt(zone, x, z) {
  const r = zone?.habitat?.river;
  if (!r) return false;
  // Map collision knows the true bank width on bends.
  if (zone.riverDist) return zone.riverDist(x,z)<=0;
  const local = x - r.ox;
  return Math.abs(z - (r.oz || 0) - r.zc(local)) < r.hw(local);
}

// Only near-ground leaves catch on a trunk, rock or building footprint.
function catchEdge(p, ctx) {
  for (const b of ctx.sol || []) {
    const x = p.x-b.x, z = p.z-b.z;
    if (Math.abs(x)>b.rx+.05 || Math.abs(z)>b.rz+.05) continue;
    if (b.rx-Math.abs(x)<b.rz-Math.abs(z)) p.x=b.x+Math.sign(x||1)*(b.rx+.06);
    else p.z=b.z+Math.sign(z||1)*(b.rz+.06);
    return true;
  }
  for (const b of ctx.circ || []) {
    const x=p.x-b.x, z=p.z-b.z;
    if (x*x+z*z>(b.r+.05)**2) continue;
    const d=Math.hypot(x,z);
    const k=(b.r+.06)/(d||1);
    p.x=b.x+(d?x:1)*k;
    p.z=b.z+z*k;
    return true;
  }
  return false;
}

export function moveLeaf(p, dt, t, ctx, speed, walking) {
  const {zone, P, env:{wind,wx}}=ctx;
  const wet=p.wet ?? wx.wet;
  const wave=Math.sin(t*3.7+p.phase);
  p.life-=dt;
  if (p.state==='float') {
    const r=zone.habitat.river, x=p.x-r.ox;
    const dx=dt*(.65+.45*wx.rain);
    p.z+=r.zc(x+dx)-r.zc(x)+dt*.08*wave;
    p.x+=dx;
    p.y=.065+.009*wave;
    if (!riverAt(zone,p.x,p.z)) {
      p.state='caught';
      p.y=(zone.elev?.(p.x,p.z)||0)+.035;
    }
    return;
  }
  if (p.state!=='air') {
    const near=walking && (P.x-p.x)**2+(P.z-p.z)**2<.54;
    if (wet>.48 || (!near && (p.state==='caught'||speed<2.6 || wave<.94))) return;
    p.state='air';
    p.vy=near?1.65:1.05;
    p.vx=near?(p.x-P.x)*3:wind.dirx*speed;
    p.vz=near?(p.z-P.z)*3:wind.dirz*speed;
  }
  const flutter=Math.cos(t*2.8+p.phase);
  const drag=1-Math.exp(-2.6*dt);
  p.vx+=(wind.dirx*speed-wind.dirz*flutter*.68-p.vx)*drag;
  p.vz+=(wind.dirz*speed+wind.dirx*flutter*.68-p.vz)*drag;
  p.vy=Math.max(-.86-.48*wet+.34*wave,p.vy-5*dt);
  p.x+=dt*p.vx; p.z+=dt*p.vz; p.y+=dt*p.vy;
  const ground=zone?.elev?.(p.x,p.z) || 0;
  if (p.vy>0 || p.y>ground+.08) return;
  if (riverAt(zone,p.x,p.z) && ground<.04) {
    p.state='float'; p.y=.065;
  } else {
    p.state=catchEdge(p,ctx)?'caught':'rest';
    p.y=(zone?.elev?.(p.x,p.z)||0)+.035;
  }
}

// Field and road pack many upright plants into one wind-driven mesh.
// Read their four-vertex cards once on entry, never scan geometry per frame.
function sources(sc,ctx) {
  const list=[];
  for (const s of ctx.zone?.shadowCasters || ctx.spr || []) {
    const u=s.userData;
    if (!u || !foliage.test(u.key) || u.hide || !s.position || !s.scale) continue;
    list.push({x:s.position.x,z:s.position.z,y:s.position.y,w:s.scale.x,h:u.h,
      loss:s.material?.userData?.leafLoss, stock:1});
  }
  if (!ctx.persp || ctx.zone?.shadowCasters?.length) return list;
  sc.traverseVisible(m=>{
    const u=m.material?.uniforms, a=m.geometry?.attributes?.position;
    if (!a || !u?.uGustPhase || !(u.sway?.value>0) || !m.geometry.attributes.shade) return;
    m.updateWorldMatrix(true,false);
    const e=m.matrixWorld.elements;
    for(let i=0;i+3<a.count;i+=4){
      const h=a.getY(i+2)-a.getY(i);
      if(h<1.6) continue;
      list.push({x:e[12]+(a.getX(i)+a.getX(i+1))*.5,y:e[13]+a.getY(i),
        z:e[14]+a.getZ(i),w:a.getX(i+1)-a.getX(i),h,stock:1});
    }
  });
  return list;
}

export function createLeafLitter(T,sc,gustAt,shelterAt,weather) {
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -.5,0,0, -.16,.12,.25, .5,0,0, .08,.08,-.27, 0,.17,0],3));
  geo.setIndex([0,1,4,1,2,4,2,3,4,3,0,4]);
  geo.computeVertexNormals();
  const mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide}),MAX);
  mesh.count=0; mesh.name='Windborne leaves';
  mesh.frustumCulled=false; mesh.visible=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sc.add(mesh);
  weather?.fxMeshes?.push(mesh);
  const drip=createCanopyDrips(T,sc,weather);
  const site={};
  const pose=new T.Object3D(), color=new T.Color();
  const pool=Array.from({length:MAX},()=>({life:0}));
  let all=[],near=[],map,refresh=0,credit=0,lastX,lastZ;
  // Independent sequence so weather never consumes gameplay randomness.
  let seed=391;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  return function update(dt,t,ctx,budget,biome,ox,oz,phase,speed) {
    const {P,env}=ctx;
    mesh.visible=false;
    if(map===undefined && (!budget.visible || !P)) return 0;
    if(map!==ctx.map || !budget.visible || !P){
      drip(0,ctx,near,0,0);
      for(const s of all) if(s.loss) s.loss.value=0;
      for(const p of pool) p.life=0;
      all=[]; near=[]; map=undefined; credit=refresh=0;
      if(!budget.visible || !P) return 0;
      map=ctx.map; all=sources(sc,ctx); lastX=P.x; lastZ=P.z;
    }
    const step=(P.x-lastX)**2+(P.z-lastZ)**2;
    lastX=P.x; lastZ=P.z;
    const cap=Math.min(MAX,Math.ceil(budget.activeCount*.27));
    const storm=env.wx.storm;
    refresh=step>64?0:refresh-dt;
    const sampleGround=refresh<=0;
    if(sampleGround){
      refresh=.6;
      const y=ctx.zone?.elev?.(P.x,P.z)||0;
      const radius=ctx.persp?32:18;
      near=all.filter(s=>(s.x-P.x)**2+(s.z-P.z)**2<radius**2 && Math.abs(s.y-y)<14);
      for(const s of near) s.shelter=shelterAt(s.x,s.z,biome);
    }
    const runoff=drip(dt,ctx,near,moisture.state(map)?.canopyWater||0,Math.min(24,Math.floor(budget.activeCount*.18)));
    if(!near.length && !mesh.count) return runoff;
    credit=Math.min(4,credit+dt*(.42+storm*15+speed*.45)*budget.tierScale);
    // When saturated, fade older loose litter ahead of the next gust.
    // Protect airborne and floating leaves. Prefer loose litter over catches.
    let n=0, retiring=0, oldest=null;
    const pressure=mesh.count>=cap*.85 && near.length>0;
    const film=sampleGround && moisture.state(map);

    for(const p of pool){
      if(n>=cap || (p.life>0 && (p.x-P.x)**2+(p.z-P.z)**2>42**2)) p.life=0;
      if(p.life<=0){
        if(credit<1 || !near.length || n>=cap) continue;
        credit--;
        const s=near[Math.floor(rnd()*near.length)];
        const gust=gustAt(s.x-ox,s.z-oz,env.wind,phase);
        if(rnd()>s.stock*(1-s.shelter)*(.28+gust*1.45)) continue;
        const side=(rnd()-.5)*s.w*.54;
        // Windward crowns release on the same moving front that bows them.
        const bow=gust*storm*.045*s.h;
        const right=ctx.persp?1:Math.SQRT1_2;
        p.x=s.x+right*side+env.wind.dirx*bow; p.z=s.z-(ctx.persp?0:right*side)+env.wind.dirz*bow;
        p.y=s.y+s.h*(.54+.29*rnd());
        p.vx=env.wind.dirx*speed; p.vz=env.wind.dirz*speed;
        p.vy=gust*.8; p.state='air'; p.phase=rnd()*6.28;
        p.size=.095+.12*rnd(); p.born=t; p.life=24+rnd()*22;
        p.tint=[0x899345,0xab9849,0x57753d,0x936537][Math.floor(rnd()*4)];
        s.stock=Math.max(.25,s.stock-storm*gust*.16);
        if(s.loss) s.loss.value=1-s.stock;
      }
      const settled=p.state==='rest' || p.state==='caught';
      if (!settled) p.wet=undefined;
      else if (film) p.wet=moisture.sample(map,env,p.x,p.z,site).wetness;
      moveLeaf(p,dt,t,ctx,speed*.81,step>.000001 && step<1);
      if (pressure) {
        if (p.life<=1) retiring++;
        else if (p.state==='rest' || p.state==='caught') {
          if (!oldest || (p.state==='rest' && oldest.state==='caught') ||
              (p.state===oldest.state && p.born<oldest.born)) oldest=p;
        }
      }
      const air=p.state==='air';
      pose.position.set(p.x,p.y,p.z);
      pose.rotation.set(air?Math.sin(t*4+p.phase):0,p.phase+(air?t*2:0),air?.75*Math.sin(t*6+p.phase):0);
      pose.scale.setScalar(p.size*clamp(p.life,0,1));
      pose.updateMatrix();
      mesh.setMatrixAt(n,pose.matrix);
      mesh.setColorAt(n++,color.setHex(p.tint).multiplyScalar(1-.36*(p.wet ?? env.wx.wet)));
    }
    if (oldest && retiring<Math.ceil(cap*.05)) oldest.life=1;
    mesh.count=n;
    if(n){
      mesh.visible=true; mesh.instanceMatrix.needsUpdate=true; mesh.instanceColor.needsUpdate=true;
    }
    return n+runoff;
  };
}
