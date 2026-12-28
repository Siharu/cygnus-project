import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createCollisionNavigator,collisionSegmentClear} from '../src/station/collision_navigation.js';
import {moveStationPlayer,stationPositionClear} from '../src/station/station_collision.js';
import {relayFootprints} from '../src/station/interior.js';
import {LAYOUT} from '../src/station/interior_layout.js';
const source=fs.readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
const buildings=Function('return ('+source.match(/const BLD=\{[\s\S]*?\n\};/)[0].slice(10,-1)+')')();
const boxes=Object.values(buildings).map(({x,z,rx,rz})=>({x,z,rx,rz}));
boxes.push({x:13.09,z:.8,rx:2.09,rz:.25});
const circles=[...source.matchAll(/extProp\('[^']+',(-?[\d.]+),(-?[\d.]+),[\d.]+,([\d.]+)(?:,\d+)?\);/g)].map(m=>({x:+m[1],z:+m[2],r:+m[3]}));
const bounds={x0:-36,x1:36,z0:-36,z1:36};
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function follow(nav,from,to,bs,cs,limits,reach=2.65){
 const p={...from},path=nav.search(p,to,reach);
 assert.ok(path,'no collision-safe path');
 for(let i=1;i<path.length;i++){
  assert.ok(nav.clear(path[i-1],path[i]));
  for(let k=0;k<1000&&d(p,path[i])>.025;k++){
   const len=d(p,path[i]),q=path[i],scale=Math.min(1,.1/len);
   moveStationPlayer(p,(q.x-p.x)*scale,(q.z-p.z)*scale,.4,bs,cs,...limits);
   assert.ok(stationPositionClear(p.x,p.z,.4,bs,cs,...limits));
  }
  assert.ok(d(p,path[i])<.04,'movement could not follow planned segment');
 }
 assert.ok(d(p,to)<3,'approach not in interaction range');return path;
}
test('real shed and crates: recover legal exit and route from judge coordinates to actual door',()=>{
 const nav=createCollisionNavigator({bounds,boxes,circles});
 const start={x:-3.983854,z:-14.998097},target={x:2.15,z:-11.95};
 assert.ok(!nav.clear(start,target),'fixture should reproduce direct obstacle');
 const path=follow(nav,start,target,boxes,circles,[-36,36,-36,36]);
 assert.ok(path.length>=3);
 const route=nav.route(start,target);assert.ok(route&&!route.final&&nav.clear(start,route));
});
test('cottage marker from behind roof never crosses building; path reaches door with normal movement',()=>{
 const nav=createCollisionNavigator({bounds,boxes,circles}),start={x:14,z:-10},target={x:16.65,z:1.85};
 assert.ok(!nav.clear(start,target));
 follow(nav,start,target,boxes,circles,[-36,36,-36,36]);
});
test('actual relay room furniture and stair collider: judge/mobile coordinates have reachable upstairs approach',()=>{
 const bs=relayFootprints(LAYOUT.ROOMS[0].items).map(b=>({...b,x:b.x+300,z:b.z+300}));
 const bounds={x0:293.4,x1:306.6,z0:293.4,z1:306.6};
 const nav=createCollisionNavigator({bounds,boxes:bs});
 const start={x:302.60000001,z:296.1514168},target={x:305.6,z:295.8};
 assert.ok(!nav.clear(start,target));
 const path=follow(nav,start,target,bs,[],[293.4,306.6,293.4,306.6]);
 assert.ok(d(path.at(-1),target)<2.66);
});
test('continuous check catches thin box, diagonal corner and small round props',()=>{
 assert.ok(!collisionSegmentClear({x:-1,z:0},{x:1,z:0},[{x:0,z:0,rx:.03,rz:.2}],[],.4));
 assert.ok(!collisionSegmentClear({x:-1,z:-1},{x:1,z:1},[],[{x:0,z:0,r:.02}],.4));
});
test('unreachable authorized target has no fabricated waypoint through closed wall',()=>{
 const nav=createCollisionNavigator({bounds:{x0:-2,x1:2,z0:-2,z1:2},boxes:[{x:0,z:0,rx:.2,rz:2}]});
 assert.equal(nav.route({x:-1,z:0},{x:1,z:0},{reach:0}),null);
});
test('a tight shed corner remains stable inside arrival tolerance until next segment is visible',()=>{
 const bs=[buildings.shed],cs=circles.filter(c=>c.x===-4.4||c.x===-4.2);
 const nav=createCollisionNavigator({bounds:{x0:-10,x1:10,z0:-26,z1:-6},boxes:bs,circles:cs});
 const start={x:-3.983854,z:-14.998097},target={x:2.15,z:-11.95};
 const initial=nav.route(start,target);assert.equal(initial.final,false);
 const approaching={x:-3.84,z:-14.96};
 assert.ok(d(approaching,initial)<.4,'within old premature-advance threshold');
 assert.ok(nav.clear(approaching,initial));
 const next=nav.route(approaching,target);
 assert.deepEqual({x:next.x,z:next.z},{x:initial.x,z:initial.z},'must not jitter/change corner early');
 const advanced=nav.route(initial,target);
 assert.ok(advanced&&d(advanced,initial)>.4,'advance when later segment is genuinely walkable');
 assert.ok(nav.clear(initial,advanced),'every emitted shortcut remains swept-clear');
});

test('a cached failed path retries after genuine movement to a reachable start',()=>{
 const nav=createCollisionNavigator({bounds:{x0:-5,x1:5,z0:-5,z1:5},boxes:[{x:0,z:0,rx:.7,rz:.7}]});
 const target={x:3,z:2};assert.equal(nav.route({x:0,z:0},target,{reach:0}),null);
 assert.equal(nav.route({x:.2,z:0},target,{reach:0}),null);
 const p=nav.route({x:1.6,z:0},target,{reach:0});assert.ok(p&&nav.clear({x:1.6,z:0},p),'replan after movement, never hide valid route forever');
});
