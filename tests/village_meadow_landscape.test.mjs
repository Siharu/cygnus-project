import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {MEADOW_RIDGE_SPECS,MEADOW_RIDGE_ATLAS,MEADOW_WOODLAND_KEYS,meadowRidgeHeight,meadowRidgeGroundAt,buildMeadowWoodlandSites,buildMeadowRidgeHeightAtlas,buildVillageMeadowLandscape} from '../src/station/village_meadow_landscape.js';
import {VILLAGE_LOCAL_BOUNDS,villageElevationLocal} from '../src/station/village_layout.js';
import {sampleDayNight} from '../src/station/day_night.js';

test('Three native non-playable rugged ridge meshes with direct terrain continuity and sunrise saddle',()=>{
 const parent=new T.Group(),land=buildVillageMeadowLandscape({T,group:parent,elevLocal:villageElevationLocal});
 assert.equal(land.ridges.length,3);
 let prevHeight=0;
 for(let i=0;i<land.ridges.length;i++){
  const r=land.ridges[i],s=MEADOW_RIDGE_SPECS[i],box=r.geometry.boundingBox;
  assert.ok(r.isMesh&&r.userData.scenicOnly&&box.min.x>VILLAGE_LOCAL_BOUNDS.x1);
  assert.ok(box.max.y>prevHeight+5);prevHeight=box.max.y;
  const p=r.geometry.attributes.position;
  for(let n=0;n<p.count;n++){
   assert.ok(Math.abs(p.getY(n)-meadowRidgeHeight(s,p.getX(n),p.getZ(n),villageElevationLocal))<1e-5);
  }
  for(let z=-80;z<80;z+=2)assert.ok(Math.abs(meadowRidgeHeight(s,s.start,z,villageElevationLocal)-villageElevationLocal(s.start,z))<.04);
  const z=25-.2*(s.crest-95),center=meadowRidgeHeight(s,s.crest,z,villageElevationLocal);
  assert.ok(center<Math.max(meadowRidgeHeight(s,s.crest,z+42,villageElevationLocal),meadowRidgeHeight(s,s.crest,z-42,villageElevationLocal))*.6);
  assert.ok(r.material.depthWrite&&r.material.depthTest&&!r.material.fog);
 }
 land.setVisible(false);assert.equal(land.group.visible,false);land.setVisible(true);
 assert.equal(land.group.visible,true);
 land.dispose();assert.equal(parent.children.length,0);
});
test('Native daylight, wind-driven atmosphere, rain, black rain, shared fog and lightning update all ridge materials',()=>{
 const land=buildVillageMeadowLandscape({T,group:new T.Group(),elevLocal:villageElevationLocal});
 const dawn=sampleDayNight(6.5),night=sampleDayNight(0),fog=new T.Color(0x89aabb);
 land.update(0,{cloud:.2,rain:.4,black:.1,flash:.5},dawn,{},fog);
 for(const r of land.ridges){
  const u=r.material.uniforms;
  assert.equal(u.uDay.value,dawn.daylight*(1-.12*.2-.20*.4-.45*.1));assert.equal(u.uTwilight.value,dawn.twilight);
  assert.equal(u.uCloud.value,.2);assert.equal(u.uRain.value,.4);assert.equal(u.uBlack.value,.1);assert.equal(u.uFlash.value,.5);assert.ok(u.uFogColor.value.equals(fog));
  assert.ok(Math.abs(u.uSun.value.x-dawn.sunDir[0])<1e-5);
 }
 land.update(1,{rain:0,black:0,flash:0},night,{},fog);
 for(const r of land.ridges){const u=r.material.uniforms;assert.equal(u.uDay.value,0);assert.equal(u.uTwilight.value,0);assert.equal(u.uRain.value,0);}
});


