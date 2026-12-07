// ===== moonlight shadow map for the low-camera maps =====
// Drawn once from the moon's side (the scenery stands still). casters: [mesh, alpha texture or null]
export const MOON_GLSL = `uniform sampler2D uSM;uniform mat4 uSMat;uniform float uMoon;
#include <packing>
float moonVis(vec3 wp){vec4 q=uSMat*vec4(wp,1.);vec3 s=q.xyz/q.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float v=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)v+=step(s.z-.0025,unpackRGBAToDepth(texture2D(uSM,s.xy+vec2(float(i),float(j))/1400.)));return v/9.;}`;
export function createMoonShadow(T, dirTo) {
  const rt = new T.WebGLRenderTarget(2048, 2048, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const uniforms = { uSM: { value: rt.texture }, uSMat: { value: new T.Matrix4() }, uMoon: { value: 1 } };
  return {
    uniforms,
    bake(ren, casters, offset, mid, half) {
      const ms = new T.Scene(), dir = new T.Vector3(...dirTo).normalize();
      const mc = new T.OrthographicCamera(-half, half, half, -half, 1, 400); mc.position.copy(mid).addScaledVector(dir, 190); mc.lookAt(mid); mc.updateMatrixWorld();
      for (const [m, map] of casters) {
        const c = new T.Mesh(m.geometry, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { map: { value: map } },
          vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `uniform sampler2D map;varying vec2 q;\n#include <packing>\nvoid main(){${map ? 'if(texture2D(map,q).a<.42)discard;' : ''}gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}` }));
        c.position.copy(m.position).add(offset); c.frustumCulled = false; ms.add(c);
      }
      const col = ren.getClearColor(new T.Color()), a = ren.getClearAlpha(), prev = ren.getRenderTarget();
      ren.setClearColor(0xffffff, 1); ren.setRenderTarget(rt); ren.clear(); ren.render(ms, mc); ren.setRenderTarget(prev); ren.setClearColor(col, a);
      uniforms.uSMat.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse);
      ms.children.forEach(c => c.material.dispose());
    },
  };
}
