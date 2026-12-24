import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {secretFootprint,createSecretVfx,secretTerrainGrid,conformSecretTriangles} from '../src/station/secret_vfx.js';
import {arenaElevationLocal} from '../src/station/secret_arena.js';
import {bossAttackHits} from '../src/station/secret_boss_fsm.js';
import {SECRET_EFFECT_CUES,SECRET_MUSIC_CUES} from '../src/station/secret_audio.js';
import {createSfx} from '../src/station/sfx.js';

const base={x:8000,z:8000,tx:8005,tz:8002,angle:.72,radius:5,width:1.6,halfAngle:.91,inner:2,gap:1.2};
const shapes=['line','circle','sector','ring'].map(shape=>({...base,shape}));
const arena={center:{x:8000,z:8000},elev:()=>.2};
const state={x:8000,z:8000,stage:'combat',mode:'tell',phase:1,attack:shapes[0],progress:.2};

test('exact line area and cap; every sampled optical triangle lies within the attack hit geometry',()=>{
  for(const a of shapes){
    const f=secretFootprint(a);assert.ok(f?.triangles.length);
    for(const t of f.triangles){
      const [x,z]=t.reduce((o,p)=>[o[0]+p[0]/3,o[1]+p[1]/3],[0,0]);
      assert.ok(bossAttackHits(a,{x,z}),a.shape+' mesh fill must not mark a safe area');
    }
  }
  const f=secretFootprint(shapes[0]);
  const area=f.triangles.reduce((a,t)=>a+Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2,0);
  assert.ok(Math.abs(area-2*base.width*Math.hypot(base.tx-base.x,base.tz-base.z))<1e-8);
});
test('ring geometry has the same broad gap and hollow inner disk as simulation',()=>{
  const ring=shapes[3],f=secretFootprint(ring);
  assert.ok(f.perimeter.length>30);
  for(const [x,z] of f.perimeter)assert.ok(Math.hypot(x-ring.x,z-ring.z)>=ring.inner-1e-5);
  assert.equal(bossAttackHits(ring,{x:ring.x+Math.sin(ring.gap)*3,z:ring.z+Math.cos(ring.gap)*3}),false);
  assert.equal(bossAttackHits(ring,{x:ring.x,z:ring.z}),false);
  assert.equal(secretFootprint({...ring,inner:7}),null);
  assert.equal(secretFootprint({...shapes[0],tx:base.x,tz:base.z}),null);
});
test('visible threat telegraphs only during honest tell/commit; safe intro drop cue and calm visibility',()=>{
  const scene=new T.Scene(),v=createSecretVfx({T,sc:scene,arena,sfx:()=>{}});
  const fill=v.group.getObjectByName('committed attack footprint');
  const edge=v.group.getObjectByName('attack boundary');
  v.setVisible(true);
  for(const stage of ['scenic','omen','transition','victory','defeated']){
    v.update({...state,stage},.1);assert.equal(fill.visible,false,stage);
  }
  v.update({...state,mode:'feint'},.1);assert.equal(fill.visible,false);
  v.update({...state,mode:'tell'},.1,{calm:true});assert.ok(fill.visible&&edge.visible&&edge.material.opacity>.8);
  assert.ok(fill.material.opacity>.2);
  const before=fill.geometry;v.update({...state,progress:.55},.1,{calm:true});assert.equal(fill.geometry,before);
  v.update({...state,mode:'active'},.1);assert.ok(fill.visible);
  v.update({...state,mode:'recovery'},.1);assert.equal(fill.visible,false);
  v.update({...state,stage:'fall'},.1);assert.equal(fill.visible,false);
  v.update({...state,stage:'fall'},.1,{combatCueContrast:true});assert.ok(fill.visible);assert.equal(fill.material.color.getHex(),0x626d76);
  v.setVisible(false);assert.equal(v.group.visible,false);assert.equal(fill.visible,false);
  v.dispose();assert.equal(scene.children.length,0);
});
test('false silhouettes cast no shadows and clear when the committed leap finishes',()=>{
  const scene=new T.Scene(),v=createSecretVfx({T,sc:scene,arena,sfx:()=>{}});
  const d=v.group.children.filter(o=>o.name==='weightless silhouette');assert.equal(d.length,2);
  v.setVisible(true);
  const a={...shapes[1],kind:'phantom-leap',decoys:[{x:7998,z:8004},{x:8004,z:7998}]};
  v.update({...state,attack:a,phase:3},.1,{calm:true});
  assert.ok(d.every(o=>o.visible&&!o.castShadow));assert.ok(d.every(o=>o.position.y>.2));
  v.update({...state,attack:a,phase:3,mode:'recovery'},.1);
  assert.ok(d.every(o=>!o.visible));
  v.dispose();
});
test('bounded particle allocation and physical sound cues; no music emitted by VFX or paused frames',()=>{
  const scene=new T.Scene(),calls=[],v=createSecretVfx({T,sc:scene,arena,sfx:(name,vol)=>calls.push({name,vol})});
  const dust=v.group.getObjectByName('airborne grit and membrane flecks');
  v.setVisible(true);
  v.update({...state,stage:'scenic'},.1);assert.equal(calls.length,0);
  v.event({type:'omen'},state);v.event({type:'land'},state);
  for(let i=0;i<20;i++){v.event({type:'impact',attack:shapes[i%4]},state);v.update(state,.016);}
  assert.ok(dust.count<=64&&dust.count>0);
  const count=calls.length;
  for(let i=0;i<100;i++)v.update(state,.1,{paused:true});
  assert.equal(calls.length,count);
  for(let i=0;i<100;i++)v.update({...state,phase:3},.1);
  assert.equal(calls.filter(c=>c.name in SECRET_MUSIC_CUES).length,0);
  v.event({type:'defeated'},state);assert.equal(calls.filter(c=>c.name in SECRET_MUSIC_CUES).length,0);
  assert.ok(calls.every(c=>(c.name in SECRET_EFFECT_CUES||c.name in SECRET_MUSIC_CUES)&&c.vol<=1));
  v.setVisible(false);assert.equal(dust.count,0);
  const end=calls.length;v.update(state,.1);v.event({type:'land'},state);assert.equal(calls.length,end);
  v.dispose();
});
test('finite procedural effects use Effects bus, adaptive pulses use Music bus, muted live gate works',()=>{
  const nodes=[];let live=true;
  const param=()=>({value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.value=v;}});
  const node=(extra={})=>{const n={...extra,connect(x){this.dst=x;},disconnect(){this.disconnected=true;}};nodes.push(n);return n;};
  const ac={currentTime:9,sampleRate:8000,createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
    createBufferSource:()=>node({start(){this.started=true;},stop(){this.stopped=true;}}),
    createOscillator:()=>node({frequency:param(),start(){this.started=true;},stop(){this.stopped=true;}}),
    createGain:()=>node({gain:param()}),createBiquadFilter:()=>node({frequency:param(),Q:param()})};
  const fx={},music={};const S=createSfx({ctx:()=>ac,out:()=>fx,amb:()=>fx,music:()=>music,live:()=>live,quiet:()=>live});
  for(const [cue,layers] of Object.entries({...SECRET_EFFECT_CUES,...SECRET_MUSIC_CUES})){
    const start=nodes.length;S.sfx(cue,.8);
    const sources=nodes.slice(start).filter(n=>n.started);
    assert.equal(sources.length,layers.length,cue);
    const bus=cue in SECRET_MUSIC_CUES?music:fx;
    for(const v of sources){assert.ok(v.stopped);assert.equal(v.dst.dst.dst,bus);v.onended();assert.ok(v.disconnected&&v.dst.disconnected&&v.dst.dst.disconnected);}
    assert.ok(layers.every(l=>l.len>l.attack&&l.at+l.len<=2&&l.level<=.15));
  }
  live=false;const n=nodes.length;S.sfx('secretLand',1);assert.equal(nodes.length,n);
});

