import test from 'node:test';
import assert from 'node:assert/strict';
import {createSecretParasites,createSecretParasiteLogic,SECRET_PARASITE_CFG as C,SECRET_PARASITE_ATTACKS as A} from '../src/station/secret_parasites.js';
const arena={center:{x:0,z:0},radius:10,col(p,r){const d=Math.hypot(p.x,p.z),k=Math.min(1,(10-r)/d||1);p.x*=k;p.z*=k;},elev:()=>.1,canBossMove(a,b,r){return Math.hypot(b.x,b.z)<=10-r;}};
function tick(q,secs,P={x:0,z:0},extra={}){for(let t=0;t<secs-1e-9;t+=.02)q.update(Math.min(.02,secs-t),{P,...extra});}
test('headless adapter admits one staggered wave, max five and physical body origin',()=>{
 const q=createSecretParasites({arena});assert.equal(q.release(12,{x:0,z:-5}),5);assert.equal(q.release(5,{x:5,z:5}),0);
 tick(q,.05);assert.equal(q.state.alive,1);assert.equal(q.state.pending,4);
 const [first]=q.state.members;assert.ok(Math.hypot(first.x,first.z+5)<1.5);
 tick(q,1.9);assert.equal(q.state.alive,5);assert.equal(q.state.pending,0);assert.equal(q.release(5,{x:5,z:5}),0);
 assert.equal(new Set(q.state.members.map(m=>m.variant)).size,3);
});
test('pause and hide do not spend wave timing; clear cancels all delayed spawns',()=>{
 const q=createSecretParasiteLogic({arena});q.release(5,{x:0,z:-5});tick(q,3,{x:0,z:0},{paused:true});
 assert.equal(q.state.pending,5);assert.equal(q.state.clock,0);
 tick(q,.06);q.setVisible(false);assert.equal(q.state.active,false);q.setVisible(true);tick(q,5);assert.equal(q.state.alive,0);
});
test('five light hits expose a stagger finisher; heavy contributes more, range and facing required',()=>{
 const q=createSecretParasiteLogic({arena});q.release(1,{x:0,z:-5});tick(q,.8,{x:0,z:-5});
 const aim=()=>{const m=q.state.members[0];return {x:m.x,z:m.z-1,hx:0,hz:1};};
 let P=aim();assert.equal(q.onPlayerSwing({P:{x:50,z:50,hx:0,hz:1}}),null);
 assert.equal(q.onPlayerSwing({P:{...P,hz:-1}}),null);
 for(let i=0;i<5;i++){
  P=aim();const hit=q.onPlayerSwing({P,hasCrowbar:true});
  assert.equal(hit.event.posture,i+1);assert.equal(hit.event.dead,false);assert.equal(hit.event.staggered,i===4);
  assert.equal(q.onPlayerSwing({P}),null);tick(q,.20,P,{evading:true});
 }
 assert.equal(q.state.members[0].mode,'stagger');assert.equal(q.onPlayerSwing({P:aim()}).event.dead,true);
 assert.equal(q.state.alive,0);
 q.release(1,{x:0,z:-5});tick(q,.8,{x:0,z:-5});
 for(let i=0;i<3;i++){const P=aim(),hit=q.onPlayerSwing({P,tier:'heavy'});assert.equal(hit.event.posture,Math.min(5,(i+1)*2));tick(q,.20,P,{evading:true});}
 assert.equal(q.state.members[0].mode,'stagger');tick(q,C.stagger+.1,aim(),{evading:true});
 assert.ok(q.state.members[0].posture<5);
});
test('all four committed contact patterns produce correct bite/toxin or swipe marker; tell, roll and reposition hold',()=>{
 const hits=[];const q=createSecretParasiteLogic({arena,onPlayerHit:(d,e)=>{hits.push([d,e]);return false;}});q.release(1,{x:0,z:-3});
 const P={x:0,z:0};
 function tell(){for(let i=0;i<500&&q.state.members[0]?.mode!=='tell';i++)tick(q,.02,P);const m=q.state.members[0];assert.equal(m.mode,'tell',JSON.stringify({m,clock:q.state.clock}));return m.attack;}
 for(const attack of A){
  const a=tell();assert.equal(a.name,attack.name);const n=hits.length;
  tick(q,a.tell-.06,P);assert.equal(hits.length,n);
  tick(q,a.active+.10,P);assert.equal(hits.length,n+1);assert.equal(hits[n][0],a.damage);assert.equal(hits[n][1].kind,a.kind);assert.equal(hits[n][1].attack,a.name);
 }
 for(const attack of A){
  const a=tell();assert.equal(a.name,attack.name);const n=hits.length;
  tick(q,a.tell+a.active+.06,P,{evading:true});assert.equal(hits.length,n);
 }
 for(const attack of A){
  const a=tell();assert.equal(a.name,attack.name);const n=hits.length;
  const locked=q.state.members[0].h;tick(q,a.tell/2,{x:4,z:4});
  assert.equal(q.state.members[0].h,locked);
  tick(q,a.tell/2+a.active+.05,{x:4,z:4});assert.equal(hits.length,n);
 }
});
test('five chasers stay bounded, never commit overlapping attack tells, expire without replenishment',()=>{
 const hits=[];const q=createSecretParasiteLogic({arena,onPlayerHit:(d,e)=>{hits.push([q.state.clock,e.id]);return false;}});q.release(5,{x:0,z:-9.2});
 for(let i=0;i<4000;i++){
  tick(q,.02,{x:0,z:0});
  const ms=q.state.members;
  assert.ok(ms.every(m=>Math.hypot(m.x,m.z)<=arena.radius-C.radius+.001));
  assert.ok(ms.filter(m=>m.mode==='tell'||m.mode==='lunge').length<=1);
 }
 assert.ok(hits.length>0);for(let i=1;i<hits.length;i++)assert.ok(hits[i][0]-hits[i-1][0]>=.84);
 assert.equal(q.state.active,false);
});

