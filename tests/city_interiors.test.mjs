import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {CITY_INTERIORS,isCityInterior} from '../src/station/city_interiors.js';
import {HUB,hubAssetPath} from '../src/station/interiors_hub_layout.js';
import {getInteriorEnv,resolveInteriorId} from '../src/env/maps_env.js';

test('city room IDs restore through the saved HUB room and have sealed local exposure',()=>{
 for(const [id,room] of Object.entries(CITY_INTERIORS)){
  assert.equal(isCityInterior(id),true);
  assert.equal(HUB.ROOMS[id],room);
  assert.equal(getInteriorEnv(2,resolveInteriorId(9,id)).door.exterior,true);
  assert.deepEqual(getInteriorEnv(2,id).leaks,[]);
  assert.ok(getInteriorEnv(2,id).baseOpenness<.3);
  for(const it of room.items)assert.ok(existsSync(new URL('../'+hubAssetPath(it.k,it.prop),import.meta.url)),it.k);
 }
 assert.equal(isCityInterior('city_underground'),false);
});
test('each sprite interior has an unblocked return aisle and inspect points connected to its entrance',()=>{
 for(const [id,room] of Object.entries(CITY_INTERIORS)){
  const stands=(x,z)=>Math.abs(x)<room.irx && Math.abs(z)<room.irz &&
    !room.items.some(i=>i.solid&&Math.abs(i.x-x)<i.solid[0]+.36&&Math.abs(i.z-z)<i.solid[1]+.36);
  const [sx,sz]=room.spawn,[ex,ez]=room.exit;
  assert.ok(stands(sx,sz)&&stands(ex,ez),id+' entry/exit');
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]],q=[[0,0]],seen=new Set(['0,0']);
  for(let i=0;i<q.length;i++)for(const [dx,dz] of dirs){
    const [x,z]=[q[i][0]+dx,q[i][1]+dz],k=x+','+z;
    if(!seen.has(k)&&stands(sx+x*.25,sz+z*.25)){seen.add(k);q.push([x,z]);}
  }
  for(const [x,z] of [[ex,ez],...room.io.map(o=>[o.dx,o.dz])]){
    assert.ok(q.some(([a,b])=>Math.hypot(sx+a*.25-x,sz+b*.25-z)<.42),id+' reachable '+[x,z]);
  }
 }
});
test('a stock item is tracked by permanent per-room pickup ID',()=>{
 const supplies=Object.values(CITY_INTERIORS).flatMap(r=>r.io.filter(o=>o.t==='c'));
 assert.equal(new Set(supplies.map(o=>o.takeKey)).size,supplies.length);
 for(const o of supplies)assert.ok(Object.values(CITY_INTERIORS).some(r=>r.items.some(i=>i.id===o.propId)));
});
test('city shells meet at every floor and corner, with real window geometry or a matching window card',()=>{
 for(const [id,r] of Object.entries(CITY_INTERIORS)){
  const floors=r.items.filter(i=>i.layer==='floor'),walls=r.items.filter(i=>i.layer==='wall');
  const xs=[...new Set(floors.map(i=>i.x))].sort((a,b)=>a-b);
  const zs=[...new Set(floors.map(i=>i.z))].sort((a,b)=>a-b);
  const hx=(xs.at(-1)-xs[0]+r.flatFloor)/2,hz=(zs.at(-1)-zs[0]+r.flatFloor)/2;
  assert.equal(floors.length,xs.length*zs.length,id);
  assert.deepEqual(walls.filter(i=>Math.abs(i.z+hz)<.001).map(i=>i.x).sort((a,b)=>a-b),xs,id+' back wall pitch');
  assert.deepEqual(walls.filter(i=>Math.abs(i.x+hx)<.001).map(i=>i.z).sort((a,b)=>a-b),zs,id+' left wall pitch');
  assert.equal(walls.length,xs.length+zs.length);
  assert.ok(walls.every(w=>!/(?:door|depot|booth|frost|roller)/.test(w.k)),id+' civilian walls no false doors');
  const env=getInteriorEnv(2,id),win=env.windows[0];
  assert.ok(Math.abs(win.pos[2]+hz)<.2,'window on actual back wall');
  assert.deepEqual(win.facing,[0,0,-1]);
  if(id==='city_flat')assert.ok(win.card);
  else {
   assert.equal(r.flatFloor,3.5,'native module pitch');
   assert.ok(walls.filter(w=>w.x===-hx).every(w=>w.flip===true));
   assert.ok(walls.filter(w=>w.z===-hz).every(w=>!w.flip));
   assert.ok(walls.some(w=>w.k.endsWith('_window')&&w.x===win.pos[0]&&w.z===-hz));
  }
  assert.ok(Math.abs(r.exit[1]-hz)<.85,'exit on cutaway front edge');
  for(const prop of r.items.filter(i=>i.solid)){
   const [a,b]=prop.solid;
   assert.ok(Math.abs(prop.x)+a<hx+.01&&Math.abs(prop.z)+b<hz+.01,id+' contained footprint '+prop.k);
  }
  const props=r.items.filter(i=>i.solid);
  for(let i=0;i<props.length;i++)for(let j=i+1;j<props.length;j++){
   const a=props[i],b=props[j],overlap=Math.abs(a.x-b.x)<a.solid[0]+b.solid[0]&&Math.abs(a.z-b.z)<a.solid[1]+b.solid[1];
   assert.ok(!overlap,id+' intersecting furniture '+a.k+' and '+b.k);
  }
  for(const item of r.items.filter(i=>i.id?.startsWith('city-supply-'))){
   assert.equal(item.y??0,0,'grounded stock');
   assert.ok(!props.some(p=>Math.abs(item.x-p.x)<p.solid[0]&&Math.abs(item.z-p.z)<p.solid[1]));
  }
 }
});
test('native desk phone is full furniture, not a second miniature desk sitting on another one',()=>{
 const desk=CITY_INTERIORS.city_office.items.find(i=>i.k==='desk_phone');
 assert.ok(desk.W>3&&desk.y===undefined&&desk.solid[0]>1.9);
 for(const id of ['city_shop','city_office']){
  const counter=CITY_INTERIORS[id].items.find(i=>i.k==='booth_p_guard_desk');
  assert.ok(Math.abs(counter.solid[1]/counter.solid[0]-1.87)<.05,'scale preserves native guard desk axis ratio');
 }
});

test('each city room has a distinct painted detail group without energized fixtures',()=>{
 const groups={city_shop:['shelf_archive','wall_clock','paper_stack'],city_flat:['cottage_p_bed','rug','books_stack'],city_office:['filing_cabinet','office_chair','trash_can']};
 for(const [id,room] of Object.entries(CITY_INTERIORS)){
  assert.ok(groups[id].every(k=>room.items.some(i=>i.k===k)),id+' art identity');
  assert.ok(room.items.every(i=>!i.k.endsWith('_on')),id+' no restored power');
  for(const it of room.items.filter(i=>i.layer==='wallart')){
   assert.ok(it.y>2.5&&it.y<3.3,id+' mounted at human scale');
   assert.ok(Math.abs(it.x+room.irx)<.5||Math.abs(it.z+room.irz)<.5,id+' attached to wall');
  }
 }
});
