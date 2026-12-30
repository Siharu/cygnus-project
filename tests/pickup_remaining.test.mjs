import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {crateRimContact,heldPropPosition,legacyPickupGrip,pickupStanceCandidates,samplePickup} from '../src/station/pickup_presentation.js';
import {HUB} from '../src/station/interiors_hub_layout.js';
import {FURN} from '../src/station/furniture.js';
import {supplySpriteMetrics} from '../src/station/props.js';
import {collisionSegmentClear} from '../src/station/collision_navigation.js';
import {interiorItemColliders} from '../src/station/interior_collision.js';
import {canReachContact,projectContact} from '../src/station/interaction_contact.js';
import {drifterFacingCell} from '../src/station/drifter_motion.js';
import {createDrifterB8, b8SocketInLegacySpace} from '../src/station/drifter_b8.js';

const az=Math.PI/4,el=Math.atan(1/Math.sqrt(2)),h=2.215*1.4;
const right={x:Math.cos(az),y:0,z:-Math.sin(az)},up={x:-Math.sin(az)*Math.sin(el),y:Math.cos(el),z:-Math.cos(az)*Math.sin(el)};
const project=(player,center)=>projectContact(center,{...player,y:h/2},right,up,h);
const direction=(p,c)=>drifterFacingCell(Math.atan2((c.x-p.x)*right.x+(c.z-p.z)*right.z,-((c.x-p.x)*Math.sin(az)+(c.z-p.z)*Math.cos(az))*.577),0,{committed:true});
test('grip follows complete rope mesh without moving its authored geometry relative to the local loose end',()=>{
 const point={x:.32,y:.19,z:.4},hand={x:300.3,y:1.3,z:302.1},pos=heldPropPosition(hand,point);
 for(const k of ['x','y','z'])assert.ok(Math.abs(pos[k]+point[k]-hand[k])<1e-10);
});
test('crate remains static; rim target is a physical edge rather than the solid center, and only actual new native loot art is supported',()=>{
 for(const id of ['shed','depot']){
  const q=HUB.ROOMS[id].io.find(q=>q.t==='pry'),item=FURN[id].find(it=>it.id===q.pryId);
  assert.equal(item.k,'crate_wood_closed');assert.ok(item.solid);
  assert.equal(item.x,q.dx);assert.equal(item.z,q.dz);
  const center={x:q.dx,z:q.dz};
  const target=crateRimContact(center,{x:q.dx+2,z:q.dz+1});
  assert.ok(Math.abs(target.x-center.x-.72)<1e-8);assert.ok(target.y>0);
  for(const it of q.loot){
   assert.ok(supplySpriteMetrics(it.id,true),'native sprite sizing: '+it.id);
   assert.ok(readFileSync(new URL('../assets/game/props/'+it.id+'.png',import.meta.url)).length>100);
  }
 }
});
test('actual room placement offers at least one legal grip stance for each missing pickup/search case',()=>{
 const cases=[
  {id:'shed',q:{x:2.1,z:1.35},center:{x:2.42,y:.255,z:1.75},action:'gather'},
  {id:'shed',q:{x:-.9,z:-.8},center:{x:-.9+.378*up.x,y:.378*up.y,z:-.8+.378*up.z},action:'gather'},
  ...['shed','depot'].map(id=>{const c=HUB.ROOMS[id].io.find(q=>q.t==='pry');return {id,q:{x:c.dx,z:c.dz},action:'reach',crate:true};})
 ];
 for(const {id,q,center,action,crate} of cases){
  const L=HUB.ROOMS[id],boxes=[...L.items,...FURN[id]].flatMap(it=>interiorItemColliders(it));
  const start={x:L.spawn[0],z:L.spawn[1]};
  const candidates=pickupStanceCandidates(q,crate?q:center,{radii:crate?[1.45,1.6,1.75,1.9,2.1]:[.4,.6,.8,1,1.2]});
  const valid=candidates.filter(p=>{
   const c=crate?crateRimContact(q,p):center;
   return Math.abs(p.x)<=L.irx-.05&&Math.abs(p.z)<=L.irz-.05&&collisionSegmentClear(p,p,boxes,[],.4)&&canReachContact(p,c,1.4)&&legacyPickupGrip(action,direction(p,c),project(p,c),4);
  });
  assert.ok(valid.length,id+' '+action+' '+JSON.stringify(center));
  const nearby=valid[0];
  const reroute=pickupStanceCandidates(nearby,crate?q:center,{radii:crate?[1.45,1.6,1.75,1.9,2.1]:[.4,.6,.8,1,1.2]});
  assert.ok(reroute.some(p=>collisionSegmentClear(nearby,p,boxes,[],.4)&&Math.hypot(p.x-nearby.x,p.z-nearby.z)<.01));
 }
});
test('B8 target guard accepts actual signature palms at grasp frames, never midpoint-only or stale row',()=>{
 const m=JSON.parse(readFileSync(new URL('../assets/game/drifter_b8/manifest-signature-v4.json',import.meta.url)));
 const s=JSON.parse(readFileSync(new URL('../assets/game/drifter_b8/'+m.interactionSockets,import.meta.url)));
 const rig=createDrifterB8({}, {manifest:m,sockets:s});
 for(const kind of ['reach','gather'])for(let d=0;d<8;d++){
  const spec=m.motions[kind],row=s[kind][d],mid=row[Math.floor((row.length-1)/2)];
  // A mean/center target is insufficient: any accepted target has an actual
  // palm within six pixels during the real grasp frame window.
  for(const raw of [mid.left,mid.right,mid.center]){
   const target=b8SocketInLegacySpace(raw,spec);
   if(!rig.canPickupTarget(kind,d,target))continue;
   const first=Math.floor((kind==='gather'?.4:.375)*spec.frames),last=Math.floor((kind==='gather'?.6:.625)*spec.frames);
   assert.ok(row.slice(first,last+1).some(f=>[f.left,f.right].some(raw=>{const p=b8SocketInLegacySpace(raw,spec);return p&&Math.hypot(p.x-target.x,p.y-target.y)<=6;})));
  }
  assert.equal(rig.canPickupTarget(kind,d,{x:999,y:999}),false);
 }
 const stale=createDrifterB8({}, {manifest:m,sockets:{...s,gather:s.gather.map(row=>row.slice(0,-1))}});
 assert.equal(stale.canPickupTarget('gather',0,{x:0,y:90}),false);
});

test('a successful rope pickup can clear near without throwing after inspection',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 const a=source.indexOf('const inspected=near;if(G.inspect(inspected))'),b=source.indexOf('if(near.kind)',a);
 assert.ok(a>=0&&b>a);
 const invoke=new Function('q',`let near=q;const G={inspect(target){target.take?.();near=null;return true;},cliffRopeState(){return 'rope'}},CLIFF={setRope(){}};${source.slice(a,b)}`);
 assert.doesNotThrow(()=>invoke({cliffRopeCoil:true,take(){}}));
 assert.doesNotThrow(()=>invoke({cliffAnchor:true}));
});
