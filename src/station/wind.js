// ===== DRIFTER — FOLIAGE SWAY & SHARED GUST FRONT =====
// Moves the tops of fol_* billboard sprites and grass/perspective foliage in the shared ENV.wind.
// Traveling spatial gust-front waves sweep downwind along uWindDir so gusts visibly bend upwind
// trees before hitting the player, with fine leaf shudder and canopy bow on strong storm gusts.
// Uses abs(scale.y) horizontally and sign(scale.y) vertically so upside-down planar puddle
// reflections stay in exact lockstep with the trees above them.

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

const time = { value: 0 };
const wind = { value: 1 };
const windDir = { value: { x: 0.82, y: -0.57, isVector2: true } };
// Anchor the rotating wind field near each map. At world offsets of 5000+
// even a slight change in heading would otherwise sweep the gust backwards.
const gustOrigin = { value: { x: 0, y: 0, isVector2: true } };
const gustPhase = { value: 0 };
const gustEnv = { value: 0.25 };
const stormLevel = { value: 0 };

// Shared live wind uniforms (read by wind.js, grassland.js, field.js, embankment.js)
const walker = { value: { x:1e5, y:1e5, z:1e5, w:1e5, isVector4:true } };
export const windUniforms = {
  uWalker: walker,
  uSwayT: time,
  uSwayW: wind,
  uWindDir: windDir,
  uGustPhase: gustPhase,
  uGustOrigin: gustOrigin,
  uGustEnv: gustEnv,
  uStorm: stormLevel,
};

// local downdraught (helicopter): x, z, radius, strength 0..1. Shared with grassland.js; zero = off.
export const wash = { value: { x: 0, y: 0, z: 1, w: 0, isVector4: true } };
export function setWash(x, z, radius, strength) { Object.assign(wash.value, { x, y: z, z: radius, w: strength }); }

// Traveling gust-front wave (exact GLSL mirror of sampleGustWave in src/env/storm.js).
// Propagates strictly downwind along wDir as gPhase increases: upwind trees lean before downwind ones.
export const GUST_GLSL = `
uniform float uGustPhase, uGustEnv, uStorm;
uniform vec2 uGustOrigin;
float gustWaveAt(vec2 wp, vec2 wDir, float gPhase, float gEnv) {
  wp -= uGustOrigin;
  float along = dot(wp, wDir);
  float crossD = -wp.x * wDir.y + wp.y * wDir.x;
  float bend = sin(crossD * 0.05 + gPhase * 0.12) * 0.65;
  float p1 = gPhase - along * 0.085 + bend;
  float r1 = 0.5 + 0.5 * sin(p1 - 0.35 * sin(p1));
  float f1 = r1 * r1;
  float p2 = gPhase * 1.73 - along * 0.17 + crossD * 0.04 + 1.4;
  float r2 = 0.5 + 0.5 * sin(p2);
  float f2 = r2 * r2;
  return clamp(f1 * 0.72 + f2 * 0.28, 0.0, 1.0) * (0.45 + 0.55 * gEnv);
}
`;

// Perspective maps batch trees, shrubs and tufts into upright cards. Anchor
// their roots and sample the same moving front as the sprite and rain shaders.
// The crest flattens the smaller plants and bows the canopy of larger ones.
export const CARD_WIND_GLSL = GUST_GLSL + `
uniform vec4 uWalker;
uniform float uSwayW, uSwayT, sway;
uniform vec2 uWindDir;
vec4 windCard() {
  vec4 p = modelMatrix * vec4(position, 1.);
  if (sway <= 0. || uv.y <= 0. || uSwayW <= 0.) return p;
  float gw = gustWaveAt(p.xz, uWindDir, uGustPhase, uGustEnv);
  float lean = (.32 + .95 * gw) * uWindDir.x * (1. + uStorm * 1.4) * smoothstep(.3, 1.5, uSwayW);
  float wave = sin(uSwayT * 1.15 + position.x * .6 + position.z)
             + .55 * sin(uSwayT * .43 - position.x * .08 - position.z * .05)
             + .45 * gw * uStorm * sin(uSwayT * 6.8 + position.x * 2.1);
  float force = (lean + wave * (.55 + .65 * gw) * (1. + uStorm * .55)) * uSwayW;
  float maxBend = mix(3.5, 10., smoothstep(.04, .18, sway));
  float dx = clamp(force, -maxBend, maxBend) * sway * uv.y * uv.y;
  // Only low-sway ground cover yields to footsteps. Tall trees stay rooted.
  if(sway<=.115){
    vec2 tail=uWalker.zw-uWalker.xy;
    float k=clamp(dot(p.xz-uWalker.xy,tail)/max(.001,dot(tail,tail)),0.,1.);
    vec2 offset=p.xz-uWalker.xy-k*tail;
    float press=(1.-smoothstep(.12,1.15,length(offset)))*(1.-.55*k)*uv.y*uv.y;
    p.xz+=clamp(offset*2.,-1.,1.)*press*.23;
    p.y-=press*.27;
  }
  p.x += dx;
  p.y -= abs(dx) * (.16 + .12 * uStorm);
  return p;
}
`;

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
const bendOf = key => /tree|sapling/.test(key) ? .0115 : /bush|shrub|banana/.test(key) ? .020 : /creeping|fallen/.test(key) ? 0 : .036;

// Short world-space trail for soft plants. Snap on travel and disable in rooms.

