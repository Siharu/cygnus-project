import test from 'node:test';
import assert from 'node:assert/strict';
import {dryTrailSpur,bridgeApproachPoint} from '../src/station/silvan_trail.js';

test('spur uses a continuous dry approach rather than drawing across a water cut',()=>{
 const route=[[0,1],[12,1],[12,8],[0,8]];
 const target=[4,2.25], dry=(x,z)=>z<3||z>6?1:-1;
 const spur=dryTrailSpur(route,target,dry);
 assert.equal(spur,null); // only same-bank foot reaches target, and it is too short to mark
 const bank=dryTrailSpur(route,[4,10],dry);
 assert.deepEqual(bank.start,[4,8]);
 assert.deepEqual(bank.end,[4,10]);
 assert.equal(dryTrailSpur([[0,1],[12,1]],[4,8],dry),null);
});
test('bridge approach markers follow actual deck orientation on either bank',()=>{
 const b={cx:-50,cz:2,nx:-.6,nz:.8,tx:.8,tz:.6};
 for(const side of [-1,1]){
  const [x,z]=bridgeApproachPoint(b,side,11,2.45);
  const [dx,dz]=[x-b.cx,z-b.cz];
  assert.ok(Math.abs(dx*b.nx+dz*b.nz-side*11)<1e-8);
  assert.ok(Math.abs(dx*b.tx+dz*b.tz-2.45)<1e-8);
 }
});