// Mirror the production floor's documented 108x112-cell triangulation and
// analytic relief, including its discontinuous pool and path edge elevations.
function terrainFixture(){
  const g=new T.BufferGeometry(),rows=112,cols=108,pos=[],idx=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const x=-34+68*i/cols,z=-34+68*j/rows;
    pos.push(x,arenaElevationLocal(x,z),z);
    if(i<cols&&j<rows){const a=j*(cols+1)+i;idx.push(a,a+cols+1,a+1,a+1,a+cols+1,a+cols+2);}
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const ground=new T.Mesh(g),group=new T.Group(),water=new T.Mesh();group.position.set(8000,0,8000);group.add(ground,water);water.position.y=-.13;
  return {...arena,elev:(x,z)=>arenaElevationLocal(x-8000,z-8000),ground,_debug:{pools:[water]}};
}

test('committed footprint clips to actual indexed terrain triangles without spilling, including steep paths and pools',()=>{
  const floor=terrainFixture(),grid=secretTerrainGrid(floor.ground),sc=new T.Scene(),v=createSecretVfx({T,sc,arena:floor});
  assert.ok(grid);v.setVisible(true);
  const fill=v.group.getObjectByName('committed attack footprint'),edge=v.group.getObjectByName('attack boundary'),line=v.group.getObjectByName('high contrast contour');
  // Sample real edge geometry: lobes can overhang the traversable disk but
  // neither mathematical warning area nor the interpolation should change.
  let sampleCount=0,maxVerts=0;
  for(let k=0;k<16;k++){
    const a=k*Math.PI/8,x=8000+15*Math.sin(a),z=8000+15*Math.cos(a);
    for(const shape of ['line','circle','sector','ring']){
      const attack={...base,shape,x,z,tx:x+8.6*Math.sin(a+.4),tz:z+8.6*Math.cos(a+.4),radius:6.6,width:1.65,inner:2.25,gap:a,halfAngle:.59,angle:a+.4};
      const f=secretFootprint(attack),area=f.triangles.reduce((n,t)=>n+areaOf(t),0);let after=0;
      conformSecretTriangles(f.triangles,grid,t=>{after+=areaOf(t);const p=t.reduce((a,p)=>[a[0]+p[0]/3,a[1]+p[1]/3],[0,0]);assert.ok(bossAttackHits(attack,{x:p[0],z:p[1]}));});
      assert.ok(Math.abs(after-area)<1e-5,shape+' footprint area');
      v.update({...state,attack,visible:true},.016,{calm:true});
      for(const mesh of [fill,edge]){
        const p=mesh.geometry.attributes.position;maxVerts=Math.max(maxVerts,p.count);
        for(let i=0;i<p.count;i+=3)for(const w of [[.5,.25,.25],[.2,.2,.6],[.34,.33,.33]]){
          const at=key=>w[0]*p[key](i)+w[1]*p[key](i+1)+w[2]*p[key](i+2),x=at('getX'),z=at('getZ');
          assert.ok(at('getY')>=Math.max(grid.height(x,z),-.13)+.025,`buried ${shape} warning`);sampleCount++;
        }
      }
      const p=line.geometry.attributes.position;
      for(let i=0;i<p.count;i+=2){const x=(p.getX(i)+p.getX(i+1))/2,z=(p.getZ(i)+p.getZ(i+1))/2,y=(p.getY(i)+p.getY(i+1))/2;
        assert.ok(y>=Math.max(grid.height(x,z),-.13)+.05,'buried contour');sampleCount++;
      }
    }
  }
  assert.ok(sampleCount>100000);assert.ok(maxVerts<25000,`bounded warning vertex count ${maxVerts}`);
  v.dispose();floor.ground.geometry.dispose();
});
function areaOf(t){return Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;}

