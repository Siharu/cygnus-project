// All wet materials and the lens share one active-map mask. Bake on travel,
// never per frame. Sampling stays in world coordinates in both camera modes.
import { roofUniforms, ROOF_HEIGHT_GLSL } from './roof_height.js';
import { moisture } from './moisture.js';
import { sampleSite } from './site.js';

import {activateReceivers,receiverUniforms} from './receivers.js';

export function prepareExterior(T,env,id,zone,sprites,buildings){
  const profile=moisture.state(id)?.profile;
  if(!profile)throw Error('Missing exterior profile '+id);
  const out={};
  activateReceivers(T,profile.map,zone,sprites,buildings,
    (x,z)=>sampleSite(profile,env,x,z,out,false,true).shelter);
}
const sun = new Float32Array(4);
const water = new Float32Array(4);

export const groundUniforms = {
  ...roofUniforms,
  uPond: { value: 0 },
  uTerrainSun: { value: sun },
  ...receiverUniforms,
  uWaterState: { value: water }
};

export function updateGroundAir(T, dt, env, map) {
  moisture.step(dt, env);
  const state = moisture.state(map);
  groundUniforms.uPond.value = state?.pond ?? 0;
  if (!state) { water.fill(0); return; }
  // World-space horizontal light vector, height and biome canopy fraction.
  sun[0] = env.sun.dir.x ?? 0;
  sun[1] = env.sun.dir.z ?? 0;
  sun[2] = env.sun.dir.y;
  sun[3] = state.profile.canopy;
  water[0] = state.open[0];
  water[1] = state.shade[0];
  water[2] = state.open[1];
  water[3] = (1-env.wx.rain) * (.55 + .45*state.profile.humidity);
}

export const AIR_COVER_GLSL = `
${ROOF_HEIGHT_GLSL}
uniform sampler2D uRoofMask;
uniform vec4 uSiteBounds;
vec4 siteData(vec2 xz){
  vec2 uv=(xz-uSiteBounds.xy)*uSiteBounds.zw;
  if(uSiteBounds.z<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return vec4(0.,0.,-10000.,-10000.);
  return texture2D(uRoofMask,uv);
}
float siteCover(vec2 xz){return siteData(xz).r;}
float airCover(vec3 p,float ground){
  float h=roofHeight(p.xz);
  vec4 d=siteData(p.xz);
  return max(h>0.&&p.y<h?1.:0.,p.y<d.b?d.r:0.);
}
`;

export const GROUND_AIR_GLSL = `
${AIR_COVER_GLSL}
uniform float uPond;
uniform vec4 uWaterState, uTerrainSun;
float lowSun(){
  return smoothstep(-.16,.025,uTerrainSun.z)*(1.-smoothstep(.06,.45,uTerrainSun.z));
}
// Surface film, soil saturation and rain exposure.
vec3 groundWater(vec2 worldXZ){
  float cover=siteCover(worldXZ);
  if(roofHeight(worldXZ)>0.) cover=1.;
  return vec3(mix(uWaterState.x,uWaterState.y,cover),uWaterState.z,1.)*(1.-cover);
}
`;
