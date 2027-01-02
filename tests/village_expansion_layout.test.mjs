import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {
  VILLAGE_ORIGIN as O, VILLAGE_LOCAL_BOUNDS, VILLAGE_BOUNDS, VILLAGE_SPAWN,
  VILLAGE_EXIT, VILLAGE_GROUND_REGION, VILLAGE_LOCAL_FIELD,
  VILLAGE_BUILDINGS, VILLAGE_EXPANSION_PROPS, VILLAGE_DOOR_APPROACHES,
  VILLAGE_EXPANSION_APPROACHES, VILLAGE_ORCHARD_TRAIL, VILLAGE_LANES,
  VILLAGE_WELL, VILLAGE_GARDENS, VILLAGE_FENCES, VILLAGE_LANDMARKS,
  VILLAGE_WIND_SHELTER, VILLAGE_ROOF_ZONES, isVillageLane,
  VILLAGE_ROSE_MEADOW, VILLAGE_FLOWERBEDS, VILLAGE_HORIZON_REGION, isVillageRoseMeadow,
  villageElevationLocal, villageElevationAt,
} from '../src/station/village_layout.js';
import { buildVillageTerrain, villageSurfaceAt } from '../src/station/village_terrain.js';
import { auditVillageCollisions, moveVillagePlayer, VILLAGE_PLAYER_RADIUS as radius } from '../src/station/village_collision.js';
import { stationPositionClear } from '../src/station/station_collision.js';
import { collisionSegmentClear } from '../src/station/collision_navigation.js';
import { VILLAGE_EXTERIOR_NOTES } from '../src/station/village_story.js';
import {windSway} from '../src/station/wind.js';

function layoutSolids() {
  const solids = [];
  const add = (item, reviewOverlap=true) => solids.push({
    x: item.x, z: item.z, rx: item.rx, rz: item.rz, height: item.h,
    name: item.id || 'well', owner: item.id || 'well', reviewOverlap
  });
  for (const b of VILLAGE_BUILDINGS) {
    add(b);
    b.porch?.posts?.forEach(([x,z],i) => add({id:b.id+'_post_'+i,x,z,rx:.14,rz:.14,h:b.porch.h}));
  }
  for (const p of VILLAGE_EXPANSION_PROPS) add(p);
  for (const p of Object.values(VILLAGE_LANDMARKS)) if (p.rx && p.rz) add(p);
  add(VILLAGE_WELL);
  for (const g of VILLAGE_GARDENS) for (const p of g.beds) add(p);
  for (const f of VILLAGE_FENCES) add({
    id:f.id, x:(f.x0+f.x1)/2, z:(f.z0+f.z1)/2,
    rx:Math.abs(f.x1-f.x0)/2+f.halfThick, rz:Math.abs(f.z1-f.z0)/2+f.halfThick,
    h:f.h
  }, false);
  return solids;
}
function mockCanvas(w=128,h=128) {
  const context={
    drawImage(){},fillRect(){},clearRect(){},save(){},restore(){},translate(){},scale(){},rotate(){},
    beginPath(){},arc(){},fill(){},stroke(){},
    createRadialGradient(){return {addColorStop(){}};},
    getImageData(_x,_y,iw=w,ih=h){return {data:new Uint8ClampedArray(iw*ih*4),width:iw,height:ih};},
    putImageData(){},
    createImageData(iw,ih){return {data:new Uint8ClampedArray(iw*ih*4),width:iw,height:ih};}
  };
  return {width:w,height:h,naturalWidth:w,naturalHeight:h,getContext:()=>context};
}
let terrainResult;
function fixture() {
  if (terrainResult) return terrainResult;
  const previous=globalThis.document;
  globalThis.document={createElement(){return mockCanvas();}};
  try {
    const group=new T.Group(), treeShadowList=[], solids=layoutSolids();
    const img=mockCanvas(64,64), IM=new Proxy({}, {get:()=>img});
    const texture=new T.DataTexture(new Uint8Array(4),1,1);
    const contact={texture,stamp(){}}, canopy={texture,add(){},update(){}};
    const terrain=buildVillageTerrain({
      T,IM,group,contact,canopy,solids,shadowCasters:treeShadowList,environmentObjects:[],
    });
    terrainResult={ terrain, solids, group, treeShadowList};
    return terrainResult;
  } finally { globalThis.document=previous; }
}
const world = p => ({...p,x:O+p.x,z:O+p.z});
const inside = (p,b) => p.x>=b.x0 && p.x<=b.x1 && p.z>=b.z0 && p.z<=b.z1;

