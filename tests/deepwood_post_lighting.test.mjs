import test from 'node:test';
import assert from 'node:assert/strict';
import {createLightSystem,sceneOwnsLighting,ATMOSPHERE_GLSL,CLOUD_SHADOW_GLSL} from '../src/env/light.js';
import fs from 'node:fs';

test('Only the physically lit Deepwood and clearing outdoor scenes opts out of duplicate display grading',()=>{
 const system=createLightSystem();
 const env={cloud:{coverage:.5,offsetX:0,offsetZ:0},wx:{mist:.1,rain:.1,storm:0,fog:0}};
 const cam={isOrthographicCamera:true,updateMatrixWorld(){}};
 const pu={uNativeLighting:{value:0},uExperimentGrade:{value:0},uPer:{value:0},ck:{value:0}};
 system.state.cloudShadowStrength=.4;
 for(const map of [0,1,2,3,4,5,6,7,8,9,0]){
   system.updatePostCloud({env,cam,pu,outd:true,map});
   assert.equal(pu.uNativeLighting.value,(map===8||map===9)?1:0);
   assert.equal(sceneOwnsLighting(map),map===8||map===9);
   assert.equal(pu.ck.value,.4,'physical cloud shadow still active');
   assert.equal(pu.uExperimentGrade.value,map===6||map===7?1:0);
 }
 for(const map of [8,9]){
   system.updatePostCloud({env,cam,pu,outd:false,map});
   assert.equal(pu.uNativeLighting.value,0);
   system.updatePostCloud({env,cam,pu,outd:true,map,hang:true});
   assert.equal(pu.uNativeLighting.value,0);
 }
});
test('Depth-based mist and real directional beams remain outside optional grade',()=>{
 assert.match(CLOUD_SHADOW_GLSL,/uniform float [^;]*uNativeLighting/);
 assert.match(ATMOSPHERE_GLSL,/if\(uNativeLighting<\.5\) c = mix\(c,film/);
 assert.match(ATMOSPHERE_GLSL,/if\(!room && uNativeLighting<\.5\)/);
 assert.match(ATMOSPHERE_GLSL,/c=mix\(c,air\*/);
 assert.match(ATMOSPHERE_GLSL,/if\(uAir\.x==2\. && uBeam\.z>/);
 const source=fs.readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 assert.match(source,/uNativeLighting:\{value:0\}/);
 assert.match(source,/pu\.uNativeLighting\.value=0;pu\.uNaturalDay\.value=0;pu\.ck\.value=0;/);
 assert.match(source,/if\(uNativeLighting<\.5\)\{\nvec3 beforeLegacyFrame=c;\nc=mix\(c,vec3\(dot\(c/);
});
test('Deepwood uses actual distance focus instead of blurring high mountain heads by screen height',()=>{
 const source=fs.readFileSync(new URL('../src/env/light.js',import.meta.url),'utf8');
 assert.match(source,/if\(uNativeLighting>\.5 && uPer>\.5 && uHasDepth && uAir\.x==2\.\)/);
 assert.match(source,/float viewDist=length\(at\.xyz\/max\(at\.w,\.000001\)-uCP\)/);
 assert.match(source,/if\(sceneDepth>=\.999999\)defocus=0\./);
});
