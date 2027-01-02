import {tagStaticShadow} from '../env/shadow_casters.js';
import {registerShadowCaster} from '../env/object_shadows.js';
import {clearScenery} from './fences.js';

const ROOT=new URL('../../assets/game/locations/relay_power/',import.meta.url);
const TAU=2*Math.PI, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finiteArray=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const validPos=p=>finiteArray(p,3)&&Math.abs(p[1])<1e-5;
const rect=r=>{if(!finiteArray(r,4)||r[2]<=r[0]||r[3]<=r[1])throw Error('Invalid relay power footprint');return {x:(r[0]+r[2])/2,z:(r[1]+r[3])/2,rx:(r[2]-r[0])/2,rz:(r[3]-r[1])/2};};
const nearRect=(x,z,r,b)=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.rx),Math.max(0,Math.abs(z-b.z)-b.rz))<r;
const overlap=(a,b)=>Math.abs(a.x-b.x)<a.rx+b.rx-1e-6&&Math.abs(a.z-b.z)<a.rz+b.rz-1e-6;

export function relayPowerLayout(m){
 const t=m?.turbine,s=m?.solar,b=m?.battery;
 if(m?.version!==2||m.model!=='relay_power.glb'||t?.node!=='StationWindTurbine'||s?.node!=='StationSolarArray'||b?.node!=='StationBatteryCabinet'||t.yaw!=='TurbineYaw'||t.rotor!=='TurbineRotor'||!validPos(t.candidate_position)||!finiteArray(t.foundation_half_extent,2)||t.foundation_half_extent.some(a=>a<=0)||!Number.isFinite(t.swept_horizontal_radius)||t.swept_horizontal_radius<=0||!Number.isFinite(t.blade_clearance_y)||t.blade_clearance_y<6||!Array.isArray(s.candidate_positions)||s.candidate_positions.length!==2||!s.candidate_positions.every(validPos)||s.instances!==2||s.modules!==6||s.modules_total!==12||!Array.isArray(s.candidate_collision_rects_xz)||s.candidate_collision_rects_xz.length!==2||!validPos(b.candidate_position))throw Error('Unexpected relay power V2 manifest');
 const tower={x:t.candidate_position[0],z:t.candidate_position[2],rx:t.foundation_half_extent[0],rz:t.foundation_half_extent[1]},racks=s.candidate_collision_rects_xz.map(rect),battery=rect(b.candidate_collision_rect_xz),boxes=[tower,...racks,battery];
 if(boxes.some(p=>p.x-p.rx< -36||p.x+p.rx>21.5||p.z-p.rz< -36||p.z+p.rz>12.8)||boxes.some((p,i)=>boxes.slice(i+1).some(q=>overlap(p,q))))throw Error('Relay power footprints overlap or leave the compound');
 return {tower,racks,battery,boxes,turbinePos:t.candidate_position,rackPositions:s.candidate_positions,batteryPos:b.candidate_position,rotorRadius:t.swept_horizontal_radius,bladeY:t.blade_clearance_y};
}
export function relayPowerSceneryConflict(sprite,layout){
 const u=sprite.userData||{},key=u.key||'';if(!/^(fol_|rok_)/.test(key)||!Number.isFinite(u.x+u.z))return false;
 const tree=/tree|sapling|banyan|pine/.test(key),c=u.collider;
 const r=c?.r??(tree?.35:Math.max(.12,Math.min(1.35,(u.w||.3)*.22)));
 if(layout.boxes.some(b=>nearRect(c?.x??u.x,c?.z??u.z,r+.10,b)))return true;
 return tree&&(u.h??0)>=layout.bladeY-.25&&Math.hypot(u.x-layout.tower.x,u.z-layout.tower.z)<layout.rotorRadius+Math.max(.5,(u.w||0)*.38);
}
export function clearRelayPowerGrass(T,grass,layout){
 if(!grass?.meshes||!layout)return 0;
 const mat=new T.Matrix4(),col=new T.Color();let removed=0;
 for(const m of grass.meshes){let j=0;const n=m.count;
  const attrs=['aPhase','aSpeed','aFlip'].map(k=>m.geometry.getAttribute(k)).filter(Boolean);
  for(let i=0;i<n;i++){
   m.getMatrixAt(i,mat);const offset=m.userData?.grassRootOffset??.3,x=mat.elements[12]-offset,z=mat.elements[14]-offset;
   if(layout.boxes.some(b=>nearRect(x,z,.16,b))){removed++;continue;}
   if(j!==i){m.setMatrixAt(j,mat);if(m.instanceColor){m.getColorAt(i,col);m.setColorAt(j,col);}for(const a of attrs)a.setX(j,a.getX(i));}j++;
  }
  if(j!==n){m.count=j;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;for(const a of attrs)a.needsUpdate=true;}
 }
 grass.count=grass.meshes.reduce((n,m)=>n+m.count,0);return removed;
}

