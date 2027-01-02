import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {localPlatePoint,createPlateShadowGeometry} from '../src/env/sprite_relief_geometry.js';
import {isoRotation} from '../src/station/tide/native.js';
import {surfaceOcclusionUniforms,SURFACE_OCCLUSION_GLSL} from '../src/env/surface_occlusion.js';
import {bindSpriteSurfaceLight} from '../src/env/sprite_surface_light.js';
import {readFileSync} from 'node:fs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} != ${b}`);
test('authored relief reconstructs real world height and anchor for all eight directions',()=>{
 const h=13,pivot=.2625,s=1.03,r=isoRotation(T),eye=new T.Vector3(1,1,1).normalize();
 for(let face=0;face<8;face++){
  const angle=face*Math.PI/4;
  const source=[32,8,48]; // x,z,y
  const v=new T.Vector3(...localPlatePoint(...source,face,s,pivot)).multiplyScalar(h).applyQuaternion(r);
  v.addScaledVector(eye,pivot*h*Math.sqrt(2));
  v.add(new T.Vector3(0,(.5-pivot)*h,0).applyQuaternion(r));
  near(v.x,(source[0]*Math.cos(angle)-source[1]*Math.sin(angle))*s*h/160);
  near(v.z,(source[0]*Math.sin(angle)+source[1]*Math.cos(angle))*s*h/160);
  near(v.y,source[2]*s*h/160);
 }
});
test('source primitive proxy retains a hollow arch with actual depth',()=>{
 const shapes=JSON.parse(readFileSync(new URL('../assets/game/drift/shore_shapes.json',import.meta.url)));
 assert.equal(shapes.length,8);
 const h=createPlateShadowGeometry(T,shapes[0],0,1.03);
 assert.ok(h.attributes.position.count>100);assert.ok(h.index.count>100);
 h.computeBoundingBox();
 assert.ok(h.boundingBox.max.z-h.boundingBox.min.z>.2);
 assert.ok(!Number.isNaN(h.boundingSphere.radius));
});
test('material uses exact normal image and same world shadow atlas references',()=>{
 const mat=new T.MeshBasicMaterial();
 const shared={uFixedDepth:{value:new T.Texture()},uFixedVP:{value:new T.Matrix4()},uObjectShade:{value:1},uGroundShadowSoft:{value:1}};
 const sun={value:new T.Vector3(0,1,0)};
 const U={uSunWorld:sun,uMoonWorld:sun,uDay:{value:1},uTwil:{value:0},uRain:{value:0},surfaceShadowUniforms:shared};
 assert.equal(bindSpriteSurfaceLight(T,mat,{width:160,height:160},U,{width:160,height:160}),true);
 const sh={vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader,uniforms:{}};
 mat.onBeforeCompile(sh,null);
 assert.equal(sh.uniforms.uSpriteHasNormals.value,1);
 assert.equal(sh.uniforms.uSurfaceDepth,shared.uFixedDepth);
 assert.equal(sh.uniforms.uSurfaceVP,shared.uFixedVP);
 assert.match(sh.fragmentShader,/surfaceOcclusion\(actual/);
 assert.match(sh.vertexShader,/reliefModel\*vec4\(0\.,0\.,1\.,0\.\)/);
});

import {authoredFoundationFeet,footprintDistance} from '../src/env/sprite_relief_geometry.js';
test('two authored foundations preserve arch opening and rotate with the source art',()=>{
 const [l,r]=authoredFoundationFeet('drift_arch_0',-7,89,13);
 near(l.x,-7-32*1.03*13/160);near(r.x,-7+32*1.03*13/160);
 assert.ok(footprintDistance(l,-7,89)>1.5&&footprintDistance(r,-7,89)>1.5);
 const [a,b]=authoredFoundationFeet('drift_arch_2',-7,89,13);
 near(a.x,-7);near(b.x,-7);near(b.z-a.z,2*32*1.03*13/160);
});
