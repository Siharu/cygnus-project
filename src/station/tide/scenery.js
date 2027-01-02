import {foundationCover} from '../../env/foundation_cover.js'
import {createLegacyCardRelief} from '../../env/legacy_card_relief.js'
import {createPlateShadowGeometry,authoredFoundationFeet} from '../../env/sprite_relief_geometry.js'
import {bindFoliageLight} from '../../env/foliage_surface_light.js'
import {bindSpriteSurfaceLight} from '../../env/sprite_surface_light.js'
import {groundedPlacement,groundingFootprint,surfaceMaterial,surfaceWetFactor} from '../../env/environment_grounding.js'
import {tagBatchShadow} from '../../env/shadow_casters.js'
import {portLines} from './low_water_plan.js'
import {projectScenery} from './lighting.js'
import {addPortShells,PORT_SOLIDS} from './port_shells.js'
import {buildings,fixtures,mooring,isoRotation} from './native.js'
import {surface} from './banks.js'
import {distantShipGeometry} from '../city_distant_ship.js'
import {createNativeGrassBatch,prepareNativeGrassMap} from '../native_grass.js'
const {cos,sin,min,max,abs}=Math
export function scenery(T,group,L,IM,META,rng,uniforms,makeCanvas){
 const coverSites=[]
 const groundingFootprints=[],batches={},rot=isoRotation(T),shadows=[],flares=[],mats=[],eye=new T.Vector3(1,1,1).normalize()
 const salt=L.id===12,focus=new T.Vector2()
 function item(key,x,z,h,c=.03,ax=.5,b=1,y=0,mirror=false){
  const im=IM[key]
  if(!im||im.width<2)return
  // Reeds may straddle the waterline. Low grass must stay on the bank.
  if(key.startsWith('fol_')||key==='grass_tuft'||key.startsWith('rok_')){
   const wet=surface(L,x,z).edge
   if(wet>(key==='fol_marsh_reeds'||key==='fol_cattails'?.39:.045))return
  }
  // The island shelves share one physical elevation for scenery and ground.
  const rootY=L.elevation?.(x,z)??0
  const placement=groundedPlacement({key,x,z,height:h,terrainY:rootY,offsetY:y})
  y=placement.y
  const w=h*im.width/im.height/(key==='grass_tuft'?4:1)
  const foot=groundingFootprint(key,L.O+x,L.O+z,w,h)
  const feet=authoredFoundationFeet(key,x,z,h);
  if(feet.length){
   coverSites.push(feet)
   if(y===rootY&&IM[key+'_normal']&&L.environment?.plateDepth!==false)y-=Math.min(.115,.009*h)
   for(const f of feet)groundingFootprints.push({x:f.x+L.O,z:f.z+L.O,rx:f.rx,rz:f.rz,kind:'rock',rect:true});
  }else if(foot){
   groundingFootprints.push(foot)
   if((foot.kind==='rock'||foot.kind==='prop')&&h>=1.2&&h<=14&&Math.abs(y-rootY)<.2){
    const hx=Math.min(1.5,foot.rx),hz=Math.min(1.5,foot.rz)
    coverSites.push([{x,z,c:1,s:0,hx,hz}])
   }
  }
  ;(batches[key]??=[]).push({x,y,z,h,w,c,ax,b,mirror})
  if(feet.length){for(const f of feet)shadows.push([f.x,f.z,f.rx*.76,f.rz*.76,L.elevation?.(f.x,f.z)??0]);}
  else if(h>.65&&key!=='cable_bundle'&&key!=='whiteboard'){
   const big=h>5,r=key==='street_lamp'?.43:big?min(4,w*.31):min(.93,w*.32)
   shadows.push([x,z,r,big?r*.76:r*.66,rootY])
  }
 }
 for(const [slot,x,z] of L.structures){
  const [rx,rz,defaultHeight]=buildings[slot],m=META[slot]
  const key=L.port?m?.key??slot:slot,h=L.port?m?.height??defaultHeight:defaultHeight
  const c=L.port&&m?.base!=null?m.base:(rx+rz)*.4082/h+.02
  item(key,x,z,h,c,m?.ax??.5,1.11)
  if(L.port&&m?.key){
   const bulb={bld_checkpoint_booth:[-.3,3.02,3.04],bld_utility_shed:[.14,3.73,3.03],bld_maintenance_depot:[3.72,3.65,3.25],bld_watchtower:[0,10.08,1.18]}[slot]
   if(bulb)flares.push([x+bulb[0],z+bulb[2],0,.8165*bulb[1],1.72])
  }else for(const [u,v] of m?.glows||[])flares.push([x,z,(u-m.ax)*h*m.w/m.h,(1-v-c)*h,1.72])
 }
 for(const [key,x,z] of L.props){
  const im=IM[key];if(!im)continue
  const [w,ax,c]=fixtures[key],h=w*im.height/im.width
  item(key,x,z,h,c,ax,key.startsWith('lw_')?.94:1.14)
  if(key==='street_lamp')flares.push([x,z,-1.033,3.35,3.6])
  if(key==='transmitter_cabinet')flares.push([x,z,.19,h*.36,1.05])
 }
 for(const [key,...a] of L.decor||[])item('drift_'+key,...a)
 const pick=arr=>arr[Math.floor(rng()*arr.length)]
 const trees=['fol_round_canopy_tree','fol_wide_branching_tree','fol_slim_canopy_tree','fol_young_tree']
 const grass=['fol_tall_wild_grass','fol_fern_clump','grass_tuft','fol_creeping_groundcover']
 const thicket=['fol_low_wide_bush','fol_dense_bush','fol_fallen_leafy_branch']
 const reeds=['fol_marsh_reeds','fol_cattails'],rock=['rok_31','rok_01','rok_03','rok_23']
 const occupied=[]
 for(let i=0;i<(L.span?L.isle?57500:19000:16000);i++){
  const outer=L.isle&&i>=34500
  const x=L.span?(rng()-.5)*(L.isle?outer?350:218:172):rng()*106-53,z=L.span?(rng()-.5)*(L.isle?outer?354:231:96):rng()*128-64
  if(outer&&L.legacyDistance&&L.legacyDistance(x,z)<=0)continue
  const q=surface(L,x,z)
  if(L.span){
   if(q.foundation<.8||q.edge>.48||q.road<2.2||q.shore>0)continue
   if(L.isle){
    const seam=sin(x*.22+z*.08)+cos(z*.36)
    if(rng()<.21){item(pick(rock),x,z,.36+rng()*1.52,.12,.5,.69+rng()*.25);continue}
    if(seam>.84&&rng()<.19){item(rng()<.6?"drift_shard":"drift_turq",x,z,.34+rng()*1.6,.09,.5,1,0,rng()<.5);continue}
    if(seam>-.31)continue
   }else if(q.road>8&&rng()<.021){const k=pick(trees);item(k,x,z,4+rng()*5,.04,META[k]?.ax,.81);continue}
  }
  if(q.foundation<.7||q.road<1.95||q.shore<-.8||q.edge>1.2&&salt)continue
  const bank=q.edge>-.28,cluster=sin(x*.81+sin(z*.42))+cos(z*.96+.62*sin(x))
  if(!L.span&&!salt&&q.shore>2.95&&q.edge<-.34&&rng()<.52){
   if(occupied.some(p=>(x-p[0])**2+(z-p[1])**2<15))continue
   if(Math.abs(x)<22&&z<0&&z>-52)continue
   // The path to the field and both cabinets need a clear screen-space approach.
   if(z>28&&Math.abs(x-z+39)<11)continue
   if(L.nodes.some(([u,v])=>x+z>u+v-2&&Math.abs(x-z-u+v)<7))continue
   occupied.push([x,z])
   const key=pick(trees)
   item(key,x,z,6+rng()*6,.04,META[key]?.ax,.58+rng()*.24,0,rng()<.5)
   continue
  }
  if(q.edge>.78||rng()>.66+.22*cluster)continue
  const k=rng()
  let key,h
  if(bank&&k<.57){key=pick(reeds);h=.78+rng()*1.28}
  else if(k<.12){key=pick(rock);h=.6+rng()*1.7}
  else if(k<.32){key=pick(thicket);h=1+rng()*1.9}
  else{key=!salt&&cluster>.97&&k<.69?'fol_white_wildflower_patch':pick(grass);h=.38+rng()*.84}
  item(key,x,z,h,.075,.5,.72+rng()*.33,bank?-.28:0,rng()<.5)
 }
 // Narrow tufts grow at the path margins. Keep the centre open.
 for(const {x,z,dx,dz} of L.segments){
  const len=Math.hypot(dx,dz)
  for(let j=0;j<len*3.1;j++){
   const d=(1.75+rng()*1.27)*(rng()<.5?-1:1),a=rng()
   const X=x+dx*a+dz*d/len,Z=z+dz*a-dx*d/len
   if(surface(L,X,Z).road<1.48)continue
   item(pick(grass),X,Z,.36+rng()*.55,.06,.5,.87,0,rng()<.5)
  }
 }
 // Foundation bands inherit existing native grass textures and wind.
 for(const feet of coverSites){
  const settings=L.environment?.groundCover
  if(settings===false)continue
  const key=IM.grass_tuft?'grass_tuft':'fol_tall_wild_grass'
  for(const tuft of foundationCover(feet,(x,z)=>surface(L,x,z),settings??{})){
   item(key,tuft.x,tuft.z,tuft.h/(key==='grass_tuft'?.65:.9),.08,.5,tuft.tone)
  }
 }
 // One line of cable per route, with faded amber tape at regular intervals.
 // All vertices live above the path and stay below the character's feet.
 const wire=[],colors=[]
 if(L.port)portLines(wire,colors)
 for(const path of L.span?[]:L.paths)for(let j=1;j<path.length;j++){
  const [x,z]=path[j-1],[u,v]=path[j],dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
  const count=Math.ceil(len*5)
  function point(i,w){
   const f=i/count,offset=1.09*Math.sin(Math.PI*f)**.36*(1+.1*Math.sin(8*f))+w
   wire.push(x+dx*f+dz*offset/len,-.012,z+dz*f-dx*offset/len)
  }
  for(let i=0;i<count;i++){
   for(const [k,w] of [[0,-1],[0,1],[1,1],[1,1],[1,-1],[0,-1]]){
    point(i+k,w*.073)
    colors.push(...(i%23<2?[.72,.47,.18]:w===1?[.042,.039,.04]:[.25,.18,.1]))
   }
  }
 }
 const line=new T.BufferGeometry()
 line.setAttribute('position',new T.Float32BufferAttribute(wire,3))
 line.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const cable=new T.Mesh(line,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}))
 cable.name='receiver lead';if(!L.span)group.add(cable)
 const shells=addPortShells(T,group,L,IM,batches,uniforms,focus)
 const environmentObjects=[]
 for(const key of shells){const shape=PORT_SOLIDS[key.replace(/^bld_lw_/,'')];if(!shape)continue;
  for(const row of batches[key])environmentObjects.push({kind:'solid',x:L.O+row.x,z:L.O+row.z,rx:shape[0],rz:shape[1],height:shape[2],nativeShadow:true});
 }
 const project=projectScenery(T,IM,batches,uniforms,makeCanvas,L.span)
 const obj=new T.Object3D(),col=new T.Color()
 const rooted=[],bladeMap=prepareNativeGrassMap(T,IM)
 for(const [key,rows] of Object.entries(batches)){
  if(shells.has(key))continue
  if((key==='grass_tuft'||key==='fol_tall_wild_grass')&&bladeMap){
   rows.forEach((q,i)=>{
    const terrain=surface(L,q.x,q.z),y=terrain.edge>0?max(-1.6,-terrain.edge*.81):(L.elevation?.(q.x,q.z)??0)-.034;
    const size=q.h*(key==='grass_tuft'?.65:.9);
    rooted.push({x:q.x,z:q.z,y:y-.018,h:size,spread:size*1.12,ry:(i*2.399963+q.x*.16),tone:q.b});
   });continue;
  }
  const tex=new T.Texture(IM[key]);tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
  // This source is a four-cell wind strip, not a wide cluster.
  if(key==='grass_tuft')tex.repeat.x=.25
  const mat=new T.MeshBasicMaterial({map:tex,alphaTest:.42,fog:false,side:T.DoubleSide})
  // Dither tall silhouettes only where they would cover the player.
  // The reef entrance pier is a short, nonblocking shoreline landmark.
  // Its alpha silhouette must not vanish when standing at the dive prompt.
  if(!/^drift_pier_(?:[0-7])$/.test(key)&&rows.some(q=>q.h>1.6)){
   mat.onBeforeCompile=s=>{
    s.uniforms.uHero={value:focus}
    s.vertexShader='uniform vec2 uHero;varying float coverage;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 d=instanceMatrix[3].xyz-vec3(uHero.x,1.,uHero.y);
     float dx=abs(d.x-d.z)*.7071-.5*length(instanceMatrix[0].xyz);
     float dy=abs(2.*d.y-d.x-d.z)*.40825-.5*length(instanceMatrix[1].xyz);
     coverage=smoothstep(-.25,.35,d.x+d.y+d.z)*(1.-smoothstep(.15,.85,dx))*(1.-smoothstep(.4,1.4,dy));`)
    s.fragmentShader='varying float coverage;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
     if(fract(dot(floor(gl_FragCoord.xy),vec2(.754877,.56984)))<coverage*.84)discard;`)
   }
  }
  // Desaturate the warm painted bulbs in daylight. Reuse the scene lamp
  // signal for the glass itself, the light halo, pools and water.
  if(key.startsWith('bld_')||key==='street_lamp'){
   const original=mat.onBeforeCompile
   mat.onBeforeCompile=function(s,ren){
    original.call(this,s,ren)
    s.uniforms.uLampMix=uniforms.uLamps
    s.fragmentShader='uniform float uLampMix;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec3 glass=texture2D(map,vMapUv).rgb;
     float lit=smoothstep(.62,.88,glass.r)*smoothstep(.075,.25,glass.r-glass.b);
     vec3 cold=vec3(.23,.27,.30)*glass.r;
     diffuseColor.rgb=mix(diffuseColor.rgb,mix(cold,glass,uLampMix),lit);`)
   }
  }
  if(IM[key+'_depth'])bindSpriteSurfaceLight(T,mat,IM[key+'_depth'],uniforms,IM[key+'_normal'],{cameraDepth:L.environment?.plateDepth!==false})
  else if(/^fol_/.test(key))bindFoliageLight(T,mat,uniforms)
  mat.userData.environmentSurface=surfaceMaterial(key);mat.userData.mineral=/^drift_(turq|violet|shard)(?:_[0-7])?$/.test(key);mats.push(mat)
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,rows.length)
  mesh.name=key;mesh.frustumCulled=false
  if(/^fol_/.test(key))mesh.geometry.setAttribute('aFoliageRoot',new T.InstancedBufferAttribute(new Float32Array(rows.flatMap(q=>[q.x,q.y,q.z,q.h])),4))
  rows.forEach(({x,y,z,h,w,c,ax,b,mirror},i)=>{
   obj.quaternion.copy(rot);obj.scale.set(mirror?-w:w,h,(IM[key+'_normal']||IM[key]?._shadowParts)?h:1)
   obj.position.set(x,y,z).addScaledVector(eye,c*h*1.416+.035)
   obj.translateX((.5-ax)*w*(mirror?-1:1));obj.translateY((.5-c)*h)
   obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,col.setRGB(b,b,b))
  })
  group.add(mesh)
  // Source-model primitives are used exclusively by the fixed light camera.
  // Same instance transforms as visible art, with real thickness and arch gap.
  const sourceKey=/^drift_(arch|pier|violet|coral|wreck|bell|vent|reel)_([0-7])$/.exec(key);
  if(sourceKey&&IM.shore_shapes&&rows.some(q=>q.h>5)){
   const ids={arch:0,pier:1,violet:2,coral:3,wreck:4,bell:5,vent:6,reel:7};
   const k=ids[sourceKey[1]],scale=[1.03,1.02,1,1.04,.94,1.18,1.19,1.29][k];
   const shadowGeometry=createPlateShadowGeometry(T,IM.shore_shapes[k],+sourceKey[2],scale);
   if(shadowGeometry)mesh.userData.shadowRelief=shadowGeometry;
  }else if(IM[key]?._shadowParts&&rows.some(q=>q.h>5)){
   const strongest=rows.reduce((a,b)=>a.h>=b.h?a:b);
   const proxy=createLegacyCardRelief(T,IM[key]._shadowParts,IM[key].width,IM[key].height,strongest.c);
   if(proxy)mesh.userData.shadowRelief=proxy;
  }
  // Share the actual tall coastal cutouts with the world light-depth atlas.
  // Grass, low reeds, glows and contact sprites stay out of the fixed pass.
  if ((/^bld_|tree|^rok_|^street_lamp$/.test(key) && rows.some(q=>q.h>1.45)) || (L.isle&&/^drift_(arch|pier|needle|tilt|cairn|rib|bell|wreck|spindle|husk|turq|violet|vent|reel)(?:_[0-7])?$/.test(key)&&rows.some(q=>q.h>5))) tagBatchShadow(mesh);
 }
 const liveGrass=rooted.length?createNativeGrassBatch({T,group,IM,map:bladeMap,records:rooted,name:'Coastal rooted grass',fog:false,detail:false}):null
 if(liveGrass?.material)mats.push(liveGrass.material)
 function spot(rows,glow){
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.CustomBlending,
   blendEquation:T.AddEquation,blendSrc:T.SrcAlphaFactor,blendDst:glow?T.OneFactor:T.OneMinusSrcAlphaFactor,
   blendEquationAlpha:T.AddEquation,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
   uniforms:{power:{value:glow?.53:.39},tint:{value:glow?new T.Color(1,.51,.18):new T.Color(.006,.01,.019)}},
   vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;uniform vec3 tint;uniform float power;void main(){float q=max(0.,1.-2.*length(v));gl_FragColor=vec4(tint,power*(q*q+1.6*pow(q,24.)));}'})
  const g=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,rows.length)
  rows.forEach(([x,z,w,h,s],i)=>{
   if(glow){obj.quaternion.copy(rot);obj.position.set(x,0,z).addScaledVector(eye,s>3?.78:6.7);obj.translateX(w);obj.translateY(h);obj.scale.set(s,s,1)}
   else{obj.rotation.set(-Math.PI/2,0,0);obj.position.set(x,(s||0)+.01,z);obj.scale.set(w*3.8,h*3.8,1)}
   obj.updateMatrix();g.setMatrixAt(i,obj.matrix)
  })
  g.name=glow?'bulbs':'contact';g.frustumCulled=false;group.add(g);return material
 }
 spot(shadows,false)
 const lights=spot(flares,true)
 let ship
 if(salt){
  ship=new T.Mesh(distantShipGeometry(T),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  ship.name='city-offshore-vessel';ship.position.set(mooring.x,-.33,mooring.z);ship.scale.setScalar(.256);ship.rotation.y=mooring.yaw;group.add(ship)
 }
 const update=(t,P,shade,weather)=>{
  focus.set(P.x-L.O,P.z-L.O)
  for(const m of mats){m.color.copy(shade);m.color.multiplyScalar(surfaceWetFactor(m.userData.environmentSurface,weather?.wet));if(m.userData.mineral)m.color.multiplyScalar(1.02+uniforms.uLamps.value*(.67+.14*sin(t*1.2)))}
  if(ship)ship.position.y=-.36+.036*sin(t*.8)
  project()
  lights.uniforms.power.value=uniforms.uLamps.value*(.81+.018*cos(t*2.8))
  lights.uniforms.tint.value.setRGB(1,.59,.27)
 }
 update.groundingFootprints=groundingFootprints
 update.environmentObjects=environmentObjects
 return update
}
