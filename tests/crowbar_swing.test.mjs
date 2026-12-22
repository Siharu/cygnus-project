import test from 'node:test';
import assert from 'node:assert/strict';
import {crowbarSwingPose} from '../src/station/crowbar_swing.js';
import {crowbarMetal,CROWBAR_SIDE_PAD} from '../src/station/drifter_crowbar.js';
import {MELEE_CFG} from '../src/station/combat_melee.js';
const diff=(a,b)=>Math.abs((((a-b)%360)+540)%360-180);
test('armed quick and heavy attacks coil, rotate through contact and follow through instead of pointing forward',()=>{
 for(const [heavy,spec] of [[false,MELEE_CFG.quick],[true,MELEE_CFG.heavy]])for(const d of [2,6]){
  const coil=crowbarSwingPose(d,spec.windup*.53,heavy),contact=crowbarSwingPose(d,spec.windup+.04,heavy),follow=crowbarSwingPose(d,spec.windup+spec.active+.045,heavy);
  assert.notEqual(coil.dir,d);assert.equal(contact.stage,'active');
  assert.ok(diff(coil.weapon.angle,contact.weapon.angle)>30);
  assert.ok(diff(coil.weapon.angle,follow.weapon.angle)>70);
  assert.notEqual(coil.dir,follow.dir);
  assert.equal(crowbarSwingPose(d,spec.windup+spec.active+spec.recovery-.02,heavy).state,'idle');
  assert.equal(crowbarSwingPose(d,spec.windup+spec.active+spec.recovery+.01,heavy),null);
 }
});
test('charge raises the bar and transitions smoothly into heavy coil, without contact or damage',()=>{
 const charge=crowbarSwingPose(2,0,true,.35),wind=crowbarSwingPose(2,0,true);
 assert.equal(charge.stage,'charge');assert.equal(charge.dir,wind.dir);assert.equal(charge.frame,wind.frame);
 assert.ok(diff(charge.weapon.angle,wind.weapon.angle)<5);
});
test('all sampled armed swing silhouettes fit the existing padded texture, including all eight facings',()=>{
 const margin=16,w=66+2*CROWBAR_SIDE_PAD+margin*2,h=98+margin*2;
 for(const heavy of [false,true])for(let dir=0;dir<8;dir++)for(let k=0;k<33;k++){
  const p=crowbarSwingPose(dir,k/30,heavy);if(!p)continue;
  const raw=crowbarMetal(w,h,{...p.weapon,x:p.weapon.x+CROWBAR_SIDE_PAD+margin,y:p.weapon.y+margin});
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(raw[(y*w+x)*4+3])assert.ok(x>=margin&&x<w-margin&&y>=margin&&y<h-margin,'clipped '+heavy+':'+dir+':'+k);
 }
});
