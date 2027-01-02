// The shore has local coordinates. Main-map actors use world coordinates.
import {coverAt,lightVisible} from '../env/receivers.js'
import {readWorldLight} from '../env/world_lighting.js'
import {rigCastMask} from './tide/rig_cast_mask.js'
import {rigPixelCapture} from './tide/rig_pixels.js'
const clamp=x=>Math.min(1,Math.max(0,x))
export function creatureSurface(T){
 return new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
  uniforms:{style:{value:0},hit:{value:0},sun:{value:new T.Vector3(0,1,0)},origin:{value:0},
    daylight:{value:1},direct:{value:0},moon:{value:0},flash:{value:0},keyRGB:{value:new T.Vector3(1,.95,.86)},lamp:{value:new T.Vector3(0,3,0)},
    lampPower:{value:0},coverMap:{value:null},projection:{value:new T.Vector2()},occlusionK:{value:0}},
  vertexShader:`
   varying vec3 tint,normalV,site;
   uniform float origin;
   void main(){
    site=(modelMatrix*vec4(position,1.)).xyz-vec3(origin,0.,origin);
    tint=color;normalV=normalMatrix*normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 tint,normalV,site;
   uniform float hit,style,daylight,direct,moon,flash,lampPower,occlusionK;
   uniform sampler2D coverMap;
   uniform vec2 projection;
   uniform vec3 sun,lamp,keyRGB;
   void main(){
    vec3 n=normalize(normalV);if(!gl_FrontFacing)n=-n;
    vec3 worldN=normalize(n*mat3(viewMatrix));
    float e=pow(1.-min(1.,abs(n.z)),3.);
    vec2 uv=.5+(site.xz+projection*max(0.,site.y))/160.;
    float vis=1.-clamp(texture2D(coverMap,uv).a*occlusionK*1.8,0.,.94);
    vec3 sky=mix(vec3(.15,.20,.30),vec3(.49,.54,.61),daylight)*(.80+.20*floor(max(0.,worldN.y)*5.+.5)/5.);
    vec3 key=keyRGB;
    vec3 d=lamp-site;
    float local=lampPower*(.12+.88*floor(max(0.,dot(worldN,normalize(d)))*5.+.5)/5.)/(1.+.21*dot(d,d));
    // Stepped diffuse only. The real world key power still varies continuously.
    float lit=floor(max(0.,dot(worldN,sun))*6.+.5)/6.;
    vec3 energy=sky+key*lit*direct*vis+vec3(1.,.51,.20)*local+vec3(.52*flash);
    vec3 c=tint*energy+key*e*(.023+.05*lit*direct*vis);
    if(style==6.)c*=vec3(.69,1.2,1.35);
    if(style==8.)c=mix(vec3(.037,.022,.031),vec3(.88,.76,.53),smoothstep(.28,.44,c.r+.22*e));
    if(style==9.)c*=vec3(1.52,.49,.48);
    if(tint.r>tint.g*1.65)c+=vec3(.23,.01,.004);
    // Preserve authored highlights and special forms with a restrained stepped palette.
    c=clamp(c,0.,1.);c=floor(c*31.+.5)/31.;
    gl_FragColor=vec4(c+vec3(.67,.38,.15)*hit,1.);
   }`})
}
// The projected copies share the original limb buffers. Their matrices
// include the final pose, parent scale, facing, height and light direction.
export function shoreActors(T,group,L,u){
 const lamps=L.props.filter(p=>p[0]==='street_lamp')
 const rigs=group.children.filter(o=>o.isGroup&&o.children[0]?.material?.uniforms?.coverMap)
 const layers=rigs.map(root=>{
  const mat=new T.MeshBasicMaterial({color:0x080d19,transparent:true,side:T.DoubleSide,depthWrite:true,depthFunc:T.LessDepth})
  // Shared projected triangles are drawn once per overlap (LessDepth).
  mat.forceSinglePass=true
  const layer=new T.Group()
  layer.name='Shore cast';layer.visible=false
  for(const bone of root.children){
   const s=new T.Mesh(bone.geometry,mat)
   s.matrixAutoUpdate=false;s.frustumCulled=false;s.renderOrder=1
   layer.add(s)
  }
  group.add(layer)
  return {root,layer,mat,v:root.children[0].material.uniforms,pixels:rigPixelCapture(T,group,root),cast:rigCastMask(T,group,layer,mat)}
 })
 const m=new T.Matrix4()
 function sync(tod,weather,enabled,worldLight=null){
  const frame=readWorldLight(tod,weather,{skyYaw:Math.PI,worldLight}),key=frame.key
  for(const {root,layer,mat,v,pixels,cast} of layers){
   pixels.restore();cast.restore();
   layer.visible=false
   if(!root.visible)continue
   const p=root.position,moon=key.body==='moon'
   v.origin.value=L.O;v.daylight.value=frame.skyDay;v.moon.value=+moon
   v.sun.value.set(key.dir.x,key.dir.y,key.dir.z)
   v.keyRGB.value.set(...key.color)
   // Canonical source already attenuated for clouds/rain/black rain.
   v.direct.value=key.direct
   v.flash.value=frame.flash
   v.occlusionK.value=enabled&&u.uCast.value?key.shadowStrength:0
   v.coverMap.value=u.uCast.value;v.projection.value.copy(u.uLightPath.value)
   let nearest=100
   v.lampPower.value=0
   for(const [,x,z] of lamps){
    const lx=x-.73,lz=z+.73,d=(lx-p.x)**2+(lz-p.z)**2
    if(d>=nearest)continue
    if(!lightVisible({x:lx+L.O,y:3.45,z:lz+L.O},p.x+L.O,p.z+L.O,p.y+1))continue
    nearest=d;v.lamp.value.set(lx,3.45,lz)
    v.lampPower.value=2.3*u.uLamps.value*clamp((100-d)/40)
   }
   if(!enabled)continue
   let {x,z}=p,dx=v.projection.value.x,dz=v.projection.value.y
   let power=.81*u.uCastStrength.value
   const practical=.35*v.lampPower.value/(1+.12*nearest)
   if(practical>power){
    dx=(x-v.lamp.value.x)/3.45;dz=(z-v.lamp.value.z)/3.45;power=practical
   }
   if(power<.01)continue
   layer.visible=true;mat.opacity=Math.min(.55,power)
   root.updateMatrix()
   m.set(1,dx,0,0, 0,0,0,.028, 0,dz,1,0, 0,0,0,1).multiply(root.matrix)
   for(let i=0;i<layer.children.length;i++){
    const s=layer.children[i],b=root.children[i]
    s.visible=b.visible
    if(b.visible){s.matrix.multiplyMatrices(m,b.matrix);s.matrixWorldNeedsUpdate=true}
   }
  }
 }
 sync.render=(renderer,camera)=>{for(const {pixels,cast} of layers){cast.render(renderer);pixels.render(renderer,camera)}}
 sync.inspect=()=>layers.map(({root,pixels,cast})=>({visible:root.visible,pixelGrid:pixels.inspect(),castMask:cast.inspect()}))
 return sync
}

