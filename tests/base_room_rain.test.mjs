import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import { roofDripPose, createBaseIndoorRain } from '../src/station/base_room_rain.js';
import { BASE_INTERIOR_ENV, BASE_INTERIORS, BASE_LOCATION_DEFS } from '../src/station/base_interiors_layout.js';
import { stationPositionClear } from '../src/station/station_collision.js';

test('roof drop accelerates from a seam to the floor before a growing impact ring',()=>{
  const p1=roofDripPose(.1,.82),p2=roofDripPose(.3,.82),p3=roofDripPose(.5,.82);
  assert.ok(p1.y>p2.y&&p2.y>p3.y&&p3.y>.045);
  assert.ok(p1.y-p2.y<p2.y-p3.y,'gravity accelerates the falling drop');
  assert.ok(p3.head-p3.y>p1.head-p1.y);
  const r1=roofDripPose(.70,.82),r2=roofDripPose(.89,.82);
  assert.equal(r1.drop,0);assert.ok(r1.ripple>r2.ripple&&r2.radius>r1.radius);
  const dry=roofDripPose(.7,0);assert.equal(dry.drop,0);assert.equal(dry.ripple,0);
});
test('the base leaks are localized on clear exposed floor, never inside furniture or an exit',()=>{
  for(const desc of BASE_INTERIOR_ENV){
    const r=BASE_INTERIORS[desc.id],boxes=r.items.filter(i=>i.solid).map(i=>({x:i.x,z:i.z,rx:i.solid[0],rz:i.solid[1]}));
    assert.equal(desc.leaks.length,2);
    for(const leak of desc.leaks){
      const [x,z]=leak.pos;
      assert.ok(stationPositionClear(x,z,.3,boxes,[],-r.irx,r.irx,-r.irz,r.irz));
      assert.ok(Math.hypot(x-r.exit[0],z-r.exit[1])>1);
    }
  }
});
test('dry rooms allocate hidden, remain local, and animate droplets and splashes only during rain',()=>{
  const g=new T.Group(),desc=BASE_INTERIOR_ENV[0],fx=createBaseIndoorRain(T,g,desc),root=g.children[0];
  assert.equal(g.children.length,1);assert.equal(root.name,'army-roof-leaks');assert.equal(root.children.length,6);
  fx.update(0,{wx:{rain:0}},true);assert.equal(root.visible,false);
  let drops=false,rings=false;
  for(let i=1;i<200;i++){
    fx.update(i*.04,{wx:{rain:.88}},true);
    drops ||= root.children.some(o=>o.isLine&&o.visible);
    rings ||= root.children.some(o=>o.geometry?.type==='RingGeometry'&&o.visible);
  }
  assert.equal(root.visible,true);assert.ok(drops);assert.ok(rings);
  for(let i=200;i<1200;i++)fx.update(i*.04,{wx:{rain:0}},true);
  assert.equal(root.visible,false,'roof stops dripping; wet patch drains after a storm');
  fx.update(48.5,{wx:{rain:1}},false);assert.equal(root.visible,false,'rain switch hides roof treatment');
});
test('wall and window pieces are the exact shared native kit and match top edge heights and tile pitch',()=>{
  for(const style of ['army','camp']){
    const d=BASE_LOCATION_DEFS[style+'_wall'],w=BASE_LOCATION_DEFS[style+'_window'];
    const top=it=>(1-it.c)*it.W*it.h/it.w;
    assert.ok(Math.abs(top(d)-top(w))<.04);
  }
  for(const r of Object.values(BASE_INTERIORS)){
    const floor=r.items.filter(i=>i.layer==='floor'),walls=r.items.filter(i=>i.layer==='wall');
    assert.ok(floor.every(i=>i.k.startsWith('army_')||i.k.startsWith('camp_')));
    const back=walls.filter(i=>!i.flip),left=walls.filter(i=>i.flip);
    const cols=new Set(floor.map(i=>i.x)).size,rows=new Set(floor.map(i=>i.z)).size,S=r.flatFloor;
    assert.equal(back.length,cols);assert.equal(left.length,rows);
    assert.ok(back.every((it,i)=>it.x===(i-(cols-1)/2)*S&&it.z===-rows*S/2));
    assert.ok(left.every((it,i)=>it.z===(i-(rows-1)/2)*S&&it.x===-cols*S/2));
    assert.ok(walls.every(it=>/^(army|camp)_(wall|window)$/.test(it.k)),'no false door panels in the two cutaway walls');
    assert.ok(r.items.every(i=>i.k!=='cottage_p_table'),'no cottage-only rug and steam dress trigger');
  }
});
