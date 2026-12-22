// Base-only, view-dependent window reflection. The command post keeps its
// Blender-painted sprite, with a geometry-derived pane/normal mask; huts use
// the actual pane geometry. Local cube probes render real trees and ground.
import { SKY_GLSL, createSkyUniforms, createSky, syncSkyUniforms } from './city_sea.js';

const GLASS_SHADER = `
uniform samplerCube uGlassEnv;
uniform float uGlassReady,uGlassRain,uT,uRain;
uniform vec3 uFog,uGlassView,uGlassOrigin;
uniform float uCloud;
${SKY_GLSL}
vec3 baseGlass(vec3 normal,vec3 view,vec3 world,vec2 detail){
 vec3 N=normalize(normal),V=normalize(view);
 if(dot(N,V)<0.)N=-N;
 float cosV=clamp(dot(N,V),0.,1.);
 float fres=.04+.96*pow(1.-cosV,5.);
 vec3 R=reflect(-V,N);
 // Project each ray from the actual pane location. The finite capture
 // volume makes adjacent panes reflect different portions of the yard,
 // rather than applying a single flat material color to every window.
 vec3 offset=world-uGlassOrigin;
 float rough=.014+.045*uGlassRain;
 vec3 roughness=vec3((n(detail*24.)-.5)*rough,.012,(n(detail*27.+8.)-.5)*rough);
 vec3 q=normalize(offset+R*8.+roughness);
 vec4 lower=textureCube(uGlassEnv,q);
 // Old, imperfect glazing has a slightly lifted horizon lobe. This preserves
 // the downward ground reflection and adds sky/nearby tree silhouettes at
 // the game's steep isometric camera angle.
 vec3 H=normalize(vec3(R.x,R.y*.12+.40,R.z));
 vec3 qh=normalize(offset+H*9.+roughness*3.);
 vec4 horizon=textureCube(uGlassEnv,qh);
 float daylight=clamp(uDay+uTwil*.48,0.,1.);
 vec3 sky=skyCol(normalize(vec3(qh.x,max(.11,qh.y),qh.z)),uFog,uRain,uT);
 float cloud=smoothstep(.48,.75,fb(qh.xz*7.2+vec2(qh.y*15.,uT*.011)));
 sky=mix(sky,vec3(.62,.69,.73)*daylight,cloud*(.18+.37*uCloud)*daylight);
 vec3 trueReflection=mix(sky,lower.rgb,lower.a*uGlassReady*.84);
 vec3 horizonReflection=mix(sky,horizon.rgb,horizon.a*uGlassReady*.82);
 float upper=smoothstep(.95,2.35,world.y);
 vec3 outside=mix(trueReflection,horizonReflection,.36+.50*upper);
 vec3 darkInterior=mix(vec3(.012,.021,.029),vec3(.043,.058,.062),daylight);
 vec3 tint=vec3(.83,.94,1.0);
 float strength=.66+.27*fres;
 vec3 col=mix(darkInterior,outside*tint,strength);
 col*=mix(.56,1.,daylight+.33*uMoonLight*(1.-daylight));
 // Subtle sun / moon glints belong only to the exterior reflection,
 // never to an emissive interior. Light haze and grime break up the edges.
 float sunGlint=pow(max(dot(qh,normalize(uSun)),0.),58.)*daylight*(1.-uRain);
 float moonGlint=pow(max(dot(qh,normalize(uMoonDir)),0.),75.)*uMoonLight*(1.-daylight);
 col+=vec3(.17,.14,.09)*sunGlint+vec3(.09,.12,.16)*moonGlint;
 float grime=smoothstep(.59,.85,n(detail*vec2(6.1,2.8)))*.12;
 col*=1.-grime;
 float streak=smoothstep(.91,.99,n(detail*vec2(37.,2.1)+vec2(0.,uT*.11)));
 col+=streak*uGlassRain*daylight*vec3(.025,.035,.041);
 return col;
}
`;

export async function loadCommandGlassMask(T){
 try{
   const im=new Image();im.src=new URL('../../assets/game/locations/experiment/command_post_glass.png',import.meta.url).href;
   await im.decode();
   const tex=new T.Texture(im);tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
   return tex;
 }catch(e){console.warn('Command post glass mask unavailable',e.message);return null;}
}

