import {SURFACE_OCCLUSION_GLSL,surfaceOcclusionUniforms} from './surface_occlusion.js';
import {DIRECT_IRRADIANCE_GLSL} from './direct_irradiance.js';
// Optional depth-aware directional sprite material. Uses a native depth/height
// atlas paired with its painted art, never a luminance-derived fake normal.
// This shader works for any 160px directional plate; other cell sizes may
// supply the texture's actual dimensions. No map IDs, no added draw calls.
export const SPRITE_SURFACE_LIGHT_GLSL=`
uniform sampler2D uSpriteSurfaceDepth,uSpriteSurfaceNormal;
uniform float uSpriteHasNormals;
varying vec3 vReliefPoint,vReliefAxis,vReliefX,vReliefUp;
${SURFACE_OCCLUSION_GLSL}
uniform vec2 uSpriteSurfacePixel;
uniform vec3 uSpriteSurfaceSun,uSpriteSurfaceMoon;
uniform float uSpriteSurfaceDay,uSpriteSurfaceRain,uSpriteSurfaceTwilight,uSpriteSurfaceCloud,uSpriteSunActive;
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
  float day=clamp(uSpriteSurfaceDay,0.,1.),rain=clamp(uSpriteSurfaceRain,0.,1.);
  mat3 basis=mat3(normalize(vReliefX),normalize(vReliefUp),normalize(vReliefAxis));
  vec3 sun=normalize(transpose(basis)*uSpriteSurfaceSun+vec3(0.,0.,.000001));
  vec3 moon=normalize(transpose(basis)*uSpriteSurfaceMoon+vec3(0.,0.,.000001));
  float daylight=directSunPower(uSpriteSurfaceSun.y,day,rain,uSpriteSurfaceCloud)*uSpriteSunActive;
  vec3 n,lit;
  if(uSpriteHasNormals>.5){
    vec4 baked=texture2D(uSpriteSurfaceNormal,uv);
    n=normalize(baked.rgb*2.-1.);
    vec3 actual=vReliefPoint+vReliefAxis*((m.r*255.-128.)*uSpriteSurfacePixel.y-.2625*sqrt(2.));
    actual-=normalize(vReliefAxis)*.035;
    // World normal from original bake prevents surface-angle acne instead of
    // asking the light map to measure the flat billboard's position.
    actual+=basis*n*.12;
    float incidence=smoothstep(.015,.66,max(0.,dot(n,sun)));
    float blocked=daylight>.025&&incidence>.015?surfaceOcclusion(actual,1.-smoothstep(.12,.58,uSpriteSurfaceSun.y))*surfaceCoverage(actual):0.;
    lit=authoredSurfaceIrradiance(incidence,1.-blocked,daylight,uSpriteSurfaceTwilight);
  }else{
    vec2 d=uSpriteSurfacePixel;
    float a=plateDepth(texture2D(uSpriteSurfaceDepth,uv+vec2(d.x,0.)),m);
    float b=plateDepth(texture2D(uSpriteSurfaceDepth,uv-vec2(d.x,0.)),m);
    float c=plateDepth(texture2D(uSpriteSurfaceDepth,uv+vec2(0.,d.y)),m);
    float e=plateDepth(texture2D(uSpriteSurfaceDepth,uv-vec2(0.,d.y)),m);
    n=normalize(vec3(-clamp((a-b)*.5,-3.,3.),-clamp((c-e)*.5,-3.,3.),1.));
    float face=smoothstep(-.02,.76,dot(n,sun));
    float visible=daylight>.025&&face>.025?reliefVisibility(uv,m,sun):1.;
    lit=worldIrradiance(face,visible,daylight,uSpriteSurfaceTwilight);
  }
  float moonKey=max(0.,dot(n,moon))*smoothstep(.04,.30,uSpriteSurfaceMoon.y)*(1.-day)*(1.-.7*rain);
  lit+=vec3(.09,.15,.23)*moonKey;
  // At the foot of the object the ground contact atlas owns AO. Retain the
  // painted root detail instead of multiplying a second .73 black pass.
  float h=(m.g*255.-16.)*uSpriteSurfacePixel.y;
  float root=smoothstep(.015,.12,h);
  return lit*mix(vec3(.91,.94,.92),vec3(1.),root);
}
`;

