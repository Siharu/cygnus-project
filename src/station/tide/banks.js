import {shoreUniforms,SHORE_LIGHT_GLSL} from './lighting.js'
import {terrainTileSource,setTerrainFilters} from '../terrain_pixels.js'
import {createWaterMotion,WATER_MOTION_GLSL} from '../water_motion.js'
import {buildings,mooring} from './native.js'
const {min,max,sin,cos,abs,hypot}=Math
const clamp=v=>max(0,min(1,v))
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
 const shore=L.distance(x,z)
 const grain=.23*sin(x*1.53+sin(z*1.8))+.21*cos(z*2.49+x*.8)+.13*sin(x*5.6-z*3)
 const edge=min(shore-(L.id===12?.33:5.4+1.3*sin(.24*x+.13*z)+.85*cos(.33*z)),foundation-2.4)+grain
 return {road:Math.sqrt(road)+grain,shore,edge,foundation}
}
// Blend the station tile library at its original pixels per metre. Keep the
// collision boundary smooth while allowing the shoreline to break up visually.
export function banks(T,group,L,IM,u){
 const salt=L.id===12,geo=new T.PlaneGeometry(136,154,244,276).rotateX(-Math.PI/2)
 const motion=createWaterMotion(T)
 const sea=new T.PlaneGeometry(136,154,244,276).rotateX(-Math.PI/2),coast=[]
 const sx=cos(mooring.yaw),sz=sin(mooring.yaw)
 const pos=geo.attributes.position,weights=[],light=[],lamps=L.props.filter(p=>p[0]==='street_lamp')
 const maps=['grass0','grass1','soil0','soil1','pave0','asphalt0']
 const uniforms={...u,...shoreUniforms(T),...motion.uniforms,salt:{value:salt?1:0},shade:{value:new T.Color(1,1,1)}}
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
  const laid=salt&&((abs(x)<4.7&&abs(z)>31)||abs(z)<2&&abs(x)<11)
  const patch=clamp(.49+.29*sin(x*.61+cos(z*.28))+.28*sin(x*.14-z*.62))
  const rise=q.edge>0?max(-1.6,-q.edge*.81):-.034
  pos.setY(i,rise)
  weights.push(max(trail,apron),patch,max(apron,laid?clamp(2.6-q.road):0))
  // Bake shoreline distance, shelter, and lamp paths on the terrain grid.
  // The outermost strip extends open water past the widescreen frustum.
  if(abs(x)>67.99)sea.attributes.position.setX(i,x*4)
  if(abs(z)>76.99)sea.attributes.position.setZ(i,z*4)
  let glow=0,shadow=0
  if(q.edge>-.6){
   for(const [,lx,lz] of lamps){
    const across=(x-z-lx+lz)*.7071+1.03,along=(x+z-lx-lz)*.7071
    if(along>0&&along<11&&abs(across)<3)glow+=clamp(1-abs(along-5.6)/5.5)**2/(1+across*across*3)
   }
  }
  if(salt){
   const dx=x-mooring.x,dz=z-mooring.z
   const hull=hypot((dx*sx-dz*sz)/10,(dz*sx+dx*sz-.65)/2.7)
   shadow=max(shadow,clamp(1.62-hull))
  }
  coast.push(q.edge-.33/.81,shadow,glow)
  let a=0
  for(const [,lx,lz] of lamps){const d=(x-lx+.72)**2+(z-lz-.72)**2;if(d<50)a+=.84/(1+.21*d)-.07}
  const base=(.82+.14*sin(x*.49+sin(z*.3))+.09*cos(z*.74+x*.23))*(1-.43*wet)*(.42+.58*clamp(q.foundation+.38))
  light.push(base,Math.max(0,a),0)
 }
 geo.setAttribute('blend',new T.Float32BufferAttribute(weights,3))
 geo.setAttribute('tint',new T.Float32BufferAttribute(light,3))
 const ground=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader:`
 attribute vec3 blend,tint;varying vec3 vBlend,vTint,at;
 void main(){vBlend=blend;vTint=tint;at=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec3 vBlend,vTint,at;
 uniform sampler2D grass0,grass1,soil0,soil1,pave0,asphalt0;
 uniform vec3 shade;uniform float uT,uRain;
 ${SHORE_LIGHT_GLSL}
 void main(){
  vec2 p=at.xz/7.;
  vec3 turf=mix(texture2D(grass0,p).rgb,texture2D(grass1,p.yx).rgb,vBlend.y);
  vec3 dirt=mix(texture2D(soil0,p).rgb,texture2D(soil1,p.yx).rgb,vBlend.y);
  vec3 paving=mix(texture2D(asphalt0,p).rgb,texture2D(pave0,p).rgb,.15+.65*vBlend.y);
  float r=clamp(vBlend.x+.91*(turf.g-.32)*vBlend.x*(1.-vBlend.x),0.,1.);
  vec3 c=mix(mix(turf,dirt,r),paving,vBlend.z);
  float cloud=.91+.09*sin(1.09*p.x+sin(p.y*1.38)+uT*.11);
  vec3 lit=vTint.x*shade*cloud*(1.-.16*uRain)*(1.-shadeAt(at.xz));
  vec3 pool=vec3(1.90,1.04,.42)*vTint.y*uLamps;
  gl_FragColor=vec4(c*(lit+pool)+pool*.044,1.);
 }`}))
 ground.name='station ground';group.add(ground)
 sea.setAttribute('blend',new T.Float32BufferAttribute(coast,3))
 const water=new T.Mesh(sea,new T.ShaderMaterial({
  uniforms,vertexShader:`
  attribute vec3 blend;varying vec3 vBlend,at;
  void main(){at=position;vBlend=blend;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
  uniform float uT,uDay,uTwil,uCloud,uBlack,uFlash,salt;
  uniform vec3 uFog,uSunWorld,uMoonWorld,shade;
  uniform sampler2D uMirror;
  uniform float uMoonPower;
  uniform vec2 uViewXZ;
  ${SHORE_LIGHT_GLSL}
  varying vec3 vBlend,at;
  ${WATER_MOTION_GLSL}
  float swashNoise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(waterHash(i),waterHash(i+vec2(1,0)),f.x),
              mix(waterHash(i+vec2(0,1)),waterHash(i+vec2(1)),f.x),f.y);
  }
  // A long, broken light path. Only the sky projects relative to the lens.
  float glitter(vec3 body,vec2 view,float crest,float rough){
   vec2 track=vec2(body.x-body.z,body.x+body.z)*.707107;
   vec2 r=view-vec2(track.x*19.,track.y*9.+body.y*17.);
   float w=1.65+rough*2.5+abs(r.y)*.115;
   float spine=exp(-r.x*r.x/(w*w));
   float tail=exp(-r.y*r.y*.0029);
   return smoothstep(-.012,.065,body.y)*tail*
     (spine*(.095+crest*.97)+.067*exp(-r.x*r.x*.011));
  }
  void main(){
   // Isometric pixel scale in map space. Movement never follows the camera.
   vec2 p=at.xz;
   float t=uT,rough=uWaterMotion.z,off=max(0.,vBlend.x);
   vec2 q=floor(vec2(p.x-p.y,p.x+p.y)*.7071*vec2(13.,9.))/vec2(13.,9.);
   vec3 wind=waterChop(p,.66),drops=waterRain(p,t,1.);
   float longWave=swashNoise(p*.16+vec2(.021,-.032)*t);
   float surge=swashNoise(shoreSwellUV(q.x+.63*longWave,off,vec2(.39,.72),.29,t));
   float ripple=swashNoise(vec2(q.x*.81+longWave,q.y*3.3+surge*1.4+.38*t)+wind.xy);
   float fine=swashNoise(vec2(q.x*1.7-.1*t,q.y*6.1-.34*t)+.83*ripple);
   float surface=.52*ripple+.26*fine+.22*surge+wind.x*.11+drops.y*.28;
   float wave=(surface-.5)*(.78+rough*.52);
   float day=clamp(uDay+.18*uTwil,0.,1.);
   vec3 deep=mix(vec3(.031,.064,.096),vec3(.085,.219,.281),day);
   vec3 shoal=mix(vec3(.075,.115,.132),vec3(.218,.339,.326),day);
   vec3 col=mix(shoal,deep,smoothstep(.15,5.2,off+.58*wave));
   col=mix(col,uFog,.055+.135*longWave);
   col+=vec3(.079,.114,.133)*(wave+.43*(longWave-.5));
   float shadow=clamp(vBlend.y+shadeAt(p)*1.52,0.,1.);
   col*=1.-.57*shadow-.23*(1.-smoothstep(.0,.75,off));
   // Low broken highlights on wavelets, with a softer reflection under lamps.
   float gleam=smoothstep(.686,.86,surface)*(.6+.4*fine);
   float skyLight=(.18+.82*day)*(1.-uCloud*.6);
   col+=mix(vec3(.52,.7,.8),vec3(1.,.78,.55),uTwil*.72)*skyLight*
      (.38*gleam+.2*wind.z)*(1.-shadow);
   vec2 v=p-uViewXZ;
   vec2 view=vec2(v.x-v.y,v.x+v.y)*.707107;
   float sparkle=smoothstep(.54,.80,surface+.04*wind.y);
   float clearSky=(1.-.87*uCloud)*(1.-uBlack)*(1.-shadow);
   vec3 sun=mix(vec3(1.,.52,.23),vec3(1.,.93,.75),smoothstep(.045,.43,uSunWorld.y));
   col+=clearSky*(sun*glitter(uSunWorld,view,sparkle,rough)+
    vec3(.44,.65,.98)*uMoonPower*(1.-.95*uDay)*glitter(uMoonWorld,view,sparkle,rough));
   // Mirror the same artwork as the shore. Larger waves split the image
   // horizontally. The emissive window mask warms after the lamps come on.
   vec2 bend=vec2(1.,-1.)*(wave*1.65+.11*wind.y)+vec2(.38*(fine-.5)+.21*drops.x);
   vec4 art=texture2D(uMirror,(p+bend)/160.+.5);
   float window=smoothstep(.42,.72,art.r)*smoothstep(.05,.26,art.r-art.b)*smoothstep(-.04,.13,art.r-art.g);
   vec3 reflected=art.rgb*shade*vec3(.69,.75,.86)+vec3(.011,.029,.046);
   reflected+=vec3(.85,.43,.15)*window*uLamps*(.57+sparkle);
   col=mix(col,reflected,art.a*(.63-.24*rough)*(1.-.4*gleam));
   col+=vec3(1.,.58,.22)*vBlend.z*(.2+.41*surface+.67*sparkle)*uLamps;
   col+=vec3(.02,.036,.063)*uMoonPower*(1.-uDay);
   // A broken wet rim laps up the actual irregular banks, including inlets.
   float wash=.12+.19*sin(.97*t+longWave*7.)+.13*surge+.12*wave;
   float lace=swashNoise(2.45*p+vec2(0.,.29*t));
   float edge=1.-smoothstep(.03,.32+rough*.14,abs(off-wash-.15*(lace-.5)));
   float front=1.-smoothstep(.04,.22,abs(off-.69-.21*sin(1.24*t+surge*4.)-.33*longWave));
   float foam=(edge*(.28+.52*lace)+front*.23*smoothstep(.43,.74,surge))*
    (.45+.55*salt)*(.64+.36*rough)*smoothstep(.18,.74,lace+.29*wave);
   col=mix(col,mix(vec3(.35,.45,.49),vec3(.74,.82,.81),day),foam);
   col+=vec3(.33,.39,.45)*drops.z;
   col=mix(col,vec3(.017,.017,.028),uBlack*.84)+vec3(.12)*uFlash;
   gl_FragColor=vec4(col,1.);
  }`}))
 water.position.y=-.33;water.name='reflected sky';group.add(water)
 return {ground,water,uniforms,motion}
}
