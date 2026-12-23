// Baked HD-2D sprites have painted normals, not a uniform real-world normal.
// Give the painted value range a modest sun-facing shoulder and cool shadow
// response without painting brand-new shadows or changing the night palette.
const clamp01 = x => Math.min(1, Math.max(0, x));
const sm = (a,b,x) => { const v=clamp01((x-a)/(b-a)); return v*v*(3-2*v); };

export function highDaylight(sunY) {
  // Leave the established golden hour, evening and night intact.
  return sm(.31,.61,sunY);
}

export function daylightSpriteState(tod, env, wx, right, map=6) {
  const sunY=tod?.sunDir?.y ?? 0;
  const high=highDaylight(sunY);
  if(env?.key?.body!=='sun') return [0,0,0,0];
  const cloud=clamp01(wx?.cloud ?? env?.cloud?.coverage ?? 0);
  const rain=clamp01(wx?.rain ?? 0);
  const black=clamp01(wx?.black ?? 0);
  const direct=(1-.72*sm(.34,.95,cloud))*(1-.8*rain)*(1-black);
  // A warm side-light in open morning and afternoon, not in twilight or
  // storm. Keep the earlier high-sun response under diffuse clouds.
  const low=(map!==6&&map!==7)||env?.events?.length?0:sm(.14,.30,sunY)*(1-sm(.35,.70,cloud))*(1-sm(.05,.65,rain))*(1-black);
  const gate=Math.max(high,low*.85);
  if(gate<=0)return [0,0,0,0];
  const dir=env.key.dir;
  const side=Math.max(-1,Math.min(1,(dir?.x||0)*right[0]+(dir?.y||0)*right[1]+(dir?.z||0)*right[2]));
  return [gate*(1-black),direct,side,low];
}

export function installDaylightSprite(material, profile, state, flip=false) {
  if(profile!=='foliage' && profile!=='solid') return;
  const prior=material.onBeforeCompile;
  const key=material.customProgramCacheKey.call(material);
  const foliage=profile==='foliage';
  material.onBeforeCompile=(shader,renderer)=>{
    prior?.call(material,shader,renderer);
    shader.uniforms.uDaySprite=state;
    shader.uniforms.uDaySpriteFlip={value:flip?-1:1};
    shader.fragmentShader='uniform vec4 uDaySprite;uniform float uDaySpriteFlip;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      #ifdef USE_MAP
      if(uDaySprite.x>.0001){
        // A pixel's painted value supplies a conservative proxy for surface
        // orientation; the projected sun rolls that response across the card.
        vec3 painted=diffuseColor.rgb;
        float value=dot(painted,vec3(.26,.64,.10));
        float lit=smoothstep(.22,.70,value);
        float side=clamp(.5+(vMapUv.x-.5)*uDaySprite.z*uDaySpriteFlip*1.35,0.,1.);
        float upper=smoothstep(.18,.93,vMapUv.y);
        float shape=mix(clamp(.64*lit+.23*side+.13*upper,0.,1.),clamp(.52*lit+.29*side+.19*upper,0.,1.),uDaySprite.w);
        float strength=uDaySprite.x*(.32+.68*uDaySprite.y);
        vec3 cool=mix(vec3(.85,.91,.99),vec3(.67,.80,.91),uDaySprite.w);
        vec3 sun=mix(vec3(1.14,1.09,1.025),vec3(1.25,1.18,1.025),uDaySprite.w);
        // Narrow the transition so bright canopy tips stand out from shade.
        shape=mix(shape,smoothstep(.21,.83,shape),uDaySprite.w*.65);
        vec3 response=mix(cool,sun,shape);
        painted*=mix(vec3(1.),response,strength);
        ${foliage ? 'float lime=smoothstep(.025,.23,painted.g-max(painted.r,painted.b)); painted=mix(painted,vec3(dot(painted,vec3(.25,.65,.10))),lime*uDaySprite.x*.075);' : ''}
        diffuseColor.rgb=painted;
      }
      #endif`);
  };
  material.customProgramCacheKey=()=>key+'|daylight-card-v2-'+profile;
  material.needsUpdate=true;
}

// A local-value shoulder for high, open sunlight. Preserve sky, shadow-black
// and already bright highlights; the sampled scene already contains actual
// structure and cloud shadow masks, so this lifts illuminated mids only.
export const DAYLIGHT_ACCENT_GLSL = `
if(uAir.x==2. && uExperimentGrade>.5){
  float openDay=smoothstep(.31,.61,uTerrainSun.z)*uHighSun*(1.-uNaturalDay);
  if(openDay>.001){
    float coveredTerrain=1.;
    if(uPer>.5){
      coveredTerrain=uHasDepth?1.-smoothstep(.9975,.99995,texture2D(uReceiverDepth,u).r):1.-smoothstep(.4,.72,u.y);
    }
    float lumaDay=dot(c,vec3(.26,.64,.10));
    float litMid=smoothstep(.13,.42,lumaDay)*(1.-smoothstep(.61,.86,lumaDay));
    c+=vec3(.067,.044,.018)*openDay*coveredTerrain*litMid;
  }
}
`;
