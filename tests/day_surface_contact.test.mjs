import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createDayContactField,DAY_CONTACT_GLSL,DAY_SURFACE_GLSL} from '../src/station/wet.js';
import {sampleDayNight} from '../src/station/day_night.js';

test('local daylight contact texture records actual footprints with soft, bounded non-accumulating overlap',()=>{
 const bounds={x0:-10,z0:-20,x1:14,z1:12,width:96,height:128};
 const field=createDayContactField(T,bounds);
 const {texture,region}=field;
 const {data,width,height}=texture.image;
 assert.equal(texture.format,T.RedFormat);
 assert.equal(data.length,96*128);
 assert.deepEqual(region.toArray(),[-10,-20,1/24,1/32]);
 const read=(x,z)=>data[Math.floor((z-bounds.z0)*height/(bounds.z1-bounds.z0))*width+Math.floor((x-bounds.x0)*width/(bounds.x1-bounds.x0))]/255;
 assert.equal(read(0,0),0);
 field.stamp(0,0,2,1,.7);
 assert.ok(read(0,0)>.6);
 assert.ok(read(1,0)>0&&read(1,0)<read(0,0));
 assert.equal(read(3,0),0);assert.equal(read(0,2),0);
 const before=data.slice();
 for(let n=0;n<30;n++)field.stamp(0,0,2,1,.7);
 assert.deepEqual(data,before,'overlap is maximum rather than multiplying shadows');
 field.stamp(10,-15,3,2,.65,true);
 assert.ok(read(11.5,-14)>.1);
 assert.ok(read(6,-15)===0);
 field.stamp(200,200,3,3,.9);
 assert.ok(data.every(v=>v<=Math.round(.7*255)));
 field.finish();assert.ok(texture.version>0);
});

test('daylight shading is gated out of dawn/dusk and black rain, with one texture sample and no fragment loops',()=>{
 assert.match(DAY_SURFACE_GLSL,/smoothstep\(\.48,\.88,day\)/);
 assert.match(DAY_SURFACE_GLSL,/1\.-smoothstep\(\.18,\.78,twil\)/);
 assert.match(DAY_SURFACE_GLSL,/1\.-clamp\(black,0\.,1\.\)/);
 assert.match(DAY_SURFACE_GLSL,/smoothstep\(\.31,\.61,sunY\)/);
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 const gate=(h,black=0)=>{const s=sampleDayNight(h);return smooth(.48,.88,s.daylight)*(1-smooth(.18,.78,s.twilight))*(1-black)*smooth(.31,.61,s.sunDir[1]);};
 for(const hour of [0,6,7,7.5,17.5,18,19,23])assert.equal(gate(hour),0,'hour '+hour);
 assert.ok(gate(12)>.99);assert.equal(gate(12,1),0);
 assert.match(DAY_SURFACE_GLSL,/return mix\(c,mix\(soil,subdued,clamp\(vegetation,0\.,1\.\)\),amount\)/);
 assert.equal((DAY_CONTACT_GLSL.match(/texture2D\(/g)||[]).length,1);
 assert.doesNotMatch(DAY_CONTACT_GLSL,/\bfor\s*\(/);
});