test('one affordable terrain-conformed real-body contact patch, no decoy shadows, fades airborne and clears on reset/hide',()=>{
  const sc=new T.Scene(),floor=terrainFixture(),v=createSecretVfx({T,sc,arena:floor});v.setVisible(true);
  const s=v.group.getObjectByName('real body contact');assert.ok(!s.visible&&!s.castShadow);
  const attack={...shapes[1],kind:'phantom-leap',decoys:[{x:7998,z:8004},{x:8004,z:7998}]};
  const body={...state,phase:3,visible:true,attack,x:8010,z:8010,y:0,faceAngle:.7};
  v.update(body,.016,{calm:true});assert.ok(s.visible);assert.ok(s.geometry.drawRange.count>0&&s.geometry.drawRange.count<=864);
  const geo=s.geometry,alpha=s.material.opacity,verts=geo.attributes.position.array.slice(0,geo.drawRange.count*3);
  v.update({...body,y:8},.016,{calm:true});assert.ok(s.material.opacity<alpha*.1);assert.equal(s.geometry,geo);
  v.update({...body,x:8012},.016);assert.notDeepEqual(geo.attributes.position.array.slice(0,geo.drawRange.count*3),verts);
  assert.equal(v.group.children.filter(o=>o.name==='real body contact').length,1);
  assert.ok(v.group.children.filter(o=>o.name==='weightless silhouette').every(o=>!o.castShadow));
  v.event({type:'reset'},body);assert.equal(s.visible,false);assert.equal(geo.drawRange.count,0);
  v.update({...body,visible:false},.016);assert.equal(s.visible,false);
  v.update(body,.016);v.setVisible(false);assert.equal(s.visible,false);assert.equal(geo.drawRange.count,0);
  v.dispose();floor.ground.geometry.dispose();
});

