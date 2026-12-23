import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {planDeepwoodGrassCarpet,createGrassClumpGeometry,extractNativeBladeAtlas} from '../src/station/deepwood_grass_carpet.js';
import {DW_LAKE,dwElevation,dwLakeDistance,dwNearest} from '../src/station/deepwood_layout.js';

const trees=[{x:7,z:-60,r:1.6},{x:5,z:8,r:.85},{x:63,z:-124,r:1.2}],rockSites=[{x:12,z:-222,r:1.2}];
const p=planDeepwoodGrassCarpet({trees,rockSites});
test('dense native grass reaches all branches and actual lake perimeter without submerged roots',()=>{
 assert.ok(p.length>50000&&p.length<=77000);
 const shore=p.filter(q=>q.zone==='shore');
 assert.ok(shore.length>4500);
 for(let i=0;i<4;i++)assert.ok(shore.filter(q=>(Number(q.x>DW_LAKE.x)+2*Number(q.z>DW_LAKE.z))===i).length>500);
 for(const q of p){
  assert.ok(Math.abs(q.y-(dwElevation(q.x,q.z)-.060))<1e-7);
  assert.ok(dwLakeDistance(q.x,q.z)>=.62);
  if(dwLakeDistance(q.x,q.z)<3.8)assert.ok(dwElevation(q.x,q.z)>=DW_LAKE.y+.14);
  assert.ok(!trees.some(t=>Math.hypot(q.x-t.x,q.z-t.z)<t.r*.94));
  assert.ok(!rockSites.some(t=>Math.hypot(q.x-t.x,q.z-t.z)<t.r*.86));
 }
});
test('wild grass closes shoulders and rail margins, while narrow worn tread remains visible',()=>{
 const zones={};
 for(const q of p){
  const n=dwNearest(q.x,q.z);
  const isCore=n.d<1.1;
  if(isCore)assert.ok(q.h<=.17);
  if(n.d>n.path.width*.68&&n.d<n.path.width+3&&n.t>.025&&n.t<.975){
   zones[n.path.id]=(zones[n.path.id]||0)+1;
  }
 }
 for(const k of ['tunnel','grove','ravine','lake','ridge','balance'])assert.ok(zones[k]>180,k);
 assert.ok(p.filter(q=>q.zone==='forest'&&q.h>.35).length>24000);
 const area=p.filter(q=>q.x>-9&&q.x<9&&q.z<-63&&q.z>-74&&dwNearest(q.x,q.z).d>2.5);
 assert.ok(area.length>300);
});
test('ribbon clump has real radial 3D geometry, pointed blade tips and root-fixed wind',()=>{
 const hi=createGrassClumpGeometry(T),lo=createGrassClumpGeometry(T,{detail:false});
 const g=hi.attributes.position,wind=hi.attributes.aGCBend;
 assert.equal(g.count,7*7);assert.equal(hi.index.count,7*15);assert.ok(lo.index.count<hi.index.count*.5);
 assert.ok(Math.min(...g.array.filter((_,i)=>i%3===0))<-.25&&Math.max(...g.array.filter((_,i)=>i%3===0))>.25);
 const roots=[];let tips=0;
 for(let i=0;i<g.count;i++){if(g.getY(i)===0){roots.push(i);assert.equal(wind.getX(i),0);}if(wind.getX(i)===1)tips++;}
 assert.equal(roots.length,14);assert.equal(tips,7);
 assert.ok(hi.attributes.normal.count===g.count&&hi.attributes.uv.count===g.count);
});
test('blade UV strip uses only actual opaque native pixel colors',()=>{
 const w=253,h=189,data=new Uint8Array(w*h*4);
 for(let i=0;i<w*h;i++){
  // Intentionally vary green tones by source row and use transparent black
  // outside painted region. Extraction must not invent colors or matte.
  if(i%7===0){data[i*4]=0;continue;}
  const a=i*4;
  if(i%11===0){data[a]=7;data[a+1]=13;data[a+2]=8;data[a+3]=255;continue;}
  if(i%13===0){data[a]=105;data[a+1]=105;data[a+2]=104;data[a+3]=255;continue;}
  data[a]=22+i%6;data[a+1]=75+i%8;data[a+2]=18+i%4;data[a+3]=255;
 }
 const atlas=extractNativeBladeAtlas(data,w,h),actual=new Set();
 for(let i=0;i<data.length;i+=4)if(data[i+3]&&data[i+1]>46&&data[i+1]>data[i+2]+12)actual.add(data.subarray(i,i+3).join(','));
 assert.equal(atlas.width,48);assert.equal(atlas.height,64);
 for(let i=0;i<atlas.bytes.length;i+=4){
  assert.equal(atlas.bytes[i+3],255);
  assert.ok(actual.has(atlas.bytes.subarray(i,i+3).join(',')));
  assert.ok(atlas.bytes[i+1]>=46&&atlas.bytes[i+1]>atlas.bytes[i+2]+12);
 }
});

test('real blade carpet extends into the exposed hillside beyond the visible lake and old path',()=>{
 const h=p.filter(q=>q.zone==='lakeslope');
 assert.ok(h.length>6500);
 assert.ok(h.filter(q=>dwLakeDistance(q.x,q.z)>25&&q.h>.35).length>2000);
 assert.ok(h.filter(q=>q.x<DW_LAKE.x&&q.z<DW_LAKE.z).length>2000);
 assert.ok(h.every(q=>dwLakeDistance(q.x,q.z)>9.5&&dwLakeDistance(q.x,q.z)<45.5));
 // Maintain visible full-density foreground with the additional slope belt.
 assert.ok(p.filter(q=>q.zone==='forest'&&dwNearest(q.x,q.z).d<19).length>39000);
 const chunkKeys=new Set(p.map(q=>Math.floor(q.x/20)+','+Math.floor(q.z/20)));
 assert.ok(chunkKeys.size<230);
});
