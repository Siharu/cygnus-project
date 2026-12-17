// All wet materials and the lens share one active-map mask. Bake on travel,
// never per frame. Sampling stays in world coordinates in both camera modes.
import { roofUniforms, ROOF_HEIGHT_GLSL } from './roof_height.js';
import { moisture } from './moisture.js';
import { sampleSite } from './site.js';

const N = 128;
const pixels = new Uint8Array(N*N*4);
const bounds = new Float32Array(4);
const sun = new Float32Array(4);
const water = new Float32Array(4);
let current;
export const groundUniforms = {
  ...roofUniforms,
  uPond: { value: 0 },
  uTerrainSun: { value: sun },
  uRoofMask: { value: null },
  uSiteBounds: { value: bounds },
  uWaterState: { value: water }
};

export function updateGroundAir(T, dt, env, map) {
  moisture.step(dt, env);
  const state = moisture.state(map);
  groundUniforms.uPond.value = state?.pond ?? 0;
  if (!state) { water.fill(0); return; }
  if (current !== state) {
    current = state;
    const { x0, z0, x1, z1 } = state.profile.map.bounds;
    bounds.set([x0,z0,1/(x1-x0),1/(z1-z0)]);
    const out = {};
    for (let j=0; j<N; j++) for (let i=0; i<N; i++) {
      const x=x0+(i+.5)*(x1-x0)/N, z=z0+(j+.5)*(z1-z0)/N;
      pixels[4*(j*N+i)] = Math.round(255*sampleSite(state.profile,env,x,z,out).shelter);
    }
    const tex = groundUniforms.uRoofMask.value ??= new T.DataTexture(pixels,N,N,T.RGBAFormat);
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
  }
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
float siteCover(vec2 xz){
  vec2 uv=(xz-uSiteBounds.xy)*uSiteBounds.zw;
  if(uSiteBounds.z<=0. || any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) return 0.;
  return texture2D(uRoofMask,uv).r;
}
// Authored zones have no ceiling data. Fade their shelter above head height.
// Modular roofs use world Y, leaving the air over a ridge exposed.
float airCover(vec3 p,float ground){
  float h=roofHeight(p.xz);
  if(h>0.) return 1.-smoothstep(h-.22,h+.08,p.y);
  return siteCover(p.xz)*(1.-smoothstep(1.6,3.2,p.y-ground));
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
