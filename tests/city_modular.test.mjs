import test from 'node:test';
import assert from 'node:assert/strict';
import {TYPES,selectArchitecture,fitArchitecture,buildArchitectureGeometry} from '../src/station/city_modular.js';
import {CAT} from '../src/station/city_catalog.js';
import * as L from '../src/station/city_layout.js';
import {expand} from '../src/station/city_expand.js';
import {GLARE} from '../src/station/city_shade.js';
import {readFileSync} from 'node:fs';

const manifest=JSON.parse(readFileSync(new URL('../assets/game/architecture/manifest.json',import.meta.url),'utf8'));
const faces=['front','back','left','right','roof'];
test('all seven models use all five existing manifest faces',()=>{
 for(const [id,info] of Object.entries(TYPES)){
  const e=manifest.buildings.find(x=>x.building_id===id);assert.equal(e.district,info.district);
  for(const face of faces){const png=readFileSync(new URL('../assets/game/architecture/'+id+'/'+face+'.png',import.meta.url));assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],e.faces[face]);}
  const seen=new Set(),g=buildArchitectureGeometry(id,8,5,6,(f,u,v)=>{seen.add(f);return [u,v]});
  assert.deepEqual([...seen].sort(),[...faces].sort());
  assert.equal(g.position.length%9,0);assert.equal(g.uv.length,g.position.length/3*2);assert.equal(g.color.length,g.position.length);
  assert.ok([...g.position,...g.uv,...g.color].every(Number.isFinite));assert.ok(g.uv.every(x=>x>=0&&x<=1));
 }
});
test('protruding details and pitched roofs have real height',()=>{
 for(const id of ['office','warehouse','cottage']){const g=buildArchitectureGeometry(id,8,5,6);assert.ok(g.maxY>5.1,id);}
 const office=buildArchitectureGeometry('office',8,5,6);assert.ok(office.position.some((x,i)=>i%3===2&&x< -3));
 const ruin=buildArchitectureGeometry('ruin',8,5,6);assert.ok(ruin.position.some((x,i)=>i%3===1&&Math.abs(x-1.45)<1e-8));
});
test('the existing seeded city lots remain unchanged and all district types are used',()=>{
 const E=expand(),counts={};for(const [k,x,z,flip,lit] of E.buildings){
  const district=E.blocks.find(q=>x>=q.x0&&x<=q.x1&&z>=q.z0&&z<=q.z1)?.kind,id=selectArchitecture(k,district,lit,GLARE[k]);if(!id)continue;
  counts[id]=(counts[id]||0)+1;
  const p=CAT[k],unit=L.HEIGHT[k]/p.h,w=p.W*unit,h=p.H*unit;
  let a=p.a*w,b=p.b*w;if(flip)[a,b]=[b,a];
  const fit=fitArchitecture(id,a,b,!!flip,h),g=buildArchitectureGeometry(id,fit.w,fit.h,fit.d);
  for(let i=0;i<g.position.length;i+=3){assert.ok(Math.abs(g.position[i])<=(flip?b:a)/2+1e-6);assert.ok(Math.abs(g.position[i+2])<=(flip?a:b)/2+1e-6);}
 }
 assert.deepEqual(Object.keys(counts).sort(),Object.keys(TYPES).filter(id=>id!=='cottage').sort());
});
test('landmarks, original lit windows and unique POIs stay sprites',()=>{
 for(const k of ['p10','p23','p37','p45']) assert.equal(selectArchitecture(k,null,null,GLARE[k]),null);
 assert.equal(selectArchitecture('p4','H',[[.5,.5]],null),null);
 assert.equal(selectArchitecture('p11','S',null,GLARE.p11),null);
});
