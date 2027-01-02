import {addBackroomsEntrance} from './backrooms_entrance.js'
import {vessel,beam} from './vessel.js'
import {createShipInteriorLighting} from './ship_interior_light.js'
import {tagStaticShadow} from '../../env/shadow_casters.js'
import {createApertureLighting} from '../../env/window_sunlight.js'
import {ENV} from '../../env/env.js'
import {SHIP_DECKS,SHIP_ORIGINS,shipDeckBounds,shipDeckSpawn,shipDeckCovered} from './decks.js'
import {banks} from '../tide/banks.js'
import {shoreYaw,syncShoreLight} from '../tide/lighting.js'
import {syncSkyUniforms,createSkyUniforms} from '../city_sea.js'
export function buildShip({T,sc,IM,id,api,makeCanvas,atlas,fitted,marine}){
 const deck=SHIP_DECKS[id],inside=!!deck,O=inside?SHIP_ORIGINS[id]:14500
 const {group,solid,paint,artPaint,marinePaint,wallView,fans}=vessel(T,inside,makeCanvas,atlas,fitted,marine,deck)
 group.position.set(O,0,O);group.visible=false
 // Register only the fitted rigid ship surfaces, never sea/sky. The shared
 // light-depth pass now sees the real superstructure, cranes and deck cargo.
 if(!inside||deck.y>0){
  for(const node of group.children)if(node.isMesh&&!node.material.transparent)tagStaticShadow(node,{range:43,extent:62})
  for(const unit of fans.units)tagStaticShadow(unit.casing,{range:43,extent:2})
 }
 // Reveal the player through opaque foreground sections of the superstructure.
 const focus=new T.Vector2()
 const fadeMaterial=s=>{
  s.uniforms.uDeckFocus={value:focus}
  s.vertexShader='varying vec3 deckPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n deckPoint=position;')
  s.fragmentShader='uniform vec2 uDeckFocus;varying vec3 deckPoint;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
   vec3 delta=deckPoint-vec3(uDeckFocus.x,1.,uDeckFocus.y);
   vec2 offset=vec2(.7071*(delta.x-delta.z),.4082*(2.*delta.y-delta.x-delta.z));
   float alpha=smoothstep(.75,1.7,length(offset*vec2(1.37,1.)));
   if(delta.x+delta.y+delta.z>.12&&fract(dot(floor(gl_FragCoord.xy),vec2(.754877,.56984)))>alpha*.87+.13)discard;`)
 }
 paint.onBeforeCompile=fadeMaterial; if(artPaint)artPaint.onBeforeCompile=fadeMaterial; if(marinePaint)marinePaint.onBeforeCompile=fadeMaterial
 // The bridge has six actual separate pane meshes. Reuse the same aperture
 // lighting controller as land interiors, with local geometry and room bounds.
 // Do not paint sunlight on the sealed cargo hold or engine compartments.
 let bridgeLight=null
 if(id===19){
  const room=deck.rooms.find(r=>r.label==='Wheelhouse'),[x,z,w,d]=room.rect
  const windows=Array.from({length:6},(_,i)=>({pos:[x+w,1.78,z+(i+.5)*d/6],size:[d/6-.095,1.48],facing:[1,0,0],kind:'glass',cardStyle:'single'}))
  const boxes=room.props.map((p,i)=>({x:x+p.x,z:z+p.z,rx:(p.turn?p.d:p.w)/2,rz:(p.turn?p.w:p.d)/2,height:p.h,owner:i+1}))
  bridgeLight=createApertureLighting(T,{origin:[O,0,O],windows,bounds:[x,x+w,z,z+d],boxes,yaw:0})
  for(const node of group.children)if(node.isMesh&&!node.material.transparent)bridgeLight.bind(node.material,{owner:0})
 }
 // Bind after existing wall cutaway and window-light callbacks. Interior
 // sources are derived from the same physical room/prop data.
 const interiorLighting=createShipInteriorLighting(T,deck)
 if(interiorLighting)for(const node of group.children)if(node.isMesh&&!node.material.transparent)interiorLighting.bind(node.material)
 const at=(x,z)=>({x:O+x,z:O+z}),objects=[];let hatch=null
 const exit=(x,z,n,to)=>objects.push({...at(x,z),n,t:'f',to})
 const clue=(x,z,n,key,msg)=>objects.push({...at(x,z),n,t:'x',fn(){api.save(key);api.notify(msg)}})
 if(inside){
  for(const [to,x,z,n] of deck.exits)exit(x,z,n,to)
  if(id===22)hatch=addBackroomsEntrance(T,group,solid,objects,O,artPaint);
  for(const [x,z,n,key,msg] of deck.clues)clue(x,z,n,key,msg)
 }else{
  exit(-45,9,'Take the tender back to the city',2)
  exit(-26,5.4,'Enter the crew quarters',15)
  exit(-21.4,2.9,'Open the hold personnel hatch',23)
  exit(50.5,0,'Follow the plotted course to the island',17)
  clue(-30,5.6,'Check the operator’s plate','kpPlate','Kraken’s Paw. I watched this ship come in on its own. Where is everybody?')
  clue(9,1,'Look under the lashings','kpCrystal','A violet splinter. The same colour as the light beyond the bow.')
 }
 const spawn=inside?shipDeckSpawn(id):at(-43,7)
 const arrivals=inside?Object.fromEntries(deck.exits.map(([to,x,z,n,entry])=>[to,at(...entry)])):{17:at(47,0),15:at(-26,7.7),23:at(-22.4,2.3)}
 const bounds=inside?shipDeckBounds(id):{x0:O-58,x1:O+58,z0:O-13,z1:O+13}
 const {x0,x1,z0,z1}=bounds
 const shelteredAt=(x,z)=>shipDeckCovered(id,x-O,z-O)
 const air={shelter:inside?1:0,hiss:inside?0:1,patter:inside?0:1,roar:inside?.1:1.3,wind:inside?0:1}
 function col(p,r=.42){
  let x=p.x-O,z=p.z-O
  if(!Number.isFinite(x+z)||p.x<x0-3||p.x>x1+3||p.z<z0-3||p.z>z1+3)return Object.assign(p,spawn)
  for(let i=0;i<8;i++){
   x=Math.max(x0-O+r,Math.min(x1-O-r,x))
   const w=inside?0:beam(x)-r
   z=inside?Math.max(z0-O+r,Math.min(z1-O-r,z)):Math.min(w,Math.max(-w,z))
   for(const [u,v,a,b] of solid){
    const X=a+r-Math.abs(x-u),Z=b+r-Math.abs(z-v)
    if(X>1e-6&&Z>1e-6){if(X<Z)x+=Math.sign(x-u||1)*X;else z+=Math.sign(z-v||1)*Z}
   }
  }
  if(x<x0-O+r-1e-5||x>x1-O-r+1e-5||z<z0-O+r-1e-5||z>z1-O-r+1e-5||solid.some(([u,v,a,b])=>a+r-Math.abs(x-u)>1e-5&&b+r-Math.abs(z-v)>1e-5))return Object.assign(p,spawn)
  Object.assign(p,at(x,z))
 }
 const L={id,O,span:204,resolution:180,oceanHull:true,segments:[],structures:[],props:[],look:{amb:[0,0,0],fogT:[0,0,0]},
  distance:(x,z)=>Math.max(-58-x,x-60,Math.abs(z)-beam(x))}
 const outdoor=!inside||deck?.y>0;
 const sky=createSkyUniforms(T),sea=outdoor?banks(T,group,L,IM,sky):null
 let lowerFans=null
 if(inside&&outdoor){
  // Display the physical hull and lower superstructure beneath the upper
  // walkable floor. Only retain triangles wholly below this floor.
  const lower=vessel(T,false,makeCanvas,atlas,fitted,marine)
  lowerFans=lower.fans
  for(const unit of lowerFans.units){
   if(unit.frame.userData.exhaustTop>=deck.y-.03){lower.group.remove(unit.frame);unit.frame.traverse(n=>n.geometry?.dispose())}
   else tagStaticShadow(unit.casing,{range:43,extent:2})
  }
  for(const node of lower.group.children){
   if(!node.geometry)continue
   const g=node.geometry,arr=g.attributes.position,keep=[]
   for(let i=0;i<arr.count;i+=3)if(Math.max(arr.getY(i),arr.getY(i+1),arr.getY(i+2))<deck.y-.03)keep.push(i,i+1,i+2)
   const trimmed=new T.BufferGeometry()
   for(const [name,attr] of Object.entries(g.attributes)){const v=[];for(const i of keep)for(let j=0;j<attr.itemSize;j++)v.push(attr.array[i*attr.itemSize+j]);trimmed.setAttribute(name,new T.Float32BufferAttribute(v,attr.itemSize))}
   g.dispose();node.geometry=trimmed
   if(node.isMesh&&!node.material.transparent)tagStaticShadow(node,{range:43,extent:62})
  }
  lower.group.position.y=-deck.y;group.add(lower.group)
 }
 if(sea){
  group.remove(sea.ground);sea.ground.geometry.dispose();sea.ground.material.dispose()
  sea.water.position.y=-4.48-(deck?.y??0)
  const cv=makeCanvas?makeCanvas(1024,1024):document.createElement('canvas')
  cv.width=cv.height=1024
  const g=cv.getContext('2d'),k=1024/L.span
  g.translate(512,512);g.scale(k,k)
  for(let x=-58;x<60;x++){
   let w=beam(x)
   // Soft hull contact/reflection, without repetitive painted light bars.
   const edge=w+2.6,gradient=g.createLinearGradient?.(0,-edge,0,edge)
   if(gradient){gradient.addColorStop(0,'rgba(18,27,41,0)');gradient.addColorStop(.11,'rgba(18,27,41,.25)')
   gradient.addColorStop(.23,'rgba(18,27,41,.88)');gradient.addColorStop(.77,'rgba(18,27,41,.88)')
   gradient.addColorStop(.89,'rgba(18,27,41,.25)');gradient.addColorStop(1,'rgba(18,27,41,0)')
   }
   g.fillStyle=gradient||'rgba(18,27,41,.55)';g.fillRect(x,-edge,1.1,2*edge)
  }
  const tx=new T.CanvasTexture(cv);tx.flipY=false;sea.uniforms.uMirror.value=tx;sea.uniforms.uCast.value=tx
 }else {paint.color.setRGB(.98,.91,.88);artPaint?.color.setRGB(.98,.91,.88);marinePaint?.color.setRGB(.98,.91,.88)}
 sc.add(group)
 return {id,O,group,objects,solid,water:sea?.water,spawn,arrivals,col,resume:p=>col(p),bridgeLight,interiorLighting,
  groundShadowReceiver:'streamed-flat',bounds,shelteredAt,skyMode:0,skyYaw:shoreYaw,
  fog:!outdoor?0x101820:0x6f868a,fogD:.009,amb:[.95,.94,.94],air,
  surfaceAt:()=>inside?'board':'metal',elev:()=>0,waterAt:()=>null,
  setVisible(v){group.visible=v},
  update(t,cam,weather,tod,fog,P,dt,evade,shadows=true,reducedMotion=false,worldLight=null){
   focus.set(P.x-O,P.z-O);hatch?.update(P.x-O,P.z-O)
   bridgeLight?.update(ENV,t)
   const cover=shelteredAt(P.x,P.z);Object.assign(air,cover?{shelter:1,hiss:0,patter:0,roar:.1,wind:0}:{shelter:0,hiss:1,patter:1,roar:1.3,wind:1})
   if(wallView){const c=cam.position??cam;wallView.set({x:c.x-O,z:c.z-O},{x:P.x-O,z:P.z-O},1)}
   if(!sea){fans.update(t,paint.color,reducedMotion);return}
   syncSkyUniforms(sky,tod,weather,t,fog);sea.motion.update(weather,t)
   syncShoreLight(sea.uniforms,tod,weather,cam,L,shadows,worldLight)
   if(!cover){paint.color.copy(sea.uniforms.shade.value);artPaint?.color.copy(sea.uniforms.shade.value);marinePaint?.color.copy(sea.uniforms.shade.value)}else{paint.color.setRGB(.98,.91,.88);artPaint?.color.setRGB(.98,.91,.88);marinePaint?.color.setRGB(.98,.91,.88)}
   fans.update(t,paint.color,reducedMotion);lowerFans?.update(t,sea.uniforms.shade.value,reducedMotion)
  }}
}
