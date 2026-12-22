import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSoftGroundPixels,SOFT_GROUND_GLSL} from '../src/station/soft_ground.js';
import {STEP,pickSurface} from '../src/station/sfx.js';
import {imprint} from '../src/env/footfalls.js';
const w=48,h=48,src=new Uint8ClampedArray(w*h*4);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=(y*w+x)*4, p=(x+y)%2===0;
 src.set([p?22:145,p?32:102,p?18:70,255],i);
}
const range=(a,c)=>a.filter((v,i)=>i%4===c).reduce(([lo,hi],v)=>[Math.min(lo,v),Math.max(hi,v)],[255,0]);
const mean=(a,c)=>a.filter((v,i)=>i%4===c).reduce((n,v)=>n+v,0)/(w*h);
test('native soil and sand retain granular variation but soften extreme hard contrast',()=>{
 const soil=buildSoftGroundPixels(src,w,h,'soil',0),sand=buildSoftGroundPixels(src,w,h,'sand',0);
 assert.deepEqual(soil,buildSoftGroundPixels(src,w,h,'soil',0),'deterministic');
 assert.notDeepEqual(soil,buildSoftGroundPixels(src,w,h,'soil',1),'variants vary');
 const [lo,hi]=range(soil,0);assert.ok(hi-lo>30&&hi-lo<100);
 const [slo,shi]=range(sand,0);assert.ok(shi-slo>20&&shi-slo<80);
 assert.ok(mean(soil,0)>mean(soil,1)&&mean(soil,1)>mean(soil,2));
 assert.ok(mean(sand,0)>mean(soil,0)+30);
 assert.ok(soil.every((v,i)=>i%4!==3||v===255));
 assert.match(SOFT_GROUND_GLSL,/texture2D\(uSoil/);
});
test('surface classes retain actual road materials but distinguish earth and sand',()=>{
 const pick=zone=>pickSurface({room:-1,map:0,zone});
 assert.equal(pick([.85,.04,.03]),'earth');
 assert.equal(pick([.03,.85,.04]),'asphalt');
 assert.equal(pick([.04,.02,.85]),'paving');
 assert.equal(pick([.03,.02,.02]),'grass');
 assert.notDeepEqual(STEP.earth,STEP.sand);
 assert.ok(STEP.sand[2]>STEP.asphalt[2]);
 assert.ok(imprint('sand',0)>imprint('earth',0));
 assert.equal(imprint('paving',0),0);
});