test('Geometric ridge height atlas encodes combined occluders and supports shared sunlight visibility',()=>{
  const a=MEADOW_RIDGE_ATLAS,tex=buildMeadowRidgeHeightAtlas(T,villageElevationLocal);
  const d=tex.image.data;
  assert.equal(d.byteLength,a.width*a.height*4);
  assert.equal(tex.minFilter,T.LinearFilter);
  assert.equal(tex.magFilter,T.LinearFilter);
  assert.equal(tex.generateMipmaps,false);
  let highest=0,overlap=0;
  for(let j=0;j<a.height;j+=5)for(let i=0;i<a.width;i+=3){
    const x=a.x0+(a.x1-a.x0)*i/(a.width-1);
    const z=a.z0+(a.z1-a.z0)*j/(a.height-1);
    const heights=MEADOW_RIDGE_SPECS.map(s=>meadowRidgeHeight(s,x,z,villageElevationLocal));
    const expected=Math.max(0,...heights);
    const h=d[(j*a.width+i)*4]/255*a.maxHeight;
    assert.ok(Math.abs(expected-h)<a.maxHeight/255*.501);
    highest=Math.max(highest,expected);
    if(heights.filter(v=>v>villageElevationLocal(x,z)+1).length>1)overlap++;
  }
  assert.ok(highest>=50&&highest<a.maxHeight);
  assert.ok(overlap>10);
  tex.dispose();
  const land=buildVillageMeadowLandscape({T,group:new T.Group(),elevLocal:villageElevationLocal});
  const all=land.ridges.map(r=>r.material.uniforms);
  assert.ok(all.every(u=>u.uRidgeHeight.value===all[0].uRidgeHeight.value));
  const dawn=sampleDayNight(6.5);
  land.update(0,{},dawn,{shadows:false});
  assert.ok(all.every(u=>u.uShadows.value===0));
  land.update(1,{},dawn,{shadows:true});
  assert.ok(all.every(u=>u.uShadows.value===1));
  assert.match(land.ridges[0].material.fragmentShader,/terrainHeight\(vSurface\.xz\+axis\*dist\)/);
  assert.match(land.ridges[0].material.fragmentShader,/worldIrradiance\(nrm,solar,uDay,uDirect,uWarm,visibility/);
  const map=all[0].uRidgeHeight.value;let disposed=false;map.addEventListener('dispose',()=>{disposed=true;});
  land.dispose();assert.ok(disposed);
});

test('Low mountain toes share the native apron atlas and live lighting/fog while retaining local physical relief',()=>{
 const parent=new T.Group();
 const u={
   grassMap:{value:new T.DataTexture()},fogDensity:{value:.01},day:{value:.5},
   wet:{value:.2},uMeadowSkyLift:{value:.3},uMeadowWarm:{value:.2},uMeadowDirect:{value:.8},
 };
 const native=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({uniforms:u}));
 native.name='Village distant grassy sunrise horizon';parent.add(native);
 const land=buildVillageMeadowLandscape({T,group:parent,elevLocal:villageElevationLocal});
 for(const r of land.ridges){
  const m=r.material.uniforms,p=r.geometry.attributes.position,a=r.geometry.attributes.aRise;
  assert.equal(m.uBaseEnabled.value,1);assert.equal(m.uBaseGrass,u.grassMap);
  assert.equal(m.uBaseFogDensity,u.fogDensity);assert.equal(m.uBaseDay,u.day);
  assert.equal(m.uBaseWet,u.wet);assert.equal(m.uBaseWarm,u.uMeadowWarm);
  assert.equal(m.uBaseDirect,u.uMeadowDirect);assert.equal(m.uBaseSkyLift,u.uMeadowSkyLift);
  assert.equal(a.count,p.count);
  for(let i=0;i<p.count;i+=11)assert.ok(Math.abs(a.getX(i)-Math.max(0,p.getY(i)-villageElevationLocal(p.getX(i),p.getZ(i))))<1e-5);
  assert.match(r.material.fragmentShader,/mix\(baseTurf\(vSurface\.xz,visibility,cosine\),c,join\)/);
 }
 u.day.value=.75;u.fogDensity.value=.017;
 assert.ok(land.ridges.every(r=>r.material.uniforms.uBaseDay.value===.75&&r.material.uniforms.uBaseFogDensity.value===.017));
 let disposed=false;u.grassMap.value.addEventListener('dispose',()=>{disposed=true;});
 land.dispose();assert.equal(disposed,false);assert.equal(parent.children[0],native);
 native.material.dispose();native.geometry.dispose();u.grassMap.value.dispose();
});


