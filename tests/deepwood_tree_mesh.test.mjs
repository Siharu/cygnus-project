import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import T from '../lib/three-r187/bootstrap.js';
import {createTreeTrunkGeometry,createTreeLimbGeometry,planSolidTree,branchCenterAt,mergeTreeLimbs,orchardCurvePoint,orchardCurveRadius,orchardLimbClear,createOrchardLimbGeometry} from '../src/station/deepwood_tree_mesh.js';
import {dwElevation,dwNearest} from '../src/station/deepwood_layout.js';
test('solid bark is a closed volume with outward radial normals and continuous UV seam',()=>{
 const g=createTreeTrunkGeometry(T,{variant:1,giant:true,detail:true}),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
 // A genuine 24-sided surface around the stem, not a shallow camera-facing card.
 assert.ok(p.count>500&&g.index.count>2700);
 for(let j=0;j<22;j++){
  const a=j*25,b=a+24;
  assert.ok(Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b))<1e-5);
  assert.ok(Math.hypot(n.getX(a)-n.getX(b),n.getY(a)-n.getY(b),n.getZ(a)-n.getZ(b))<1e-5);
  assert.equal(uv.getX(a),0);assert.equal(uv.getX(b),1);
 }
 assert.ok(n.getX(8*25)>.5);
 assert.ok(Math.min(...p.array.filter((_,i)=>i%3===0))<-.6);
 assert.ok(Math.max(...p.array.filter((_,i)=>i%3===0))>.6);
 assert.equal(p.getY(0),0);assert.ok(g.boundingSphere.radius>1);
 const low=createTreeTrunkGeometry(T,{variant:1,giant:true,detail:false});assert.ok(low.index.count<g.index.count*.5);
});
test('actual solid limb root tube winds outward and tapers to buried tip',()=>{
 const g=createTreeLimbGeometry(T,{variant:0,root:true,detail:true}),p=g.attributes.position,n=g.attributes.normal;
 assert.ok(n.getX(2*13)>.5);
 const startRadius=Math.hypot(p.getX(0),p.getY(0)),last=8*13,endRadius=Math.hypot(p.getX(last),p.getY(last));
 // final center may curve slightly; radial diameter is definitely much smaller.
 const tipOpp=last+6,baseOpp=6;
 assert.ok(Math.hypot(p.getX(last)-p.getX(tipOpp),p.getY(last)-p.getY(tipOpp))<Math.hypot(p.getX(0)-p.getX(baseOpp),p.getY(0)-p.getY(baseOpp))*.1);
 assert.ok(startRadius>.8);
});
test('roots sink into actual terrain, crown lobes use fixed branch anchors, no camera input',()=>{
 const q={x:-8,z:-73,r:1.6,h:42,gy:dwElevation(-8,-73),type:'giant'},p=planSolidTree(q,7);
 assert.ok(p.roots.length>=5&&p.branches.length>=4&&p.crowns.length>=8);
 for(const r of p.roots){
  const [x,y,z]=r.end;assert.ok(Math.abs(y-(dwElevation(x,z)-.10))<1e-6);assert.ok(r.radius>0);
 }
 assert.ok(p.crowns.every(c=>c.fixed&&Number.isFinite(c.ry)&&c.y>q.gy+10));
 assert.deepEqual(p,planSolidTree(q,7));
});
test('three repeatable opaque native pixel bark UV maps match foliage paint scale',()=>{
 for(let i=0;i<3;i++){
  const p=fs.readFileSync(new URL('../assets/game/deepwood_art/deepwood_bark_wrap_'+i+'.png',import.meta.url));
  assert.equal(p.subarray(1,4).toString(),'PNG');assert.equal(p[25],2);assert.equal(p.readUInt32BE(16),128);assert.equal(p.readUInt32BE(20),256);
 }
});
test('pixel bark manifest records native painted source and shared foliage filtering',()=>{
 const m=JSON.parse(fs.readFileSync(new URL('../assets/game/deepwood_art/bark_wrap_manifest.json',import.meta.url)));
 assert.deepEqual(m.size,[128,256]);assert.equal(m.palette_colors,24);
 assert.equal(m.source_sprites.length,5);assert.ok(m.source_sprites.every(x=>/^fol_.*tree.png$/.test(x)));
 const src=fs.readFileSync(new URL('../src/station/deepwood_tree_mesh.js',import.meta.url),'utf8');
 assert.match(src,/map.magFilter=T.NearestFilter;map.minFilter=T.NearestMipmapLinearFilter/);
 assert.match(src,/map.anisotropy=Math.min\(2,ren.capabilities.getMaxAnisotropy\(\)\)/);
});
function coveredTip(b){
 const c=b.cover;if(!c)return b.snag;
 const dx=b.end[0]-c.x,dz=b.end[2]-c.z,dy=b.end[1]-(c.y+c.h*.5);
 const w=c.renderW??c.w;
 return (dx*dx+dz*dz)/(w*.5)**2+dy*dy/(c.h*.5)**2<1;
}
test('tunnel trees have actual ascending forks growing from the bole to supporting leaf lobes',()=>{
 for(let i=0;i<100;i++){
  const q={x:i%2?-4.8:4.9,z:-8-i%32,r:.52+.30*(i%7)/6,h:6.5+3.1*(i%11)/10,gy:0,type:'tunnel'};
  const p=planSolidTree(q,i),primary=p.branches.filter(b=>!b.parent);
  assert.ok(primary.length>=2&&primary.length<=3);
  assert.ok(p.branches.some(b=>b.parent),'actual smaller fork');
  for(const b of p.branches){
   assert.ok(b.start[1]>=q.gy+2.85-1e-6,'no lower hazardous limbs');
   assert.ok(b.end[1]>b.start[1]+.1,'ascending not drooping through headspace');
   assert.ok(coveredTip(b),'retained tip penetrates leaf volume');
   if(b.parent){
    const d=b.parent.end.map((x,k)=>x-b.parent.start[k]),len=Math.hypot(...d);
    const v=b.start.map((x,k)=>x-b.parent.start[k]),t=v.reduce((a,x,k)=>a+x*d[k],0)/(len*len);
    assert.ok(t>.45&&t<.68,'child originates mid parent branch');
    assert.ok(Math.hypot(...b.start.map((x,k)=>x-branchCenterAt(b.parent,t)[k]))<1e-7,'physically joined along curved centerline');
    assert.ok(b.radius<b.parent.radius*.60);
   }else{
    assert.ok(b.start[1]<q.gy+.70*q.h,'visible junction beneath leaf crown');
    assert.ok(Math.hypot(b.end[0]-b.start[0],b.end[2]-b.start[2])>q.h*.085);
   }
  }
 }
});
test('leaf lobes overlap the terminal crown in depth and do not become separate floating heads',()=>{
 for(let i=0;i<100;i++){
  const q={x:i%2?-4.8:4.9,z:-7-i%34,r:.62,h:8.2,gy:0,type:'tunnel'};
  const p=planSolidTree(q,i),[c,...lobes]=p.crowns;
  assert.ok(lobes.length>=1&&lobes.length<=2);
  for(const l of lobes){
   assert.ok(l.fixed&&l.young&&l.w/l.h>1&&l.w/l.h<1.17);
   assert.ok(Math.hypot(l.x-c.x,l.z-c.z)<(c.w+l.w)*.45,'connected canopy footprint');
   assert.ok(Math.abs(l.y+l.h*.5-c.y-c.h*.5)<(c.h+l.h)*.48,'connected height');
   assert.ok(p.branches.some(b=>b.parent&&b.cover===l&&coveredTip(b)),'real woody support');
  }
 }
});
test('giant boles retain mixed living limbs and irregular dead snags above dedicated perch height',()=>{
 let stubs=0,living=0,forked=0,unbranched=0;const starts=new Set();
 for(let i=0;i<120;i++){
  const q={x:4.9,z:-7-i%34,r:1.3+i%9*.1,h:28+i%11,gy:0,type:'giant'};
  const p=planSolidTree(q,i),lower=p.branches.filter(b=>b.start[1]<q.h*.60);
  if(!lower.length)unbranched++;
  for(const b of lower){
   assert.ok(b.start[1]>=5.45-1e-6);assert.ok(b.end[1]>=b.start[1]);
   if(b.snag){stubs++;assert.equal(b.cover,null);}
   else{living++;assert.ok(coveredTip(b));}
   if(b.parent)forked++;else starts.add(b.start[1].toFixed(2));
  }
 }
 assert.ok(stubs>20&&living>10&&forked>10&&unbranched>10&&starts.size>35);
});
test('limb rings build in axial physical metric: no length-stretched radial flap or blade',()=>{
 for(const root of [false,true])for(const giant of [false,true])for(let v=0;v<3;v++){
  const g=createTreeLimbGeometry(T,{root,giant,variant:v,detail:true}),p=g.attributes.position;
  const {rings,segments,axialMetric}=g.userData;
  assert.ok(axialMetric>=5);
  for(let j=0;j<rings;j++){
   let lo=Infinity,hi=-Infinity;
   for(let k=0;k<=segments;k++){const z=p.getZ(j*(segments+1)+k);lo=Math.min(lo,z);hi=Math.max(hi,z);}
   // After scaling the limb by actual length and cross sections by actual
   // radius, a whole ring must occupy < 1/5 of the segment length. The old
   // normalized-frame implementation reached several times this and produced
   // visible dark diagonal flaps at real fork/buttress junctions.
   assert.ok(hi-lo<.20,root+' '+giant+' '+v+' axial span '+(hi-lo));
  }
 }
});
test('secondary distant saplings still fork but keep lower detail geometry and crown instance budget',()=>{
 const q={x:47,z:-70,r:.40,h:9.2,gy:0,type:'sapling'},p=planSolidTree(q,55);
 assert.equal(p.detail,false);assert.ok(p.roots.length<=1&&p.branches.length===3);assert.equal(p.crowns.length,2);
 const q2={...q,x:8,z:-70},p2=planSolidTree(q2,55);
 assert.ok(p2.roots.length<=2&&p2.branches.length>=3&&p2.branches.length<=5);
});
test('young woodland trunks branch from a coherent primary crown with attached secondary lobes',()=>{
 for(const type of ['sapling','mixed'])for(let i=0;i<80;i++){
  const q={x:47,z:-70,r:.33+i%7*.07,h:8+i%11,gy:0,type};
  const p=planSolidTree(q,i),[c,...lobes]=p.crowns;
  assert.equal(p.crowns.length,2);assert.equal(c.young,true);
  assert.ok(c.w/c.h>1&&c.w/c.h<1.30);
  assert.ok(c.y>.57*q.h&&c.y+c.h>q.h);
  assert.ok(Math.hypot(c.x-q.x,c.z-q.z)<q.r);
  assert.ok(p.branches.every(b=>coveredTip(b)));
  assert.ok(lobes.every(l=>p.branches.some(b=>b.parent&&b.cover===l)));
 }
});
test('wild apple grows broad spreading lower scaffolds from a short crooked bole, one harvest crown index',()=>{
 for(let i=0;i<120;i++){
  const x=i%2?4.8:-5,z=-70;
  const q={x,z,r:.32+i%8*.025,h:5.4+i%8*.2,gy:dwElevation(x,z),type:'sapling',species:'apple'};
  const p=planSolidTree(q,i),[c]=p.crowns,major=p.branches.filter(b=>!b.parent);
  assert.equal(p.crowns.length,1);assert.equal(major.length,3);assert.equal(c.fruitLobes.length,3);
  assert.ok(p.orchard&&p.boleHeight/q.h<.63,'short stout bole, no tall sapling cap');
  assert.ok(c.w>p.boleHeight*1.35,'spreading silhouette');
  assert.ok(major[0].start[1]-q.gy<q.h*.30,'genuinely low first scaffold');
  assert.ok(major[0].radius>major[1].radius*.88,'dominant scaffold, unequal smaller laterals');
  assert.equal(new Set([c,...c.fruitLobes].map(l=>l.atlasCell)).size,4,'four distinct native leaf forms');
  for(const b of p.branches){
   assert.ok(b.orchard&&b.curve?.length===4&&orchardLimbClear(q,b));
   assert.ok([c,...c.fruitLobes].includes(b.cover));assert.ok(coveredTip(b));
  }
  for(const l of c.fruitLobes){
   assert.ok(p.branches.some(b=>b.cover===l),'fruit lobe has actual scaffold support');
   assert.ok(Math.hypot(l.x-q.x,l.z-q.z)>q.h*.20,'spreading lateral leaf mass');
  }
 }
});
test('orchard scaffold uses continuous real curved tube, correct physical insertion and rounded cross-section',()=>{
 const q={x:4.8,z:-70,r:.43,h:6.1,gy:dwElevation(4.8,-70),type:'sapling',species:'apple'},p=planSolidTree(q,4),b=p.branches[0];
 const g=createOrchardLimbGeometry(T,b,p.boleHeight,q.gy),pos=g.attributes.position,n=g.attributes.normal;
 const {rings,segments}=g.userData;assert.ok(rings===20&&segments===16);
 assert.ok(g.index.count>1700);
 for(let j=0;j<rings;j++){
  const t=j/(rings-1),pt=orchardCurvePoint(b,t),a=j*(segments+1),z=a+segments,op=a+segments/2;
  assert.ok(Math.hypot(pos.getX(a)-pos.getX(z),pos.getY(a)-pos.getY(z),pos.getZ(a)-pos.getZ(z))<1e-5);
  assert.ok(Math.hypot(n.getX(a)-n.getX(z),n.getY(a)-n.getY(z),n.getZ(a)-n.getZ(z))<1e-5);
  const d=Math.hypot(pos.getX(a)-pt[0],pos.getY(a)-pt[1],pos.getZ(a)-pt[2]);
  assert.ok(Math.abs(d/orchardCurveRadius(b,t)-1)<.18);
  assert.ok(Math.hypot(pos.getX(a)-pos.getX(op),pos.getY(a)-pos.getY(op),pos.getZ(a)-pos.getZ(op))>orchardCurveRadius(b,t)*1.5);
 }
 const center=orchardCurvePoint(b,.5),linear=b.start.map((x,k)=>(x+b.end[k])*.5);
 assert.ok(Math.hypot(...center.map((x,k)=>x-linear[k]))>.35,'genuine curved scaffold');
});
test('lower forks keep physical walking clearance over the actual sloping trail terrain',()=>{
 for(let i=0;i<220;i++){
  const z=20-i%264,x=((i%4<2)?1:-1)*(4.5+(i%7)*.7)+dwNearest(0,z).px;
  const q={x,z,r:.32+(i%9)*.06,h:5.4+i%12*.85,gy:dwElevation(x,z),type:'sapling',species:i%7===0?'apple':undefined};
  for(const b of planSolidTree(q,i).branches){
   if(b.orchard){assert.ok(orchardLimbClear(q,b));continue;}
   for(let j=0;j<=10;j++){
   const t=j*.1,[bx,by,bz]=b.start.map((v,k)=>v+(b.end[k]-v)*t),n=dwNearest(bx,bz);
   if(n.d>n.path.walk+.15)continue;
   assert.ok(by-b.radius*1.1-dwElevation(bx,bz)>2.2,'physical clearance');
  }}
 }
});
test('different physical branch aspect ratios retain real closed, round growth and blunt dried snags',()=>{
 for(const axialMetric of [6,12,24,36]){
  const live=createTreeLimbGeometry(T,{axialMetric}),snag=createTreeLimbGeometry(T,{axialMetric,snag:true});
  assert.equal(live.userData.axialMetric,axialMetric);
  assert.equal(live.index.count,snag.index.count);
  const p=live.attributes.position,s=snag.attributes.position;
  const {rings,segments}=live.userData;const a=(rings-1)*(segments+1),b=a+segments/2;
  const tip=(p)=>Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b));
  assert.ok(tip(s)>tip(p)*2.5,'weathered dead branch has blunt cross-section rather than needle point');
  for(let j=0;j<rings;j++){
   let lo=1,hi=0;
   for(let k=0;k<=segments;k++){const z=p.getZ(j*(segments+1)+k);lo=Math.min(lo,z);hi=Math.max(hi,z);}
   assert.ok(hi-lo<.2,'aspect-correct ring, not extruded cards');
  }
 }
});

