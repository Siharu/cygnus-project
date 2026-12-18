import test from 'node:test';
import assert from 'node:assert/strict';
import { emissionFalloff, createEmissionMap } from '../src/env/emission.js';

test('emitter intensity fades continuously to transparent borders without halo rings', () => {
  assert.equal(emissionFalloff(0), 1);
  for(let i=1; i<=100; i++) {
    const intensity = emissionFalloff(i/100);
    assert.ok(intensity >= 0 && intensity < emissionFalloff((i-1)/100));
  }
  assert.equal(emissionFalloff(1.1),0);
});

test('baked glow leaves lamp color to the material and has no square outline', () => {
  const texture = createEmissionMap({
    DataTexture: class { constructor(data,w) { this.data=data; this.w=w; } }
  });
  const {data,w} = texture;
  for(let y=0;y<w;y++) for(let x=0;x<w;x++) {
    const i = (y*w+x)*4;
    assert.equal(data[i]+data[i+1]+data[i+2],765);
    if(x===0 || y===0 || x===w-1 || y===w-1) assert.equal(data[i+3],0);
    assert.equal(data[i+3],data[data.length-i-1]);
  }
});