test('scoped audio stops exactly once entering pause, keeps first resumed cue and clears on hide',()=>{
  const sc=new T.Scene(),calls=[];let stops=0;const sfx=(...a)=>calls.push(a);sfx.stopSecret=()=>stops++;
  const v=createSecretVfx({T,sc,arena,sfx});v.setVisible(true);
  v.event({type:'tell',attack:shapes[0]},state);assert.ok(calls.length);
  v.update(state,.016,{paused:true});assert.equal(stops,1);
  const before=calls.length;v.update(state,.016,{paused:true});assert.equal(stops,1);assert.equal(calls.length,before);
  // Runtime dispatches the first genuine resumed event before paint/update.
  v.event({type:'impact'},state);v.update(state,.016);assert.equal(calls.length,before+1);
  v.setVisible(false);assert.equal(stops,2);v.dispose();
});


test('real limb socket dripping is ballistic, leaves terrain-conforming persistent pixel stains and pauses/clears safely',()=>{
  const sc=new T.Scene(),floor=terrainFixture(),grid=secretTerrainGrid(floor.ground),v=createSecretVfx({T,sc,arena:floor});
  v.setVisible(true);
  const drops=v.group.getObjectByName('falling blood droplets'),stains=v.group.getObjectByName('grounded blood stains');
  assert.ok(drops.isInstancedMesh&&!stains.visible);const geo=stains.geometry,buf=geo.attributes.position.array;
  const body={...state,stage:'transition',mode:'idle',phase:3,visible:true,faceAngle:.5,x:8000,z:8000,y:1};
  const socket={x:8002,z:8001,y:grid.height(8002,8001)+4.5},ctx={bloodSources:[socket]};
  const mat=new T.Matrix4(),point=new T.Vector3();
  v.update({...body,phase:1,stage:'scenic'},.1,ctx);assert.equal(drops.count,0);
  v.update(body,.1,ctx);assert.equal(drops.count,1);
  drops.getMatrixAt(0,mat);point.setFromMatrixPosition(mat);const y=point.y;
  assert.ok(Math.abs(point.x-socket.x)<.04&&Math.abs(point.z-socket.z)<.04);
  assert.ok(y<socket.y&&y>socket.y-.4);
  v.update(body,.1,{...ctx,paused:true});drops.getMatrixAt(0,mat);point.setFromMatrixPosition(mat);assert.equal(point.y,y);
  v.update(body,.1,ctx);drops.getMatrixAt(0,mat);point.setFromMatrixPosition(mat);assert.ok(point.y<y-.2);
  for(let i=0;i<95;i++)v.update({...body,attack:{...shapes[1],decoys:[{x:8015,z:8015}]}},.1,ctx);
  assert.equal(stains.geometry,geo);assert.equal(geo.attributes.position.array,buf);assert.ok(drops.count<=20&&stains.visible);
  assert.ok(geo.drawRange.count>0&&geo.drawRange.count<=28*150);
  for(let i=0;i<geo.drawRange.count;i+=3){
    const x=(buf[3*i]+buf[3*(i+1)]+buf[3*(i+2)])/3,z=(buf[3*i+2]+buf[3*(i+1)+2]+buf[3*(i+2)+2])/3,y=(buf[3*i+1]+buf[3*(i+1)+1]+buf[3*(i+2)+1])/3;
    assert.ok(y>=grid.height(x,z)+.02);assert.ok(Math.hypot(x-socket.x,z-socket.z)<2,'must not stain at decoy locations');
  }
  for(let i=0;i<40;i++)v.update({...body,stage:'victory',defeated:true},.1,ctx);
  assert.equal(drops.count,0);assert.ok(stains.visible);
  v.event({type:'reset'},body);assert.equal(drops.count,0);assert.ok(!stains.visible);assert.equal(geo.drawRange.count,0);
  for(let i=0;i<40;i++)v.update(body,.1,{...ctx,calm:true});
  assert.ok(drops.count<=3&&stains.visible);
  v.setVisible(false);assert.equal(drops.count,0);assert.ok(!stains.visible);
  let texDisposed=0,geoDisposed=0;stains.material.map.addEventListener('dispose',()=>texDisposed++);geo.addEventListener('dispose',()=>geoDisposed++);
  v.dispose();assert.equal(texDisposed,1);assert.equal(geoDisposed,1);floor.ground.geometry.dispose();
});

