// Authored 2D frames stay unchanged. Approximate anatomical relief gives
// a billboard independent left/right and top illumination; actual static
// world geometry supplies per-pixel sun visibility. No actor self-shadow
// because the static (not moving) depth atlas is sampled.
import {SURFACE_OCCLUSION_GLSL,surfaceOcclusionUniforms} from './surface_occlusion.js';
import {sampleMeadowPlantLight} from '../station/meadow_plant_light.js';

export function actorLightState(tod,weather,{blocked=0,specialSky=false,lamp=0,lampRGB=[1,.65,.35]}={}){
 const w=weather??{},s=sampleMeadowPlantLight(tod,w,{specialSky});
 return {...s,day:s.day*(1-.33*Math.max(0,Math.min(1,w.cloud??0))),skyPower:s.direct,direct:s.direct*Math.max(.12,1-blocked*.75),
  flash:Math.max(0,Math.min(1,w.flash??0)),lamp:1-Math.exp(-Math.max(0,lamp)*.24),lampRGB};
}
export function createOutdoorActorMaterial(T,map,shadowUniforms){
 const u={...surfaceOcclusionUniforms(T,shadowUniforms),actorSun:{value:new T.Vector3(1,.5,0)},
  actorDay:{value:1},actorSkyPower:{value:0},actorDirect:{value:0},actorWarm:{value:0},actorFlash:{value:0},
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
   uniform vec3 actorSun,actorLampRGB;uniform float actorDay,actorSkyPower,actorDirect,actorWarm,actorFlash,actorLamp;
   ${SURFACE_OCCLUSION_GLSL}
  `+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
   // Bounded curved relief, preserving painted eyes, hair, scarf and seams.
   float lateral=clamp((vActorUV.x-.5)*2.55,-.87,.87);
   float top=smoothstep(.54,.94,vActorUV.y);
   vec3 normal=normalize(vActorFront*sqrt(max(.12,1.-lateral*lateral))+vActorRight*lateral+vec3(0.,.18+.42*top,0.));
   float facing=max(0.,dot(normal,actorSun));
   float shade=surfaceCoverage(vActorWorld)*surfaceOcclusion(vActorWorld,1.-smoothstep(.12,.58,actorSun.y));
   float skyWeight=clamp(max(actorDay,.86*smoothstep(-.045,.24,actorSun.y)*mix(.40,1.,smoothstep(.05,.60,actorSkyPower))),0.,1.);
   vec3 sky=mix(vec3(.26,.32,.44),vec3(.87,.90,.93),skyWeight);
   vec3 beam=mix(vec3(.91,.84,.72),vec3(1.22,.88,.58),actorWarm);
   vec3 illumination=sky+beam*actorDirect*(.08+.51*facing)*(1.-shade)+vec3(.45*actorFlash);
   illumination+=actorLamp*actorLampRGB*.30;
   diffuseColor.rgb*=clamp(illumination,vec3(.18),vec3(1.48));
  `).replace('#include <opaque_fragment>','#include <opaque_fragment>\n if(actorDirect>.025 && uSurfaceShadow>.005)gl_FragColor.a=.125;');
 };
 return {material,update(s,texture){if(material.map!==texture){material.map=texture;material.needsUpdate=true;}
  u.actorSun.value.set(...s.dir);u.actorDay.value=s.day;u.actorSkyPower.value=s.skyPower;u.actorDirect.value=s.direct;
  u.actorWarm.value=s.warmth;u.actorFlash.value=s.flash;u.actorLamp.value=s.lamp;u.actorLampRGB.value.set(...s.lampRGB);}};
}
