import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {LAYOUT} from '../src/station/interior_layout.js';
import {fitDefs} from '../src/station/iso_fit.js';
import {relayGeometry} from '../src/station/relay_models.js';
const T=createRequire(import.meta.url)('../lib/three.min.js');

const defs={...LAYOUT.DEFS};
fitDefs(defs);
for(const name of ['desk_radio','office_chair','transmitter_cabinet','desk_corner','desk_monitors','rack_open','rack_closed','battery_rack']){
  test(name+' preserves source pixels through the relay camera',()=>{
    const def=defs[name];
    for(const flip of [false,true]){
      const g=relayGeometry(T,name,def,flip);
      const {position:p,uv,normal}=g.attributes;
      g.computeBoundingBox();
      assert.equal(g.boundingBox.min.y,0);
      assert.ok(g.boundingBox.max.y>1);
      assert.ok(g.index.count/3<300);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const u=.5+(x-z)/Math.SQRT2/def.W;
        const v=def.c+(2*y-x-z)/Math.sqrt(6)/def.W*def.w/def.h;
        assert.ok(Math.abs(uv.getX(i)-u)<1e-5);
        assert.ok(Math.abs(uv.getY(i)-v)<1e-5);
        assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5);
      }
    }
  });
}
test('unconverted assets retain the sprite path',()=>{
  assert.equal(relayGeometry(T,'stairs_up',defs.stairs_up),null);
});