test('Map 10 expands asymmetrically while preserving original entrances and five buildings', () => {
  assert.deepEqual(VILLAGE_LOCAL_BOUNDS,{x0:-88,x1:124,z0:-134,z1:42});
  assert.deepEqual(VILLAGE_BOUNDS,{x0:8912,x1:9124,z0:8866,z1:9042});
  assert.deepEqual(VILLAGE_SPAWN,{x:9000,z:9034});
  assert.deepEqual(VILLAGE_EXIT,{x:9000,z:9038.5});
  assert.deepEqual(VILLAGE_BUILDINGS.slice(0,5).map(b=>[b.id,b.x,b.z,b.w,b.d]),[
    ['village_hall',0,-14.5,9.8,6.2],['village_gardener',-18.5,5.5,7.4,5.4],
    ['village_east_house',18,-2.5,7.4,5.4],['village_se_closed',19.5,21,7,5.2],
    ['village_nw_ruin',-19.5,-16.5,7,5.4]
  ]);
  assert.equal(VILLAGE_BUILDINGS.filter(b=>b.expanded).length,16);
  assert.equal(VILLAGE_EXPANSION_PROPS.length,21);
  assert.equal(new Set(VILLAGE_EXPANSION_PROPS.map(p=>p.style)).size,8);
  assert.equal(Object.keys(VILLAGE_DOOR_APPROACHES).length,6);
  assert.equal(VILLAGE_EXPANSION_APPROACHES.length,16);
  for (const s of [...VILLAGE_BUILDINGS,...VILLAGE_EXPANSION_PROPS]) {
    assert.ok(inside({x:s.x-s.rx,z:s.z-s.rz},VILLAGE_LOCAL_BOUNDS));
    assert.ok(inside({x:s.x+s.rx,z:s.z+s.rz},VILLAGE_LOCAL_BOUNDS));
  }
  for (const {box} of [...VILLAGE_ROOF_ZONES,...VILLAGE_WIND_SHELTER]) {
    assert.ok(inside({x:box.x0,z:box.z0},VILLAGE_BOUNDS));
    assert.ok(inside({x:box.x1,z:box.z1},VILLAGE_BOUNDS));
  }
  for (const p of [
    {x:-44,z:-28},{x:44,z:-24},{x:0,z:-82},{x:0,z:-118},{x:-20,z:-105}
  ]) assert.equal(villageSurfaceAt(O+p.x,O+p.z),'earth',JSON.stringify(p));
});