let walkedMap;
export function updateWalker(dt, player, map) {
  const v=walker.value;
  if (!player) {
    walkedMap=undefined;
    v.x=v.y=v.z=v.w=1e5;
    return v;
  }
  const snap=walkedMap!==map || (player.x-v.x)**2+(player.z-v.y)**2>16;
  const k=snap ? 1 : 1-Math.exp(-dt*4);
  v.x=player.x; v.y=player.z;
  v.z+=(v.x-v.z)*k; v.w+=(v.y-v.w)*k;
  walkedMap=map;
  return v;
}

export function addSway(mat, key) {
  const bend = bendOf(key);
  if (!bend) return;
  const softPlant = /grass|fern|flower_patch|broadleaf/.test(key);
  const sheds = /tree|banyan|sapling|bush|shrub|broadleaf|banana/.test(key);
  if (sheds) mat.userData.leafLoss = { value: 0 };
  mat.onBeforeCompile = sh => {
    if (sheds) {
      // Stable clusters in texture space, limited to the crown. Leave trunks intact.
      sh.uniforms.uLeafLoss = mat.userData.leafLoss;
      sh.fragmentShader = 'uniform float uLeafLoss;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', `
        #include <alphatest_fragment>
        if (uLeafLoss > 0. && vMapUv.y > .48) {
          vec2 cell = floor(vMapUv * 52.);
          float patchId = fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
          if (patchId < uLeafLoss * .17 * smoothstep(.48,.8,vMapUv.y)) discard;
        }`);
    }
    sh.uniforms.uWalker = walker;
    sh.uniforms.uSwayT = time;
    sh.uniforms.uSwayW = wind;
    sh.uniforms.uWindDir = windDir;
    sh.uniforms.uGustPhase = gustPhase;
    sh.uniforms.uGustOrigin = gustOrigin;
    sh.uniforms.uGustEnv = gustEnv;
    sh.uniforms.uStorm = stormLevel;
    sh.uniforms.uSwayB = { value: bend };
    sh.uniforms.uWash = wash;
    sh.vertexShader = 'uniform vec4 uWalker;uniform float uSwayT,uSwayW,uSwayB;uniform vec2 uWindDir;\n' + GUST_GLSL + WASH_GLSL + sh.vertexShader.replace('vec2 rotatedPosition;', `{
  vec2 o = modelMatrix[3].xz;
  float hAbs = abs(scale.y);
  // Spatial gust-front wave traveling downwind across the landscape
  float gw = gustWaveAt(o, uWindDir, uGustPhase, uGustEnv);
  float stormMul = 1.0 + uStorm * 1.55;
  float dirScreen = dot(uWindDir, vec2(.7071, -.7071));
  float steadyLean = (.30 + .95 * gw) * max(0., uSwayW - .25) * dirScreen * stormMul;
  float osc = sin(uSwayT * (1.15 + .5 * fract(o.x * .37)) + o.x * .9 + o.y * 1.3)
            + .42 * sin(uSwayT * 2.95 + o.y * 2.1)
            + .45 * gw * clamp(uSwayW - .55, 0., 3.2) * sin(uSwayT * 7.8 + o.x * 3.7 + uv.x * 4.5);
  float swayX = (steadyLean + osc * (.48 + .72 * gw) * min(uSwayW, 4.5) * (1.0 + uStorm * 0.55)) * uSwayB * hAbs * uv.y * uv.y;
  ${softPlant ? `
  vec2 trail=uWalker.zw-uWalker.xy;
  float along=clamp(dot(o-uWalker.xy,trail)/max(.001,dot(trail,trail)),0.,1.);
  vec2 away=o-(uWalker.xy+trail*along);
  float press=(1.-smoothstep(.18,1.05,length(away)))*(1.-.55*along)*uv.y*uv.y;
  alignedPosition.x+=clamp(dot(away,vec2(.707,-.707))*2.,-1.,1.)*press*.19*hAbs;
  alignedPosition.y-=press*.29*scale.y;` : ''}
  alignedPosition.x += swayX;
  // Canopy bows downward as strong gusts press it sideways (exact lockstep in puddle reflections)
  alignedPosition.y -= abs(swayX) * (.18 + .14 * uStorm) * sign(scale.y);
  vec2 w = washBend(o, uSwayT, o.x * 3.1);
  float soft = min(1., uSwayB / .036);
  alignedPosition.x += w.x * .24 * soft * min(hAbs, 6.) * uv.y * uv.y;
  alignedPosition.y -= w.y * .55 * soft * scale.y * uv.y * uv.y;
 }
 vec2 rotatedPosition;`);
  };
  mat.customProgramCacheKey = () => 'sway5-' + Number(sheds) + Number(softPlant);
}

export function windSway(t, strength, wdx = 0.82, wdz = -0.57, gust = 0.25, gPhase = null, storm = 0, originX = 0, originZ = 0) {
  gustOrigin.value.x = originX;
  gustOrigin.value.y = originZ;
  time.value = t;
  const s = Math.min(4.8, Math.max(0, strength || 0));
  wind.value = s;
  const len = Math.hypot(wdx, wdz);
  if (len > 1e-6) {
    windDir.value.x = wdx / len;
    windDir.value.y = wdz / len;
  }
  gustEnv.value = clamp01(gust);
  gustPhase.value = Number.isFinite(gPhase) ? gPhase : t * (0.85 + 0.45 * Math.min(4.5, s));
  stormLevel.value = clamp01(storm);
}