test('static limb batches preserve every transformed source vertex, UV, index and normal',()=>{
 const a=createTreeLimbGeometry(T,{variant:0,axialMetric:24}),b=createTreeLimbGeometry(T,{variant:1,snag:true,axialMetric:6});
 const m=new T.Matrix4().makeRotationY(.72).scale(new T.Vector3(.38,.38,3.8)).setPosition(4,5.8,-77);
 const n=new T.Matrix4().makeRotationX(.42).scale(new T.Vector3(.48,.48,2.2)).setPosition(-2,9,-82);
 const merged=mergeTreeLimbs(T,[{g:a,matrix:m},{g:b,matrix:n}]);
 assert.equal(merged.attributes.position.count,a.attributes.position.count+b.attributes.position.count);
 assert.equal(merged.index.count,a.index.count+b.index.count);
 let start=0,indexStart=0;
 for(const [g,mat] of [[a,m],[b,n]]){
  const N=new T.Matrix3().getNormalMatrix(mat),p=new T.Vector3(),q=new T.Vector3();
  for(let j=0;j<g.attributes.position.count;j++){
   p.fromBufferAttribute(g.attributes.position,j).applyMatrix4(mat);q.fromBufferAttribute(merged.attributes.position,start+j);
   assert.ok(p.distanceTo(q)<1e-5);
   p.fromBufferAttribute(g.attributes.normal,j).applyMatrix3(N).normalize();q.fromBufferAttribute(merged.attributes.normal,start+j);
   assert.ok(p.distanceTo(q)<1e-6);
   assert.equal(merged.attributes.uv.getX(start+j),g.attributes.uv.getX(j));
   assert.equal(merged.attributes.uv.getY(start+j),g.attributes.uv.getY(j));
  }
  for(let i=0;i<g.index.count;i++)assert.equal(merged.index.array[indexStart+i],g.index.array[i]+start);
  start+=g.attributes.position.count;indexStart+=g.index.count;
 }
});