test('Expanded terrain mask, translated vertices, and shadow regions cover entire playable extent', () => {
  const {terrain}=fixture();
  const mesh=terrain.ground; mesh.geometry.computeBoundingBox();
  const {min,max}=mesh.geometry.boundingBox;
  assert.ok(Math.abs(min.x-VILLAGE_GROUND_REGION.x0)<.001);
  assert.ok(Math.abs(max.x-VILLAGE_GROUND_REGION.x1)<.001);
  assert.ok(Math.abs(min.z-VILLAGE_GROUND_REGION.z0)<.001);
  assert.ok(Math.abs(max.z-VILLAGE_GROUND_REGION.z1)<.001);
  const u=mesh.material.uniforms, tex=u.uMask.value;
  assert.equal(tex.image.width,VILLAGE_GROUND_REGION.maskSize);
  const region=u.uGroundRegion.value, width=tex.image.width;
  function maskAt(x,z,channel) {
    const i=Math.floor((x-region.x)*region.z*width);
    const j=Math.floor((z-region.y)*region.w*width);
    return tex.image.data[(j*width+i)*4+channel];
  }
  // Sample actual mask texels, proving the north lane uses correct translated UVs.
  for (const [x,z] of [[0,31],[-44,-40],[44,-20],[0,-72],[0,-116],[-18,-105]])
    assert.ok(maskAt(x,z,1)>140,`lane at ${x},${z} missing mask`);
  assert.ok(maskAt(80,-70,1)<10);
  assert.ok(VILLAGE_LOCAL_FIELD.x0<VILLAGE_LOCAL_BOUNDS.x0 && VILLAGE_LOCAL_FIELD.z0<VILLAGE_LOCAL_BOUNDS.z0);
  assert.ok(VILLAGE_LOCAL_FIELD.x1>VILLAGE_LOCAL_BOUNDS.x1 && VILLAGE_LOCAL_FIELD.z1>VILLAGE_LOCAL_BOUNDS.z1);
});

test('Terrain builds grounded collidable trees in all new districts without approach or footprint overlap', t => {
  const {terrain,solids}=fixture();
  const trees=solids.filter(s=>s.name==='village_tree_trunk');
  t.diagnostic(`${trees.length} solid tree trunks; ${terrain.foliage.length} native foliage/rock sprites`);
  assert.ok(trees.length>200,`sparse canopy: ${trees.length}`);
  assert.ok(trees.some(p=>p.x<-65 && p.z<-40));
  assert.ok(trees.some(p=>p.x>65 && p.z<-40));
  assert.ok(trees.some(p=>Math.abs(p.x)<27 && p.z<-92 && p.z>-120),'orchard rows missing');
  for (const sp of terrain.foliage) {
    if (!/^fol_.*(?:tree|sapling)$/.test(sp.userData.key) || sp.userData.h<2.5) continue;
    if (!inside(sp.position,VILLAGE_LOCAL_BOUNDS)) continue;
    assert.ok(trees.some(t=>Math.hypot(t.x-sp.position.x,t.z-sp.position.z)<1e-7),
      `decorative-only playable tree at ${sp.position.x},${sp.position.z}`);
  }
  const others=solids.filter(s=>s.name!=='village_tree_trunk');
  for (let i=0;i<trees.length;i++) {
    const a=trees[i];
    assert.ok(inside(a,VILLAGE_LOCAL_BOUNDS));
    assert.ok(!isVillageLane(a.x,a.z,.4),`tree on lane: ${a.x},${a.z}`);
    for (let j=i+1;j<trees.length;j++) assert.ok(Math.hypot(a.x-trees[j].x,a.z-trees[j].z)>=3);
    for (const b of others)
      assert.ok(Math.abs(a.x-b.x)>=a.rx+b.rx || Math.abs(a.z-b.z)>=a.rz+b.rz,`tree overlaps ${b.name}`);
  }
});

