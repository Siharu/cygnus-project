import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {briefingChair,relayGeometry,relayMaterial} from '../src/station/relay_models.js';
const T=createRequire(import.meta.url)('../lib/three.min.js');

test('relay atlas has eight columns and four rows of 64px tiles',()=>{
  const png=readFileSync(new URL('../assets/game/interior/relay_atlas.png',import.meta.url));
  assert.equal(png.readUInt32BE(16),512);
  assert.equal(png.readUInt32BE(20),256);
});
for(const name of ['chair_reader','chair_slat','chair_ladder','desk_radio','office_chair','transmitter_cabinet','desk_corner','desk_monitors','rack_open','rack_closed','battery_rack']){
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

test('equipment wear leaves control room materials and face textures separate',()=>{
  const control=new Set();
  for(const name of ['desk_radio','desk_corner','desk_monitors','office_chair']){
    const {uv}=relayGeometry(T,name).attributes;
    for(let i=0;i<uv.count;i++)control.add(Math.floor(uv.getX(i)*8)+8*Math.floor((1-uv.getY(i))*4));
  }
  for(const tile of [21,29,30,31,18,13,16,28])assert.ok(!control.has(tile));
  const materials=[false,true].map(worn=>relayMaterial(T,null,0xffffff,null,null,null,null,worn));
  assert.notEqual(materials[0].customProgramCacheKey(),materials[1].customProgramCacheKey());
  for(const [i,material] of materials.entries()){
    const shader={...T.ShaderLib.basic,uniforms:{}};
    material.onBeforeCompile(shader);
    assert.equal(shader.fragmentShader.includes('float grain='),i===1);
  }
});

test('briefing room seats use three different back heights',async()=>{
  const {LAYOUT}=await import('../src/station/interior_layout.js');
  const chairs=LAYOUT.ROOMS[2].items.map(briefingChair).filter(Boolean);
  assert.deepEqual(chairs.sort(),['chair_ladder','chair_reader','chair_slat']);
  const meshes=chairs.map(name=>relayGeometry(T,name,false,true));
  const heights=meshes.map(g=>{g.computeBoundingBox();return g.boundingBox.max.y});
  assert.ok(heights[0]>heights[1] && heights[1]>heights[2]);
});

test('workshop solids match the Blender meshes and leave room to collect supplies',async()=>{
  const {relayFootprints}=await import('../src/station/interior.js');
  const {LAYOUT}=await import('../src/station/interior_layout.js');
  for(const k of ['workbench','shelf_toolboxes','battery_rack','transmitter_cabinet','rack_closed']){
    const it=LAYOUT.ROOMS[1].items.find(prop=>prop.k===k);
    const [solid]=relayFootprints([it]);
    const mesh=relayGeometry(T,k,false,true);
    mesh.computeBoundingBox();
    const {min,max}=mesh.boundingBox;
    assert.ok(Math.abs(min.y)<1e-5,k);
    assert.ok(Math.abs(max.x-solid.rx)<.001 && Math.abs(min.x+solid.rx)<.001,k);
    assert.ok(Math.abs(max.z-solid.rz)<.001 && Math.abs(min.z+solid.rz)<.001,k);
    if(k==='workbench'){
      const ray=new T.Raycaster(new T.Vector3(.55-it.x,4,2.02-it.z),new T.Vector3(0,-1,0));
      const [hit]=ray.intersectObject(new T.Mesh(mesh));
      assert.ok(Math.abs(hit.point.y-1.8)<.001,'can sits on the front plank');
    }
  }
});
