import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityQuestNavigator} from '../src/station/city_quest_route.js';
test('quest route guides around a central road mast and building rather than through them',()=>{
 const nav=createCityQuestNavigator({bounds:{x0:-22,x1:22,z0:0,z1:80},boxes:[{x:0,z:28,rx:2,rz:3}],circles:[{x:0,z:48,r:1.4}]});
 const a={x:0,z:3},b={x:0,z:75};
 assert.equal(nav.clear(a,b),false);
 const result=nav.search(a,b);assert.ok(result.reachable);assert.ok(result.points.length>2);
 for(let i=1;i<result.points.length;i++)assert.ok(nav.clear(result.points[i-1],result.points[i]));
 let p=a;for(let i=0;i<100;i++){const next=nav.route(p,b);assert.ok(next);assert.ok(nav.clear(p,next));p={x:next.x,z:next.z};if(next.final)break;}
 assert.ok(Math.hypot(p.x-b.x,p.z-b.z)<.1);
});
test('direct unobstructed route remains the true quest point; invalid or divided world never invents a path',()=>{
 const bounds={x0:-15,x1:15,z0:0,z1:40};const a={x:0,z:2},b={x:0,z:38};
 let n=createCityQuestNavigator({bounds});assert.deepEqual(n.route(a,b),{x:0,z:20,final:false,distance:36});
 assert.deepEqual(n.route({x:0,z:20},b),{...b,final:true,distance:18});
 n=createCityQuestNavigator({bounds,boxes:[{x:0,z:20,rx:15,rz:3}]});
 const r=n.search(a,b);assert.ok(r&&!r.reachable);assert.ok(r.points.at(-1).z<17);
});

import {BUILDINGS,BOUNDS} from '../src/station/city_layout.js';
import {expand} from '../src/station/city_expand.js';
import {cityBuildingFootprint} from '../src/station/city_modular.js';
test('actual current modular city footprint has a safe avenue route from pavement to story search area',()=>{
 const boxes=[...BUILDINGS,...expand().buildings].map(([k,x,z,flip])=>{
  const {a,b}=cityBuildingFootprint(k,flip);
  if(typeof x==='string')x=+x.slice(1)+(x[0]==='e'?-a/2:a/2);
  if(typeof z==='string')z=+z.slice(1)+(z[0]==='s'?-b/2:b/2);
  return {x,z,rx:a*.47,rz:b*.47};
 });
 const nav=createCityQuestNavigator({bounds:BOUNDS,boxes});
 const a={x:0,z:-203},b={x:0,z:5};
 assert.equal(nav.clear(a,b),false,'mast prevents a straight quest arrow');
 const route=nav.search(a,b);
 assert.ok(route?.reachable,'must route around authored buildings');
 for(let i=1;i<route.points.length;i++)assert.ok(nav.clear(route.points[i-1],route.points[i]));
});