export function relayPowerReceivers(layout){
 const objects=[],contacts=[];
 const solid=(x,z,rx,rz,height)=>{objects.push({x,z,rx,rz,height,kind:'solid',nativeShadow:true});};
 const contact=(x,z,rx,rz)=>contacts.push({x,z,rx,rz,a:.34,rect:1,ht:.3});
 const t=layout.tower;solid(t.x,t.z,t.rx,t.rz,.32);solid(t.x,t.z,.44,.44,12.8);contact(t.x,t.z,t.rx,t.rz);
 const b=layout.battery;solid(b.x,b.z,b.rx,b.rz,1.635);contact(b.x,b.z,b.rx,b.rz);
 const theta=25*Math.PI/180,C=Math.cos(theta),S=Math.sin(theta),W=1.4,D=1.63,gap=.075;
 for(const [x,y,z] of layout.rackPositions){
  for(let col=0;col<3;col++)for(let row=0;row<2;row++)for(let strip=0;strip<4;strip++){
   const q=(row-.5)*(D+gap)-D/2+(strip+.5)*D/4;
   objects.push({x:x+(col-1)*(W+gap),z:z-q*C,rx:W/2,rz:D*C/8,height:1.37+q*S+.04*C,kind:'awning',nativeShadow:true});
  }
  for(const tx of [-1.69,1.69])for(const q of [-1.17,1.17]){const tz=z-q*C-.10*S;solid(x+tx,tz,.27,.27,.24);contact(x+tx,tz,.27,.27);}
  solid(x+2.42,z+.36,.325,.32,1.038);contact(x+2.42,z+.36,.325,.32);
 }
 return {zone:{environmentObjects:objects,environmentRevision:1},contacts};
}
export function stepRelayRotor(state,dt,wind,storm,paused){
 if(paused||!Number.isFinite(dt)||dt<=0)return state;
 dt=Math.min(dt,.05);
 const speed=Number.isFinite(wind?.speed)?Math.max(0,wind.speed):0,stormLevel=Number.isFinite(storm)?clamp(storm,0,1):0;
 const targetRpm=clamp((speed-.30)*11,0,28)*(1-clamp((stormLevel-.78)/.16,0,1));
 state.rpm+=(targetRpm-state.rpm)*(1-Math.exp(-dt*1.25));
 if(speed>.1&&Number.isFinite(wind?.dirx+wind?.dirz)&&Math.hypot(wind.dirx,wind.dirz)>.001){
  const target=Math.atan2(-wind.dirx,-wind.dirz),d=Math.atan2(Math.sin(target-state.yaw),Math.cos(target-state.yaw));
  state.yaw+=d*(1-Math.exp(-dt*.75));
 }
 state.angle=(state.angle+state.rpm*Math.PI/30*dt)%TAU;return state;
}

