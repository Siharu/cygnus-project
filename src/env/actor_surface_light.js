import {MEADOW_CANOPY_GLSL} from '../station/meadow_canopy_light.js';
// Authored 2D frames stay unchanged. Approximate anatomical relief gives
// a billboard independent left/right and top illumination; actual static
// world geometry supplies per-pixel sun visibility. No actor self-shadow
// because the static (not moving) depth atlas is sampled.
import {WORLD_IRRADIANCE_GLSL} from './world_irradiance.js';
import {SURFACE_OCCLUSION_GLSL,surfaceOcclusionUniforms} from './surface_occlusion.js';
import {readWorldLight,directionArray} from './world_lighting.js';

export function actorLightState(tod,weather,{blocked=0,specialSky=false,lamp=0,lampRGB=[1,.65,.35],worldLight=null,skyYaw=0}={}){
 const frame=readWorldLight(tod,weather,{worldLight,skyYaw}),key=frame.key;
 const source=specialSky&&!worldLight?0:key.direct;
 return {dir:directionArray(key),day:frame.skyDay,skyPower:source,direct:source*Math.max(.12,1-blocked*.75),
  warmth:key.warmth,moon:key.body==='moon'?1:0,flash:frame.flash,lamp:1-Math.exp(-Math.max(0,lamp)*.24),lampRGB};
}
export function createOutdoorActorMaterial(T,map,shadowUniforms){
 const u={...surfaceOcclusionUniforms(T,shadowUniforms),actorSun:{value:new T.Vector3(1,.5,0)},
  actorDay:{value:1},actorMoon:{value:0},actorField:{value:0},uMeadowCanopy:{value:map},uMeadowCanopyActive:{value:0},actorFieldOrigin:{value:new T.Vector2()},actorSkyPower:{value:0},actorDirect:{value:0},actorWarm:{value:0},actorFlash:{value:0},
  actorLamp:{value:0},actorLampRGB:{value:new T.Vector3(1,.65,.35)}};
 const material=new T.MeshBasicMaterial({map,color:0xffffff,alphaTest:.5,transparent:false,depthWrite:true,
  side:T.DoubleSide,fog:false,toneMapped:false});
 material.stencilWrite=true;material.stencilRef=1;material.stencilZPass=T.ReplaceStencilOp;
 material.name='Drifter world sunlight (painted relief)';
 material.customProgramCacheKey=()=> 'drifter-world-key-v1';
 material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u);
  s.vertexShader='varying vec3 vActorWorld,vActorRight,vActorFront;varying vec2 vActorUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vActorWorld=(modelMatrix*vec4(position,1.)).xyz;
   vActorRight=normalize(vec3(modelMatrix[0].x,0.,modelMatrix[0].z));
   vActorFront=normalize(vec3(modelMatrix[2].x,0.,modelMatrix[2].z));
   vActorUV=uv;`);
  s.fragmentShader=`varying vec3 vActorWorld,vActorRight,vActorFront;varying vec2 vActorUV;
   uniform vec3 actorSun,actorLampRGB;uniform float actorDay,actorSkyPower,actorDirect,actorWarm,actorFlash,actorLamp,actorField,actorMoon;
   ${SURFACE_OCCLUSION_GLSL}
   ${WORLD_IRRADIANCE_GLSL}
   ${MEADOW_CANOPY_GLSL}
   uniform vec2 actorFieldOrigin;
  `+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
   // Bounded curved relief, preserving painted eyes, hair, scarf and seams.
   float lateral=clamp((vActorUV.x-.5)*2.55,-.87,.87);
   float top=smoothstep(.54,.94,vActorUV.y);
   vec3 normal=normalize(vActorFront*sqrt(max(.12,1.-lateral*lateral))+vActorRight*lateral+vec3(0.,.18+.42*top,0.));
   float facing=max(0.,dot(normal,actorSun));
   float shade=surfaceCoverage(vActorWorld)*surfaceOcclusion(vActorWorld,1.-smoothstep(.12,.58,actorSun.y));
   // Full sprite silhouette response on all outdoor frames, not just a
   // coordinate window inside the meadow. Local canopy is optional.
     // Pixel silhouette relief rather than one normal across the entire
     // sprite rectangle. The head, torso, hands and pack have different
     // row widths; opaque source boundaries give their own curved lobes.
     #ifdef USE_MAP
     float l=0.,r=0.,above=0.,aliveL=1.,aliveR=1.,aliveAbove=1.;
     for(int i=1;i<=6;i++){
       float d=float(i)*.025;
       vec2 leftUV=vMapUv-vec2(d,0.),rightUV=vMapUv+vec2(d,0.);
       aliveL*=step(0.,leftUV.x)*step(.5,texture2D(map,clamp(leftUV,0.,1.)).a);
       aliveR*=step(rightUV.x,1.)*step(.5,texture2D(map,clamp(rightUV,0.,1.)).a);
       vec2 upUV=vMapUv+vec2(0.,d*.72);
       aliveAbove*=step(upUV.y,1.)*step(.5,texture2D(map,clamp(upUV,0.,1.)).a);
       l+=aliveL;r+=aliveR;above+=aliveAbove;
     }
     float edgeNormal=clamp((l-r)/max(1.,l+r),-.92,.92);
     float silhouetteX=mix(lateral,edgeNormal,.75);
     float topFacet=1.-smoothstep(0.,3.,above);
     normal=normalize(vActorFront*sqrt(max(.12,1.-silhouetteX*silhouetteX))*(1.-.60*topFacet)+vActorRight*silhouetteX+vec3(0.,.19+.46*top+1.15*topFacet,0.));
     #endif
   float visibility=1.-shade;
   if(actorField>.5)visibility=min(visibility,meadowCanopyVisibility(vActorWorld-vec3(actorFieldOrigin.x,0.,actorFieldOrigin.y),actorSun));
   vec3 illumination=worldIrradiance(normal,actorSun,actorDay,actorDirect,actorWarm,visibility,0.,actorFlash,actorMoon);
   illumination+=actorLamp*actorLampRGB*.30;
   diffuseColor.rgb*=clamp(illumination,vec3(.18),vec3(1.48));
  `).replace('#include <opaque_fragment>','#include <opaque_fragment>\n if(actorDirect>.025 && uSurfaceShadow>.005)gl_FragColor.a=.125;');
 };
 return {material,update(s,texture,field=null){u.actorField.value=field?1:0;u.uMeadowCanopyActive.value=field?.uMeadowCanopyActive.value??0;if(field){u.uMeadowCanopy.value=field.uMeadowCanopy.value;u.actorFieldOrigin.value.copy(field.fieldOrigin.value);}if(material.map!==texture){material.map=texture;material.needsUpdate=true;}
  u.actorSun.value.set(...s.dir);u.actorDay.value=s.day;u.actorMoon.value=s.moon??0;u.actorSkyPower.value=s.skyPower;u.actorDirect.value=s.direct;
  u.actorWarm.value=s.warmth;u.actorFlash.value=s.flash;u.actorLamp.value=s.lamp;u.actorLampRGB.value.set(...s.lampRGB);}};
}
