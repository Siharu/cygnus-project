import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {buildRuinGeometry} from '../src/station/city_modular.js';
import {bakeRoofs} from '../src/env/roof_height.js';
import {treeFitsLots,treeVisualRadius,nearestClearSite,lampFitsLots,wireClearsLots,serviceWallPoint} from '../src/station/city_clearance.js';
import {supplySpriteMetrics,PROP_SIZE} from '../src/station/props.js';

test('ruin roof is a small supported corner, right wall actually shorter, collapsed slab below roof',()=>{
 const g=buildRuinGeometry(T);
 const p=g.getAttribute('position');
 const group=(k)=>g.groups.find(a=>a.materialIndex===k);
 const sample=(k)=>{const b=group(k);return Array.from({length:b.count},(_,i)=>[p.getX(b.start+i),p.getY(b.start+i),p.getZ(b.start+i)]);};
 const roof=sample(2);
 assert.ok(roof.every(([x,y,z])=>x<=-.039&&z<=.016&&y>.4));
 const left=Math.max(...sample(1).map(a=>a[1])),right=Math.max(...sample(0).map(a=>a[1]));
 assert.ok(left-right>.30);
 assert.ok(sample(8).every(a=>a[1]<-.4));
 // For transformed physical geometry, the open part really receives rain.
 const world=new T.Group(),m=new T.Mesh(g);m.userData.modularType='ruin';m.scale.set(7.4,6.6,5.6);m.position.y=3.3;world.add(m);
 const bounds={x0:-4,x1:4,z0:-3,z1:3},atlas=bakeRoofs(T,world,bounds,64,64);
 const at=(x,z)=>atlas.texture.image.data[Math.floor((z+3)/6*64)*64+Math.floor((x+4)/8*64)];
 assert.ok(at(-3,-2)>20,'supported back-left deck must shelter');assert.equal(at(2,1),0,'open fallen corner must not shelter');
});

test('canopy check catches a visually intersecting tree with a clear trunk and permits small nudge',()=>{
 const lot={x:0,z:0,a:8,b:6,h:9},tree={h:11,aspect:1.1,ax:.5};
 assert.ok(treeVisualRadius(tree.h,tree.aspect,tree.ax)>5);
 const fits=(x,z)=>treeFitsLots(x,z,tree.h,tree.aspect,tree.ax,[lot]);
 assert.equal(fits(6,0),false);
 const site=nearestClearSite(6,0,fits,4);
 assert.ok(site&&fits(...site));
 assert.ok(Math.hypot(site[0]-6,site[1])<=4);
});

test('lamp arm cannot pierce facade despite clear foot; directions facing the street remain valid',()=>{
 const lot={x:0,z:0,a:8,b:6,h:7};
 assert.equal(lampFitsLots(6,0,-1,0,3.6,1,[lot]),false);
 assert.equal(lampFitsLots(6,0,1,0,3.6,1,[lot]),true);
});
test('sagging wires respect building height; service ends on outward facade surface',()=>{
 const lot={x:0,z:0,a:8,b:6,h:7};
 assert.equal(wireClearsLots({x:-10,y:8,z:0},{x:10,y:8,z:0},2,[lot]),false);
 assert.equal(wireClearsLots({x:-10,y:11,z:0},{x:10,y:11,z:0},1,[lot]),true);
 const p=serviceWallPoint({x:-10,z:4},lot);
 assert.ok(Math.abs(p.x+4.035)<1e-7||Math.abs(p.z-3.035)<1e-7);
 assert.ok(p.y<lot.h);
});
test('native food world cell is physically small, floor anchored, consistent with indoor player scaling',()=>{
 for(const id of ['soda_can','tinned_food','bean_stew','energy_drink','instant_noodles','water_bottle','oat_crackers','snack_bar']){
  const q=supplySpriteMetrics(id),room=supplySpriteMetrics(id,true);
  assert.ok(q.size>0&&q.size<PROP_SIZE*.45,id);
  assert.ok(q.anchor>0&&q.anchor<.25,id);
  assert.ok(q.visibleHeight/2.215<.17,id);
  assert.equal(room.visibleHeight,q.visibleHeight*1.4);
  assert.ok(Math.abs(room.size/q.size-1.4)<1e-9);
 }
 assert.equal(supplySpriteMetrics('crowbar'),null);
});
