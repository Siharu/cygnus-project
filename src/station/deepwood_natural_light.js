// Local lighting for painted Deepwood geometry. The texture is albedo, not a
// time-of-day grade. Sky irradiance and the moving solar/lunar direct terms
// illuminate the real surface normal and canopy silhouettes attenuate only
// their direct rays. No postprocessing or edits to the global game palette.
import {rotateDomeDir} from './day_night.js';
import {forestHumidity} from './environment_depth.js';

const clamp01=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const v=clamp01((x-a)/(b-a));return v*v*(3-2*v);};
const mix=(a,b,t)=>a+(b-a)*t;
const linear=x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);
function rgbHex(hex){return [(hex>>16)&255,(hex>>8)&255,hex&255].map(x=>linear(x/255));}
function tint(rgb,amount){
  const avg=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
  if(avg<.00001)return [1,1,1];
  return rgb.map(v=>mix(1,Math.min(1.6,v/avg),amount));
}
function asArray(v,fallback){if(!v)return fallback;return v.x===undefined?v:[v.x,v.y,v.z];}
function scaled(v,amount){return v.map(x=>x*amount);}
export function deepwoodIrradiance(tod={},wx={},skyU=null,{skyYaw=Math.PI}={}){
  // Dome uniforms are synchronized before this call; using them also respects
  // celestial events. They are expressed in the canonical sky coordinate frame.
  const sun=asArray(skyU?.uSun?.value,asArray(tod.sunDir,[0,.68,1]));
  const moon=asArray(skyU?.uMoonDir?.value,asArray(tod.moonDir,[0,-.2,1]));
  const phase=skyU?.uMoonPhase?.value??tod.moonPhase??.5;
  const moonDisc=.5*(1-Math.cos(phase*Math.PI*2));
  const day=clamp01(tod.daylight??smooth(-.04,.28,sun[1]));
  const twil=clamp01(tod.twilight??0);
  const moonBounce=moonDisc*smooth(-.02,.10,moon[1]);
  const daylightSky=day+.14*twil*(1-day);
  const cloud=clamp01(skyU?.uCloud?.value??wx.cloud??0);
  const rain=clamp01(wx.rain??0);
  const black=clamp01(wx.black??0);
  // Clouds scatter direct sunlight into diffuse light; overcast skies do
  // not remove all daylight. Rain darkens both, black-rain is much denser.
  const over=smooth(.24,.95,cloud);
  const storm=1-.26*rain-.54*black;
  const solarUp=smooth(0,.17,sun[1]);
  const lunarUp=smooth(0,.09,moon[1]);
  const ambientI=mix(.085+.085*moonBounce,1.32,daylightSky)
    *(1-.12*over)*storm;
  const sunI=1.18*solarUp*(1-.84*over)*(1-.72*rain)*(1-.85*black);
  const moonI=.37*moonDisc*lunarUp*(1-day)*(1-.85*over)*(1-.7*rain)*(1-.90*black);
  // The sky and direct-light chromaticity are derived from the existing TOD
  // physical-mood colors. Reduce their saturation to preserve painted texture.
  const ambientHex=tod.skyHex??(day>.5?0xd4e6f8:0x5478a0);
  const skyTint=tint(rgbHex(ambientHex),mix(.62,.21,day));
  const sunTint=tint(rgbHex(tod.sunHex??0xfaf0dc),mix(.22,.48,twil));
  const lunarTint=tint(rgbHex(0x86a6d0),.66);
  return {sun:rotateDomeDir(sun,skyYaw),moon:rotateDomeDir(moon,skyYaw),
    ambient:scaled(skyTint,ambientI),solar:scaled(sunTint,sunI),
    lunar:scaled(lunarTint,moonI),flash:clamp01(wx.flash??skyU?.uFlash?.value??0),
    ambientI,sunI,moonI};
}

