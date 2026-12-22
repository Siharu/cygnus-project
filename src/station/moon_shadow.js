// ===== dynamic directional shadow map for low-camera maps (Meadow, Rain Road) =====
// Caches the depth scene once and re-bakes when ENV.key direction moves >= ~3 deg (or immediately on sun/moon handover).
import { registerShadowCaster } from '../env/object_shadows.js';
import { ENV } from '../env/env.js';

export const MOON_GLSL = `uniform sampler2D uSM;uniform mat4 uSMat;uniform float uMoon;uniform vec3 uShDir;
#include <packing>
float moonVis(vec3 wp){vec4 q=uSMat*vec4(wp,1.);vec3 s=q.xyz/q.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float v=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)v+=step(s.z-.0025,unpackRGBAToDepth(texture2D(uSM,s.xy+vec2(float(i),float(j))/1400.)));return v/9.;}`;

const MIN_ANGLE_RAD = 0.05236; // ~3 degrees
const HANDOVER_FLIP_RAD = 0.35; // >20 deg jump = sun/moon body handover -> re-bake immediately

export function createMoonShadow(T, dirTo) {
  const rt = new T.WebGLRenderTarget(2048, 2048, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const initDir = new T.Vector3(...dirTo).normalize();
  const uniforms = {
    uSM: { value: rt.texture },
    uSMat: { value: new T.Matrix4() },
    uMoon: { value: 1 },
    uShDir: { value: initDir.clone() },
  };

  let ms = null;
  let mc = null;
  let midVec = new T.Vector3();
  let dist = 190;
  let baked = false;
  let lastBakeT = -999;
  const lastDir = new T.Vector3(0, 1, 0);
  const workDir = new T.Vector3();
  const clearCol = new T.Color();

  const release=[];
  function buildScene(casters, offset, mid, half, camDist = 190) {
    for (const remove of release) remove();
    release.length=0;
    if (ms) {
      const seen = new Set();
      ms.children.forEach(c => { if (c.material && !seen.has(c.material)) { seen.add(c.material); c.material.dispose(); } });
    }
    ms = new T.Scene();
    midVec.copy(mid);
    dist = camDist;
    mc = new T.OrthographicCamera(-half, half, half, -half, 1, camDist * 2.1);
    const matCache = new Map();
    const depthMat = map => {
      const key = map || '__solid__';
      let m = matCache.get(key);
      if (!m) {
        m = new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: { map: { value: map } },
          vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `uniform sampler2D map;varying vec2 q;\n#include <packing>\nvoid main(){${map ? 'if(texture2D(map,q).a<.42)discard;' : ''}gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`,
        });
        matCache.set(key, m);
      }
      return m;
    };
    for (const [m, map] of casters) {
      // Share the authored tree cards with nearby actors and wrapped props.
      if (map) release.push(registerShadowCaster(m,{dynamic:false}));
      const c = new T.Mesh(m.geometry, depthMat(map));
      c.position.copy(m.position).add(offset);
      c.frustumCulled = false;
      ms.add(c);
    }
    baked = false;
  }

  function renderDepth(ren, dir) {
    if (!ren || !ms || !mc) return;
    workDir.copy(dir);
    if (workDir.y < 0.18) workDir.y = 0.18;
    workDir.normalize();
    mc.position.copy(midVec).addScaledVector(workDir, dist);
    mc.lookAt(midVec);
    mc.updateMatrixWorld();
    const a = ren.getClearAlpha();
    ren.getClearColor(clearCol);
    const prev = ren.getRenderTarget();
    // A failed bake may have cleared the old packed map: do not mark it
    // current until the new depth pass completes, and always restore the scene.
    baked = false;
    try {
      ren.setClearColor(0xffffff, 1);
      ren.setRenderTarget(rt);
      ren.clear();
      ren.render(ms, mc);
    } finally {
      ren.setRenderTarget(prev);
      ren.setClearColor(clearCol, a);
    }
    uniforms.uSMat.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse);
    uniforms.uShDir.value.copy(workDir);
    lastDir.copy(workDir);
    baked = true;
  }

  return {
    uniforms,
    setCasters(casters, offset, mid, half, camDist = 190) {
      buildScene(casters, offset, mid, half, camDist);
    },
    bake(ren, casters, offset, mid, half, camDist = 190) {
      if (!ms) buildScene(casters, offset, mid, half, camDist);
      renderDepth(ren, initDir);
    },
    update(ren, dir, t = 0, { minAngle = MIN_ANGLE_RAD, minInterval = 0.25 } = {}) {
      if (!ren || !ms) return false;
      const src = (!dir || (ENV.events && ENV.events.length > 0)) && ENV.key && ENV.key.dir ? ENV.key.dir : dir;
      if (!src) return false;
      workDir.set(src.x, src.y, src.z);
      if (workDir.y < 0.18) workDir.y = 0.18;
      workDir.normalize();
      if (!baked) {
        renderDepth(ren, workDir);
        lastBakeT = t;
        return true;
      }
      const dot = Math.max(-1, Math.min(1, workDir.dot(lastDir)));
      const ang = Math.acos(dot);
      if (ang >= HANDOVER_FLIP_RAD || (ang >= minAngle && (t - lastBakeT >= minInterval || t < lastBakeT))) {
        renderDepth(ren, workDir);
        lastBakeT = t;
        return true;
      }
      return false;
    },
  };
}
