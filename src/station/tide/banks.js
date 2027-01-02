import {authoredFoundationFeet,footprintDistance} from '../../env/sprite_relief_geometry.js'
import {SURFACE_OCCLUSION_GLSL,surfaceOcclusionUniforms} from '../../env/surface_occlusion.js';
import {DIRECT_IRRADIANCE_GLSL} from '../../env/direct_irradiance.js'
import {shoreUniforms,SHORE_LIGHT_GLSL} from './lighting.js'
import {terrainTileSource,setTerrainFilters} from '../terrain_pixels.js'
import {createWaterMotion,WATER_MOTION_GLSL} from '../water_motion.js'
import {createOceanUniforms,OCEAN_SURFACE_GLSL} from '../ocean_surface.js'
import {createMarineSwellUniforms,MARINE_SWELL_GLSL} from '../marine_swell.js'
import {createPaintedOceanUniforms,PAINTED_OCEAN_GLSL} from '../painted_ocean.js'
import {CLOUD_FIELD_GLSL} from '../../env/cloud_field.js'
import {buildings,mooring} from './native.js'
const {min,max,sin,cos,abs,hypot}=Math
const clamp=v=>max(0,min(1,v))
import {portWear} from './low_water_plan.js'
export function surface(L,x,z){
 let road=1e4,foundation=1e4
 for(const q of L.segments){
  const u=clamp(((x-q.x)*q.dx+(z-q.z)*q.dz)*q.inv)
  road=min(road,(x-q.x-u*q.dx)**2+(z-q.z-u*q.dz)**2)
 }
 for(const [k,u,v] of L.structures){
  const [w,d]=buildings[k]
  foundation=min(foundation,max(abs(x-u)-w,abs(z-v)-d))
 }
 const shore=L.distance(x,z,Math.sqrt(road))
 const grain=.23*sin(x*1.53+sin(z*1.8))+.21*cos(z*2.49+x*.8)+.13*sin(x*5.6-z*3)
 const edge=min(shore-(L.span?.42:L.id===12?.33:5.4+1.3*sin(.24*x+.13*z)+.85*cos(.33*z)),foundation-2.4)+grain
 return {road:Math.sqrt(road)+grain,shore,edge,foundation}
}
// Blend the station tile library at its original pixels per metre. Keep the
// collision boundary smooth while allowing the shoreline to break up visually.
export function banks(T,group,L,IM,u,surfaceShadowUniforms=null){
 const salt=L.id===12||L.span>0,extent=L.span||0
 const plane=()=>extent?new T.PlaneGeometry(extent,extent,L.resolution??(L.isle?352:284),L.resolution??(L.isle?352:284)):new T.PlaneGeometry(136,154,244,276)
 const geo=plane().rotateX(-Math.PI/2)
 const motion=createWaterMotion(T)
 const sea=plane().rotateX(-Math.PI/2),coast=[]
 const sx=cos(mooring.yaw),sz=sin(mooring.yaw)
 const pos=geo.attributes.position,weights=[],light=[],lamps=L.props.filter(p=>p[0]==='street_lamp')
 const feet=(L.decor||[]).flatMap(([key,x,z,h])=>authoredFoundationFeet(key,x,z,h));
 const maps=['grass0','grass1','soil0','soil1','pave0','asphalt0']
 const uniforms={...u,...shoreUniforms(T),...surfaceOcclusionUniforms(T,surfaceShadowUniforms),...motion.uniforms,...createOceanUniforms(T),...createMarineSwellUniforms(T),...createPaintedOceanUniforms(T,salt),oceanHull:{value:L.oceanHull?1:0},salt:{value:salt?1:0},shade:{value:new T.Color(1,1,1)}}
 Object.defineProperty(uniforms,'surfaceShadowUniforms',{value:surfaceShadowUniforms});
 uniforms.uMarineSwell.value=salt?1:0
 for(const name of maps){
  const im=IM['tile_'+name]
  if(!im){uniforms[name]={value:null};continue}
  const tile=typeof document!=='undefined'&&document.createElement?terrainTileSource(im,name.slice(0,-1),7):im
  const tex=setTerrainFilters(T,new T.Texture(tile));tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
  uniforms[name]={value:tex}
 }
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),q=surface(L,x,z)
  const wet=clamp(1+q.edge*.98)
  const meander=.47*sin(z*.41+x*.43)+.14*cos(z*1.3)
  const trail=clamp((salt?2.35:1.92)+meander-q.road)
  const apron=clamp(1.52-q.foundation)
  const laid=L.span?L.id===16&&abs(z)<2.6:salt&&((abs(x)<4.7&&abs(z)>31)||abs(z)<2&&abs(x)<11)
  const patch=clamp(.49+.29*sin(x*.61+cos(z*.28))+.28*sin(x*.14-z*.62))
  const rise=q.edge>0?max(-1.6,-q.edge*.81):(L.elevation?.(x,z,q.shore)??0)-.034
  pos.setY(i,rise)
  weights.push(max(trail,apron),patch,max(apron,laid?clamp(2.6-q.road):L.isle?.78*clamp(1.85-q.road):0))
  // Bake shoreline distance, shelter, and lamp paths on the terrain grid.
  // The outermost strip extends open water past the widescreen frustum.
  if(abs(x)>(extent?extent*.5-.01:67.99))sea.attributes.position.setX(i,x*4)
  if(abs(z)>(extent?extent*.5-.01:76.99))sea.attributes.position.setZ(i,z*4)
  let glow=0,shadow=0
  if(q.edge>-.6){
   for(const [,lx,lz] of lamps){
    const across=(x-z-lx+lz)*.7071+1.03,along=(x+z-lx-lz)*.7071
    if(along>0&&along<11&&abs(across)<3)glow+=clamp(1-abs(along-5.6)/5.5)**2/(1+across*across*3)
   }
  }
  if(L.id===12){
   const dx=x-mooring.x,dz=z-mooring.z
   const hull=hypot((dx*sx-dz*sz)/10,(dz*sx+dx*sz-.65)/2.7)
   shadow=max(shadow,clamp(1.62-hull))
  }
  coast.push(q.edge-.33/.81,shadow,glow)
  let a=0
  for(const [,lx,lz] of lamps){const d=(x-lx+.72)**2+(z-lz-.72)**2;if(d<50)a+=.84/(1+.21*d)-.07}
  const base=(L.port?portWear(x,z,weights):1)*(.82+.14*sin(x*.49+sin(z*.3))+.09*cos(z*.74+x*.23))*(1-.43*wet)*(.42+.58*clamp(q.foundation+.38))
  let moss=0;
  if(q.edge<-.12&&q.road>1.35)for(const f of feet){
   if(abs(x-f.x)>f.rx+3||abs(z-f.z)>f.rz+3)continue;
   const distance=footprintDistance(f,x,z);
   moss=max(moss,clamp(1-max(0,distance)/2.65)*clamp((q.road-1.35)*1.2));
  }
  light.push(base,Math.max(0,a),moss)
 }
 geo.setAttribute('blend',new T.Float32BufferAttribute(weights,3))
 geo.setAttribute('tint',new T.Float32BufferAttribute(light,3))
 const ground=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader:`
 attribute vec3 blend,tint;varying vec3 vBlend,vTint,at,groundWorld;
 void main(){vBlend=blend;vTint=tint;at=position;groundWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec3 vBlend,vTint,at,groundWorld;
 uniform sampler2D grass0,grass1,soil0,soil1,pave0,asphalt0;
 uniform vec3 shade,uSunWorld,uMoonWorld;uniform float uT,uRain,uDay,uTwil,uCov,uMoonPower,uSunActive;
 ${DIRECT_IRRADIANCE_GLSL}
 ${SURFACE_OCCLUSION_GLSL}
 ${SHORE_LIGHT_GLSL.replace('160.0',(extent||160).toFixed(1))}
 void main(){
  vec2 p=at.xz/7.;
  vec3 turf=mix(texture2D(grass0,p).rgb,texture2D(grass1,p.yx).rgb,vBlend.y);
  vec3 dirt=mix(texture2D(soil0,p).rgb,texture2D(soil1,p.yx).rgb,vBlend.y);
  vec3 paving=mix(texture2D(asphalt0,p).rgb,texture2D(pave0,p).rgb,${L.isle?'.68+.30*vBlend.y':'.15+.65*vBlend.y'});
  float r=clamp(vBlend.x+.91*(turf.g-.32)*vBlend.x*(1.-vBlend.x),0.,1.);
  vec3 c=mix(mix(turf,dirt,r),paving,vBlend.z);
  ${L.isle?`vec3 slate=mix(texture2D(asphalt0,p*.78).rgb,dirt,.31);
   c=mix(c,slate,(.65+.23*sin(p.y*1.76+cos(p.x*1.7)))*(1.-.88*vBlend.z)); c*=mix(vec3(.78,.91,1.22),vec3(1.12,1.03,.84),vBlend.z);
   float shelf=smoothstep(.12,1.55,at.y);
   float north=smoothstep(95.,168.,-at.z);
   float east=smoothstep(66.,155.,at.x), west=smoothstep(70.,155.,-at.x);
   vec3 mineral=mix(vec3(.86,1.03,1.06),vec3(.94,.84,1.12),east);
   mineral=mix(mineral,vec3(.82,.88,.89),west*.8);
   mineral=mix(mineral,vec3(.92,.83,.76),north*.68);
   c*=mix(vec3(1.),mineral,shelf);
   vec3 norm=normalize(cross(dFdx(at),dFdy(at))); if(norm.y<0.)norm=-norm;
   vec3 skyKey=normalize(mix(uMoonWorld,uSunWorld,smoothstep(.1,.42,uDay)));
   float slope=dot(norm,skyKey)-max(0.,skyKey.y);
   c*=1.+slope*(.24+.10*uMoonPower)*(1.-.58*uRain)*shelf;`:''}
  // Moss uses the existing painted ground substrate, only near authored
  // foundations where trapped soil supports the real shrub clusters.
  float moss=vTint.z*(.55+.45*smoothstep(.14,.46,turf.g));
  c=mix(c,turf*vec3(.88,1.00,.76),moss*.82);
  float cloud=.91+.09*sin(1.09*p.x+sin(p.y*1.38)+uT*.11);
  // Ground receives the same actual direct/sky energy split as the plates.
  // The projected silhouette controls visibility; its existing soft kernel
  // creates a real sunlit paving patch through the arch instead of a tint.
  float castMask=shadeAt(at.xz);
  float visibility=1.-.88*clamp(castMask/max(.05,uCastStrength),0.,1.);
  float coverage=uSunActive*surfaceCoverage(groundWorld);
  if(coverage>.001)visibility=mix(visibility,1.-surfaceOcclusion(groundWorld,1.-smoothstep(.12,.58,uSunWorld.y)),coverage);
  vec3 groundNormal=normalize(cross(dFdx(at),dFdy(at)));
  if(groundNormal.y<0.)groundNormal=-groundNormal;
  float sunPower=directSunPower(uSunWorld.y,uDay,uRain,uCov);
  float incidence=clamp(dot(groundNormal,normalize(uSunWorld))*mix(2.2,1.44,smoothstep(.12,.50,uSunWorld.y)),0.,1.);
  vec3 irradiance=authoredSurfaceIrradiance(incidence,visibility,sunPower,uTwil);
  irradiance+=vec3(.085,.077,.047)*sunPower*(1.-visibility);
  vec3 lit=vTint.x*shade*cloud*(1.-.16*uRain)*irradiance*mix(1.-castMask*mix(1.,.15,smoothstep(.06,.30,sunPower)*uSunActive),1.,sunPower);
  vec3 pool=vec3(1.90,1.04,.42)*vTint.y*uLamps;
  gl_FragColor=vec4(c*(lit+pool)+pool*.044,mix(1.,.125,step(.025,sunPower)*uSunActive*step(.005,uSurfaceShadow)));
 }`}))
 ground.name='station ground';ground.material.userData.directIrradiance=true;group.add(ground)
 sea.setAttribute('blend',new T.Float32BufferAttribute(coast,3))
 const water=new T.Mesh(sea,new T.ShaderMaterial({
  uniforms,vertexShader:`
  attribute vec3 blend;varying vec3 vBlend,at,w;
  uniform float uT,oceanHull;
  uniform vec2 uWaterWind;uniform vec4 uWaterMotion;
  ${MARINE_SWELL_GLSL}
  void main(){
   at=position;vBlend=blend;
   vec3 q=position;vec3 base=(modelMatrix*vec4(q,1.)).xyz;
   float fad=marineSwellFade(blend.x,oceanHull,length(cameraPosition-base));
   q.y+=marineSwell(q.xz,uT,uWaterWind,uWaterMotion.z).x*fad;
   w=(modelMatrix*vec4(q,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }`,
  fragmentShader:`
  uniform float uT,uDay,uTwil,uCloud,uBlack,uFlash,salt,uOctaves,uCov,oceanHull,uSunActive;
  uniform vec2 uCloudOffset;
  uniform vec3 uFog,uSunWorld,uMoonWorld,shade;
  uniform sampler2D uMirror;
  uniform float uMoonPower;
  uniform vec2 uViewXZ;
  ${SHORE_LIGHT_GLSL.replace('160.0',(extent||160).toFixed(1))}
  varying vec3 vBlend,at,w;
  ${WATER_MOTION_GLSL}
  ${CLOUD_FIELD_GLSL}
  ${OCEAN_SURFACE_GLSL}
  ${MARINE_SWELL_GLSL}
  ${PAINTED_OCEAN_GLSL}
  ${SURFACE_OCCLUSION_GLSL}
  float swashNoise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(waterHash(i),waterHash(i+vec2(1,0)),f.x),
              mix(waterHash(i+vec2(0,1)),waterHash(i+vec2(1)),f.x),f.y);
  }
  void main(){
   vec2 p=at.xz;
   float t=uT,rough=uWaterMotion.z,off=max(0.,vBlend.x);
   float dist=length(cameraPosition-w),detail=1.-smoothstep(40.,165.,dist);
   vec3 eye=normalize(cameraPosition-w);
   vec3 wind=waterChop(p,.66)*detail,drops=waterRain(p,t,detail);
   // Multi-directional relief is independent of the camera and keeps exactly
   // the same collision/water height. Near hulls the sea is deep, not shoal.
   vec4 waves=oceanSample(p+vec2(uSailing.x,0.),t,1.,detail,uOctaves);
   vec4 swell=marineSwell(p,t,uWaterWind,rough);
   float swellEdge=marineSwellFade(vBlend.x,oceanHull,dist);
   float broad=swashNoise(p*.12+vec2(.013,-.018)*t);
   float surge=swashNoise(shoreSwellUV(p.x+.9*broad,off,vec2(.37,.68),.42,t));
   float wave=(waves.z-.5)*(.86+.55*rough)+(broad-.5)*.48;
   float day=clamp(uDay+.16*uTwil,0.,1.);
   float seaCoverage=uSunActive*surfaceCoverage(w);
   float seaCast=shadeAt(p)*1.52;
   if(seaCoverage>.001)seaCast=mix(seaCast,surfaceOcclusion(w,1.-smoothstep(.12,.58,uSunWorld.y)),seaCoverage);
   float shadow=clamp(vBlend.y+seaCast,0.,1.);
   float cloudLight=oceanCloudTransmission(w,uSunWorld,uCov,uCloudOffset,uOctaves);
   float shelfOff=mix(off+.42*wave,8.+off,oceanHull);
   vec3 col=oceanBody(shelfOff,6.8,day,uCloud,waves.z,uMoonPower);
   vec2 grad=waves.xy*mix(1.,.48,uMarineSwell)+wind.xy*mix(.16,.13,uMarineSwell)+drops.xy*mix(.12,.10,uMarineSwell)+swell.yz*swellEdge;
   vec3 normal=normalize(vec3(-grad.x,1.,-grad.y));
   float fresnel=.06+.94*pow(1.-max(eye.y,0.),4.);
   vec3 skyReflect=mix(vec3(.066,.105,.17),vec3(.29,.42,.56),day);
   col=mix(col,skyReflect,fresnel*mix(.62,.48,uMarineSwell))+mix(vec3(.060,.076,.098),vec3(.045,.068,.083),uMarineSwell)*wave;
   float face=dot(normal,normalize(vec3(uWaterWind.x,.82,uWaterWind.y)));
   float reliefLit=clamp(.87+.35*face+.27*swell.x*swellEdge,.64,1.34);
   col*=mix(1.,reliefLit,uMarineSwell);
   col+=vec3(.035,.070,.091)*max(0.,swell.x)*swellEdge*(.32+.68*day);
   col*=mix(.66,1.,cloudLight)*(1.-.57*shadow-.17*(1.-oceanHull)*(1.-smoothstep(.0,.75,off)));
   // Irregular sky glints are the tiny ripples' relief, not screen-space
   // lines. Sun/moon sheen uses the physical view/normal half vector.
   float gleam=smoothstep(.48,.79,waves.w+.55*wave);
   float sparkle=smoothstep(.43,.74,waves.z+.22*waves.w);
   float skyLight=(.20+.80*day)*(1.-uCloud*.6);
   col+=mix(vec3(.34,.48,.63),vec3(.91,.72,.50),uTwil*.72)*skyLight*
      (.10*gleam+.17*wind.z)*(1.-shadow);
   float clearSky=(1.-.88*uCloud)*(1.-uBlack)*(1.-shadow)*cloudLight;
   vec3 sun=mix(vec3(1.,.55,.25),vec3(1.,.95,.82),smoothstep(.045,.43,uSunWorld.y));
   col+=clearSky*(sun*oceanSpecular(normal,eye,uSunWorld,rough,sparkle)+
    vec3(.38,.56,.90)*uMoonPower*(1.-.94*uDay)*oceanSpecular(normal,eye,uMoonWorld,rough,sparkle));
   vec4 pigment=vec4(.5,0.,0.,.5);
   if(uPaintedOcean>.5){
    pigment=marinePigment(p,t,detail,rough);
    col=paintedMarineBody(col,pigment,swell,waves,normal,eye,day,uTwil,uCloud,rough,
      shelfOff,swellEdge,shadow,cloudLight,clearSky,sun,uSunWorld,uMoonWorld,uMoonPower);
   }
   // Mirror the same artwork as the shore. Larger waves split the image
   // horizontally. The emissive window mask warms after the lamps come on.
   vec2 bend=waves.xy*1.4+vec2(1.,-1.)*(wave*.88+.11*wind.y)+drops.xy*.18;
   vec4 art=texture2D(uMirror,(p+bend)/${(extent||160).toFixed(1)}+.5);
   float window=smoothstep(.42,.72,art.r)*smoothstep(.05,.26,art.r-art.b)*smoothstep(-.04,.13,art.r-art.g);
   vec3 reflected=art.rgb*shade*vec3(.69,.75,.86)+vec3(.011,.029,.046);
   reflected+=vec3(.85,.43,.15)*window*uLamps*(.57+sparkle);
   col=mix(col,reflected,art.a*(.63-.24*rough)*(1.-.4*gleam));
   col+=vec3(1.,.58,.22)*vBlend.z*(.2+.41*waves.z+.67*sparkle)*uLamps;
   col+=vec3(.02,.036,.063)*uMoonPower*(1.-uDay);
   // Organic two-scale foam follows the coastline baked by surface(L,x,z).
   // No continuous white contour, no arbitrary screen-oriented shoreline.
   float lace=waves.w;
   float foam=oceanHull>.5?marineHullWash(p,vBlend.x,t,rough,swell,waves):oceanWash(vBlend.x,p.x+.37*p.y,t,rough,surge,lace,1.);
   float brokenFront=(1.-smoothstep(.06,.42+rough*.18,abs(off-1.12-.34*sin(1.28*t+surge*4.))))*
     smoothstep(.47,.73,lace+.15*surge)*(1.-oceanHull);
   foam=clamp(foam+.38*brokenFront,0.,1.)*(.54+.46*salt);
   float whitecap=smoothstep(.65,.89,waves.w)*smoothstep(.59,.83,waves.z)*rough*
     smoothstep(3.,12.,off)*(1.-uBlack);
   col+=vec3(.16,.20,.22)*whitecap*mix(1.,.45,uPaintedOcean);
   float crestFoam=marineCrestFoam(swell,waves,rough,off)*(1.-uBlack)*uMarineSwell;
   foam=uPaintedOcean>.5?paintedFoamCoverage(foam,crestFoam,pigment,rough):max(foam,crestFoam);
   vec3 froth=mix(vec3(.37,.45,.52),vec3(.78,.86,.88),day);
   if(uPaintedOcean>.5){
    froth=mix(vec3(.21,.30,.39),vec3(.64,.74,.70),day);
    froth+=vec3(.06,.055,.035)*smoothstep(.15,.54,pigment.b)*day;
   }
   col=mix(col,froth,foam*(.65+.35*day)*cloudLight);
   col+=vec3(.33,.39,.45)*drops.z;
   col=mix(col,vec3(.017,.017,.028),uBlack*.84)+vec3(.12)*uFlash;
   gl_FragColor=vec4(col,mix(1.,.125,step(.025,seaCoverage)*step(.10,uDay)));
  }`}))
 water.position.y=-.33;water.name='reflected sky';group.add(water)
 return {ground,water,uniforms,motion}
}
