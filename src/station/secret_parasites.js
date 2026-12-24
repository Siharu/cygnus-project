// Pond-born fragments of the Unsainted. A discrete, bounded encounter subsystem;
// no global enemy registry, spawn timers or map side effects.
export const SECRET_PARASITE_CFG=Object.freeze({cap:5,spawnInterval:.46,hp:5,posture:5,stagger:2.4,strikeGap:.16,radius:.29,biteReach:.91,biteArc:1.0,tell:.52,lunge:.17,recover:.96,damage:9,life:65,speed:2.3});
export const SECRET_PARASITE_ATTACKS=Object.freeze([
 Object.freeze({name:'bite-snap',kind:'bite',tell:.48,active:.20,recover:.80,start:1.16,speed:2.3,reach:.95,halfAngle:.74,damage:9,contactFrom:.035,contactTo:.18}),
 Object.freeze({name:'pounce',kind:'bite',tell:.65,active:.35,recover:1.03,start:1.95,speed:4.0,reach:.85,halfAngle:.62,damage:12,contactFrom:.15,contactTo:.32}),
 Object.freeze({name:'hook-swipe',kind:'swipe',tell:.56,active:.25,recover:.89,start:1.22,speed:.55,reach:1.16,halfAngle:1.08,damage:8,contactFrom:.055,contactTo:.19}),
 Object.freeze({name:'feint-bite',kind:'bite',tell:.93,active:.22,recover:.95,start:1.24,speed:2.35,reach:.95,halfAngle:.65,damage:10,contactFrom:.055,contactTo:.19})
]);
const C=SECRET_PARASITE_CFG,TAU=2*Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const turn=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a));
const point=(a,h,d)=>({x:a.x+Math.sin(h)*d,z:a.z+Math.cos(h)*d});
function inside(arena,p,r=C.radius){const center=arena?.center;if(center&&length(center,p)>(arena.radius??17)-r)return false;const q={...p};arena?.col?.(q,r);return length(q,p)<.06;}
function allowed(arena,from,to){return inside(arena,to)&&(!arena?.canBossMove||arena.canBossMove(from,to,C.radius));}
export function createSecretParasiteLogic({arena,onPlayerHit=()=>false}={}){
 let members=[],pending=[],clock=0,nextId=1,nextAttack=0,visible=true,finishUntil=0;
 function release(count,origin){
  if(!visible||members.length||pending.length||!origin||![origin.x,origin.z].every(Number.isFinite))return 0;
  count=clamp(Math.floor(Number(count)||0),0,C.cap);
  for(let i=0;i<count;i++)pending.push({at:clock+i*C.spawnInterval,id:nextId++,origin:{x:origin.x,z:origin.z}});
  return count;
 }
 function clear(){members=[];pending=[];nextAttack=clock;finishUntil=clock;}
 function setVisible(v){visible=!!v;if(!visible)clear();}
 function spawn(entry){
  const base=entry.origin,angle=entry.id*2.39996323;
  let pos=null;
  // Nearby egress points belong to the boss, not the player. Prefer the dry
  // inward edge when the release point is in shallow water.
  for(let i=0;i<12;i++){
   const p=point(base,angle+i*TAU/12,.72+(i%3)*.25);
   if(inside(arena,p)&&members.every(m=>length(m,p)>.58)){pos=p;break;}
  }
  if(!pos){const p={...base};arena?.col?.(p,C.radius);if(inside(arena,p)&&length(p,base)<2.2)pos=p;}
  if(!pos)return;
  members.push({...pos,id:entry.id,variant:(entry.id-1)%3,hp:C.hp,posture:0,seq:entry.id-1,attack:null,nextStrike:0,recoil:0,age:0,mode:'emerge',t:0,h:angle,moving:false,origin:base});
 }
 function move(m,dest,P,boss){
  if(!allowed(arena,m,dest))return false;
  if(members.some(o=>o!==m&&length(dest,o)<.54&&length(dest,o)<length(m,o)))return false;
  if(boss&&Number.isFinite(boss.x)&&Number.isFinite(boss.z)){
   const clearance=(boss.radius??.75)+C.radius;
   if(length(dest,boss)<clearance&&length(dest,boss)<length(m,boss))return false;
  }
  if(length(dest,P)<C.radius+.29&&length(dest,P)<length(m,P))return false;
  m.x=dest.x;m.z=dest.z;return true;
 }
 function step(dt,{P,evading=false,boss,paused=false}={}){
  if(!visible||paused||!P||![P.x,P.z].every(Number.isFinite)||!Number.isFinite(dt)||dt<=0)return;
  // Fixed small steps prevent missed contact and wall tunnelling after a stall.
  dt=Math.min(dt,.15);
  for(let remain=dt;remain>1e-6;){const d=Math.min(remain,1/60);remain-=d;clock+=d;
   while(pending[0]?.at<=clock)spawn(pending.shift());
   for(const m of members){
    m.age+=d;m.t+=d;m.recoil=Math.max(0,m.recoil-d);m.moving=false;const dist=length(m,P);
    if(m.mode==='emerge'){if(m.t>=.64){m.mode='chase';m.t=0;}continue;}
    if(m.mode==='stagger'){
     if(m.t>=C.stagger){m.mode='chase';m.t=0;m.posture=0;m.hp=C.hp;}
     continue;
    }
    if(m.mode==='hurt'){if(m.t>=.15){m.mode='chase';m.t=0;}continue;}
    if(m.mode==='recover'){if(m.t>=(m.attack?.recover??C.recover)){m.mode='chase';m.attack=null;m.t=0;}continue;}
    if(m.mode==='tell'){
     if(m.t>=m.attack.tell){m.mode='lunge';m.t=0;m.hit=false;}
     continue;
    }
    if(m.mode==='lunge'){
     const a=m.attack;
     // One fixed heading chosen at initial tell. Feint is a held false
     // motion, never a second aim lock; pounce traverses a physical route.
     m.moving=move(m,point(m,m.h,d*a.speed),P,boss);
     const delta=Math.atan2(Math.sin(heading(m,P)-m.h),Math.cos(heading(m,P)-m.h));
     // Hook crosses a fixed lateral arc over its active beat. The edge is
     // not an instant invisible 360-degree damage sphere.
     const swipeAngle=(m.id%2?1:-1)*(-.9+1.8*clamp((m.t-a.contactFrom)/(a.contactTo-a.contactFrom),0,1));
     const onArc=a.kind==='swipe'?Math.abs(delta-swipeAngle)<.45&&Math.abs(delta)<a.halfAngle:Math.abs(delta)<a.halfAngle;
     if(!m.hit&&m.t>=a.contactFrom&&m.t<=a.contactTo&&length(m,P)<=a.reach&&onArc){
      m.hit=true;
      const dodge=typeof evading==='function'?evading(0):evading;
      if(!dodge&&clock>=finishUntil){
       finishUntil=clock+.85;
       const hitPoint=point(m,m.h,Math.min(a.reach,dist));
       const ko=onPlayerHit(a.damage,{type:'parasite-hurt',id:m.id,kind:a.kind,attack:a.name,point:hitPoint});
       if(ko===true){clear();return;}
      }
     }
     if(m.t>=a.active){m.mode='recover';m.t=0;}
     continue;
    }
    const attack=SECRET_PARASITE_ATTACKS[m.seq%SECRET_PARASITE_ATTACKS.length];
    if(dist<=attack.start&&dist>=.42&&clock>=nextAttack){
     m.mode='tell';m.t=0;m.h=heading(m,P);m.attack=attack;m.seq++;
     // Global swarm scheduler prevents stacked unblockable commitments, even
     // if the current attacker is interrupted or killed during its tell.
     nextAttack=clock+attack.tell+attack.active+.28;continue;
    }
    const toward=heading(m,P),desired=dist>.86?toward:dist<.65?toward+Math.PI:toward+(m.id%2?1:-1)*Math.PI/2;
    m.h=turn(m.h,desired);
    for(const a of [0,.62,-.62,1.18,-1.18]){
     const h=desired+a;if(move(m,point(m,h,d*(dist>.86?C.speed+(m.variant*.12):.9)),P,boss)){m.h=turn(m.h,h);m.moving=true;break;}
    }
   }
   members=members.filter(m=>m.age<C.life&&m.hp>0);
  }
 }
 function swing({P,tier,spec,hasCrowbar}={}){
  if(!visible||!P)return null;
  const h=typeof P.hx==='number'&&typeof P.hz==='number'&&Math.hypot(P.hx,P.hz)>.01?Math.atan2(P.hx,P.hz):null;
  const reach=hasCrowbar?(spec?.reachCrowbar??3):(spec?.reachBare??2.15);
  const target=members.filter(m=>m.mode!=='emerge'&&length(m,P)<=reach+C.radius&&
   (h===null||Math.abs(Math.atan2(Math.sin(heading(P,m)-h),Math.cos(heading(P,m)-h)))<1.0))
   .sort((a,b)=>length(a,P)-length(b,P))[0];
  if(!target)return null;
  if(clock<target.nextStrike)return null;
  target.nextStrike=clock+C.strikeGap;
  const dead=target.mode==='stagger';
  let staggered=false;
  if(dead){target.hp=0;}
  else{
   target.posture=Math.min(C.posture,target.posture+(tier==='heavy'?2:1));
   target.hp=Math.max(1,C.hp-target.posture);
   target.recoil=.18;
   if(target.posture>=C.posture){
    target.mode='stagger';target.t=0;target.attack=null;staggered=true;
   }else if(target.mode==='chase'||target.mode==='recover'||target.mode==='hurt'){
    target.mode='hurt';target.t=0;
   }
  }
  const event={type:'parasite-strike',id:target.id,dead,posture:target.posture,staggered};
  const p={x:target.x,y:(arena?.elev?.(target.x,target.z)??0)+.32,z:target.z};
  members=members.filter(m=>m.hp>0);
  return {hit:true,blocked:false,point:p,shake:dead?.18:staggered?.14:(spec?.shake??.10),hitStop:dead?.07:staggered?.06:(spec?.hitStop??.04),event};
 }
 return {release,update:step,onPlayerSwing:swing,setVisible,clear,dispose:clear,
  get state(){return {alive:members.length,pending:pending.length,members:members.map(m=>({...m,attack:m.attack?{...m.attack}:null,origin:{...m.origin}})),active:!!(members.length||pending.length),clock};}};
}

