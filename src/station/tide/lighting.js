import {readWorldLight} from '../../env/world_lighting.js'
import {projectShell} from './port_shells.js'

// Both isometric shores share the same world orientation. No camera-dependent
// UVs for scenery, so a step or a camera shake cannot drag a tree across water.
export const shoreYaw=Math.PI
const span=160,clamp=x=>Math.max(0,Math.min(1,x))
export function shoreUniforms(T){
 return {
  uMirror:{value:null},uCast:{value:null},uLamps:{value:0},
  uCastStrength:{value:0},uSoft:{value:0},uMoonPower:{value:0},
  uSunActive:{value:1},uSunWorld:{value:new T.Vector3()},uMoonWorld:{value:new T.Vector3()},
  uViewXZ:{value:new T.Vector2()},uLightPath:{value:new T.Vector2()}
 }
}
export function syncShoreLight(u,tod,weather,cam,L,shadows=true,worldLight=null){
 const d=tod?.daylight??.65,tw=tod?.twilight??0
 const frame=readWorldLight(tod,weather,{skyYaw:shoreYaw,worldLight});
 const solar=frame.sun.dir,lunar=frame.moon.dir;
 u.uSunActive.value=frame.key.body==='moon'?0:1
 u.uSunWorld.value.set(solar.x,solar.y,solar.z)
 u.uMoonWorld.value.set(lunar.x,lunar.y,lunar.z)
 u.uMoonPower.value=clamp(frame.moon.intensity/.37)
 u.uLamps.value=clamp(tod?.lampFactor??1-d)
 u.uViewXZ.value.set(cam.x-L.O-22,cam.z-L.O-22)
 const body=frame.key.dir
 const len=Math.min(3.5,tod?.shadowLenMul??1)
 u.uLightPath.value.set(-body.x,-body.z).normalize().multiplyScalar(.90*len)
 u.uCastStrength.value=shadows?frame.key.shadowStrength*Math.sqrt(clamp(frame.key.direct))*(.37+.13*d):0
 u.uSoft.value=tod?.shadowSoftness??0
 const a=tod?.mapLook?.(L.id,weather,L.look)?.amb||[.62+.54*d,.69+.45*d,.82+.32*d]
 const v=1-.23*(weather?.cloud||0)-.17*(weather?.rain||0)-.42*(weather?.black||0)
 const flash=(weather?.flash||0)*.4
 u.shade.value.setRGB(a[0]*v*(1+.12*tw)+flash,a[1]*v+flash,a[2]*v*(1-.09*tw)+flash)
}

// The fixed orthographic view lets us project the original cutout art into
// map space once. Water then re-lights and refracts the image every frame.
// Shadow footprints are projected separately, along the moving light vector.
export function projectScenery(T,IM,batches,u,makeCanvas,extent=span){
 const factory=makeCanvas||(typeof document!=='undefined'&&document.createElement?
  ()=>document.createElement('canvas'):null)
 if(!factory)return ()=>{}
 function layer(size,slot){
  const cv=factory(size,size);cv.width=cv.height=size
  const g=cv.getContext('2d');g.imageSmoothingEnabled=true
  const tex=slot.value=new T.CanvasTexture(cv)
  tex.flipY=false;tex.generateMipmaps=false;tex.minFilter=tex.magFilter=T.LinearFilter
  return {g,tex,size,k:size/extent}
 }
 const mirror=layer(1024,u.uMirror),cast=layer(640,u.uCast)
 const objects=[]
 for(const [key,rows] of Object.entries(batches)){
  if(!key.startsWith('drift_')&&!key.startsWith('lw_')&&!key.startsWith('bld_')&&!key.includes('tree')&&key!=='street_lamp'&&!key.includes('bush')&&!key.startsWith('rok_')&&!rows.some(row=>row.shell))continue
  for(const row of rows)if(row.h>=1.45||row.shell||key.startsWith('lw_'))objects.push({...row,image:IM[key]})
 }
 objects.sort((a,b)=>a.x+a.z-b.x-b.z)
 function paint(layer,dx,dz,reflected){
  const {g,tex,k,size}=layer
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,size,size)
  const norm=Math.hypot(dx,dz)||1
  for(const r of objects){
   if(!reflected&&r.shell){projectShell(g,r.shell,k,dx,dz,size);continue}
   const w=(r.mirror?-1:1)*k
   const base=reflected?.33+r.y:0
   const length=reflected?1:Math.min(1,24/(norm*r.h))
   g.setTransform(w*dz/norm,-w*dx/norm,-k*dx*length,-k*dz*length,
    size*.5+(r.x+base)*k,size*.5+(r.z+base)*k)
   g.drawImage(r.image,-r.ax*r.w,-(1-r.c)*r.h,r.w,r.h)
  }
  tex.needsUpdate=true
 }
 // A screen-height unit lies sqrt(3) ground units along the view diagonal.
 paint(mirror,Math.sqrt(1.5),Math.sqrt(1.5),true)
 let x=Infinity,z=Infinity
 return ()=>{
  const v=u.uLightPath.value
  if(u.uCastStrength.value<.001||Math.hypot(v.x-x,v.y-z)<.012)return
  x=v.x;z=v.y
  paint(cast,x,z,false)
 }
}
export const SHORE_LIGHT_GLSL=`
 uniform sampler2D uCast;
 uniform float uCastStrength,uSoft,uLamps;
 float shadeAt(vec2 p){
  if(uCastStrength<.001)return 0.;
  vec2 uv=p/${span.toFixed(1)}+.5;
  vec2 dx=vec2(.00055+.0014*uSoft,0.);
  float s=texture2D(uCast,uv).a*.44;
  s+=.14*(texture2D(uCast,uv+dx).a+texture2D(uCast,uv-dx).a+
      texture2D(uCast,uv+dx.yx).a+texture2D(uCast,uv-dx.yx).a);
  return s*uCastStrength;
 }
`
