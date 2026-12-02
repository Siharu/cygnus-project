// ===== DRIFTER — FOLIAGE SWAY (isometric maps) =====
// Moves the tops of fol_* billboard sprites in the weather's wind. One shared pair of uniforms drives every plant;
// each takes its phase from where it stands, so neighbours never move in step. Roots stay still, and the sway is
// done in the vertex shader, so it costs no per-object work and no extra draw calls.
// The low-camera maps (field.js, cliff.js) and the meadow grass (grassland.js) have their own sway.

const time = { value: 0 }, wind = { value: 1 };
// local downdraught (helicopter): x, z, radius, strength 0..1. Shared with grassland.js; zero = off.
export const wash = { value: { x: 0, y: 0, z: 1, w: 0, isVector4: true } };
export function setWash(x, z, radius, strength) { Object.assign(wash.value, { x, y: z, z: radius, w: strength }); }

// Downwash on a plant at ground point p: x = lean across the screen, y = how far it is pressed down (both shares of height).
// Air strikes the ground and runs outward, so plants lie away from the centre, in ripples that travel outward, and shudder.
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
const bendOf = key => /tree|sapling/.test(key) ? .006 : /bush|shrub|banana/.test(key) ? .012 : /creeping|fallen/.test(key) ? 0 : .026;

export function addSway(mat, key) {
  const bend = bendOf(key);
  if (!bend) return;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSwayT = time; sh.uniforms.uSwayW = wind; sh.uniforms.uSwayB = { value: bend }; sh.uniforms.uWash = wash;
    sh.vertexShader = 'uniform float uSwayT,uSwayW,uSwayB;\n' + WASH_GLSL + sh.vertexShader.replace('vec2 rotatedPosition;', `{
  vec2 o = modelMatrix[3].xz;
  float gust = .6 + .4 * sin(uSwayT * .31 + o.x * .07 + o.y * .05);
  float s = sin(uSwayT * (1.1 + .5 * fract(o.x * .37)) + o.x * .9 + o.y * 1.3) + .35 * sin(uSwayT * 2.7 + o.y * 2.1);
  alignedPosition.x += s * gust * uSwayW * uSwayB * scale.y * uv.y * uv.y;
  vec2 w = washBend(o, uSwayT, o.x * 3.1);
  float soft = min(1., uSwayB / .026);   // canopies barely give, soft plants go right over
  alignedPosition.x += w.x * .24 * soft * min(scale.y, 6.) * uv.y * uv.y;
  alignedPosition.y -= w.y * .55 * soft * scale.y * uv.y * uv.y;
 }
 vec2 rotatedPosition;`);
  };
  mat.customProgramCacheKey = () => 'sway';   // every plant shares one program
}

export function windSway(t, strength) { time.value = t; wind.value = Math.min(2.4, strength); }
