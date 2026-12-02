// ===== DRIFTER — FOLIAGE SWAY (isometric maps) =====
// Moves the tops of fol_* billboard sprites in the weather's wind. One shared pair of uniforms drives every plant;
// each takes its phase from where it stands, so neighbours never move in step. Roots stay still, and the sway is
// done in the vertex shader, so it costs no per-object work and no extra draw calls.
// The low-camera maps (field.js, cliff.js) and the meadow grass (grassland.js) have their own sway.

const time = { value: 0 }, wind = { value: 1 };
// local downdraught (helicopter): x, z, radius, strength 0..1. Shared with grassland.js; zero = off.
export const wash = { value: { x: 0, y: 0, z: 1, w: 0, isVector4: true } };
export function setWash(x, z, radius, strength) { Object.assign(wash.value, { x, y: z, z: radius, w: strength }); }

// how far the top travels, as a share of sprite height: canopies least, soft plants most
const bendOf = key => /tree|sapling/.test(key) ? .006 : /bush|shrub|banana/.test(key) ? .012 : /creeping|fallen/.test(key) ? 0 : .026;

export function addSway(mat, key) {
  const bend = bendOf(key);
  if (!bend) return;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSwayT = time; sh.uniforms.uSwayW = wind; sh.uniforms.uSwayB = { value: bend }; sh.uniforms.uWash = wash;
    sh.vertexShader = 'uniform float uSwayT,uSwayW,uSwayB;\nuniform vec4 uWash;\n' + sh.vertexShader.replace('vec2 rotatedPosition;', `{
  vec2 o = modelMatrix[3].xz;
  float gust = .6 + .4 * sin(uSwayT * .31 + o.x * .07 + o.y * .05);
  float s = sin(uSwayT * (1.1 + .5 * fract(o.x * .37)) + o.x * .9 + o.y * 1.3) + .35 * sin(uSwayT * 2.7 + o.y * 2.1);
  alignedPosition.x += s * gust * uSwayW * uSwayB * scale.y * uv.y * uv.y;
  vec2 away = o - uWash.xy;
  float push = uWash.w * (1. - smoothstep(uWash.z * .35, uWash.z, length(away)));
  float side = dot(away, vec2(.7071, -.7071)) >= 0. ? 1. : -1.;
  alignedPosition.x += side * push * (.11 + .035 * sin(uSwayT * 17. + o.x * 3.1)) * min(scale.y, 6.) * uv.y * uv.y;
 }
 vec2 rotatedPosition;`);
  };
  mat.customProgramCacheKey = () => 'sway';   // every plant shares one program
}

export function windSway(t, strength) { time.value = t; wind.value = Math.min(2.4, strength); }
