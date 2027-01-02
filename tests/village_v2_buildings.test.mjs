import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import T from '../lib/three-r187/bootstrap.js';
import { loadV2VillageBuildingAssets, buildV2VillageBuilding, buildV2VillageGeometry,
  villageV2FacePath, isV2VillageStyle, VILLAGE_V2_STYLES } from '../src/station/village_v2_buildings.js';
import { bakeRoofs } from '../src/env/roof_height.js';
import { staticShadowDescriptor } from '../src/env/shadow_casters.js';
import { VILLAGE_BUILDINGS } from '../src/station/village_layout.js';

test('all six approved archetypes have native-resolution fitted wall, ridge and fascia assets', () => {
  const expected = ['farmhouse','barn','village_store','schoolhouse','carpenter','pump_house'];
  assert.deepEqual(Object.keys(VILLAGE_V2_STYLES),expected);
  assert.equal(isV2VillageStyle('ruin'),false);
  assert.equal(VILLAGE_V2_STYLES.village_store.ridgeAxis,'z');
  for (const style of expected) {
    const manifest = JSON.parse(fs.readFileSync(new URL(
      `../assets/game/village_architecture/${style}/uv-fit.json`,import.meta.url),'utf8'));
    assert.equal(manifest.ridgeAxis,VILLAGE_V2_STYLES[style].ridgeAxis);
    assert.equal(manifest.eaveRatio,VILLAGE_V2_STYLES[style].eaveRatio);
    for (const face of Object.keys(manifest.fitted)) {
      const f = fs.readFileSync(fileURLToPath(villageV2FacePath(style,face)));
      assert.equal(f.subarray(1,4).toString(),'PNG');
      const dims = [f.readUInt32BE(16),f.readUInt32BE(20)];
      assert.deepEqual(dims,manifest.fitted[face].pixels);
      assert.ok(dims.every(n=>n>1&&n<256));
      if (['front','back','left','right'].includes(face))
        assert.equal(manifest.fitted[face].mainRoofExcluded,true);
    }
    assert.ok(manifest.fitted.roof.ridgeAligned);
    if (VILLAGE_V2_STYLES[style].chimney)
      assert.ok(manifest.fitted.roof.physicalChimneyOnly);
  }
});

test('fitted real geometry keeps low obstacles inside the authoritative footprint and actual roof normals', () => {
  for (const style of Object.keys(VILLAGE_V2_STYLES)) {
    const b = VILLAGE_BUILDINGS.find(x=>x.style===style) ?? {w:10,d:7,h:5.6};
    const g = buildV2VillageGeometry(T,style,b);
    assert.ok(Math.abs(g.boundingBox.min.y)<1e-5);
    assert.ok(g.groups.length<=9);
    const roof = g.groups.find(x=>x.materialIndex===2);
    assert.ok(roof && roof.count>=12);
    const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
    for(let j=0;j<p.count;j++) {
      assert.ok(Number.isFinite(p.getX(j))&&Number.isFinite(p.getY(j))&&Number.isFinite(p.getZ(j)));
      if (p.getY(j)<1.99) {
        assert.ok(Math.abs(p.getX(j))<=b.w/2+1e-4,`${style}: low x obstruction outside body`);
        assert.ok(Math.abs(p.getZ(j))<=b.d/2+1e-4,`${style}: low z obstruction outside body`);
      }
      assert.ok(uv.getX(j)>=0&&uv.getX(j)<=1&&uv.getY(j)>=0&&uv.getY(j)<=1);
    }
    for(let j=roof.start;j<roof.start+roof.count;j++) assert.ok(n.getY(j)>.1,`${style}: non-upward roof`);
    const ridgeVertices=[];
    for(let j=roof.start;j<roof.start+roof.count;j++) if(Math.abs(p.getY(j)-b.h)<1e-4) ridgeVertices.push(j);
    assert.ok(ridgeVertices.length>=4);
    const axis=VILLAGE_V2_STYLES[style].ridgeAxis;
    for(const j of ridgeVertices) {
      assert.ok(Math.abs(axis==='x'?p.getZ(j):p.getX(j))<1e-4,`${style}: ridge off axis`);
    }
    if(VILLAGE_V2_STYLES[style].chimney) assert.ok(g.boundingBox.max.y>b.h+.5);
  }
});

test('native map placement uses dimensions, rotation, nearest materials, static silhouette and oriented rain shelter', async () => {
  let loads=0;
  const assets=await loadV2VillageBuildingAssets(T,{readImage:async(url,opts)=>{
    assert.equal(opts.required,true);
    assert.ok(fs.existsSync(fileURLToPath(url)));
    loads++;
    return {width:4,height:4};
  }});
  assert.equal(loads,38);
  const group=new T.Group();
  for(const b of VILLAGE_BUILDINGS.filter(b=>isV2VillageStyle(b.style))){
    const {mesh,roofMesh,collision}=buildV2VillageBuilding({T,group,building:b,assets});
    assert.equal(mesh,roofMesh);
    assert.equal(mesh.parent,group);
    assert.deepEqual(mesh.position.toArray(),[b.x,0,b.z]);
    assert.equal(mesh.rotation.y,b.rotY);
    assert.deepEqual(collision,{x:b.x,z:b.z,rx:b.rx,rz:b.rz,height:b.h});
    assert.ok(mesh.receiveShadow&&staticShadowDescriptor(mesh).solid);
    for(const mat of mesh.material) if(mat.map){
      assert.equal(mat.map.magFilter,T.NearestFilter);
      assert.equal(mat.map.minFilter,T.NearestFilter);
      assert.equal(mat.map.generateMipmaps,false);
      assert.equal(mat.alphaTest,.45);
    }
    const region={x0:b.x-b.rx-2,z0:b.z-b.rz-2,x1:b.x+b.rx+2,z1:b.z+b.rz+2};
    const atlas=bakeRoofs(T,group,region,96,96);
    const data=atlas.texture.image.data;
    assert.ok(data[48*96+48]/4>=b.h-.35,`${b.id}: central ridge should block rain`);
    assert.equal(data[0],0,`${b.id}: outside footprint not sheltered`);
  }
});
