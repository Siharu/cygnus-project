import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {buildLampGeometry,createCityLampFactory} from '../src/station/city_lamp_model.js';
import {buildFlatRoofGeometry} from '../src/station/city_modular.js';
import {shadowCasterKind} from '../src/env/shadow_casters.js';
import {bakeRoofs} from '../src/env/roof_height.js';

test('visible street lamp is a volumetric continuous curved shaft and hood with stable head reach',()=>{
 const reach=2.40866803375,height=8.94546335987;
 const g=buildLampGeometry(T,reach,height),b=g.boundingBox;
 assert.ok(b.min.y>=0&&b.max.y>height);
 assert.ok(b.max.x>reach&&b.max.x<reach+.65&&b.min.x>-.33);
 assert.ok(b.max.z>.3&&b.min.z<-.3);
 assert.ok(g.attributes.position.count<800,'bounded visible mesh');
 assert.equal(g.groups.length,0,'single draw material');
 const m=new T.Mesh(g,new T.MeshBasicMaterial());m.updateMatrixWorld();
 assert.equal(shadowCasterKind(m),'mesh');
 for(const [origin,dir] of [[[0,4,-2],[0,0,1]],[[2,4,0],[-1,0,0]],[[reach,height,-2],[0,0,1]],[[reach,height+2,0],[0,-1,0]]]){
  const ray=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...dir));
  assert.ok(ray.intersectObject(m).length,'physical shape is visible from each angle');
 }
 assert.ok(Array.from(g.attributes.uv.array).every(u=>u>0&&u<1));
 assert.throws(()=>buildLampGeometry(T,2,-1),RangeError);
});

test('lamp geometry and native atlas shared across road directions, tint material remains per-instance',()=>{
 const old=globalThis.document;
 try {
  const source={width:69,height:135};
  globalThis.document={createElement:()=>({width:0,height:0,getContext(){
   return {drawImage(){},getImageData(x,y,w,h){
    const data=new Uint8ClampedArray(w*h*4);for(let i=0;i<data.length;i+=4){data[i]=80+i%144;data[i+1]=70;data[i+2]=82;data[i+3]=255;}return {data};
   },createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};}})};
  const make=createCityLampFactory(T,source);
  const a=make({dx:1,dz:0,reach:2.4,height:9}),b=make({dx:0,dz:1,reach:2.4,height:9});
  assert.equal(a.geometry,b.geometry);assert.notEqual(a.material,b.material);assert.equal(a.material.map,b.material.map);
  assert.equal(a.material.map.magFilter,T.NearestFilter);
  assert.equal(a.material.map.generateMipmaps,false);
  const bBox=new T.Box3().setFromObject(b);
  assert.ok(bBox.max.z>2.4&&bBox.max.x<.4);
  assert.equal(a.shadowProxy,undefined);
 }finally{globalThis.document=old;}
});

test('native roof caps keep roof atlas group, real round vents and bevels, tiled side UVs',()=>{
 const cfg={parapet:{t:.05,h:.04},boxes:[[.55,.39,.83,.72,.13,'metal'],[.16,.20,.27,.31,.11,'metal','round']]};
 const g=buildFlatRoofGeometry(T,cfg),p=g.attributes.position,uv=g.attributes.uv;
 const group=k=>g.groups.find(a=>a.materialIndex===k);
 const vertices=k=>{const a=group(k);return Array.from({length:a.count},(_,i)=>[p.getX(a.start+i),p.getY(a.start+i),p.getZ(a.start+i),uv.getX(a.start+i),uv.getY(a.start+i)]);};
 assert.ok(vertices(7).some(v=>v[3]>3),'long parapets repeat native concrete strip');
 const roof=vertices(2);assert.ok(roof.some(v=>Math.abs(v[1]-.61)<1e-5));
 assert.ok(roof.some(v=>Math.abs(v[1]-.63)<1e-5));
 const metal=vertices(6);assert.ok(metal.some(v=>Math.abs(v[1]-.617)<1e-5),'chamfered unit side');
 assert.ok(new Set(metal.filter(v=>Math.abs(v[1]-.61)<1e-5).map(v=>v[0].toFixed(4))).size>5,'circular vent vertices');
 const mesh=new T.Mesh(g);mesh.userData.modularType='shop';mesh.scale.set(8,6.6,4.8);mesh.position.y=3.3;
 const root=new T.Group();root.add(mesh);
 const atlas=bakeRoofs(T,root,{x0:-5,x1:5,z0:-3,z1:3},64,64);
 assert.ok(atlas.texture.image.data.some(v=>v>0));
});
