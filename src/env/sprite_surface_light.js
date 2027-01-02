import {DIRECT_IRRADIANCE_GLSL} from './direct_irradiance.js';
// Optional depth-aware directional sprite material. Uses a native depth/height
// atlas paired with its painted art, never a luminance-derived fake normal.
// This shader works for any 160px directional plate; other cell sizes may
// supply the texture's actual dimensions. No map IDs, no added draw calls.
export const SPRITE_SURFACE_LIGHT_GLSL=`
uniform sampler2D uSpriteSurfaceDepth;
uniform vec2 uSpriteSurfacePixel;
uniform vec3 uSpriteSurfaceSun,uSpriteSurfaceMoon;
uniform float uSpriteSurfaceDay,uSpriteSurfaceRain,uSpriteSurfaceTwilight,uSpriteSurfaceCloud;
${DIRECT_IRRADIANCE_GLSL}
float plateDepth(vec4 p,vec4 fallback){return mix(fallback.r,p.r,step(.5,p.a))*255.;}
// Trace a short ray in the authored camera-space relief, not the flat card.
float reliefVisibility(vec2 uv,vec4 center,vec3 lightDir){
  float seen=0.,support=0.;
  for(int i=1;i<=4;i++){
    float reach=float(i)*2.65;
    vec2 q=uv+lightDir.xy*uSpriteSurfacePixel*reach;
    if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))continue;
    vec4 p=texture2D(uSpriteSurfaceDepth,q);
    if(p.a<.5)continue;
    float blocker=(p.r-center.r)*255.-lightDir.z*reach;
    seen=max(seen,smoothstep(1.1,3.8,blocker)*(1.-float(i)*.08));
    support+=1.;
  }
  return 1.-seen*smoothstep(0.,1.,support);
}
vec3 plateIrradiance(vec2 uv){
  vec4 m=texture2D(uSpriteSurfaceDepth,uv);
  if(m.a<.5)return vec3(1.);
  // Red stores signed view depth in source pixels, green stores true local
  // height. Use real neighbors only, avoiding bright halos at open silhouettes.
  vec2 d=uSpriteSurfacePixel;
  float a=plateDepth(texture2D(uSpriteSurfaceDepth,uv+vec2(d.x,0.)),m);
  float b=plateDepth(texture2D(uSpriteSurfaceDepth,uv-vec2(d.x,0.)),m);
  float c=plateDepth(texture2D(uSpriteSurfaceDepth,uv+vec2(0.,d.y)),m);
  float e=plateDepth(texture2D(uSpriteSurfaceDepth,uv-vec2(0.,d.y)),m);
  vec3 n=normalize(vec3(-clamp((a-b)*.5,-3.,3.),-clamp((c-e)*.5,-3.,3.),1.));
  float day=clamp(uSpriteSurfaceDay,0.,1.),rain=clamp(uSpriteSurfaceRain,0.,1.);
  vec3 sun=normalize(mat3(viewMatrix)*uSpriteSurfaceSun+vec3(0.,0.,.000001));
  vec3 moon=normalize(mat3(viewMatrix)*uSpriteSurfaceMoon+vec3(0.,0.,.000001));
  float daylight=directSunPower(uSpriteSurfaceSun.y,day,rain,uSpriteSurfaceCloud);
  float face=smoothstep(-.02,.76,dot(n,sun));
  float visible=daylight>.025&&face>.025?reliefVisibility(uv,m,sun):1.;
  vec3 lit=worldIrradiance(face,visible,daylight,uSpriteSurfaceTwilight);
  float moonKey=max(0.,dot(n,moon))*smoothstep(.04,.30,uSpriteSurfaceMoon.y)*(1.-day)*(1.-.7*rain);
  lit+=vec3(.09,.15,.23)*moonKey;
  // At the foot of the object the ground contact atlas owns AO. Retain the
  // painted root detail instead of multiplying a second .73 black pass.
  float h=(m.g*255.-16.)*uSpriteSurfacePixel.y;
  float root=smoothstep(.015,.12,h);
  return lit*mix(vec3(.91,.94,.92),vec3(1.),root);
}
`;

export function bindSpriteSurfaceLight(T,material,image,uniforms) {
  if(!material||!image||!uniforms?.uSunWorld||!uniforms?.uMoonWorld||!uniforms?.uDay||!uniforms?.uRain||!uniforms?.uTwil)return false;
  if(material.userData.spriteSurfaceDepth)return false;
  const depth=new T.Texture(image);
  depth.magFilter=depth.minFilter=T.NearestFilter;depth.generateMipmaps=false;
  depth.colorSpace=T.NoColorSpace;depth.needsUpdate=true;
  material.userData.spriteSurfaceDepth=depth;
  const prior=material.onBeforeCompile,cache=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cache+'|physical-sprite-surface-v2';
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    Object.assign(shader.uniforms,{
      uSpriteSurfaceDepth:{value:depth},
      uSpriteSurfacePixel:{value:new T.Vector2(1/image.width,1/image.height)},
      uSpriteSurfaceSun:uniforms.uSunWorld,uSpriteSurfaceMoon:uniforms.uMoonWorld,
      uSpriteSurfaceDay:uniforms.uDay,uSpriteSurfaceRain:uniforms.uRain,uSpriteSurfaceTwilight:uniforms.uTwil,uSpriteSurfaceCloud:uniforms.uCov??{value:0}
    });
    shader.fragmentShader=SPRITE_SURFACE_LIGHT_GLSL+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
      diffuseColor.rgb*=plateIrradiance(vMapUv);
      #endif
    `);
  };
  material.needsUpdate=true;
  return true;
}