export function createDeepwoodNaturalLighting(T,{skyU=null,canopy=null,shadeWeight=null,origin=[0,0],skyYaw=Math.PI,correctModelNormals=false}={}){
  const uniforms={
    uDWNLDiffuseSky:{value:new T.Vector3(1.6,1.6,1.6)},
    uDWNLSun:{value:new T.Vector3()},uDWNLMoon:{value:new T.Vector3()},
    uDWNLSolar:{value:new T.Vector3()},uDWNLunar:{value:new T.Vector3()},
    uDWNLFlash:{value:0},uDWNLLocalOrigin:{value:new T.Vector2(...origin)},
    uDWNLClock:{value:0},uDWNLWind:{value:0},uDWNLDay:{value:1},uDWNLHumidity:{value:.3}
  };
  const hasCanopy=!!(canopy&&shadeWeight);
  if(hasCanopy)Object.assign(uniforms,{
    uDWNLCanopyTex:{value:canopy.texture},uDWNLCanopyBounds:{value:canopy.bounds},
    uDWNLCanopyWeight:shadeWeight
  });
  const hasCover=!!(hasCanopy&&canopy.coverTexture);
  if(hasCover)uniforms.uDWNLForestCover={value:canopy.coverTexture};
  const bound=new WeakSet();
  function bind(mat,{kind='rock',wind=false,receiveCanopy=kind==='ground',gain=1}={}){
    if(bound.has(mat))return mat;
    bound.add(mat);
    const useCanopy=hasCanopy&&receiveCanopy, foliage=kind==='foliage';
    const ground=kind==='ground';
    // Baked near-black painterly albedo needs slightly more irradiance at
    // ground level, not raised black levels. Narrow bark faces are similarly
    // compensated by a gentle hemisphere contribution.
    const gainKind=(ground?1.18:kind==='bark'?1.10:foliage?.84:1.06)*gain;
    const old=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey;
    mat.onBeforeCompile=function(sh,renderer){
      old.call(this,sh,renderer);
      Object.assign(sh.uniforms,uniforms,{uDWNLExposure:{value:gainKind}});
      // onBeforeCompile is chained: run after material texture/UV patches.
      sh.vertexShader=`varying vec3 vDWNLNormal;varying vec2 vDWNLXZ;varying vec3 vDWNLWorld;
uniform vec2 uDWNLLocalOrigin;uniform float uDWNLClock,uDWNLWind;
`+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      ${wind?'transformed.x+=sin(uDWNLClock*1.45+position.y*3.0+position.x*1.7)*pow(clamp(position.y+.5,0.,1.),1.6)*uDWNLWind*.015;':''}
      vec3 dwnNorm=normal;
      vec4 dwnPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        mat3 dwnInstance=mat3(instanceMatrix);
        dwnNorm=dwnInstance*(dwnNorm/max(vec3(.00001),vec3(dot(dwnInstance[0],dwnInstance[0]),dot(dwnInstance[1],dwnInstance[1]),dot(dwnInstance[2],dwnInstance[2]))));
        dwnPosition=instanceMatrix*dwnPosition;
      #endif
      ${correctModelNormals?'mat3 dwnModel=mat3(modelMatrix); dwnNorm=dwnNorm/max(vec3(.00001),vec3(dot(dwnModel[0],dwnModel[0]),dot(dwnModel[1],dwnModel[1]),dot(dwnModel[2],dwnModel[2])));':''}
      vDWNLNormal=normalize(mat3(modelMatrix)*dwnNorm);
      vDWNLWorld=(modelMatrix*dwnPosition).xyz;
      vDWNLXZ=vDWNLWorld.xz-uDWNLLocalOrigin;
      `);
      const shadowDecl=useCanopy?`
uniform sampler2D uDWNLCanopyTex;
uniform float uDWNLCanopyWeight;
float dwnOcclusion(vec2 p){
  vec2 uv=(p-uDWNLCanopyBounds.xy)*uDWNLCanopyBounds.zw;
  if(uDWNLCanopyWeight<.001 || any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.))))return 0.;
  return texture2D(uDWNLCanopyTex,uv).a*clamp(uDWNLCanopyWeight,0.,1.);
}
`:'';
      sh.fragmentShader=`varying vec3 vDWNLNormal;varying vec2 vDWNLXZ;varying vec3 vDWNLWorld;