function groundCasters(T,owners){
 const group=new T.Group();group.name='Relay power ground cast shadows';group.visible=false;
 const slope={value:new T.Vector2()};
 const mat=new T.MeshBasicMaterial({color:0x040712,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,fog:true});
 mat.stencilWrite=true;mat.stencilRef=1;mat.stencilFunc=T.NotEqualStencilFunc;mat.stencilZPass=T.ReplaceStencilOp;
 mat.onBeforeCompile=sh=>{sh.uniforms.uRelaySlope=slope;sh.vertexShader='uniform vec2 uRelaySlope;\n'+sh.vertexShader.replace('#include <project_vertex>',`vec4 pRelay=modelMatrix*vec4(transformed,1.); vec4 mvPosition=viewMatrix*vec4(pRelay.x-uRelaySlope.x*pRelay.y,.032,pRelay.z-uRelaySlope.y*pRelay.y,1.); gl_Position=projectionMatrix*mvPosition;`);};
 mat.customProgramCacheKey=()=>'relay_power_ground_v1';
 const pairs=[];for(const root of owners)root.traverse(o=>{if(!o.isMesh)return;const m=new T.Mesh(o.geometry,mat);m.matrixAutoUpdate=false;m.frustumCulled=false;m.renderOrder=0;group.add(m);pairs.push([o,m]);});
 return {group,update(on,LS,tod,castLen){
  const d=LS?.dir,c=LS?.castStr??0;group.visible=!!on&&Number.isFinite(d?.x+d?.y+d?.z)&&d.y>0&&c>.01;if(!group.visible)return;
  const h=Math.hypot(d.x,d.z),limit=Math.min(3.2,Math.max(.65,(castLen??1)*1.25));
  const k=Math.min(1/Math.max(.075,d.y),h>1e-5?limit/h:100);slope.value.set(d.x*k,d.z*k);
  mat.opacity=Math.min(.72,(.50+.12*(LS.dayContrast??0))*c);
  if(tod?.shadowRGB)mat.color.setRGB(...tod.shadowRGB.map(a=>a/255));
  for(const [o,m] of pairs){o.updateWorldMatrix(true,false);m.matrix.copy(o.matrixWorld);m.matrixWorldNeedsUpdate=true;}
 }};
}

