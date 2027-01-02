import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import T from '../lib/three-r187/bootstrap.js';
import {VILLAGE_V2_PROP_DIMENSIONS,VILLAGE_V2_PROP_TEXTURES,loadVillageV2Props,buildVillageV2Prop,villageV2PropBounds} from '../src/station/village_v2_props.js';
import {staticShadowDescriptor} from '../src/env/shadow_casters.js';
const assetURL=new URL('../assets/game/village_architecture/props/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',assetURL),'utf8'));
const styles=Object.keys(VILLAGE_V2_PROP_DIMENSIONS);
let library;
async function mats(){return library??(library=await loadVillageV2Props(T,{imageLoader:async()=>({width:2,height:2})}));}
function near(a,b,label){assert.ok(Math.abs(a-b)<1e-5,`${label}: ${a} vs ${b}`);}
test('all Cropped V2 UV textures are packaged with verified checksums',()=>{
  assert.equal(styles.length,8);
  assert.equal(new Set(VILLAGE_V2_PROP_TEXTURES).size,VILLAGE_V2_PROP_TEXTURES.length);
  for(const key of VILLAGE_V2_PROP_TEXTURES){
    const data=fs.readFileSync(new URL(key+'.png',assetURL));
    assert.equal(data.readUInt32BE(0),0x89504e47,key);
    assert.equal(crypto.createHash('sha256').update(data).digest('hex'),manifest.textures[key].sha,key);
    assert.equal(data.readUInt32BE(16),manifest.textures[key].size[0],key);
    assert.equal(data.readUInt32BE(20),manifest.textures[key].size[1],key);
  }
});
test('runtime prop atlas is valid and loaded once instead of per texture',async()=>{
  const atlas=manifest.atlas,data=fs.readFileSync(new URL(atlas.file,assetURL));
  assert.equal(crypto.createHash('sha256').update(data).digest('hex'),atlas.sha);
  assert.equal(data.readUInt32BE(16),atlas.size[0]);assert.equal(data.readUInt32BE(20),atlas.size[1]);
  for(const key of [...VILLAGE_V2_PROP_TEXTURES,'shadeWood','shadeIron','shadeStone']){
    const [x,y,w,h]=atlas.rects[key];assert.ok(x>=2&&y>=2&&x+w+2<=atlas.size[0]&&y+h+2<=atlas.size[1],key);
  }
  let calls=0;await loadVillageV2Props(T,{imageLoader:async()=>{calls++;return {width:atlas.size[0],height:atlas.size[1]};}});
  assert.equal(calls,1);
});
test('all eight bodies are grounded and fit exact rotated collision bounds',async()=>{
  const library=await mats();
  for(const style of styles){
    for(const rotY of [0,Math.PI/2,Math.PI,-Math.PI/2]){
      const group=new T.Group();
      const prop={id:style,style,x:7.42,z:-15.3,rotY};
      const result=buildVillageV2Prop({T,group,prop,library});group.updateMatrixWorld(true);
      const box=new T.Box3().setFromObject(result.object,true),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
      near(center.x,prop.x,style);near(center.z,prop.z,style);near(box.min.y,0,style);near(box.max.y,result.height,style);
      near(size.x,result.rx*2,style);near(size.z,result.rz*2,style);
      assert.ok(staticShadowDescriptor(result.object)?.solid);
      assert.equal(result.object.children[0].children.length,1,'one merged shadow/depth mesh');
      const body=result.object.children[0].children[0];
      assert.ok(body.castShadow&&body.receiveShadow);
      assert.ok(body.geometry.attributes.position.count>6);
      assert.equal(body.geometry.groups.length,body.material.length);
      assert.equal(body.material.length,1,"one color atlas draw");
      for(const m of body.material){
        assert.ok(m.isMeshLambertMaterial);
        if(m.map){
          assert.equal(m.alphaTest,.45);assert.equal(m.map.magFilter,T.NearestFilter);assert.equal(m.map.minFilter,T.NearestFilter);assert.equal(m.map.generateMipmaps,false);
        }
      }
    }
  }
});
test('layout-provided prop dimensions are honored at arbitrary scale',async()=>{
  const library=await mats(),group=new T.Group();
  const prop={style:'orchard_handcart',x:0,z:0,w:2,d:3,h:1.2,scale:.75,rotY:Math.PI/2};
  const result=buildVillageV2Prop({T,group,prop,library});group.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(result.object,true),size=box.getSize(new T.Vector3());
  near(size.x,2.25,'width');near(size.y,.9,'height');near(size.z,1.5,'depth');
});
test('trough has a recessed interior and bench remains open below seating',async()=>{
  const library=await mats();
  const group=new T.Group();
  const trough=buildVillageV2Prop({T,group,prop:{style:'water_trough',x:0,z:0},library});
  const bench=buildVillageV2Prop({T,group,prop:{style:'village_bench',x:3,z:0},library});group.updateMatrixWorld(true);
  const rayTop=new T.Raycaster(new T.Vector3(0,2,0),new T.Vector3(0,-1,0));
  const top=rayTop.intersectObject(trough.object,true)[0];
  assert.ok(top && top.point.y<trough.height*.80 && top.point.y>trough.height*.30,'bowl water below lip');
  const rayBench=new T.Raycaster(new T.Vector3(3,.10,2),new T.Vector3(0,0,-1),0,4);
  assert.equal(rayBench.intersectObject(bench.object,true).length,0,'gap under bench seat, no invisible giant box mesh');
});
