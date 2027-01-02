import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {paintedOceanData,createPaintedOceanUniforms,PAINTED_OCEAN_GLSL} from '../src/station/painted_ocean.js';

test('original curved stroke raster is deterministic with independent pigment, brush, foam and shadow masks',()=>{
 const data=paintedOceanData(),size=256;
 assert.deepEqual(data,paintedOceanData());
 assert.equal(data.length,size*size*4);
 assert.throws(()=>paintedOceanData(123),RangeError);
 for(let c=0;c<4;c++){
  const values=data.filter((_,i)=>i%4===c);
  assert.ok(Math.max(...values)-Math.min(...values)>70);
  const avg=values.reduce((a,b)=>a+b,0)/values.length;
  const sd=Math.sqrt(values.reduce((sum,x)=>sum+(x-avg)**2,0)/values.length);
  assert.ok(sd>10,'flat stroke layer '+c);
  // A periodic raster must have ordinary edge-neighbor differences rather than
  // a hard seam from brush marks being clipped at the tile boundary.
  const at=(x,y)=>data[(y*size+x)*4+c];
  let seam=0,normal=0;
  for(let i=0;i<size;i++){seam+=Math.abs(at(0,i)-at(size-1,i))+Math.abs(at(i,0)-at(i,size-1));
  normal+=Math.abs(at(127,i)-at(128,i))+Math.abs(at(i,127)-at(i,128));}
  assert.ok(seam<normal*1.8,'hard edge in stroke layer '+c);
 }
});
test('marine pigment is reusable, mip-filtered, optional and advected in world coordinates',()=>{
 const a=createPaintedOceanUniforms(T),b=createPaintedOceanUniforms(T,false);
 assert.equal(a.uOceanPigment.value,b.uOceanPigment.value);
 assert.equal(a.uPaintedOcean.value,1);assert.equal(b.uPaintedOcean.value,0);
 assert.equal(a.uOceanPigment.value.generateMipmaps,true);
 assert.equal(a.uOceanPigment.value.wrapS,T.RepeatWrapping);
 assert.equal(a.uOceanPigment.value.magFilter,T.NearestFilter);
 assert.match(PAINTED_OCEAN_GLSL,/p\+vec2\(uSailing.x,0\.\)-uWaterDrift/);
 assert.doesNotMatch(PAINTED_OCEAN_GLSL,/gl_FragCoord|screenUV/);
 const src=readFileSync(new URL('../src/station/tide/banks.js',import.meta.url),'utf8');
 assert.match(src,/createPaintedOceanUniforms\(T,salt\)/);
 assert.match(src,/\$\{PAINTED_OCEAN_GLSL\}/);
 assert.match(src,/q\.y\+=marineSwell/);
 assert.match(src,/paintedFoamCoverage\(foam,crestFoam,pigment,rough\)/);
 assert.match(src,/marineHullWash\(/);
 assert.match(src,/uBlack\*\.84/);
});
