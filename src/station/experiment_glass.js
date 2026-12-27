// Base-only true planar reflections for recessed 3D window assemblies.
// Each visible facade renders a reflected camera with a wall-plane clip.
// The building shell, reveals and overhangs are present in the mirror scene.
import { SKY_GLSL, createSkyUniforms, createSky, syncSkyUniforms } from './city_sea.js';
import {opaqueYardMaterial} from './painted_yard.js';

const GLASS_SHADER = `
uniform sampler2D uGlassMirror;
uniform mat4 uGlassVP;
uniform float uGlassReady,uGlassRain,uGlassScale,uGlassShelter,uT,uRain;
uniform vec3 uFog,uGlassView,uGlassOrigin;
uniform float uCloud;
${SKY_GLSL}
vec3 baseGlass(vec3 normal,vec3 view,vec3 world,vec2 detail,float paneEdge){
 vec3 N=normalize(normal),V=normalize(view);
 if(dot(N,V)<0.)N=-N;
 float cosV=clamp(dot(N,V),0.,1.);
 float fres=.04+.96*pow(1.-cosV,5.);
 vec3 R=reflect(-V,N);
 // World-fixed weathering is applied over the projected planar reflection.
 vec3 offset=world-uGlassOrigin;
 // Weathering is painted in pane-local metres, on a stable pixel-art grid.
 // It is not attached to the camera or to the changing reflection.
 float along=(abs(N.x)>.5?offset.z:offset.x)/uGlassScale;
 float high=world.y/uGlassScale;
 vec2 paint=floor(vec2(along,high)*31.)/31.;
 float seed=h(vec2(floor((along+1.)*.5),floor(uGlassOrigin.x+uGlassOrigin.z)));
 float streakField=fb(paint*vec2(15.,.68)+vec2(seed*19.,7.));
 float runoff=smoothstep(.45,.76,streakField)*(.35+.65*smoothstep(.96,2.25,high));
 float hazeDirt=smoothstep(.28,.73,fb(paint*vec2(2.2,3.8)+seed*13.));
 float chips=smoothstep(.80,.96,n(paint*25.+seed*9.));
 float edgeDirt=paneEdge*(.60+.40*n(paint*7.));
 float grime=clamp(.11+.20*seed+runoff*.48+hazeDirt*.40+edgeDirt*.46+chips*.17,0.,1.);
 // Sample the actual view reflected at this recessed wall plane. A
 // reflected camera sees the roof/slab, reveal, trees and yard. It is
 // clipped to the exterior side of the plane so solid walls do not mask
 // the whole reflection. No upward-tilted sky cheat is used.
 vec4 proj=uGlassVP*vec4(world,1.);
 vec2 uv=proj.xy/max(abs(proj.w),.001)*.5+.5;
 float rough=.0007+.0027*grime+.0016*uGlassRain;
 vec2 warp=vec2(n(paint*19.)-.5,n(paint*21.+8.)-.5)*rough;
 vec3 actual=texture2D(uGlassMirror,uv+warp).rgb;
 actual=mix(actual,texture2D(uGlassMirror,uv+vec2(rough,0.)).rgb,.23*grime);
 actual=mix(actual,texture2D(uGlassMirror,uv-vec2(0.,rough)).rgb,.23*grime);
 float inView=step(0.,uv.x)*step(0.,uv.y)*step(uv.x,1.)*step(uv.y,1.);
 float daylight=clamp(uDay+uTwil*.48,0.,1.);
 vec3 fallback=skyCol(normalize(vec3(R.x,max(.02,R.y),R.z)),uFog,uRain,uT)*(.68-.30*uGlassShelter);
 // While waiting for next mirror update, retain the previous correctly
 // projected reflection; the analytic sky only covers initial/edge pixels.
 vec3 outside=mix(fallback,actual,uGlassReady*inView);
 vec3 darkInterior=mix(vec3(.012,.021,.029),vec3(.043,.058,.062),daylight);
 vec3 tint=vec3(.91,.95,.91);
 float strength=(.63+.27*fres)*(1.-.36*grime);
 vec3 col=mix(darkInterior,outside*tint,strength);
 col*=mix(.56,1.,daylight+.33*uMoonLight*(1.-daylight));
 // The sheltered pane's diffuse dirt and internal light receive less
 // skylight. The mirror radiance itself comes from the actual scene;
 // a bright object may still be reflected beneath an awning.
 col*=1.-.19*uGlassShelter;
 // Dust and oxidation mute the glass's clean blue saturation while the
 // reflected yard and clouds remain legible in the surviving clear patches.
 float luma=dot(col,vec3(.30,.59,.11));
 col=mix(col,vec3(luma)*vec3(1.01,1.015,.92),.35+grime*.35);
 vec3 dust=mix(vec3(.025,.028,.023),mix(vec3(.167,.157,.124),vec3(.139,.151,.123),seed),daylight);
 dust*=(.78+.38*hazeDirt)*(1.-.55*uGlassShelter);
 col=mix(col,dust,grime*.51);
 col*=1.-.30*edgeDirt;
 // Pale dried mineral tracks, tiny abrasions and occasional hairline marks.
 // None are emissive: they vanish into the night along with the reflections.
 float mineral=runoff*smoothstep(.45,.70,n(paint*vec2(3.,8.)+seed));
 col+=vec3(.084,.071,.046)*mineral*daylight*(1.-.47*uGlassRain)*(1.-.5*uGlassShelter);
 float oxide=edgeDirt*smoothstep(.53,.78,n(paint*vec2(9.,3.)+seed*7.));
 col+=vec3(.047,.025,.009)*oxide*daylight;
 col+=vec3(.035,.034,.028)*chips*daylight;
 float paneX=fract((along+1.)*.5);
 float scratchLine=abs(paneX-.27-(high-1.65)*.36-.05*(n(vec2(high*9.,seed))-.5));
 float scratch=(1.-smoothstep(.003,.017,scratchLine))*smoothstep(1.14,1.48,high)*(1.-smoothstep(1.93,2.25,high))*step(.78,seed);
 col+=scratch*vec3(.046,.043,.035)*daylight;
 float rainStreak=smoothstep(.85,.97,n(paint*vec2(37.,2.1)+vec2(0.,uT*.11)));
 col+=rainStreak*uGlassRain*daylight*vec3(.016,.021,.023);
 col*=1.-.12*uGlassRain*grime;
 return col;
}
`;

