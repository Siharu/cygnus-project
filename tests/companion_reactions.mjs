import assert from 'node:assert/strict';
import {threat,interrupt,motionAt,perchFor,rescueTarget} from '../assets/companion/reactions.js';
const p={x:0,z:0},dog={x:1,z:1},a={x:1,z:0,mesh:{visible:true},atkT:.6,profile:{category:'husk'}};
const world={boxes:[],circles:[]};
const wall={x:1,z:.5,rx:.3,rz:.08};
assert.equal(rescueTarget([a],p,dog,world,100,false),undefined);
assert.equal(rescueTarget([a],p,dog,world,33,false),a);
assert.equal(rescueTarget([a],p,dog,world,100,true),a);
assert.equal(rescueTarget([a,{...a,x:2}],p,dog,world,100,false),a);
for(const change of [{stun:1},{mesh:{visible:false}},{developerSpawned:true},{kind:'infected_talk'},{phase:true},{x:7},{atkT:0},{profile:{category:'animal'}}]){
 assert(!threat({...a,...change},p,dog,world));
}
assert(!threat(a,p,dog,{boxes:[wall]}));
const seat={x:1,z:0,sprite:{visible:true},solid:{x:1,z:0,r:.3}};
assert.equal(perchFor(dog,[seat],{boxes:[],circles:[seat.solid]}),seat);
assert(!perchFor(dog,[seat],{boxes:[wall],circles:[]}));
assert.equal(motionAt('jump',.7).travel,1);
assert.equal(motionAt('jump',1.61).travel,0);
assert.equal(motionAt('bite',.20).jaw,2);
assert.equal(motionAt('bite',.25).jaw,3);
interrupt(a);assert.equal(a.atkT,0);assert.equal(a.stun,.85);assert(!threat(a,p,dog,world));
console.log('Companion reaction checks passed');

// Exercise the actual sprite update paths with a minimal scene adapter.
import {createShu} from '../assets/companion/companion.js';
import {createBimoActor} from '../assets/companion/bimo.js';
import {stubFrames} from '../assets/companion/model3d.js';
class Vec { set(x,y,z){Object.assign(this,{x,y,z});return this} applyQuaternion(){return this} }
class Geo {translate(){return this} rotateX(){return this}}
class Mesh {constructor(_,m){this.material=m;this.position=new Vec();this.scale=new Vec();this.rotation={};this.quaternion={copy(){}}}}
class Material {constructor(o){Object.assign(this,o)}}
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const opts={T:{Mesh,CanvasTexture:Material,MeshBasicMaterial:Material,MeshLambertMaterial:Material,Vector3:Vec,PlaneGeometry:Geo},frames:stubFrames(),sc:{add(){}},rnd:(()=>{let n=0;return ()=>((++n*37)%101)/101})()};
let yowls=0,hits=0;
const ctx={P:{x:0,z:0},zone:'field',mv:0,col(){},clamp(){},quat:{},canReact:true,turn:0};
const frame=i=>({tex:i,w:144,h:160,bx:72,by:150});
const cat=createShu({...opts,warningFrame:frame});
const tick=(o,c,n)=>{for(let i=0;i<n;i++)o.update(i/30,1/30,c)};
tick(cat,{...ctx,brace:{x:4,z:0,dist:4},yowl(){yowls++}},120);
assert.equal(yowls,1);
assert(cat.mesh.material.map>100);
tick(cat,ctx,22);
const bimo=createBimoActor({...opts,biteFrame:frame});
const enemy={x:-1,z:1};
tick(bimo,{...ctx,bite:{target:enemy,commit(){hits++;return true}}},10);
assert.equal(hits,1);assert.equal(bimo.mesh.material.map,3);
tick(bimo,ctx,12);
const ledge={x:bimo.state.x+1,z:bimo.state.z,height:.6};
tick(bimo,{...ctx,perch:ledge},39);
assert(Math.abs(bimo.mesh.position.x-ledge.x)<.05);
tick(bimo,{...ctx,perch:ledge},36);
assert(bimo.sh.visible);
assert(Math.abs(bimo.mesh.position.x-ledge.x)>.6);
console.log('Shu escalates once, Bimo bites once, perches and lands');
