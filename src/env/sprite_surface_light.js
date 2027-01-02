// Optional depth-aware directional sprite material. Uses a native depth/height
// atlas paired with its painted art, never a luminance-derived fake normal.
// This shader works for any 160px directional plate; other cell sizes may
// supply the texture's actual dimensions. No map IDs, no added draw calls.
export const SPRITE_SURFACE_LIGHT_GLSL=`
uniform sampler2D uSpriteSurfaceDepth;
uniform vec2 uSpriteSurfacePixel;
uniform vec3 uSpriteSurfaceSun,uSpriteSurfaceMoon;
uniform float uSpriteSurfaceDay,uSpriteSurfaceRain,uSpriteSurfaceTwilight;
float plateDepth(vec4 p,vec4 fallback){return mix(fallback.r,p.r,step(.5,p.a))*255.;}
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
  float direct=max(0.,dot(n,sun))*smoothstep(.04,.29,uSpriteSurfaceSun.y)*day*(1.-.73*rain);
  float moonKey=max(0.,dot(n,moon))*smoothstep(.04,.30,uSpriteSurfaceMoon.y)*(1.-day)*(1.-.7*rain);
  // Cool diffuse shade and warmer direct light reproduce physical light
  // separation on the actual depth-reconstructed faces, not a screen tint.
  vec3 fill=mix(vec3(.70,.80,.93),vec3(.53,.63,.77),day*(1.-.65*rain));
  vec3 sunlight=mix(vec3(.94,.79,.54),vec3(1.02,.54,.25),clamp(uSpriteSurfaceTwilight,0.,1.));
  vec3 lit=fill+sunlight*direct+vec3(.15,.23,.35)*moonKey;
  float h=(m.g*255.-16.)*uSpriteSurfacePixel.y;
  float root=smoothstep(.015,.12,h);
  return lit*mix(vec3(.73,.79,.72),vec3(1.),root);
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
  material.customProgramCacheKey=()=>cache+'|physical-sprite-surface-v1';
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    Object.assign(shader.uniforms,{
      uSpriteSurfaceDepth:{value:depth},
      uSpriteSurfacePixel:{value:new T.Vector2(1/image.width,1/image.height)},
      uSpriteSurfaceSun:uniforms.uSunWorld,uSpriteSurfaceMoon:uniforms.uMoonWorld,
      uSpriteSurfaceDay:uniforms.uDay,uSpriteSurfaceRain:uniforms.uRain,uSpriteSurfaceTwilight:uniforms.uTwil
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
