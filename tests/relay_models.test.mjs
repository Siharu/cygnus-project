import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {relayGeometry} from '../src/station/relay_models.js';
const T=createRequire(import.meta.url)('../lib/three.min.js');

test('relay atlas has eight columns and four rows of 64px tiles',()=>{
  const png=readFileSync(new URL('../assets/game/interior/relay_atlas.png',import.meta.url));
  assert.equal(png.readUInt32BE(16),512);
  assert.equal(png.readUInt32BE(20),256);
});
for(const name of ['desk_radio','office_chair','transmitter_cabinet','desk_corner','desk_monitors','rack_open','rack_closed','battery_rack']){
  test(name+' has solid floor contact and separate UVs on each face',()=>{
    for(const flip of [false,true]){
      const g=relayGeometry(T,name,flip);
      const {position:p,uv,normal}=g.attributes;
      g.computeBoundingBox();
      assert.ok(Math.abs(g.boundingBox.min.y)<1e-5);
      assert.ok(g.boundingBox.max.y>1);
      assert.ok(g.index.count/3<300);
      const tiles=new Set();
      for(let i=0;i<p.count;i+=4){
        const u=uv.getX(i),v=uv.getY(i);
        assert.ok(u>0 && v>0 && u<1 && v<1);
        assert.ok(Math.abs(uv.getX(i+3)-u-61/512)<1e-5);
        assert.ok(Math.abs(v-uv.getY(i+3)-61/256)<1e-5);
        tiles.add(Math.floor(u*8)+8*Math.floor((1-v)*4));
        assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5);
      }
      assert.ok(tiles.size>=3);
    }
  });
}
test('unconverted assets retain the sprite path',()=>{
  assert.equal(relayGeometry(T,'stairs_up'),null);
});