test('final-morph rain is local, ramps, falls, splashes, fades and clears without ordinary weather state',()=>{
  const sc=new T.Scene(),floor=terrainFixture(),v=createSecretVfx({T,sc,arena:floor});v.setVisible(true);
  const rain=v.group.getObjectByName('phase-three blood rain'),splat=v.group.getObjectByName('rain impact specks');
  const body={...state,stage:'transition',phase:3,visible:true,progress:.2,center:{x:8000,z:8000},radius:15};
  const advance=(s,n,ctx={})=>{for(let i=0;i<n;i++)v.update(s,.1,ctx);};
  advance({...body,phase:2,progress:1},20);assert.equal(rain.count,0);
  advance(body,15);assert.equal(rain.count,0);
  advance({...body,progress:.7},5);assert.ok(rain.count>0);assert.ok(rain.material.opacity>0&&rain.material.opacity<.66);
  const mat=new T.Matrix4(),q=new T.Vector3();
  rain.getMatrixAt(0,mat);q.setFromMatrixPosition(mat);const y=q.y;
  advance(body,1,{paused:true});rain.getMatrixAt(0,mat);q.setFromMatrixPosition(mat);assert.equal(q.y,y);
  advance({...body,progress:.7},1);rain.getMatrixAt(0,mat);q.setFromMatrixPosition(mat);assert.ok(q.y<y-.4);
  const combat={...body,stage:'combat',mode:'idle',progress:1};
  let maxRain=0,maxSpecks=0;
  for(let i=0;i<60;i++){v.update(combat,.1);maxRain=Math.max(maxRain,rain.count);maxSpecks=Math.max(maxSpecks,splat.count);}
  assert.ok(maxRain>65&&maxRain<=144&&maxSpecks>0&&maxSpecks<=40);assert.equal(rain.material.opacity,.66);
  v.update({...combat,stage:'victory',defeated:true},.1);assert.ok(rain.count>0&&rain.material.opacity<.66);
  advance({...combat,stage:'victory',defeated:true},15);assert.equal(rain.count,0);assert.equal(splat.count,0);
  v.event({type:'reset'},body);advance(combat,40,{calm:true});assert.ok(rain.count>0&&rain.count<maxRain*.70);assert.equal(rain.material.opacity,.49);
  assert.ok(!rain.castShadow&&!rain.material.depthWrite&&rain.renderOrder<15);
  v.setVisible(false);assert.equal(rain.count,0);assert.equal(splat.count,0);
  advance(combat,15);assert.equal(rain.count,0);
  const geos=[rain.geometry,splat.geometry];let disposed=0;geos.forEach(g=>g.addEventListener('dispose',()=>disposed++));
  v.dispose();assert.equal(disposed,2);floor.ground.geometry.dispose();
});

