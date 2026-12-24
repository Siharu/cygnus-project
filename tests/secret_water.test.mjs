import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createSkyUniforms} from '../src/station/city_sea.js';
import {createSecretBedField,createSecretWater,SECRET_WATER_FRAGMENT} from '../src/station/secret_water.js';
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([-2,.14,-1, 0,-.13,-1, 2,-.80,-1, -2,.2,1, 0,-.4,1, 2,-1,1],3));
test('clearing water signed depth indexes the actual terrain lattice row-major',()=>{
 const b=createSecretBedField(T,geo,2,1,-.13);
 assert.deepEqual(b.start.toArray(),[-2,-1]);assert.deepEqual(b.span.toArray(),[4,2]);assert.deepEqual(b.grid.toArray(),[3,2]);
 for(let i=0;i<6;i++)assert.ok(Math.abs(b.sampleVertex(i)-(-.13-geo.attributes.position.getY(i)))<.009);
 assert.equal(b.texture.flipY,false);assert.throws(()=>createSecretBedField(T,geo,1,1,-.13));b.dispose();
});
test('pools share the weather and signed terrain field but keep actual individual bounds',()=>{
 const skyU=createSkyUniforms(T),mirrorReady={value:0},w=createSecretWater(T,{skyU,terrain:geo,cols:2,rows:1,waterY:-.13,origin:[8000,8000],mirrorTexture:new T.Texture(),mirrorVP:new T.Matrix4(),mirrorReady});
 const a=w.material({x:0,z:0,rx:1,rz:2}),b=w.material({x:4,z:5,rx:2,rz:1});
 assert.notEqual(a.uniforms.uPool,b.uniforms.uPool);assert.equal(a.uniforms.uBed,b.uniforms.uBed);assert.equal(a.uniforms.uMirrorReady,mirrorReady);
 w.update({windNow:4,wdx:0,wdz:1,rain:.7},10);assert.ok(a.uniforms.uWaterMotion.value.z>.5);assert.equal(a.uniforms.uWaterTime.value,10);
 w.update({windNow:4,wdx:0,wdz:1,rain:.7},11,{sway:false});assert.equal(a.uniforms.uWaterTime.value,0);assert.equal(a.uniforms.uWaterMotion.value.x,0);
 w.update({rain:0,windNow:0},12,{eventRain:.82});assert.equal(a.uniforms.uWaterMotion.value.y,.82);
 a.dispose();b.dispose();w.dispose();
});
test('native water uses weather sky and mirror reflectance, not an event hue wash',()=>{
 assert.match(SECRET_WATER_FRAGMENT,/signedDepth=texture2D\(uBed/);assert.match(SECRET_WATER_FRAGMENT,/waterChop\(local/);assert.match(SECRET_WATER_FRAGMENT,/waterRain\(local/);assert.match(SECRET_WATER_FRAGMENT,/skyCol\(refl/);
 assert.match(SECRET_WATER_FRAGMENT,/inside\*uMirrorReady/);assert.match(SECRET_WATER_FRAGMENT,/uEvent\*\.60/);assert.doesNotMatch(SECRET_WATER_FRAGMENT,/c\s*=\s*mix\(c,c\s*\*/);
});
test('rear tarn alone is blood-sensitive; threat and pond impulses stay bound to native mirror/depth',()=>{
 const w=createSecretWater(T,{skyU:createSkyUniforms(T),terrain:geo,cols:2,rows:1,waterY:-.13,mirrorTexture:new T.Texture(),mirrorVP:new T.Matrix4(),mirrorReady:{value:1}});
 const side=w.material({x:-1,z:0,rx:1,rz:1}),rear=w.material({x:1,z:0,rx:1,rz:1,blood:true});
 assert.equal(side.uniforms.uBloodPool.value,0);assert.equal(rear.uniforms.uBloodPool.value,1);
 w.setThreat(.92);assert.equal(rear.uniforms.uPondThreat.value,.92);
 w.update({},2);w.disturb('pond-emerge',.8,-.5);w.update({},2.6);
 assert.ok(Math.abs(rear.uniforms.uPondPulse.value.z-.6)<1e-6);assert.equal(rear.uniforms.uPondPulse.value.w,1);
 assert.match(SECRET_WATER_FRAGMENT,/blood=uBloodPool\*smoothstep/);
 assert.match(SECRET_WATER_FRAGMENT,/impulse=uBloodPool\*uPondPulse.w/);
 assert.match(SECRET_WATER_FRAGMENT,/mix\(waterColour,csky,reflectance\*mix/);
 w.update({},3,{sway:false});assert.equal(rear.uniforms.uPondPulse.value.w,0);
 w.clearDisturbance();w.setThreat(0);assert.equal(rear.uniforms.uPondThreat.value,0);assert.equal(rear.uniforms.uPondPulse.value.w,0);
 side.dispose();rear.dispose();w.dispose();
});