export function bindSpriteSurfaceLight(T,material,image,uniforms,normalImage=null,{cameraDepth=false}={}) {
  if(!material||!image||!uniforms?.uSunWorld||!uniforms?.uMoonWorld||!uniforms?.uDay||!uniforms?.uRain||!uniforms?.uTwil)return false;
  if(material.userData.spriteSurfaceDepth)return false;
  const depth=new T.Texture(image);
  depth.magFilter=depth.minFilter=T.NearestFilter;depth.generateMipmaps=false;
  depth.colorSpace=T.NoColorSpace;depth.needsUpdate=true;
  material.userData.spriteSurfaceDepth=depth;
  const normalTex=normalImage?new T.Texture(normalImage):depth;
  if(normalImage){normalTex.magFilter=normalTex.minFilter=T.NearestFilter;normalTex.generateMipmaps=false;normalTex.colorSpace=T.NoColorSpace;normalTex.needsUpdate=true;}
  const reliefDepth=!!(cameraDepth&&normalImage);
  const prior=material.onBeforeCompile,cache=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cache+(reliefDepth?'|z3':'')+'|physical-sprite-surface-v2|'+(normalImage?'source-normal':'relief');
  material.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    Object.assign(shader.uniforms,surfaceOcclusionUniforms(T,uniforms.surfaceShadowUniforms),{
      uSpriteSurfaceNormal:{value:normalTex},uSpriteHasNormals:{value:normalImage?1:0},
      uSpriteSurfaceDepth:{value:depth},
      uSpriteSurfacePixel:{value:new T.Vector2(1/image.width,1/image.height)},
      uSpriteSurfaceSun:uniforms.uSunWorld,uSpriteSurfaceMoon:uniforms.uMoonWorld,
      uSpriteSurfaceDay:uniforms.uDay,uSpriteSurfaceRain:uniforms.uRain,uSpriteSurfaceTwilight:uniforms.uTwil,uSpriteSurfaceCloud:uniforms.uCov??{value:0},uSpriteSunActive:uniforms.uSunActive??{value:1}
    });
    if(shader.vertexShader)shader.vertexShader='varying vec3 vReliefPoint,vReliefAxis,vReliefX,vReliefUp;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      mat4 reliefModel=modelMatrix;
      #ifdef USE_INSTANCING
        reliefModel=modelMatrix*instanceMatrix;
      #endif
      vReliefPoint=(reliefModel*vec4(transformed,1.)).xyz;
      vReliefAxis=(reliefModel*vec4(0.,0.,1.,0.)).xyz;
      vReliefX=(reliefModel*vec4(1.,0.,0.,0.)).xyz;
      vReliefUp=(reliefModel*vec4(0.,1.,0.,0.)).xyz;`);
    shader.fragmentShader=SPRITE_SURFACE_LIGHT_GLSL+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
      diffuseColor.rgb*=plateIrradiance(vMapUv);
      #endif
    `);
    // Match the actual baked surface used by the sun camera. The card was
    // advanced along its eye axis so the ground would not slice through it.
    // Restore pixel depth only for aligned orthographic views.
    if(reliefDepth&&shader.vertexShader){
      shader.vertexShader='varying vec2 plateClipZ;\n'+shader.vertexShader.replace(
       'vReliefPoint=(reliefModel',`
       vec3 axisView=mat3(viewMatrix)*mat3(reliefModel)*vec3(0.,0.,1.);
       plateClipZ=vec2(0.);
       if(projectionMatrix[3][3]>.5 && normalize(axisView).z>.999){
         plateClipZ=vec2(axisView.z,normalize(axisView).z)*projectionMatrix[2][2]*.5;
       }
       vReliefPoint=(reliefModel`);
      shader.fragmentShader='varying vec2 plateClipZ;\n'+shader.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, '$&\n gl_FragDepth=gl_FragCoord.z;').replace(
       'diffuseColor.rgb*=plateIrradiance(vMapUv);',`
        diffuseColor.rgb*=plateIrradiance(vMapUv);
        vec4 surfaceZ=texture2D(uSpriteSurfaceDepth,vMapUv);
        if(surfaceZ.a>.5){
          float dz=(surfaceZ.r*255.-128.)*uSpriteSurfacePixel.y-.2625*sqrt(2.);
          gl_FragDepth=clamp(gl_FragCoord.z+plateClipZ.x*dz-.035*plateClipZ.y,0.,1.);
        }`);
    }
    if(normalImage)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=mix(1.,.125,step(.025,directSunPower(uSpriteSurfaceSun.y,uSpriteSurfaceDay,uSpriteSurfaceRain,uSpriteSurfaceCloud))*uSpriteSunActive*step(.005,uSurfaceShadow));');
  };
  material.needsUpdate=true;
  return true;
}