export function installRelayPower({T,sc,SPR,sol,circ,SH},manifest,assetScene){
 const layout=relayPowerLayout(manifest);
 if(layout.boxes.some(b=>sol.some(q=>overlap(b,q))))throw Error('Relay props collide with an authored station solid');
 const names=[manifest.turbine.node,manifest.solar.node,manifest.battery.node],source=names.map(n=>assetScene.getObjectByName(n));
 if(source.some(o=>!o))throw Error('Missing relay power root');
 const tower=source[0].clone(true),racks=layout.rackPositions.map(()=>source[1].clone(true)),battery=source[2].clone(true),roots=[tower,...racks,battery];
 roots.forEach((o,i)=>o.position.fromArray([layout.turbinePos,...layout.rackPositions,layout.batteryPos][i]));
 const yaw=tower.getObjectByName(manifest.turbine.yaw),rotor=tower.getObjectByName(manifest.turbine.rotor),shaft=tower.getObjectByName('Tower_and_footing');
 if(!yaw||!rotor||!shaft||rotor.parent!==yaw||!racks.every(o=>o.getObjectByName('SolarRack_and_six_glazed_modules'))||!battery.getObjectByName('Battery_cabinet_and_footing'))throw Error('Invalid relay V2 model hierarchy');
 const mats=new Map();let solarMaterial=null;
 roots.forEach(o=>o.traverse(m=>{if(!m.isMesh)return;const materials=Array.isArray(m.material)?m.material:[m.material];for(const mat of materials){if(!mat||mats.has(mat))continue;
  if(mat.map){mat.map.colorSpace=T.NoColorSpace;mat.map.magFilter=T.NearestFilter;mat.map.minFilter=T.LinearMipmapLinearFilter;mat.map.generateMipmaps=true;mat.map.needsUpdate=true;}
  mat.stencilWrite=true;mat.stencilRef=1;mat.stencilZPass=T.ReplaceStencilOp;
  if(mat.name===manifest.solar.glass_material)solarMaterial=mat;
  mats.set(mat,{rough:mat.roughness,coat:mat.clearcoatRoughness});
 }}));
 if(!solarMaterial||!solarMaterial.isMeshPhysicalMaterial)throw Error('Solar cell coating missing');
 const group=new T.Group();group.name='Station renewable power';group.visible=false;group.add(...roots);
 const shadow=groundCasters(T,roots),receivers=relayPowerReceivers(layout);
 let removed=0;for(let i=SPR.length-1;i>=0;i--){const s=SPR[i];if(!relayPowerSceneryConflict(s,layout))continue;clearScenery(s,circ,SH);sc.remove(s);SPR.splice(i,1);removed++;}
 sol.push(...layout.boxes.map(b=>({...b,relayPower:true})));SH.push(...receivers.contacts);
 sc.add(group,shadow.group);tagStaticShadow(shaft,{solid:true,range:48,extent:4});
 for(const o of [...racks,battery])tagStaticShadow(o,{solid:true,range:42,extent:3});
 registerShadowCaster(yaw,{dynamic:true});
 const state={rpm:0,yaw:yaw.rotation.y,angle:rotor.rotation.z};let introClones=null,grassRemoved=0;
 const sync=()=>{yaw.rotation.y=state.yaw;rotor.rotation.z=state.angle;if(introClones){introClones.yaw.rotation.y=state.yaw;introClones.rotor.rotation.z=state.angle;}};
 return {group,roots,shadowGroup:shadow.group,receiverZone:receivers.zone,layout,
  contains(p,r=.4){return layout.boxes.some(b=>Math.abs(p.x-b.x)<b.rx+r&&Math.abs(p.z-b.z)<b.rz+r);},
  clearGrass(grass){grassRemoved=clearRelayPowerGrass(T,grass,layout);},
  update({visible,dt,env,wet,reduced}){group.visible=!!visible;if(!visible){shadow.group.visible=false;return;}stepRelayRotor(state,dt,env?.wind,env?.wx?.storm,reduced);sync();
   const w=Number.isFinite(wet)?clamp(wet,0,1):0;for(const [mat,a] of mats){if(Number.isFinite(a.rough))mat.roughness=clamp(a.rough-w*.12,.21,1);if(Number.isFinite(a.coat))mat.clearcoatRoughness=clamp(a.coat-w*.09,.16,1);}
  },
  updateShadow(on,LS,tod,castLen){shadow.update(group.visible&&on,LS,tod,castLen);},
  decorateArrival(set){const copy=group.clone(true);copy.visible=true;copy.name='Arrival renewable power';copy.traverse(o=>{delete o.userData.shadowStatic;});set.group.add(copy);
   introClones={yaw:copy.getObjectByName(manifest.turbine.yaw),rotor:copy.getObjectByName(manifest.turbine.rotor)};sync();const dispose=set.dispose.bind(set);set.dispose=()=>{introClones=null;dispose();};return set;
  },
  inspect(){return {visible:group.visible,models:roots.map(o=>({name:o.name,position:o.position.toArray()})),solarModules:manifest.solar.modules_total,rpm:state.rpm,yaw:state.yaw,angle:state.angle,removedScenery:removed,removedGrass:grassRemoved,shadow:shadow.group.visible,receivers:receivers.zone.environmentObjects.length,solarClearcoat:solarMaterial.clearcoat};}
 };
}
export async function loadRelayPower(ctx){
 try{
  const res=await fetch(new URL('manifest.json',ROOT));if(!res.ok)throw Error('Missing relay power manifest');const manifest=await res.json();relayPowerLayout(manifest);
  const {scene}=await new ctx.T.GLTFLoader().loadAsync(new URL(manifest.model,ROOT).href);
  return installRelayPower(ctx,manifest,scene);
 }catch(e){console.warn('Using original relay station without optional renewable props:',e?.message??String(e));return null;}
}