// Reflection camera and clip helpers are deliberately testable without WebGL.
export function reflectedCameraState(T,camera,point,normal){
  const p=camera.getWorldPosition(new T.Vector3());
  const d=camera.getWorldDirection(new T.Vector3());
  const q=camera.getWorldQuaternion(new T.Quaternion());
  const up=new T.Vector3(0,1,0).applyQuaternion(q);
  const reflect=v=>v.addScaledVector(normal,-2*v.dot(normal));
  p.addScaledVector(normal,-2*p.clone().sub(point).dot(normal));
  reflect(d);reflect(up);
  return {position:p,direction:d,up};
}

export function createExperimentGlass(T,sc,origin){
 const sky=createSkyUniforms(T,{uGlassRain:{value:0}});
 const reflectionScene=new T.Scene(), reflectionGroup=new T.Group();
 reflectionGroup.position.set(origin,0,origin);reflectionScene.add(reflectionGroup);
 const reflectionSky=createSky(T,sky);reflectionScene.add(reflectionSky);
 const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();
 sun.target.position.set(origin,0,origin);reflectionScene.add(hemi,sun,sun.target);
 const buildings=[],allPlanes=[],fanMirrors=[];
 let time=0,revision=0,weatherKey='',ready=false,lastCaptureTime=-Infinity;
 function makePlane(obj,localPoint,localNormal){
   const rt=new T.WebGLRenderTarget(640,360,{format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:true});
   const cam=new T.OrthographicCamera(),point=new T.Vector3(),normal=new T.Vector3(),clip=new T.Plane();
   const uniforms={...sky,uGlassMirror:{value:rt.texture},uGlassVP:{value:new T.Matrix4()},uGlassReady:{value:0},uGlassView:{value:new T.Vector3(1,1,1).normalize()},uGlassOrigin:{value:new T.Vector3(origin+obj.position.x,0,origin+obj.position.z)},uGlassScale:{value:obj.scale.x}};
   const clear=new T.Color(),captureVP=new T.Matrix4(),lastCam=new T.Vector3(Infinity,0,0),lastDir=new T.Vector3();
   let last=-Infinity,lastRevision=-1,retryAt=-Infinity;
   const capture=(renderer,camera)=>{
     camera.getWorldDirection(uniforms.uGlassView.value).negate();
     obj.updateWorldMatrix(true,false);
     point.copy(localPoint).applyMatrix4(obj.matrixWorld);
     normal.copy(localNormal).transformDirection(obj.matrixWorld);
     // An invisible/back-facing facade must never consume a mirror pass.
     if(renderer.getContext?.()?.isContextLost?.()){uniforms.uGlassReady.value=0;lastRevision=-1;return false;}
     if(normal.dot(uniforms.uGlassView.value)<.05||!ready||time<retryAt||lastCaptureTime===time)return false;
     const cameraP=camera.getWorldPosition(new T.Vector3());
     if(lastRevision===revision&&Math.abs(time-last)<5&&cameraP.distanceTo(lastCam)<.75&&lastDir.dot(uniforms.uGlassView.value)>.9995)return false;
     last=time;lastRevision=revision;lastCaptureTime=time;lastCam.copy(cameraP);lastDir.copy(uniforms.uGlassView.value);
     const reflected=reflectedCameraState(T,camera,point,normal);
     cam.copy(camera,false);cam.position.copy(reflected.position);cam.up.copy(reflected.up);
     cam.lookAt(reflected.position.clone().add(reflected.direction));cam.updateMatrixWorld(true);
     cam.projectionMatrix.copy(camera.projectionMatrix);cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
     captureVP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
     // Keep only geometry out in front of the actual recessed glass. The
     // roof, side jambs and slab remain geometrically present in the capture.
     clip.setFromNormalAndCoplanarPoint(normal,point).constant-=.005;
     const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0,alpha=renderer.getClearAlpha(),xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate;
     const oldClip=renderer.clippingPlanes,oldLocal=renderer.localClippingEnabled;
     renderer.getClearColor(clear);
     try{
       renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.clippingPlanes=[clip];renderer.localClippingEnabled=true;
       renderer.setClearColor(0,0);reflectionSky.position.copy(cam.position);
       renderer.setRenderTarget(rt);renderer.clear();renderer.render(reflectionScene,cam);
       uniforms.uGlassVP.value.copy(captureVP);uniforms.uGlassReady.value=1;
     }catch(e){retryAt=time+5;lastRevision=-1;uniforms.uGlassReady.value=0;console.warn('Planar glass fallback to sky',e.message);}
     finally{
       renderer.setRenderTarget(target,face,mip);renderer.setClearColor(clear,alpha);
       renderer.clippingPlanes=oldClip;renderer.localClippingEnabled=oldLocal;
       renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows;
     }
     return true;
   };
   return {uniforms,capture,point,normal};
 }
 function building(obj,panes){
   const planes=new Map();
   buildings.push(obj);
   for(const o of panes){
     const localN=new T.Vector3(...o.userData.windowNormal),localP=new T.Vector3(...o.userData.windowPoint);
     const key=localN.toArray().map(x=>x.toFixed(3)).join(',')+':'+localN.dot(localP).toFixed(3);
     let p=planes.get(key);
     if(!p){p=makePlane(obj,localP,localN);planes.set(key,p);allPlanes.push(p);}
     // A separate pane uniform keeps under-slab diffuse dirt and backing
     // darker without changing the exact reflected image for other panes.
     const mat=new T.ShaderMaterial({
       uniforms:{...T.UniformsLib.fog,...p.uniforms,uGlassShelter:{value:o.userData.sheltered?1:0}},
       fog:true,side:T.FrontSide,
       vertexShader:`varying vec3 vGlassNormal,vGlassWorld;varying vec2 vPaneUV;
       #include <fog_pars_vertex>
       void main(){
         vec4 wp=modelMatrix*vec4(position,1.);vGlassWorld=wp.xyz;
         vGlassNormal=normalize(mat3(modelMatrix)*normal);vPaneUV=uv;
         vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;
         #include <fog_vertex>
       }`,
       fragmentShader:`varying vec3 vGlassNormal,vGlassWorld;varying vec2 vPaneUV;
       #include <fog_pars_fragment>
       ${GLASS_SHADER}
       void main(){
         float edge=1.-smoothstep(.025,.18,min(min(vPaneUV.x,1.-vPaneUV.x),min(vPaneUV.y,1.-vPaneUV.y)));
         vec3 col=baseGlass(vGlassNormal,uGlassView,vGlassWorld,vGlassWorld.xz*.27+vec2(0.,vGlassWorld.y*.52),edge);
         gl_FragColor=vec4(col,1.);
         #include <fog_fragment>
       }`
     });
     mat.name='experiment_planar_recessed_glass';o.material=mat;
   }
 }
 function sources(ground,foliage,props,yardActors=[]){
   const floor=ground.clone();
   // ShaderMaterial doesn't receive global clipping automatically. Keep the
   // reflective copy of the yard on the exterior side of the recessed pane.
   // Share wetness/time textures with the real ground but not its shaders.
   floor.material=ground.material.clone();
   floor.material.uniforms={...ground.material.uniforms};if(floor.material.uniforms.uBaseReflOn)floor.material.uniforms.uBaseReflOn={value:0};floor.material.clipping=true;
   floor.material.vertexShader='#include <clipping_planes_pars_vertex>\n'+floor.material.vertexShader.replace(
     'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
     'vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n');
   floor.material.fragmentShader='#include <clipping_planes_pars_fragment>\n'+floor.material.fragmentShader.replace('void main(){','void main(){\n#include <clipping_planes_fragment>\n');
   reflectionGroup.add(floor);
   for(const s of foliage)if(s.scale.y>2.6){const q=s.clone();q.frustumCulled=true;reflectionGroup.add(q);}
   for(const s of props)if(s.scale.y>1.5){const q=s.clone();q.frustumCulled=true;reflectionGroup.add(q);}
   const opaqueYard=new Map();
   for(const obj of new Set(yardActors)){
     const q=obj.clone(true);
     q.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(m=>opaqueYardMaterial(m,opaqueYard)):opaqueYardMaterial(o.material,opaqueYard);});
     reflectionGroup.add(q);
   }
   for(const obj of buildings){
     const q=obj.clone(true);q.traverse(o=>{if(o.userData.experimentGlass)o.visible=false;});
     for(const name of ["fan_rotor_L","fan_rotor_R"]){const src=obj.getObjectByName(name);if(src)fanMirrors.push([src,q.getObjectByName(name)]);}
     // Actual owner buildings are deliberately included. Only the panes are
     // hidden, not the awning or frame that occludes the ray.
     reflectionGroup.add(q);
   }
   ready=true;
 }
 // Render before the regular scene pass, never recursively from a mesh
 // callback. This keeps global clipping/state out of ordinary scenery.
 let next=0;
 function render(renderer,camera){
   if(!ready||!allPlanes.length)return;
   for(const [src,dst] of fanMirrors)dst.quaternion.copy(src.quaternion);
   for(const p of allPlanes)camera.getWorldDirection(p.uniforms.uGlassView.value).negate();
   for(let i=0;i<allPlanes.length;i++){
     const index=(next+i)%allPlanes.length;
     if(allPlanes[index].capture(renderer,camera)){next=(index+1)%allPlanes.length;break;}
   }
 }
 function update(t,W,tod,fog,lighting=null){
   time=t;sky.uGlassRain.value=W.rain||0;syncSkyUniforms(sky,tod,W,t,fog);
   if(lighting?.hemi&&lighting?.dl){
     const source=lighting.hemi,key=lighting.dl;
     hemi.color.copy(source.color);hemi.groundColor.copy(source.groundColor);hemi.intensity=source.intensity;
     hemi.position.copy(source.position);
     sun.color.copy(key.color);sun.intensity=key.intensity;
     const dir=key.getWorldPosition(new T.Vector3()).sub(key.target.getWorldPosition(new T.Vector3())).normalize();
     sun.position.copy(sun.target.position).addScaledVector(dir,80);
   }else if(tod){
     hemi.color.setHex(tod.skyHex);hemi.groundColor.setHex(tod.gndHex);hemi.intensity=tod.hemiI;
     sun.color.setHex(tod.sunHex);sun.intensity=tod.sunI;sun.position.copy(sun.target.position).addScaledVector(tod.lightDir??tod.sunDir,80);
   }
   if(fog){if(!reflectionScene.fog)reflectionScene.fog=new T.FogExp2(fog,.012);else reflectionScene.fog.color.copy(fog);}
   const key=[Math.round((tod?.hour??17)*4),Math.round((W.cloud??0)*4),Math.round((W.rain??0)*4),Math.round(sun.intensity*8),Math.round(hemi.intensity*8),Math.round((W.flash??0)*4)].join(':');
   if(key!==weatherKey){weatherKey=key;revision++;}
 }
 return {building,sources,update,render};
}
