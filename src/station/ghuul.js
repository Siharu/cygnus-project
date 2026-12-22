// Distance in world metres. The field disappears with the actor, even on a map switch.
export function disrupted(field, point) {
  if (!field) return false;
  return (point.x-field.x)**2 + (point.z-field.z)**2 < 21**2;
}

// Walk a short line through the junction. Hold the last pose between crossings.
export function crossJunction(a, dt, distance, move) {
  if (distance > 38) return false;
  a.hold = Math.max(0,(a.hold || 0)-dt);
  if (a.hold) return false;
  const x=a.x, z=a.z;
  a.crossDir ??= 1;
  const target=a.homeX + a.crossDir*4;
  move(target,a.homeZ);
  if (Math.abs(a.x-target)<.08 || (dt>0 && x===a.x && z===a.z)) {
    a.crossDir *= -1;
    a.hold=2.6;
  }
  return !a.hold;
}

// Single sprite pass. Quantise the tear to the native 96 x 112 frame grid.
export function phaseMaterial(mat) {
  const tick={value:0}, amount={value:0};
  mat.customProgramCacheKey=()=> 'ghuul-phase-1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.phaseTick=tick;
    shader.uniforms.phaseAmount=amount;
    shader.fragmentShader='uniform float phaseTick, phaseAmount;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      #ifdef USE_MAP
        if (phaseAmount>0.) {
          float band=floor(vMapUv.y*28.);
          float noise=fract(sin(band*53.7+phaseTick*14.1)*438.73);
          float shift=phaseAmount*step(.68,noise)*floor((noise-.83)*38.);
          vec2 uvPhase=vMapUv+vec2(shift/96.,0.);
          vec2 split=vec2(phaseAmount*(1.+step(.82,noise)*2.)/96.,0.);
          vec4 red=texture2D(map,uvPhase-split);
          vec4 cyan=texture2D(map,uvPhase+split);
          vec4 mid=texture2D(map,uvPhase);
          diffuseColor=vec4(diffuse*mid.rgb*mid.a,max(mid.a,max(red.a,cyan.a)));
          diffuseColor.rgb+=vec3(.76,.09,.16)*red.a*(1.-mid.a)+vec3(.04,.63,.78)*cyan.a*(1.-mid.a);
          if(noise>.96) diffuseColor.a=0.;
        }
      #endif
    `);
  };
  return (time,walking,enabled)=>{
    tick.value=Math.floor(time*9);
    amount.value=enabled ? (walking ? 1 : .36) : 0;
  };
}