uniform vec3 uDWNLDiffuseSky,uDWNLSun,uDWNLMoon,uDWNLSolar,uDWNLunar;
uniform float uDWNLFlash,uDWNLExposure;
`+(useCanopy||hasCover?'uniform vec4 uDWNLCanopyBounds;\n':'')+shadowDecl+(hasCover?`
uniform sampler2D uDWNLForestCover;uniform float uDWNLDay,uDWNLHumidity;
vec2 dwnForestCover(vec2 p){
  vec2 uv=(p-uDWNLCanopyBounds.xy)*uDWNLCanopyBounds.zw;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec2(0.);
  return texture2D(uDWNLForestCover,uv).rg;
}
`:'')+sh.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 dwnN=normalize(vDWNLNormal)*(gl_FrontFacing?1.:-1.);
      float dwnSky=${foliage?'0.83+.17*abs(dwnN.y)':'0.75+.25*max(0.,dwnN.y)'};
      float dwnSun=${foliage?'0.25+0.75*abs(dot(dwnN,normalize(uDWNLSun)))':'max(0.,dot(dwnN,normalize(uDWNLSun)))'};
      float dwnMoon=${foliage?'0.25+0.75*abs(dot(dwnN,normalize(uDWNLMoon)))':'max(0.,dot(dwnN,normalize(uDWNLMoon)))'};
      float dwnOcc=${useCanopy?'dwnOcclusion(vDWNLXZ)':'0.'};
      vec2 dwnCover=${hasCover?'dwnForestCover(vDWNLXZ)':'vec2(0.)'};
      // Static crown footprint blocks diffuse skylight independently of the
      // moving sun shadow. Root contact is localized; the open meadow and
      // bright dapple patches retain their native palette and irradiance.
      float dwnSkyVisibility=${useCanopy&&hasCover?'max(.36,1.-dwnCover.x*.48-dwnCover.y*.36)':'1.-dwnOcc*.13'};
      float dwnDirectVisibility=${useCanopy&&hasCover?'(1.-dwnOcc*.97)*(1.-dwnCover.y*.32)':'1.-dwnOcc*.90'};
      vec3 dwnLight=uDWNLDiffuseSky*dwnSky*dwnSkyVisibility
          +(uDWNLSolar*dwnSun+uDWNLunar*dwnMoon)*dwnDirectVisibility
          +uDWNLFlash*vec3(1.05,1.13,1.28);
      outgoingLight*=dwnLight*uDWNLExposure;
      // Compress overbright painted highlights gently, retaining their hue and
      // pixel detail. This is material-local highlight handling, not exposure.
      float dwnMax=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      if(dwnMax>.78){
        float dwnRoll=.78+.22*(1.-exp(-(dwnMax-.78)/.22));
        outgoingLight*=dwnRoll/dwnMax;
      }
      #include <opaque_fragment>
      `);
      // Distance humidity is an additional optical path through the forest,
      // not a color overlay. Near surfaces retain their contrast. It uses the
      // existing time/weather-dependent fog color, strongest in the interior.
      if(hasCover)sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>',`
        #include <fog_fragment>
        #ifdef USE_FOG
          float dwnDistance=length(vDWNLWorld-cameraPosition);
          // Dry air preserves the playable path and nearby trunks. True mist
          // still gathers through the foreground and closes the distant stand.
          float dwnAir=smoothstep(.28,.85,uDWNLHumidity);
          float dwnDepth=smoothstep(mix(23.,13.,dwnAir),mix(106.,86.,dwnAir),dwnDistance);
          float dwnHaze=dwnDepth*dwnDepth*(.08+.19*dwnCover.x)*(.72+.55*uDWNLHumidity)*(.68+.32*uDWNLDay);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,clamp(dwnHaze,0.,.33));
        #endif
      `);
    };
    mat.customProgramCacheKey=function(){return oldKey.call(this)+'|deepwood-physical-v3|'+hasCover+'|'+kind+'|'+wind+'|'+useCanopy+'|'+gainKind+(correctModelNormals?'|normalScale':'');};
    mat.needsUpdate=true;
    return mat;
  }
  function update(tod,W,t,opts={}){
    const I=deepwoodIrradiance(tod,W,skyU,{skyYaw});
    uniforms.uDWNLDiffuseSky.value.fromArray(I.ambient);
    uniforms.uDWNLSun.value.fromArray(I.sun).normalize();
    uniforms.uDWNLMoon.value.fromArray(I.moon).normalize();
    uniforms.uDWNLSolar.value.fromArray(I.solar);
    uniforms.uDWNLunar.value.fromArray(I.lunar);
    uniforms.uDWNLFlash.value=I.flash;
    uniforms.uDWNLClock.value=t||0;
    uniforms.uDWNLDay.value=clamp01(tod?.daylight??1);
    uniforms.uDWNLHumidity.value=forestHumidity(W);
    uniforms.uDWNLWind.value=opts?.sway===false?0:Math.min(3,W?.windNow||0);
    return I;
  }
  return {uniforms,bind,update};
}
