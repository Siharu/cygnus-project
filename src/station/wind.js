// ===== DRIFTER — FOLIAGE SWAY (isometric maps) =====
// Moves the tops of fol_* billboard sprites in the weather's wind. Traveling spatial gust waves
// sweep across the clearing along the live wind vector (uWindDir), with fine leaf shudder on gusts
// and slight vertical bow when wind presses canopies down. Uses abs(scale.y) horizontally so
// upside-down planar puddle reflections sway in exact lockstep with the trees above them.

const time = { value: 0 }, wind = { value: 1 }, windDir = { value: { x: .82, y: -.57, isVector2: true } };
// local downdraught (helicopter): x, z, radius, strength 0..1. Shared with grassland.js; zero = off.
export const wash = { value: { x: 0, y: 0, z: 1, w: 0, isVector4: true } };
export function setWash(x, z, radius, strength) { Object.assign(wash.value, { x, y: z, z: radius, w: strength }); }

export const WASH_GLSL = `
uniform vec4 uWash;
vec2 washBend(vec2 p, float t, float ph){
  vec2 away = p - uWash.xy; float d = length(away); vec2 dir = away / max(d, .001);
  float push = uWash.w * (1. - smoothstep(uWash.z * .5, uWash.z, d));
  float wave = .65 + .45 * sin(d * 1.1 - t * 11.);
  float shake = sin(t * 23. + ph) * .6 + sin(t * 37. + ph * 1.7) * .4;
  float lean = dot(dir, vec2(.7071, -.7071)) * wave * smoothstep(0., 2., d) + shake * .38;
  float press = .42 * wave + .14 * dot(dir, vec2(-.7071, -.7071)) + shake * .06;
  return vec2(lean, press) * push;
}
`;

// how far the top travels, as a share of sprite height: canopies least, soft plants most
const bendOf = key => /tree|sapling/.test(key) ? .0085 : /bush|shrub|banana/.test(key) ? .016 : /creeping|fallen/.test(key) ? 0 : .032;

export function addSway(mat, key) {
  const bend = bendOf(key);
  if (!bend) return;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSwayT = time; sh.uniforms.uSwayW = wind; sh.uniforms.uWindDir = windDir;
    sh.uniforms.uSwayB = { value: bend }; sh.uniforms.uWash = wash;
    sh.vertexShader = 'uniform float uSwayT,uSwayW,uSwayB;uniform vec2 uWindDir;\n' + WASH_GLSL + sh.vertexShader.replace('vec2 rotatedPosition;', `{
  vec2 o = modelMatrix[3].xz;
  float hAbs = abs(scale.y);
  // Spatial gust wave traveling downwind across the landscape
  float along = dot(o, uWindDir);
  float gustWave = .52 + .48 * sin(along * .11 - uSwayT * 1.45 + sin(o.x * .08 - o.y * .06) * 1.4);
  float steadyLean = (.28 + .42 * gustWave) * max(0., uSwayW - .35) * dot(uWindDir, vec2(.7071, -.7071));
  float osc = sin(uSwayT * (1.15 + .5 * fract(o.x * .37)) + o.x * .9 + o.y * 1.3)
            + .38 * sin(uSwayT * 2.85 + o.y * 2.1)
            + .22 * gustWave * clamp(uSwayW - .8, 0., 1.8) * sin(uSwayT * 6.4 + o.x * 3.7 + uv.x * 4.2);
  float swayX = (steadyLean + osc * (.55 + .55 * gustWave) * uSwayW) * uSwayB * hAbs * uv.y * uv.y;
  alignedPosition.x += swayX;
  // Subtle canopy depression when gusts bend the plant sideways
  alignedPosition.y -= abs(swayX) * .16 * sign(scale.y);
  vec2 w = washBend(o, uSwayT, o.x * 3.1);
  float soft = min(1., uSwayB / .032);
  alignedPosition.x += w.x * .24 * soft * min(hAbs, 6.) * uv.y * uv.y;
  alignedPosition.y -= w.y * .55 * soft * scale.y * uv.y * uv.y;
 }
 vec2 rotatedPosition;`);
  };
  mat.customProgramCacheKey = () => 'sway2';
}

export function windSway(t, strength, wdx = .82, wdz = -.57) {
  time.value = t;
  wind.value = Math.min(2.6, strength);
  windDir.value.x = wdx;
  windDir.value.y = wdz;
}
