// Isolated, deterministic WebGL readback tests of the same r187 render-target
// options and legacy-lighting bootstrap used by main.js. Not a gameplay demo.
import T from '../lib/three-r187/bootstrap.js';

const report = { revision: T.REVISION, checks: {}, errors: [] };
const check = (label, value, pass) => {
  report.checks[label] = { value, pass: !!pass };
  if (!pass) report.errors.push(label);
};
const close = (a, b, tolerance = 5) => Math.abs(a - b) <= tolerance;
let ren;
try {
  ren = new T.WebGLRenderer({ antialias: false });
  ren.outputColorSpace = T.LinearSRGBColorSpace;
  ren.setSize(32, 32, false);
  const gl = ren.getContext();
  const samples = Math.min(4, ren.capabilities.maxSamples);
  const rt = new T.WebGLRenderTarget(32, 32, {
    stencilBuffer: true, samples, resolveDepthBuffer: true, resolveStencilBuffer: true
  });
  rt.depthTexture = new T.DepthTexture(32, 32, T.UnsignedInt248Type);
  rt.depthTexture.format = T.DepthStencilFormat;
  const out = new T.WebGLRenderTarget(32, 32);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 10);
  camera.position.z = 5;
  camera.updateMatrixWorld();
  report.samples = samples;
  report.webglVersion = gl.getParameter(gl.VERSION);
  const pixel = (target, x, y = 16) => {
    const p = new Uint8Array(4);
    ren.readRenderTargetPixels(target, x, y, 1, 1, p);
    return Array.from(p);
  };
  const mesh = (geometry, material, order = 0) => {
    const m = new T.Mesh(geometry, material);
    m.renderOrder = order;
    return m;
  };
  const scene = new T.Scene();
  const caster = mesh(new T.PlaneGeometry(1, 2), new T.MeshBasicMaterial({
    color: 0xff0000, stencilWrite: true, stencilRef: 1,
    stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp
  }));
  caster.position.x = -.5;
  // The actual game has test-only shadow materials with write mask zero.
  const receiver = mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({
    color: 0x00ff00, depthTest: false, depthWrite: false,
    stencilWrite: true, stencilWriteMask: 0, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc
  }), 1);
  scene.add(caster, receiver);
  const depthScene = new T.Scene();
  depthScene.add(mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { uDepth: { value: rt.depthTexture } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D uDepth;varying vec2 v;void main(){float d=texture2D(uDepth,v).r;gl_FragColor=vec4(d,d,d,1.);}'
  })));
  const renderFrame = (label, coverLeft) => {
    ren.setRenderTarget(rt);
    ren.render(scene, camera);
    const l = pixel(rt, 8), r = pixel(rt, 24);
    const covered = coverLeft ? l : r, uncovered = coverLeft ? r : l;
    check(label + ' stencil color', { l, r },
      covered[0] > 240 && covered[1] < 15 && uncovered[0] < 15 && uncovered[1] > 240);
    ren.setRenderTarget(out);
    ren.render(depthScene, camera);
    const ld = pixel(out, 8)[0], rd = pixel(out, 24)[0];
    const near = coverLeft ? ld : rd, far = coverLeft ? rd : ld;
    check(label + ' resolved depth', { ld, rd }, close(near, 255 * 4 / 9) && far > 250);
  };
  renderFrame('first', true);
  caster.position.x = .5;
  renderFrame('next (mask zero from previous frame)', false);
  const lit = new T.Scene();
  const surface = mesh(new T.PlaneGeometry(2, 2), new T.MeshLambertMaterial({ color: 0xffffff }));
  lit.add(surface);
  const readLight = (label, light, expected) => {
    lit.add(light);
    ren.setRenderTarget(out);
    ren.render(lit, camera);
    const p = pixel(out, 16);
    check(label, p, p.slice(0, 3).every(c => close(c, expected, 8)));
    lit.remove(light);
  };
  readLight('legacy ambient half-intensity', new T.AmbientLight(0xffffff, .5), 128);
  const dir = new T.DirectionalLight(0xffffff, .5);
  dir.position.set(0, 0, 3);
  readLight('legacy directional half-intensity', dir, 128);
  const point = new T.PointLight(0xffffff, 1, 4, 1);
  point.position.set(0, 0, 2);
  readLight('legacy finite point falloff at half range', point, 128);
  surface.material = new T.MeshBasicMaterial({ color: 0x808080 });
  ren.setRenderTarget(out);
  ren.render(lit, camera);
  const gray = pixel(out, 16);
  check('original numerical pixel palette', gray, gray.slice(0, 3).every(c => close(c, 128)));
  const glError = gl.getError();
  check('WebGL error', glError, glError === gl.NO_ERROR);
  ren.setRenderTarget(null);
  rt.dispose();
  out.dispose();
} catch (e) {
  report.errors.push(String(e.stack || e));
} finally {
  ren?.dispose();
  report.pass = report.errors.length === 0;
  globalThis.__renderProbe = report;
  document.getElementById('result').textContent = JSON.stringify(report, null, 2);
  console.log('r187 render probe', JSON.stringify(report));
}