// Deliberate UV groups like the native boss painting; no image generation,
// transparent billboards or screen pixelation. The parasite has one ruptured
// shell, folded face and two pairs of hooked forelimbs with a dragging spine.
function pigment(T,colors,seed){
 const n=64,data=new Uint8Array(n*n*4);
 const hash=(x,z)=>((Math.imul(x+53,73856093)^Math.imul(z+71,19349663)^Math.imul(seed,83492791))>>>0)%65521/65521;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const wx=x+2.6*Math.sin(y*.16),wy=y+2*Math.sin(x*.24);
  const ridge=Math.sin(x*.48+Math.sin(y*.31)*.72);
  const cluster=hash(Math.floor(wx/4),Math.floor(wy/5));
  const granular=hash(Math.floor(wx/2),Math.floor(wy/2));
  const index=clamp(Math.floor(1.0+cluster*1.65+granular*.8+ridge*.53+(hash(x,y)-.5)*.45),0,colors.length-1),c=colors[index];
  let r=(c>>16)&255,g=(c>>8)&255,b=c&255;
  // Bruising follows sparse warped UV folds. Flesh darkens toward torn ends;
  // stronger oxblood colour lives only in the separate exposed sinew material.
  const fleshSeed=seed>=10&&seed<20,rawSeed=seed>=31&&seed<40;
  const branch=Math.abs(Math.sin(wx*.34+Math.sin(wy*.18)*1.1));
  const bruise=(branch<.18&&granular>.36?.20:0)+(fleshSeed&&y>n*.82&&cluster>.58?.10:0);
  if(fleshSeed||rawSeed){const amount=rawSeed?bruise*.8:bruise;r=Math.round(r*(1-amount)+101*amount);g=Math.round(g*(1-amount)+39*amount);b=Math.round(b*(1-amount)+46*amount);}
  data.set([r,g,b,255],4*(x+y*n));
 }
 const tx=new T.DataTexture(data,n,n,T.RGBAFormat);tx.colorSpace=T.NoColorSpace;tx.magFilter=T.NearestFilter;
 tx.minFilter=T.NearestMipmapNearestFilter;tx.generateMipmaps=true;tx.needsUpdate=true;return tx;
}
export function createParasiteVisual(T,variant=0){
 const group=new T.Group(),body=new T.Group();group.add(body);
 const resources=new Set();
 const mat=(colors,seed)=>{const map=pigment(T,colors,seed),m=new T.MeshStandardMaterial({map,roughness:1,metalness:0,flatShading:false});resources.add(map);resources.add(m);return m;};
 const flesh=mat([0x43363a,0x6b5654,0x907b6e,0xb5a18a,0xc7b393],10+variant);
 const dark=mat([0x15181c,0x25272b,0x3e3a3e,0x56474a],20+variant);
 const raw=mat([0x24131a,0x49303b,0x6d4248,0x885a53],31+variant);
 const bone=mat([0x2d2c2c,0x5c544a,0x887964,0xa09076],43+variant);
 const mesh=(parent,g,m)=>{resources.add(g);const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
 // Swept sculpted profiles, not primitives bolted together. Cubic curved
 // centreline + interpolated anisotropic cross-section; smooth normals remain
 // continuous through the swollen elbow and narrowing distal tendon.
 function sculpt(parent,points,material,{sides=10,segments=18,phase=0,lobes=.10}={}){
   segments=Math.max(4,Math.round(segments*.76));sides=Math.min(12,sides);
   const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p.slice(0,3))),false,'centripetal');
   const frames=curve.computeFrenetFrames(segments,false),positions=[],uv=[],indices=[];
   for(let i=0;i<=segments;i++){
     const u=i/segments,pos=curve.getPointAt(u),f=u*(points.length-1),k=Math.min(points.length-2,Math.floor(f)),t=f-k;
     const sm=t*t*(3-2*t),rx=points[k][3]+(points[k+1][3]-points[k][3])*sm;
     const ry=points[k][4]+(points[k+1][4]-points[k][4])*sm;
     for(let j=0;j<=sides;j++){
       const v=j/sides,a=v*Math.PI*2;
       const irregular=1+lobes*(Math.sin(a*3+u*9+phase)*.65+Math.sin(a*2-u*11+phase)*.35);
       const x=rx*Math.cos(a)*irregular,y=ry*Math.sin(a)*irregular;
       const n=frames.normals[i],q=frames.binormals[i];
       positions.push(pos.x+x*n.x+y*q.x,pos.y+x*n.y+y*q.y,pos.z+x*n.z+y*q.z);uv.push(v,u);
       if(i<segments&&j<sides){const t=i*(sides+1)+j,b=t+sides+1;indices.push(t,t+1,b,b,t+1,b+1);}
     }
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
   // Match UV seam normals, avoiding a visible material ridge on a cord.
   const attr=geo.attributes.normal;
   for(let i=0;i<=segments;i++){const a=i*(sides+1),b=a+sides,n=new T.Vector3().fromBufferAttribute(attr,a).add(new T.Vector3().fromBufferAttribute(attr,b)).normalize();attr.setXYZ(a,n.x,n.y,n.z);attr.setXYZ(b,n.x,n.y,n.z);}
   return mesh(parent,geo,material);
 }
 const ph=variant*2.2;
 sculpt(body,[[0,.27,-.59,.018,.015],[-.035,.31,-.42,.19,.16],[.035,.39,-.20,.255+variant*.013,.215],[-.016,.40,.02,.26,.20],[.014,.325,.28,.19,.17],[0,.26,.42,.08,.10]],raw,{sides:14,segments:22,phase:ph,lobes:.16});
 // Asymmetric torn mantle following torso curvature. It grows IN the body,
 // with ragged leaf-like edges; not a row of identical separate plates.
 for(const side of [-1,1]){
   sculpt(body,[[side*.025,.36,-.53,.007,.009],[side*.13,.445,-.38,.096,.075],[side*.18,.53,-.19,.116,.086],[side*.135,.53,.01,.110,.09],[side*.135,.43,.22,.080,.068],[side*.04,.32,.35,.013,.02]],flesh,{sides:11,segments:16,phase:ph+side,lobes:.19});
   for(let i=0;i<4;i++){
     const z=.18-i*.16,rr=.026+(i%2)*.006;
     sculpt(body,[[side*.065,.50-i*.014,z+.035,.008,.008],[side*.16,.51-i*.015,z,rr,rr*.8],[side*.225,.44-i*.012,z-.025,rr*.77,rr],[side*.236,.34-i*.008,z-.06,.013,.014]],bone,{sides:7,segments:8,phase:i+side,lobes:.13});
   }
 }
 const face=new T.Group();face.position.set(0,.25,.39);body.add(face);
 sculpt(face,[[-.015,.19,-.10,.031,.026],[.025,.12,.022,.137,.14],[-.02,.04,.085,.157,.156],[-.033,-.075,.125,.122,.097],[-.032,-.14,.18,.031,.028]],flesh,{sides:12,segments:15,phase:ph+.8,lobes:.17});
 // Folded, misshapen mouth: narrow vertical opening bordered by sinew.
 sculpt(face,[[.012,.15,.12,.005,.008],[-.025,.072,.217,.046,.037],[-.013,-.027,.23,.046,.035],[-.035,-.13,.193,.008,.006]],dark,{sides:8,segments:12,phase:2,lobes:.22});
 for(const side of [-1,1]){
   sculpt(face,[[side*.095,.11,.092,.035,.027],[side*.068,.045,.208,.028,.021],[side*.067,-.045,.237,.025,.020],[side*.035,-.12,.205,.009,.011]],raw,{sides:7,segments:10,phase:side+ph});
 }
 for(let i=0;i<3;i++){
   const side=i%2?1:-1,y=.055-i*.045;
   sculpt(face,[[side*.052,y,.221,.02,.015],[side*.013,y-.012,.247,.012,.009],[side*.001,y-.016,.247,.003,.003]],bone,{sides:6,segments:5,phase:i});
 }
 // Uneven curled terminal vertebra rather than stacked tail spheres.
 const tail=new T.Group();tail.position.set(0,.23,-.46);body.add(tail);
 sculpt(tail,[[0,.018,.045,.108,.08],[.015,-.013,-.09,.09,.071],[-.035,-.045,-.23,.068,.055],[.02,-.085,-.37-variant*.07,.042,.028],[-.02,-.125,-.48-variant*.10,.003,.004]],dark,{sides:9,segments:17,phase:ph,lobes:.23});
 const legs=[];
 for(const side of [-1,1])for(let i=0;i<2;i++){
   const z=.23-i*.43,hip=[side*.17,.33,z],g=new T.Group();g.position.set(...hip);body.add(g);
   // Single continuous skin wrapping swollen humerus, elbow and tapering
   // forearm. The elbow is embedded, not a mechanical ball-joint; a bent
   // muscular profile separates supporting limbs from thin hooked digits.
   sculpt(g,[[side*-.06,-.03,-.02,.09,.088],[side*.11,.05,-.035,.113,.085],[side*(.25+i*.04),.155,-.08,.088,.078],[side*(.30+i*.04),.14,-.055,.071,.064],[side*(.36+i*.04),-.04,.005,.064,.051],[side*(.43+i*.04),-.27,.12,.037,.029],[side*(.37+i*.04),-.31,.26,.005,.007]],dark,{sides:10,segments:24,phase:ph+side*i,lobes:.12});
   sculpt(g,[[0,.016,-.018,.032,.032],[side*.12,.097,-.055,.052,.034],[side*(.245+i*.04),.165,-.087,.041,.036],[side*(.31+i*.04),.11,-.06,.025,.020],[side*(.36+i*.04),-.04,.006,.005,.006]],raw,{sides:8,segments:12,phase:ph+i,lobes:.17});
   // High-contrast pale embedded keratin strip gives readable limbs with no
   // regular series of rivets or discs.
   sculpt(g,[[side*(.30+i*.04),.12,-.045,.016,.012],[side*(.36+i*.04),-.04,.026,.029,.018],[side*(.414+i*.04),-.21,.105,.023,.017],[side*(.43+i*.04),-.27,.12,.011,.010]],bone,{sides:7,segments:11,phase:side+ph});
   sculpt(g,[[side*(.43+i*.04),-.27,.125,.035,.024],[side*(.44+i*.04),-.30,.18,.027,.018],[side*(.37+i*.04),-.31,.26,.004,.005]],dark,{sides:7,segments:9,phase:i});
   legs.push({g,side,i});
 }
 if(variant===1){
   // Torn axial mantle has three curved, uneven blind bone crests.
   for(let i=0;i<3;i++)sculpt(body,[[.02*(i%2),.53,-.03-i*.16,.05,.045],[.015,.64-i*.022,-.08-i*.16,.048,.034],[.02*(i%2?1:-1),.735-i*.052,-.16-i*.18,.025,.017],[.035*(i%2?1:-1),.78-i*.065,-.21-i*.20,.002,.003]],bone,{sides:7,segments:9,phase:i,lobes:.12});
 }
 if(variant===2){
   // Asymmetric cyst runs along one flank with a partially open seam.
   sculpt(body,[[.17,.355,-.48,.028,.035],[.245,.385,-.34,.09,.12],[.265,.44,-.20,.14,.127],[.19,.43,-.04,.07,.076],[.13,.37,.14,.016,.018]],flesh,{sides:11,segments:15,phase:ph,lobes:.16});
   sculpt(body,[[.243,.51,-.26,.014,.013],[.29,.44,-.24,.036,.017],[.305,.37,-.21,.018,.016],[.255,.32,-.18,.003,.004]],raw,{sides:7,segments:9,phase:2});
 }
 // Consolidate static pieces of each animated joint in its local frame. All
 // meshes with identical material share one BufferGeometry; no baked-in pose
 // or cross-joint merge, and the renderer's directional shadows still work.
 function join(parent){
  const mats=new Map();
  for(const child of [...parent.children])if(child.isMesh){
   const list=mats.get(child.material)||[];list.push(child);mats.set(child.material,list);
  }
  for(const [material,list] of mats){
   if(list.length<2)continue;
   const positions=[],normals=[],uvs=[];
   for(const item of list){
    item.updateMatrix();
    const g=item.geometry.index?item.geometry.toNonIndexed():item.geometry.clone();
    g.applyMatrix4(item.matrix);
    for(const x of g.attributes.position.array)positions.push(x);
    for(const x of g.attributes.normal.array)normals.push(x);
    for(const x of g.attributes.uv.array)uvs.push(x);
    g.dispose();item.geometry.dispose();resources.delete(item.geometry);parent.remove(item);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeBoundingSphere();
   mesh(parent,g,material);
  }
 }
 for(const p of [body,face,tail,...legs.map(v=>v.g)])join(p);
 // Cache compact local-space support cells from the actual painted meshes.
 // A transformed AABB corner is a conservative floor bound; unlike one
 // guessed claw tip, every jaw, tail and keratin vertex is accounted for.
 // The cells are CPU-only, built once per pooled rig, and add no geometry.
 function floorSupport(parent){
  const buckets=new Map(),q=new T.Vector3(),step=.075;
  for(const o of parent.children)if(o.isMesh){
   o.updateMatrix();const a=o.geometry.attributes.position;
   for(let k=0;k<a.count;k++){
    q.fromBufferAttribute(a,k).applyMatrix4(o.matrix);
    const id=[Math.floor(q.x/step),Math.floor(q.y/step),Math.floor(q.z/step)].join(':');
    let b=buckets.get(id);
    if(!b){b=[q.x,q.y,q.z,q.x,q.y,q.z];buckets.set(id,b);}
    else {b[0]=Math.min(b[0],q.x);b[1]=Math.min(b[1],q.y);b[2]=Math.min(b[2],q.z);b[3]=Math.max(b[3],q.x);b[4]=Math.max(b[4],q.y);b[5]=Math.max(b[5],q.z);}
   }
  }
  return new Float32Array([...buckets.values()].flat());
 }
 const trunkSupport=floorSupport(body),faceSupport=floorSupport(face),tailSupport=floorSupport(tail);
 for(const l of legs)l.support=floorSupport(l.g);
 const GROUND_CLEARANCE=.006;
 function lowest(cells,nx,ny,nz){
  let y=Infinity;
  for(let i=0;i<cells.length;i+=6)y=Math.min(y,nx*cells[i+(nx<0?3:0)]+ny*cells[i+(ny<0?4:1)]+nz*cells[i+(nz<0?5:2)]);
  return y;
 }
 let bx=0,by=1,bz=0;
 function bodyFloor(){
  body.updateMatrix();const e=body.matrix.elements;bx=e[1];by=e[5];bz=e[9];
  return body.position.y+lowest(trunkSupport,bx,by,bz);
 }
 function partFloor(part,cells){
  part.updateMatrix();const e=part.matrix.elements;
  const nx=bx*e[0]+by*e[1]+bz*e[2],ny=bx*e[4]+by*e[5]+bz*e[6],nz=bx*e[8]+by*e[9]+bz*e[10];
  return body.position.y+bx*part.position.x+by*part.position.y+bz*part.position.z+lowest(cells,nx,ny,nz);
 }
 // Rotate around the existing organic joint; never move its attachment out
 // of the body. A bounded secant solve normally takes two or three contact
 // evaluations, rather than scanning mesh vertices or many joint angles.
 // For planted limbs, negative correction lowers the distal end, positive
 // raises it. Keep the closest contact on the safe side of the floor.
 function angleFloor(part,cells,axis,base,sign,d){part.rotation[axis]=base+sign*d;return partFloor(part,cells);}
 function settleJoint(part,cells,axis,sign,floor,limit=.82,lower=true){
  const base=part.rotation[axis],start=partFloor(part,cells);
  if(start>=floor&&(!lower||start-floor<.012))return start;
  let prevD=0,prevY=start,d=clamp((floor+.004-start)/.38,-limit,limit);
  let bestD=0,bestY=start,safeD=0,safeY=start>=floor?start:Infinity;
  for(let i=0;i<3;i++){
   const y=angleFloor(part,cells,axis,base,sign,d);
   if(y>bestY){bestD=d;bestY=y;}
   if(y>=floor&&y<safeY){safeD=d;safeY=y;}
   if(y>=floor&&(!lower||y-floor<.014))return y;
   const slope=Math.abs(d-prevD)>.001?(y-prevY)/(d-prevD):.38;
   let next=slope>.035?clamp(d+(floor+.004-y)/slope,-limit,limit):d*.5;
   if(Math.abs(next-d)<.002)break;
   prevD=d;prevY=y;d=next;
  }
  // More than one surface may become lowest as a curled tail turns. If
  // there is no safe contact, preserve the best anatomical angle found.
  const choose=Number.isFinite(safeY)?safeD:bestD;
  return angleFloor(part,cells,axis,base,sign,choose);
 }
 // Local contact AO lives just above ground, never replaces directional casting.
 const s=32,pixels=new Uint8Array(s*s*4);for(let j=0;j<s;j++)for(let i=0;i<s;i++){const nx=(i-s/2)/(s/2),ny=(j-s/2)/(s/2);pixels.set([4,3,5,Math.round(100*Math.pow(Math.max(0,1-nx*nx-ny*ny),2))],4*(i+j*s));}
 const shTex=new T.DataTexture(pixels,s,s,T.RGBAFormat);shTex.needsUpdate=true;shTex.magFilter=T.LinearFilter;resources.add(shTex);
 const shMat=new T.MeshBasicMaterial({map:shTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});resources.add(shMat);
 const sh=mesh(group,new T.PlaneGeometry(1.5,1.8),shMat);sh.rotation.x=-Math.PI/2;sh.position.y=.016;sh.castShadow=false;sh.receiveShadow=false;
 function pose(m){
  group.rotation.y=m.h;
  const emerge=m.mode==='emerge'?clamp(m.t/.64,0,1):1,a=m.attack??SECRET_PARASITE_ATTACKS[0];
  const u=m.mode==='tell'?clamp(m.t/a.tell,0,1):0,v=m.mode==='lunge'?clamp(m.t/a.active,0,1):0;
  const active=m.mode==='lunge',stagger=m.mode==='stagger',sideAttack=m.id%2?1:-1;
  const pounce=a.name==='pounce',hook=a.name==='hook-swipe',feint=a.name==='feint-bite';
  const tell=feint?(u<.32?Math.sin(Math.PI*u/.32)*.75:u>.62?(u-.62)/.38:0):u;
  const recoil=(m.recoil??0)/.18;
  const leap=active&&pounce?Math.sin(Math.PI*v)*.27:0;
  const sFall=stagger?clamp(m.t/.18,0,1):0;
  body.position.y=(m.dropHeight??0)+(pounce?-u*.12:tell*.07)+leap-sFall*.18;
  body.rotation.x=pounce?u*.20-(active?Math.sin(Math.PI*v)*.28:0):hook?-.06*tell:-tell*.30+(active?.22:0);
  body.rotation.z=hook?sideAttack*(-tell*.24+(active?Math.sin(Math.PI*v)*.34:0)):m.moving?Math.sin(m.age*13)*.05:0;
  body.rotation.z+=sFall*.38+.075*recoil*Math.sin(m.age*39);
  tail.rotation.x=0;tail.rotation.y=Math.sin(m.age*8)*(stagger?.04:.14);
  face.rotation.x=.13-tell*.32+(active?(pounce?.12:hook?0:.24):0)+sFall*.20;
  // A stagger can bring the trunk itself to the soil. Limit this one
  // pelvis motion before resolving attached face, tail and support limbs.
  // The body still tips/collapses; there is no rigid whole-creature lift.
  const trunkY=bodyFloor();if(trunkY<GROUND_CLEARANCE)body.position.y+=GROUND_CLEARANCE-trunkY;
  const tailY=settleJoint(tail,tailSupport,'x',1,GROUND_CLEARANCE,.86,false);
  const faceY=settleJoint(face,faceSupport,'x',-1,GROUND_CLEARANCE,.86,false);
  // Where the base of a tail/neck itself intersects soil, rotating farther
  // would only fold the joint back into the body. Limit remaining pelvis
  // sink by the small actual clearance deficit, then replant the feet.
  const socketY=Math.min(tailY,faceY);if(socketY<GROUND_CLEARANCE)body.position.y+=GROUND_CLEARANCE-socketY;
  for(const {g,side,i,support} of legs){
   const wave=Math.sin(m.age*16+(side===1?Math.PI:0)+i*Math.PI);
   const crawl=m.moving?wave*.25:Math.sin(m.age*6+i)*.035;
   g.rotation.x=crawl+(pounce?-u*.31:tell*.18)+(active?(pounce?-.60*Math.sin(Math.PI*v):hook?-.12:-.45):0);
   g.rotation.z=side*((m.moving?Math.max(0,wave)*.08:0)+tell*.05+sFall*.28);
   const swipeLead=hook&&i===0&&side===sideAttack;
   g.rotation.y=swipeLead?(tell*.55-active*(1.10*clamp(v*1.75,0,1)))*sideAttack:0;
   // Both leg socket origins remain anatomically fixed. Adjust the angle
   // about that socket, rather than sliding the entire painted arm away
   // from its shoulder. Airborne pounce and striking hook retain their lift.
   g.position.y=.33;
   const lifted=m.moving?Math.max(0,wave)*.07:0;
   const airborne=(active&&pounce)||(active&&swipeLead)||m.mode==='emerge';
   const floor=(m.dropHeight??0)+leap+lifted+GROUND_CLEARANCE;
   const supportY=settleJoint(g,support,'z',side,floor,.95,!airborne);
   // An extreme hook yaw can make roll-only correction less effective;
   // pitch about the same fixed shoulder if the mesh would actually clip.
   if(supportY<GROUND_CLEARANCE)settleJoint(g,support,'x',-1,GROUND_CLEARANCE,.5,false);
  }
  sh.material.opacity=emerge;
 }
 function dispose(){for(const r of resources)r.dispose?.();}
 return {group,pose,dispose};
}
export function createSecretParasites({T,sc,arena,onPlayerHit}={}){
 const logic=createSecretParasiteLogic({arena,onPlayerHit}),visuals=new Map;
 // A five-member wave can contain two copies of ANY of the three designs,
 // as monotonic IDs rotate the variant order across waves. Keep two of each
 // prebuilt off-scene, only five at most attach to the scene. Reuse the
 // independent joint rigs; never sculpt/merge geometry during combat.
 const enabled=!!(T&&sc&&typeof T.Group==="function");
 const free=Array.from({length:3},()=>[]),all=[];
 let disposed=false;
 if(enabled){
  try{for(let variant=0;variant<3;variant++)for(let i=0;i<2;i++){
   const v=createParasiteVisual(T,variant);v.group.visible=false;
   const slot={...v,variant};free[variant].push(slot);all.push(slot);
  }}catch(e){for(const slot of all)slot.dispose();throw e;}
 }
 function detach(id,v){
  v.group.visible=false;sc?.remove(v.group);visuals.delete(id);free[v.variant].push(v);
 }
 function sync(){
  if(!enabled||disposed)return;
  const members=logic.state.members,live=new Set(members.map(m=>m.id));
  // Recycle dead/expired slots before claiming any new appearances.
  for(const [id,v] of visuals)if(!live.has(id))detach(id,v);
  for(const m of members){
   let v=visuals.get(m.id);
   if(!v){v=free[m.variant]?.pop();if(!v)continue;visuals.set(m.id,v);sc.add(v.group);v.group.visible=true;}
   let x=m.x,z=m.z,dropHeight=0;
   if(m.mode==='emerge'){
     const u=clamp(m.t/.64,0,1),ease=u*u*(3-2*u);
     x=m.origin.x+(m.x-m.origin.x)*ease;z=m.origin.z+(m.z-m.origin.z)*ease;
     // Lower abdomen ruptures; the new organism follows this physical drop,
     // then fully plants on its reserved legal egress point.
     const from=(arena?.elev?.(m.origin.x,m.origin.z)??0)+.82;
     const ground=arena?.elev?.(x,z)??0;
     dropHeight=Math.max(0,from+(ground-from)*u*u-ground)+.13*Math.sin(Math.PI*u);
   }
   v.group.position.set(x,arena?.elev?.(x,z)??0,z);v.pose({...m,dropHeight});
  }
 }
 function dispose(){
  if(disposed)return;
  logic.setVisible(false);sync();
  disposed=true;for(const slot of all)slot.dispose();
  all.length=0;free.forEach(slots=>slots.length=0);visuals.clear();
 }
 return {get state(){return logic.state;},release:logic.release,update(dt,ctx){if(disposed)return;logic.update(dt,ctx);sync();},
  onPlayerSwing(args){if(disposed)return null;const result=logic.onPlayerSwing(args);sync();return result;},
  setVisible(v){if(disposed)return;logic.setVisible(v);sync();},clear(){if(disposed)return;logic.clear();sync();},dispose};
}
