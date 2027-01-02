import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {meadowSlopeTexture} from '../src/station/meadow_light.js';
import {villageElevationLocal} from '../src/station/village_layout.js';

test('Changing sun azimuth reverses the lit side of a slope at constant elevation',()=>{
 const tex=meadowSlopeTexture(T,(x,z)=>.4*x-.3*z);
 const data=tex.image.data;
 const n=new T.Vector3(data[0]/127.5-1,1,data[1]/127.5-1).normalize();
 assert.ok(n.distanceTo(new T.Vector3(-.4,1,.3).normalize())<.008);
 assert.ok(n.dot(new T.Vector3(-1,1,0))>n.dot(new T.Vector3(1,1,0)));
 tex.dispose();
});
test('The field around Drifter contains slopes facing both directions',()=>{
 const tex=meadowSlopeTexture(T,villageElevationLocal);
 const data=tex.image.data;
 let left=0,right=0;
 for(let i=132;i<204;i++)for(let j=84;j<156;j++){
   const z=data[4*(384*j+i)+1]/127.5-1;
   if(z<-.15)left++;if(z>.15)right++;
 }
 assert.ok(left>100&&right>100);
 tex.dispose();
});