test('Real terrain solids plus all district prop footprints leave every approach and orchard trail reachable', t => {
  const {solids}=fixture();
  const ext=solids.map(world);
  const targets=[
    VILLAGE_EXIT,
    ...Object.values(VILLAGE_DOOR_APPROACHES).map(p=>world({name:p.id,x:p.x,z:p.z})),
    ...VILLAGE_EXPANSION_APPROACHES.map(p=>world({name:p.id,x:p.x,z:p.z})),
    ...VILLAGE_EXTERIOR_NOTES(O).map(p=>({name:p.n,x:p.x,z:p.z})),
    ...[[-44,22],[-44,-45],[44,25],[44,-45],[0,-93],[-25,-105],[25,-105]].map(([x,z])=>world({name:'district lane',x,z})),
    world({...VILLAGE_ORCHARD_TRAIL,name:'orchard trail'}),
    world({...VILLAGE_ROSE_MEADOW,name:'lower meadow center'}),
    world({x:77,z:27.5,name:'lower meadow entry'}),
    world({x:120,z:25,name:'east meadow margin'}),
  ];
  const report=auditVillageCollisions({exteriorSolids:ext,targets,radius,gridStep:.5});
  t.diagnostic(`${ext.length} exterior solids; ${report.exteriorVisitedNodes}/${report.exteriorGridNodes} grid nodes connected; ${targets.length} named targets`);
  assert.deepEqual(report.exteriorOverlapPairs,[],JSON.stringify(report.exteriorOverlapPairs));
  assert.deepEqual(report.diagnosticOverlaps.pairs,[],JSON.stringify(report.diagnosticOverlaps.pairs));
  assert.deepEqual(report.blockedTargets,[]);
  assert.deepEqual(report.unreachableTargets,[]);
  assert.ok(report.exteriorVisitedNodes>100000,`only ${report.exteriorVisitedNodes} grid nodes visited`);
  // New centerline segments and swept movement into every new building facade.
  const continuous = VILLAGE_LANES.segments.slice(18);
  for (const s of continuous) {
    assert.ok(collisionSegmentClear(world({x:s.x0,z:s.z0}),world({x:s.x1,z:s.z1}),ext,[],radius),
      `blocked new lane segment ${JSON.stringify(s)}`);
  }
  const isClear=(x,z)=>stationPositionClear(x,z,radius,ext,[],VILLAGE_BOUNDS.x0,VILLAGE_BOUNDS.x1,VILLAGE_BOUNDS.z0,VILLAGE_BOUNDS.z1);
  for (const a of VILLAGE_EXPANSION_APPROACHES) {
    const b=VILLAGE_BUILDINGS.find(b=>b.id===a.id);
    const sx=Math.round(Math.sin(b.rotY)),sz=Math.round(Math.cos(b.rotY));
    for (const fps of [20,30,60]) {
      const p=world({x:a.x,z:a.z});
      for (let frame=0;frame<fps;frame++) {
        moveVillagePlayer(p,-sx*9.4/fps,-sz*9.4/fps,radius,ext);
        assert.ok(isClear(p.x,p.z),`collider penetration ${a.id} at ${fps} fps`);
      }
    }
  }
});


test('The lower rose meadow occupies one gently sloped grounded bowl, with no foundations affected', () => {
  const m=VILLAGE_ROSE_MEADOW;
  assert.ok(Math.abs(villageElevationLocal(m.x,m.z)+m.depth)<.18);
  assert.equal(villageElevationAt(O+m.x,O+m.z),villageElevationLocal(m.x,m.z));
  for(const [x,z] of [[m.x+m.rx,m.z],[m.x-m.rx,m.z],[m.x,m.z+m.rz],[m.x,m.z-m.rz]])
    assert.equal(villageElevationLocal(x,z),0);
  assert.ok(villageElevationLocal(m.x+5,m.z)<-.8);
  assert.ok(m.rx*2>=50 && m.rz*2>=30);
  for(const b of [...VILLAGE_BUILDINGS,...VILLAGE_EXPANSION_PROPS]) {
    for(const sx of [-1,0,1])for(const sz of [-1,0,1])
      assert.equal(villageElevationLocal(b.x+sx*b.rx,b.z+sz*b.rz),0,b.id);
  }
  let maxSlope=0;
  for(let z=m.z-m.rz;z<=m.z+m.rz;z+=.5)for(let x=m.x-m.rx;x<=m.x+m.rx;x+=.5){
    const y=villageElevationLocal(x,z);
    const dx=(villageElevationLocal(x+.05,z)-villageElevationLocal(x-.05,z))/.1;
    const dz=(villageElevationLocal(x,z+.05)-villageElevationLocal(x,z-.05))/.1;
    maxSlope=Math.max(maxSlope,Math.hypot(dx,dz));
    assert.ok(y<=.55&&y>=-1.6);
  }
  assert.ok(maxSlope<.70,`too-steep meadow grade ${maxSlope}`);
  const {terrain}=fixture(), g=terrain.ground.geometry;
  const pos=g.attributes.position;
  let minY=0, lowerVertices=0;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);
    assert.ok(Math.abs(y-villageElevationLocal(pos.getX(i),pos.getZ(i)))<.031);
    minY=Math.min(minY,y);
    if (y<-.1) lowerVertices++;
  }
  assert.ok(minY< -1.38 && lowerVertices>70, `no actual mesh depression: ${minY}, ${lowerVertices}`);
  // Rain and wind shelter must not pretend the open hollow has a canopy.
  const center=world(m);
  for (const {box} of [...VILLAGE_ROOF_ZONES,...VILLAGE_WIND_SHELTER]) assert.ok(!inside(center,box));
});


