import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {oceanWaveData,createOceanUniforms,OCEAN_SURFACE_GLSL} from '../src/station/ocean_surface.js';

test('Ocean wave spectrum is deterministic, bounded and varies at close and broad scales',()=>{
 const data=oceanWaveData(),second=oceanWaveData();
 assert.deepEqual(data,second);
 assert.equal(data.length,256*256*4);
 assert.throws(()=>oceanWaveData(123),RangeError);
 for(let c=0;c<4;c++){
  let min=255,max=0,sum=0,sum2=0;
  for(let i=c;i<data.length;i+=4){const v=data[i];min=Math.min(min,v);max=Math.max(max,v);sum+=v;sum2+=v*v}
  const mean=sum/(256*256),sd=Math.sqrt(sum2/(256*256)-mean*mean);
  assert.ok(min<100&&max>155,`channel ${c}: ${min}..${max}`);
  assert.ok(sd>=13,`non-flat relief channel ${c}: ${sd}`);
  assert.ok(Math.abs(mean-128)<138*.2,`balanced channel ${c}: ${mean}`);
 }
 // Texture is truly periodic: the seam's average first derivative must
 // compare to the neighboring texels, not a large step at repeat boundaries.
 const at=(x,y,c)=>data[(y*256+x)*4+c],diff=(x1,y1,x2,y2,c)=>Math.abs(at(x1,y1,c)-at(x2,y2,c));
 let seam=0,normal=0;
 for(let y=0;y<256;y++)for(let c=0;c<4;c++){
  seam+=diff(255,y,0,y,c)+diff(y,255,y,0,c);
  normal+=diff(127,y,128,y,c)+diff(y,127,y,128,c);
 }
 assert.ok(seam<normal*1.35,`discontinuous seam ${seam} vs ${normal}`);
});
test('All oceans reuse one mip-filtered texture with world-space wind and quality tiers',()=>{
 const a=createOceanUniforms(T).uOceanWaves.value,b=createOceanUniforms(T).uOceanWaves.value;
 assert.equal(a,b);assert.equal(a.image.width,256);assert.equal(a.image.height,256);
 assert.equal(a.isDataTexture,true);assert.equal(a.generateMipmaps,true);
 assert.equal(a.minFilter,T.LinearMipmapLinearFilter);assert.equal(a.wrapS,T.RepeatWrapping);
 assert.equal(a.wrapT,T.RepeatWrapping);
 assert.match(OCEAN_SURFACE_GLSL,/vec2 drift=p-uWaterDrift\*\.33/);
 assert.match(OCEAN_SURFACE_GLSL,/\(drift\+\.31\*bend\)\*scale/);
 assert.match(OCEAN_SURFACE_GLSL,/returnLip/);
 assert.match(OCEAN_SURFACE_GLSL,/tier>1\.5&&nearDetail/);
 assert.match(OCEAN_SURFACE_GLSL,/normalize\(body\)\+eye/);
 assert.match(OCEAN_SURFACE_GLSL,/cfCloudDensity\(uv,0\.,cov/);
 assert.doesNotMatch(OCEAN_SURFACE_GLSL,/gl_FragCoord|screenUV/);
 for(const file of ['city_sea.js','cliff.js','tide/banks.js']){
  const s=readFileSync(new URL('../src/station/'+file,import.meta.url),'utf8');
  assert.match(s,/createOceanUniforms\(T\)/);
  assert.match(s,/\$\{OCEAN_SURFACE_GLSL\}/);
  assert.match(s,/oceanSample\(/);assert.match(s,/oceanSpecular\(/);
  assert.match(s,/oceanCloudTransmission\(/);assert.match(s,/oceanBody\(/);
  assert.match(s,/oceanWash\(/);
 }
});