test('render meshes stay bounded per creature and emergence starts physically at boss, not target soil',async()=>{
 const T=await import('../lib/three-r187/build/three.module.js');
 const sc=new T.Scene(),q=createSecretParasites({T,sc,arena});q.release(5,{x:0,z:-5});tick(q,.02,{x:0,z:0});
 const group=sc.children[0];assert.ok(group);assert.ok(Math.hypot(group.position.x,group.position.z+5)<.03);
 assert.ok(group.children[0].position.y>.65);
 tick(q,2,{x:0,z:0});let n=0,tri=0;sc.traverse(o=>{if(o.isMesh){n++;tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
 assert.ok(n<=110&&n>=95);assert.ok(tri<30000);
 q.clear();assert.equal(sc.children.length,0);
});

test('native pose reads four attack silhouettes and staggers without allocating another mesh',async()=>{
 const T=await import('../lib/three-r187/build/three.module.js');
 const {createParasiteVisual}=await import('../src/station/secret_parasites.js');
 const v=createParasiteVisual(T,0),m={id:1,h:0,age:1,time:1,t:0,mode:'tell'};
 const sample=attack=>{
  v.pose({...m,attack,t:attack.tell*.8});v.group.updateMatrixWorld(true);
  return v.group.children[0].children.filter(x=>x.isGroup).map(o=>[o.rotation.x,o.rotation.y,o.rotation.z,o.position.y]).flat().join(',');
 };
 assert.equal(new Set(A.map(sample)).size,4);
 v.pose({...m,attack:A[1],mode:'lunge',t:A[1].active*.5});assert.ok(v.group.children[0].position.y>.15);
 // The stagger still lowers and tips the torso, but must not enforce the
 // old -.18m pelvis depth that drove the jaw and tail through the soil.
 v.pose({...m,mode:'stagger',t:.2});assert.ok(v.group.children[0].position.y<-.075);assert.ok(v.group.children[0].rotation.z>.30);
 let count=0;v.group.traverse(o=>{if(o.isMesh)count++;});assert.equal(count,21);v.dispose();
});

test('all three articulated variants keep actual transformed jaw, tail and limb vertices above local soil',async()=>{
 const T=await import('../lib/three-r187/build/three.module.js');
 const {createParasiteVisual}=await import('../src/station/secret_parasites.js');
 const q=new T.Vector3();
 for(let variant=0;variant<3;variant++){
  const v=createParasiteVisual(T,variant),body=v.group.children[0];
  for(const mode of ['chase','tell','lunge','recover','stagger','emerge'])for(const attack of A)for(const f of [0,.25,.5,.75,1]){
   const span=mode==='tell'?attack.tell:mode==='lunge'?attack.active:mode==='stagger'?.22:.6;
   v.pose({id:variant+1,h:0,age:f*.84,t:span*f,mode,attack,recoil:.09,moving:mode==='chase'||mode==='lunge',dropHeight:mode==='emerge'?.82*(1-f):0});
   v.group.updateMatrixWorld(true);
   let min=Infinity;const supports=[];
   for(const part of body.children){
    let y=Infinity;
    part.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){
     q.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);y=Math.min(y,q.y);
    }});
    min=Math.min(min,y);
    if(part.isGroup&&Math.abs(part.position.x)>.1&&Math.abs(part.position.z)>.1){
     assert.equal(part.position.y,.33,'shoulder must stay joined to body');supports.push(y);
    }
   }
   assert.ok(min>=-.002,`${variant} ${mode} ${attack.name} ${f} dipped ${min}m below soil`);
   assert.equal(supports.length,4);
   if(['chase','tell','recover','stagger'].includes(mode))assert.ok(supports.sort((a,b)=>a-b)[1]<.045,'at least two real feet support the grounded body');
  }
  v.dispose();
 }
});

test('prebuilt rotating variant rigs are reused across waves and released only on final disposal',async()=>{
 const T=await import('../lib/three-r187/build/three.module.js');
 const sc=new T.Scene(),q=createSecretParasites({T,sc,arena});
 assert.equal(sc.children.length,0);
 const observed=new Map(),drawnGroups=new Set();
 function wave(){
  assert.equal(q.release(5,{x:0,z:-5}),5);
  tick(q,2,{x:0,z:0},{evading:true});
  assert.equal(q.state.alive,5);assert.equal(sc.children.length,5);
  for(const group of sc.children){
   drawnGroups.add(group);
   assert.equal(group.visible,true);
   group.traverse(o=>{if(o.isMesh){
    for(const r of [o.geometry,o.material,o.material.map])if(r&&!observed.has(r)){
     observed.set(r,0);r.addEventListener('dispose',()=>observed.set(r,observed.get(r)+1));
    }
   }});
  }
 }
 for(let i=0;i<3;i++){
  wave();q.clear();assert.equal(sc.children.length,0);assert.equal(q.state.active,false);
  assert.ok([...observed.values()].every(n=>n===0),'clear retains all prebuilt resources');
 }
 assert.equal(drawnGroups.size,6,'only two reusable rigs per each of three rotating designs');
 wave();q.setVisible(false);assert.equal(sc.children.length,0);
 assert.ok([...drawnGroups].every(g=>!g.visible));
 q.setVisible(true);wave();q.dispose();q.dispose();
 assert.equal(sc.children.length,0);
 assert.ok([...observed.values()].every(n=>n===1),'dispose releases every pooled resource exactly once');
 assert.equal(q.release(5,{x:0,z:-5}),0);
});