test('Non-playable meadow apron has rising rolling flower hills without altering village ground or collision',()=>{
  const b=VILLAGE_LOCAL_BOUNDS.x1;
  for(let z=-30;z<=75;z+=5){
    assert.equal(villageElevationLocal(b,z),0);
    assert.ok(villageElevationLocal(b+.02,z)<.001);
  }
  const heights=[146,181,221].map(x=>villageElevationLocal(x,25));
  assert.ok(heights[0]>3&&heights[1]>heights[0]+2&&heights[2]>heights[1]+2);
  assert.ok(villageElevationLocal(146,0)-villageElevationLocal(146,-25)>2);
  assert.ok(villageElevationLocal(221,25)-villageElevationLocal(242,25)>3);
  const {terrain}=fixture(),sites=terrain.lowPlantSites.filter(s=>s.planting==='meadow_horizon');
  assert.ok(sites.filter(s=>s.groundY>4).length>1000);
  assert.ok(sites.filter(s=>s.groundY>7).length>200);
  assert.ok(sites.every(s=>s.x>b&&Math.abs(s.groundY-villageElevationLocal(s.x,s.z))<1e-8));
});
test('Dense low flowers, natural shoulders and flowerbeds are batched and grounded, with an inert blight hook', t => {
  const {terrain,solids,group}=fixture(), m=VILLAGE_ROSE_MEADOW;
  const sites=terrain.lowPlantSites;
  const roses=sites.filter(s=>s.planting==='rose_fringe');
  const blooms=sites.filter(s=>s.planting==='wildflower_meadow'&&s.key.startsWith('fol_meadow_'));
  const shoulders=sites.filter(s=>s.planting==='lane_shoulder');
  const beds=sites.filter(s=>s.planting?.startsWith('flowerbed:'));
  const distant=sites.filter(s=>s.planting==='meadow_horizon');
  const colors=['blue','yellow','pink','white','red','lavender','orange','lupine','cream'];
  const counts=colors.map(c=>blooms.filter(s=>s.key.includes(c)).length);
  t.diagnostic(JSON.stringify({blooms:blooms.length,counts,distant:distant.length,recovery:sites.filter(s=>s.planting==='meadow_recovery').length}));
  assert.ok(blooms.length>1050,`too few clustered flowers: ${blooms.length}`);
  for(let i=0;i<colors.length;i++)assert.ok(counts[i]>35,`${colors[i]} flowers missing`);
  assert.equal(new Set(blooms.map(s=>s.key)).size,18);
  assert.ok(blooms.some(s=>Math.hypot(s.x-m.x,s.z-m.z)<2.0),'empty arena-like center');
  assert.ok(roses.length>=15&&roses.length<50,'sparse rose fringe expected');
  for(const c of ['red','yellow','pink'])assert.ok(roses.some(s=>s.key.includes(c)));
  assert.ok(shoulders.length>240,`only ${shoulders.length} shoulder plants`);
  assert.ok(beds.length>80,`only ${beds.length} flowerbed plants`);
  assert.ok(distant.length>1500,`sparse distant flower carpet: ${distant.length}`);
  assert.ok(distant.some(p=>p.x>225)&&distant.some(p=>p.z<-20)&&distant.some(p=>p.z>68),'distant field needs depth and lateral continuity');
  assert.ok(terrain.plantShadows.count<sites.length*.68,'do not generate thousands of subpixel shadow quads');
  assert.ok(distant.every(p=>p.x>VILLAGE_LOCAL_BOUNDS.x1));
  for(const s of [...roses,...blooms]){
    assert.ok(isVillageRoseMeadow(s.x,s.z));
    assert.ok(s.h<(s.planting==='rose_fringe'?.62:.65));
  }
  for(const p of solids) assert.ok(!isVillageRoseMeadow(p.x,p.z),`meadow obstacle ${p.name}`);
  for(const p of solids.filter(b=>b.name==='village_tree_trunk'))
    assert.ok(!(p.x>99&&p.z> -8&&p.z<61),'tree blocks sunrise sightline');
  for(const s of sites){
    const h=villageElevationLocal(s.x,s.z);
    assert.ok(Math.abs(s.y-(h+s.groundOffset))<1e-8,`floating plant ${s.key}`);
  }
  for(const b of VILLAGE_FLOWERBEDS) {
    assert.ok(beds.some(s=>s.planting==='flowerbed:'+b.id),`empty flowerbed ${b.id}`);
  }
  const mist=group.children.filter(s=>s.userData?.baseY!=null&&isVillageRoseMeadow(s.userData.baseX,s.userData.baseZ));
  assert.equal(mist.length,4);
  for(const s of mist) assert.ok(Math.abs(s.position.y-(villageElevationLocal(s.position.x,s.position.z)+s.userData.baseY))<1e-8);

  const meshes=terrain.lowPlantMeshes;
  assert.equal(meshes.filter(m=>m.userData.key.startsWith('meadow_grass_')).length,3);
  assert.ok(sites.filter(s=>s.planting.startsWith('meadow_grass')).length>2000);
  assert.ok(terrain.ground.material.uniforms.uMeadowArt.value===1);
  assert.ok(meshes.length<=33,`too many low plant batches: ${meshes.length}`);
  assert.equal(meshes.reduce((n,m)=>n+m.count,0),sites.length);
  assert.ok(meshes.every(m=>m.isInstancedMesh&&m.material.alphaTest>.4));
  assert.equal(terrain.getFlowerBlight().strength,0);
  const recovery=sites.filter(s=>s.planting==='meadow_recovery');
  assert.ok(recovery.length>350&&recovery.every(s=>s.recovery>0&&s.recovery<1));
  assert.ok(recovery.every(s=>isVillageRoseMeadow(s.x,s.z)&&s.h>=.25&&s.h<.65));
  assert.ok(meshes.every(m=>m.geometry.attributes.meadowRecovery.count===m.count));
  assert.ok(meshes.every(m=>m.geometry.attributes.meadowVolume.count===m.count));
  assert.ok(terrain.getMeadowState().volume.count>1400);
  terrain.update(1,{wdx:1,wdz:0},{daylight:.9,sunDir:[0,1,0]},{meadowVista:true,qualityTier:1,playerPos:{x:O+m.x,z:O+m.z}});
  const volume=terrain.getMeadowState().volume;
  assert.ok(volume.activeCount>500&&volume.radius===17&&volume.batches<=24&&volume.activeTriangles>50000);
  terrain.update(1,{wdx:1,wdz:0},{daylight:.9,sunDir:[0,1,0]},{meadowVista:false,qualityTier:0,playerPos:{x:O,z:O}});
  assert.equal(terrain.getMeadowState().volume.activeCount,0);

  assert.deepEqual([terrain.getMeadowState().blood,terrain.getMeadowState().bloom],[0,0]);
  const sample=meshes.find(p=>p.userData.key.startsWith('fol_meadow'));
  assert.ok(sample);
  const shader={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};
  sample.material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('modelViewMatrix*instanceMatrix[3]'));
  assert.ok(shader.fragmentShader.includes('deadTone'));
  assert.equal(shader.uniforms.uFlowerBlightStrength.value,0);
  terrain.setFlowerBlight(O+m.x+1,O+m.z-2,8,.6);
  assert.deepEqual(terrain.getFlowerBlight(),{x:O+m.x+1,z:O+m.z-2,radius:8,strength:.6});
  assert.equal(shader.uniforms.uFlowerBlightStrength.value,.6);
  terrain.setFlowerBlight(O+m.x,O+m.z,0,0);
  terrain.setMeadowBlood(.8);terrain.setMeadowBloom(.55);
  assert.equal(shader.uniforms.uMeadowBlood.value,.8);
  assert.equal(shader.uniforms.uMeadowBloom.value,.55);
  assert.equal(terrain.ground.material.uniforms.uMeadowBlood.value,.8);
  assert.ok(shader.vertexShader.includes('modelViewMatrix*vec4(uMeadowWind.x'));
  assert.ok(shader.fragmentShader.includes('vMeadowReveal'));
  windSway(2,1.5,0,-2,.3,3,0,O,O);
  terrain.update(2,{wdx:0,wdz:-2,windNow:1.5},{daylight:.45,twilight:.65,sunDir:[1,.2,0]},{});
  assert.deepEqual(terrain.getMeadowState().wind,{x:0,z:-1,speed:1.5,sway:1.02});
  assert.ok(terrain.getMeadowState().skyLift>.65);
  terrain.update(3,{wdx:1,wdz:0},{daylight:0,sunDir:[1,-.4,0]}, {});
  assert.equal(terrain.getMeadowState().nightGlow,1);
  assert.equal(terrain.getMeadowNightGlow(),1);
  assert.equal(shader.uniforms.uMeadowNightGlow.value,1);
  assert.equal(terrain.ground.material.uniforms.uMeadowNightGlow.value,1);
  assert.ok(shader.fragmentShader.includes('petalEmission'));
  terrain.update(4,{black:1},{daylight:0,sunDir:[1,-.4,0]}, {});
  assert.equal(terrain.getMeadowNightGlow(),0);
  windSway(3,0,0,-2,.3,3,0,O,O);
  terrain.update(3,{wdx:0,wdz:-2,windNow:1.5},{daylight:0,twilight:0,sunDir:[1,-.5,0]},{reducedMotion:true});
  assert.equal(terrain.getMeadowState().wind.sway,0);
  assert.equal(terrain.getMeadowState().skyLift,0);
  terrain.setMeadowBlood(0);terrain.setMeadowBloom(1);
  assert.equal(terrain.getMeadowState().blood,0);
  assert.equal(terrain.getMeadowState().bloom,1);
  terrain.setMeadowBloom(0);
  assert.equal(shader.uniforms.uMeadowBloom.value,0);
  assert.equal(shader.uniforms.uFlowerBlightStrength.value,0);

  const hg=terrain.horizonGround.geometry;
  hg.computeBoundingBox();
  assert.equal(hg.boundingBox.min.x,VILLAGE_HORIZON_REGION.x0);
  assert.equal(hg.boundingBox.max.x,VILLAGE_HORIZON_REGION.x1);
  assert.ok(hg.boundingBox.max.y>2,'far grassy rise missing');
  const hp=hg.attributes.position;
  for(let i=0;i<hp.count;i++)assert.ok(Math.abs(hp.getY(i)-villageElevationLocal(hp.getX(i),hp.getZ(i)))<1e-6);
  t.diagnostic(`${blooms.length} low flower clusters (${counts.join('/')} blue/yellow/pink/white/red), ${roses.length} fringe roses, ${distant.length} distant tufts, ${shoulders.length} lane shoulders, ${beds.length} bed plants; ${sites.length} low cards in ${meshes.length} draw batches`);
});
