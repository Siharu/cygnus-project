import {DIRECT_IRRADIANCE_GLSL} from './direct_irradiance.js';
import {SURFACE_OCCLUSION_GLSL,surfaceOcclusionUniforms} from './surface_occlusion.js';

// Legacy painted foliage does not have authored point normals. Use bounded
// diffuse sky/key transmission at its visible world point and preserve the
// painted volume. A real depth atlas gates the key: shadowed leaves cannot
// retain the same sunny highlights as their lit neighbors.
export function bindFoliageLight(T,material,U){
 if(!material||!U?.uSunWorld)return false;
 const prior=material.onBeforeCompile,cache=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>cache+'|foliage-world-light-v1';
 material.onBeforeCompile=(s,r)=>{
  prior.call(material,s,r);
  Object.assign(s.uniforms,surfaceOcclusionUniforms(T,U.surfaceShadowUniforms),{
   uFoliageSun:U.uSunWorld,uFoliageDay:U.uDay,uFoliageRain:U.uRain,uFoliageTwilight:U.uTwil,uFoliageCloud:U.uCov,uFoliageSunActive:U.uSunActive??{value:1}
  });
  s.vertexShader='attribute vec4 aFoliageRoot; varying vec4 vFoliageRoot;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   mat4 wm=modelMatrix;
   #ifdef USE_INSTANCING
     wm=modelMatrix*instanceMatrix;
   #endif
   vFoliageRoot=vec4((modelMatrix*vec4(aFoliageRoot.xyz,1.)).xyz,aFoliageRoot.w);`);
  s.fragmentShader=`varying vec4 vFoliageRoot;
   uniform vec3 uFoliageSun;
   uniform float uFoliageDay,uFoliageRain,uFoliageTwilight,uFoliageCloud,uFoliageSunActive;
   ${DIRECT_IRRADIANCE_GLSL}
   ${SURFACE_OCCLUSION_GLSL}
  `+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
   #ifdef USE_MAP
     float power=directSunPower(uFoliageSun.y,uFoliageDay,uFoliageRain,uFoliageCloud)*uFoliageSunActive;
     if(power>.025){
     vec3 plant=vFoliageRoot.xyz+vec3(0.,vFoliageRoot.w*(.13+.66*vMapUv.y),0.);
     float block=surfaceOcclusion(plant,1.-smoothstep(.12,.58,uFoliageSun.y))*surfaceCoverage(plant)*uFoliageSunActive;
     float height=smoothstep(.06,.74,vMapUv.y);
     vec3 leaf=authoredSurfaceIrradiance(mix(.28,.79,height),1.-block,power,uFoliageTwilight);
     // Painted leaves already carry internal ambient variation, so this is
     // a bounded material correction rather than a duplicate black overlay.
     diffuseColor.rgb*=mix(vec3(1.),leaf,.62)*mix(.79,1.,height);
     }
   #endif`).replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=mix(1.,.125,step(.025,directSunPower(uFoliageSun.y,uFoliageDay,uFoliageRain,uFoliageCloud))*uFoliageSunActive*step(.005,uSurfaceShadow));');
 };
 material.needsUpdate=true;return true;
}