test('bark branch UV length is metrically rescaled without changing closed cap UVs',()=>{
 const g=createTreeLimbGeometry(T,{axialMetric:24}),matrix=new T.Matrix4().identity(),vScale=2.4,vOffset=.67;
 const merged=mergeTreeLimbs(T,[{g,matrix,vScale,vOffset}]),sideCount=g.userData.rings*(g.userData.segments+1);
 for(let i=0;i<g.attributes.position.count;i++){
  assert.equal(merged.attributes.uv.getX(i),g.attributes.uv.getX(i));
  const expected=i<sideCount?g.attributes.uv.getY(i)*vScale+vOffset:g.attributes.uv.getY(i);
  assert.ok(Math.abs(merged.attributes.uv.getY(i)-expected)<1e-6);
 }
});
test('young forest keeps unequal forks and a diverse but limited native canopy source selection',()=>{
 const variants=new Map();
 for(let i=0;i<160;i++){
  const p=planSolidTree({x:4.8,z:-25,r:.65,h:8.7,gy:0,type:'tunnel'},i),b=p.branches.filter(q=>!q.parent);
  assert.ok(b[0].radius>b[1].radius,'dominant leader avoids equal-diameter fan');
  assert.ok(b[0].start[1]<b[1].start[1]+.2,'staggered fork origin');
  variants.set(p.crowns[0].youngVariant,(variants.get(p.crowns[0].youngVariant)||0)+1);
 }
 assert.ok(variants.size===3&&variants.get(1)>15&&variants.get(1)<60,'moderate alternate branching source');
});