test('physical active-sector trail follows locked danger area, and combo audio is exact',()=>{
 const sc=new T.Scene(),calls=[],fx=createSecretVfx({T,sc,arena,sfx:n=>calls.push(n)});
 fx.setVisible(true);const a={...shapes[2],side:-1},s={...state,attack:a,mode:'active',progress:.57};
 const trail=fx.group.getObjectByName('committed limb motion trail');
 fx.update(s,.016);assert.ok(trail.visible);
 const ap=trail.geometry.attributes.position;
 for(let i=0;i<trail.geometry.drawRange.count;i++)assert.ok(bossAttackHits(a,{x:ap.getX(i),z:ap.getZ(i)}));
 fx.update(s,.016,{calm:true});assert.equal(trail.visible,false);
 fx.update({...s,mode:'recovery'},.016);assert.equal(trail.visible,false);
 fx.event({type:'commit',attack:a},s);assert.ok(calls.includes('secretCommitSweep'));
 const n=calls.length;fx.event({type:'recover',link:true},s);assert.equal(calls.length,n);
 fx.event({type:'roll-counter',attack:a},s);assert.ok(calls.includes('secretRollCounter'));fx.dispose();
});
test('pond emergence and drink are grounded local disturbances; no splash before reaching water',()=>{
 const scene=new T.Scene(),p={water:{x:8000.8,z:7978.8},bank:{x:8000.8,z:7985.8}},calls=[];
 const v=createSecretVfx({T,sc:scene,arena:{...arena,pond:p,pondDisturbance:(...a)=>calls.push(a)},sfx:()=>{}});
 v.setVisible(true);
 for(const type of ['pond-retreat','pond-emerge','fall','pond-drink','parasite-release','pond-heal','pond-interrupted'])v.event({type},{...state,x:p.bank.x,z:p.bank.z});
 assert.deepEqual(calls.map(a=>a[0]),['pond-emerge','fall','pond-drink','parasite-release','pond-heal','pond-interrupted']);
 assert.deepEqual(calls[0].slice(1),[p.water.x,p.water.z]);assert.ok(Math.abs(calls[2][2]-(p.water.z*.6+p.bank.z*.4))<1e-8);
 v.update({...state,stage:'omen'},.02,{calm:true});
 assert.ok(v.group.getObjectByName('airborne grit and membrane flecks').count>0);
 v.setVisible(false);assert.equal(v.group.getObjectByName('airborne grit and membrane flecks').count,0);v.dispose();
});
test('long expanding ground-pound is visible to the far rim without drawing across the lake or cliffs',()=>{
 const scene=new T.Scene(),C={x:8000,z:8000},v=createSecretVfx({T,sc:scene,arena:{...arena,center:C,radius:17},sfx:()=>{}});
 v.setVisible(true);
 const attack={kind:'ground-pound',physical:true,shape:'wave',x:C.x+10,z:C.z,angle:0,radius:28,inner:3.55,waveHalfWidth:.5};
 const band=v.group.getObjectByName('physical moving contact front');
 for(const radius of [4,12,26.7]){
  const progress=(radius-attack.inner)/(attack.radius-attack.inner);
  v.update({...state,attack,progress,mode:'active'},.016);
  assert.ok(band.visible&&band.geometry.drawRange.count>0,'crest remains visible radius '+radius);
  const p=band.geometry.attributes.position;
  for(let i=0;i<band.geometry.drawRange.count;i++){const x=p.getX(i),z=p.getZ(i);assert.ok(Math.hypot(x-C.x,z-C.z)<17.01);assert.ok(Math.abs(Math.hypot(x-attack.x,z-attack.z)-radius)<.55);}
 }
 v.update({...state,attack,progress:1,mode:'active'},.016);
 assert.equal(band.visible,false,'front no longer visible after leaving dry floor');
 v.dispose();
});