function relief(mat){
 const previous=mat.onBeforeCompile
 mat.onBeforeCompile=function(s,r){
  previous.call(this,s,r)
  s.vertexShader='varying vec2 enemyUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nenemyUV=uv;')
  s.fragmentShader='varying vec2 enemyUV;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   vec2 arc=vec2(1.35,.82)*(enemyUV-.5);
   normal=normalize(normal+vec3(arc,0.));`)
 }
 mat.customProgramCacheKey=()=> 'cygnus-enemy-relief-2'
 mat.needsUpdate=true
}
// Attach to the actor so map switches, hiding and death inherit visibility.
export function spriteLight(T,a,ctx,elev,showShadow){
 if(a.portCast)a.portCast.visible=false
 if(!a.mesh.visible||!a.mat.map||a.kind==='aquatic'||a.kind==='noire')return
 const state=ctx.actorFrame
 if(!state)return
 const height=a.h*a.mesh.scale.y,width=a.w*a.mesh.scale.x
 const y=elev+height*.52,covered=clamp(coverAt(ctx.map,a.x,a.z,y)||0)
 if(!a.flash)a.mat.color.multiplyScalar(1-.44*covered)
 if(!a.portCast){
  if(!a.phase)relief(a.mat)
  const mat=new T.MeshBasicMaterial({map:a.mat.map,color:0x080b14,transparent:true,alphaTest:.01,side:T.DoubleSide,depthWrite:false,blending:T.CustomBlending,
   blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,blendEquationAlpha:T.AddEquation})
  mat.forceSinglePass=true
  const m=new T.Mesh(a.mesh.geometry,mat)
  m.matrixAutoUpdate=false;m.frustumCulled=false;m.renderOrder=1
  m.name='Enemy cast';a.mesh.add(m);a.portCast=m
  a.mat.addEventListener('dispose',()=>mat.dispose())
 }
 const m=a.portCast
 m.visible=false
 if(!showShadow||!state.enabled||height<.01||width<.01)return
 const ls=state.light
 let power=.43*ls.castStr*(1-covered),dx=Math.cos(ls.shadowAng2),dz=-Math.sin(ls.shadowAng2)
 const k=state.worldLight?.key
 if(k){const d=Math.hypot(k.dir.x,k.dir.z);if(d>1e-6){dx=-k.dir.x/d;dz=-k.dir.z/d;}if(!k.up||k.direct<.001)power=0;}
 let len=Math.min(3,Math.max(.22,state.length))
 for(const l of ctx.lights||[]){
  const x=a.x-l.x,z=a.z-l.z,d=Math.hypot(x,z)
  const range=Math.min(9,l.R??9)
  if(d>.01&&d<range){
   const intensity=l.renderI??l.pl?.intensity??((l.I??0)*(l.dyn?(l.cur??1):(l.fm??1))*(ctx.lampFactor??0))
   const k=.36*(1-d/range)**2*intensity
   if(k<=power||!lightVisible(l,a.x,a.z,y))continue
   dx=x/d;dz=z/d;len=Math.min(2.6,d/Math.max(1,(l.y??3)-elev));power=k
  }
 }
 if(!(power>.012))return
 m.visible=true;m.material.map=a.mat.map;m.material.opacity=Math.min(.54,power)
 const sx=a.mesh.scale.x,sy=a.mesh.scale.y*len
 a.mesh.updateMatrix()
 // Plane local -Y is at the feet. Make the shadow grow opposite the source.
 m.matrix.set(-dz*sx,dx*sy,0,a.x+dx*sy*a.h*.5, 0,0,1,elev+.032,
              dx*sx,dz*sy,0,a.z+dz*sy*a.h*.5, 0,0,0,1)
 m.matrix.premultiply(m.matrixWorld.copy(a.mesh.matrix).invert())
 m.matrixWorldNeedsUpdate=true
 if(a.sh.visible)a.sh.material.opacity*=.55
}