test('Native woodland uses a deterministic altitude/steepness treeline and actual triangle grounding outside the meadow',()=>{
 const sites=buildMeadowWoodlandSites(villageElevationLocal),again=buildMeadowWoodlandSites(villageElevationLocal);
 const trees=sites.filter(s=>s.key.endsWith('_tree')),shrubs=sites.filter(s=>!s.key.endsWith('_tree'));
 assert.deepEqual(sites,again);
 assert.ok(sites.length>=2000&&sites.length<=4000);
 assert.ok(trees.length>=1300&&shrubs.length>500);
 assert.equal(new Set(sites.map(s=>s.key)).size,MEADOW_WOODLAND_KEYS.length);
 let highShrubs=0,midTrees=0;
 for(const p of sites){
   const floor=meadowRidgeGroundAt(p.x,p.z,villageElevationLocal),rise=floor-villageElevationLocal(p.x,p.z);
   assert.ok(p.x>VILLAGE_LOCAL_BOUNDS.x1);
   assert.ok(Math.abs((p.y+.065)-floor)<1e-7);
   if(p.placement){
     assert.ok(rise>=-.04&&rise<47.01&&p.slope<=1.55);
     assert.ok(p.z-(25-.20*(p.x-95))>13,'supplement must stay on right slope');
     assert.ok(p.h<4.10);
     if(p.key.endsWith('_tree'))assert.ok(rise<38);
   }else assert.ok(rise>.59&&rise<30.51&&p.slope<=1.42);
   assert.ok(p.placement==='margin'||!(Math.abs(p.z-25)<47&&p.x<238&&rise<2.1));
   assert.ok(p.h>=(p.placement==='margin'?.42:.65)&&p.h<=5.01);
   if(rise>15&&!p.key.endsWith('_tree'))highShrubs++;
   if(rise>10&&p.key.endsWith('_tree'))midTrees++;
 }
 assert.ok(highShrubs>40&&midTrees>100);
 const added=sites.filter(s=>s.placement);
 assert.equal(sites.filter(s=>!s.placement).length,3300,'preserve pre-existing tree sites');
 assert.ok(added.length>250&&added.length<700);
 assert.ok(added.filter(s=>s.placement==='alpine').length>350);
 assert.ok(added.filter(s=>meadowRidgeGroundAt(s.x,s.z,villageElevationLocal)-villageElevationLocal(s.x,s.z)>30).length>100);
 assert.ok(added.filter(s=>s.placement==='margin').length>60,'bare lower right foothill fringe');
 assert.equal(new Set(sites.map(s=>s.x+':'+s.z)).size,sites.length);

});

test('Native artwork is depth-tested/batched in seven or fewer world-anchored instance meshes with forest shadow mask',()=>{
 const parent=new T.Group(),images=Object.fromEntries(MEADOW_WOODLAND_KEYS.map(k=>[k,{width:200,height:260}]));
 const land=buildVillageMeadowLandscape({T,group:parent,elevLocal:villageElevationLocal,images});
 const wood=land.woodland;
 assert.equal(wood.meshes.length,7);assert.equal(wood.textures.length,7);assert.ok(wood.sites.length>2000);
 const total=wood.meshes.reduce((sum,m)=>sum+m.geometry.instanceCount,0);
 assert.equal(total,wood.sites.length);
 for(const mesh of wood.meshes){
   const g=mesh.geometry,u=mesh.material.uniforms;
   assert.ok(mesh.userData.scenicOnly&&mesh.userData.landscapeWoodland);
   assert.ok(mesh.material.depthTest&&mesh.material.depthWrite&&!mesh.material.transparent);
   assert.equal(g.attributes.aAnchor.count,g.instanceCount);
   assert.equal(g.attributes.aSize.count,g.instanceCount);
   assert.equal(u.uPlantMap.value.image,images[mesh.userData.landscapeWoodland]);
   assert.match(mesh.material.vertexShader,/aAnchor.xz\+axis\*d/);
   assert.match(mesh.material.fragmentShader,/if\(tex.a<.47\)discard/);
 }
 const contact=land.ridges[0].material.uniforms.uForestContact.value;
 assert.ok(land.ridges.every(r=>r.material.uniforms.uForestContact.value===contact&&r.material.uniforms.uForestActive.value===1));
 assert.ok(contact.image.data.some((n,i)=>i%4===0&&n>20));
 land.update(0,{rain:.3,black:.15},sampleDayNight(0),{shadows:false});
 assert.ok(wood.meshes.every(r=>r.material.uniforms.uDay.value===0&&r.material.uniforms.uShadows.value===0&&r.material.uniforms.uRain.value===.3));
 land.setVisible(false);assert.equal(land.group.visible,false);
 let disposeCount=0;for(const tex of [...wood.textures,contact])tex.addEventListener('dispose',()=>disposeCount++);
 land.dispose();assert.equal(disposeCount,8);assert.equal(parent.children.length,0);
 // Missing artwork is gracefully skipped; no loaded tree texture required by
 // the standalone landscape, and no contact stamps for absent sprites.
 const empty=buildVillageMeadowLandscape({T,group:parent,elevLocal:villageElevationLocal,images:{}});
 assert.equal(empty.woodland.meshes.length,0);
 assert.equal(empty.ridges[0].material.uniforms.uForestActive.value,0);
 empty.dispose();
});