export function createExperimentGlass(T,sc,origin){
 const sky=createSkyUniforms(T,{uGlassRain:{value:0}});
 const reflectionScene=new T.Scene(), reflectionGroup=new T.Group();
 reflectionGroup.position.set(origin,0,origin);reflectionScene.add(reflectionGroup);
 const reflectionSky=createSky(T,sky);reflectionScene.add(reflectionSky);
 const models=[],probes=[];
 let time=0,revision=0,weatherKey='',ready=false,lastCaptureTime=-Infinity;
 const glassMaterials=new Set(['paint_314449','paint_192b36','paint_365569','paint_668694','paint_eb9b45','paint_f8cf76']);
 function makeProbe(x,z){
   // Very small probes; separate captures stagger naturally across visible
   // buildings. Main scene/UI/sprite shadow passes are never recursively drawn.
   const rt=new T.WebGLCubeRenderTarget(128,{format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:true});
   const cube=new T.CubeCamera(.25,110,rt);cube.position.set(origin+x,1.75,origin+z);
   const uniforms={...sky,uGlassEnv:{value:rt.texture},uGlassReady:{value:0},uGlassView:{value:new T.Vector3(1,1,1).normalize()},uGlassOrigin:{value:cube.position.clone()}};
   const clear=new T.Color(); let last=-Infinity,lastRevision=-1,failed=false;
   const before=(renderer,scene,camera)=>{
     if(scene!==sc)return;
     camera.getWorldDirection(uniforms.uGlassView.value).negate();
     if(!ready||failed||lastCaptureTime===time||(lastRevision===revision&&Math.abs(time-last)<10))return;
     last=time;lastRevision=revision;lastCaptureTime=time;
     const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate;
     renderer.getClearColor(clear);
     const hidden=[];
     for(const m of models)if(Math.hypot(m.position.x-x,m.position.z-z)<1){hidden.push(m);m.visible=false;}
     try{
       renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;
       renderer.setClearColor(0,0);reflectionSky.position.copy(cube.position);
       cube.update(renderer,reflectionScene);
       uniforms.uGlassReady.value=1;
     }catch(e){failed=true;console.warn('Local window probe fallback to sky',e.message);}
     finally{
       for(const m of hidden)m.visible=true;
       renderer.setRenderTarget(target);renderer.setClearColor(clear,alpha);
       renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows;
     }
   };
   const p={uniforms,before};probes.push(p);return p;
 }
 function hut(obj,x,z){
   const probe=makeProbe(x,z);
   obj.traverse(o=>{
     if(!o.isMesh||!glassMaterials.has(o.material?.name))return;
     const mat=new T.ShaderMaterial({
       uniforms:{...T.UniformsLib.fog,...probe.uniforms},fog:true,side:T.DoubleSide,
       vertexShader:`varying vec3 vGlassNormal,vGlassWorld;
       #include <fog_pars_vertex>
       void main(){
         vec4 wp=modelMatrix*vec4(position,1.);vGlassWorld=wp.xyz;
         vGlassNormal=normalize(mat3(modelMatrix)*normal);
         vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
         #include <fog_vertex>
       }`,
       fragmentShader:`varying vec3 vGlassNormal,vGlassWorld;
       #include <fog_pars_fragment>
       ${GLASS_SHADER}
       void main(){
         vec3 col=baseGlass(vGlassNormal,uGlassView,vGlassWorld,vGlassWorld.xz*.27+vec2(0.,vGlassWorld.y*.52));
         gl_FragColor=vec4(col,1.);
         #include <fog_fragment>
       }`
     });
     mat.name='experiment_reflective_glass';o.material=mat;o.onBeforeRender=probe.before;
   });
 }
 function command(sprite,mask,x,z){
   if(!mask)return;
   const probe=makeProbe(x,z),mat=sprite.material;
   mat.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,probe.uniforms,{uPaneMask:{value:mask},uGlassSpan:{value:new T.Vector2(sprite.scale.x,sprite.scale.y)},uGlassAnchor:{value:sprite.center.clone()}});
     shader.fragmentShader='uniform sampler2D uPaneMask;uniform vec2 uGlassSpan,uGlassAnchor;\n'+GLASS_SHADER+'\n'+shader.fragmentShader.replace('#include <map_fragment>',`
       #include <map_fragment>
       vec3 pane=texture2D(uPaneMask,vUv).rgb;
       // Blender's Z-up normal map is decoded to Three.js Y-up. Only the
       // geometry-derived mask affects glazing; frames and paint are intact.
       bool xface=pane.g>pane.r*.25;
       if((xface&&pane.r>.64)||(!xface&&pane.r>.31)){
         // Classify the two geometric wall normals rather than decoding
         // partially covered antialiased texels as spurious tilted glass.
         vec3 N=xface?vec3(1.,0.,0.):vec3(0.,0.,1.);
         // Reconstruct the original wall position from the exact sprite
         // origin and projected metre scale. The two wall planes of the
         // native command-post mesh are x=+/-5 and z=+/-4.
         vec3 origin=uGlassOrigin-vec3(0.,1.75,0.);
         vec3 right=vec3(.7071068,0.,-.7071068);
         vec3 up=vec3(-.4082483,.8164966,-.4082483);
         vec2 d=(vUv-uGlassAnchor)*uGlassSpan;
         vec3 world=origin+right*d.x+up*d.y;
         float plane=dot(N,origin)+abs(N.x)*5.12+abs(N.z)*4.12;
         float dv=dot(N,uGlassView);
         if(abs(dv)>.1)world+=uGlassView*((plane-dot(N,world))/dv);
         diffuseColor.rgb=baseGlass(N,uGlassView,world,world.xz*.27+vec2(0.,world.y*.52));
       }`);
   };
   mat.customProgramCacheKey=()=> 'experimental-base-command-glass-v1';
   sprite.onBeforeRender=probe.before;
 }
 function sources(ground,foliage,props){
   const floor=ground.clone();reflectionGroup.add(floor);
   for(const s of foliage)if(s.scale.y>2.6){const q=s.clone();q.frustumCulled=true;reflectionGroup.add(q);}
   for(const s of props)if(s.scale.y>2.3){
     // Do not reuse reflective shaders while rendering into their cube target.
     const q=s.clone();q.material=new T.SpriteMaterial({map:s.material.map,alphaTest:.4,color:0x82938c,transparent:false});
     q.frustumCulled=true;reflectionGroup.add(q);models.push(q);
   }
   ready=true;
 }
 function update(t,W,tod,fog){
   time=t;sky.uGlassRain.value=W.rain||0;syncSkyUniforms(sky,tod,W,t,fog);
   const key=[Math.round((tod?.hour??17)*4),Math.round((W.cloud??0)*4),Math.round((W.rain??0)*4)].join(':');
   if(key!==weatherKey){weatherKey=key;revision++;}
 }
 return {hut,command,sources,update};
}
