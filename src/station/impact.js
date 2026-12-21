// World motion stops at contact. The lens continues on real time.
export function impactClock() {
  let age=1, strength=0, stop=0, duration=0, hurt=false;
  return {
    start(power, seconds, incoming=false) {
      if (power < strength && age < .07 && !incoming) return false;
      strength=power; age=0; hurt=incoming;
      duration=incoming ? .31 : .23;
      stop=Math.max(stop,seconds);
      return true;
    },
    advance(dt) {
      age+=dt;
      const held=Math.min(dt,stop);
      stop-=held;
      return dt-held;
    },
    clear(){ age=1; stop=0; strength=0; },
    sample(cfg,calm) {
      const phase=duration ? Math.min(1,age/duration) : 1;
      const gain=calm ? 0 : strength*(1-phase)**2;
      return {phase, shake:cfg.fxSway ? gain : 0, split:cfg.fxGlitch ? gain : 0,
        bruise:hurt && cfg.fxFlash ? gain : 0};
    }
  };
}

// Use the existing scene colour pass. The ring travels in screen-height
// units, so a widescreen display doesn't stretch a round shock front.
export const IMPACT_GLSL = `
vec2 splitOffset=vec2(0.);
if(uImpact.y+uImpact.z>0.){
  vec2 ratio=vec2(px.y/px.x,1.);
  vec2 delta=(uv-uImpactOrigin)*ratio;
  float dist=length(delta);
  vec2 axis=delta/max(dist,.001);
  float wave=1.-smoothstep(.0,.105,abs(dist-.038-uImpact.x*.36));
  float local=1.-smoothstep(.05,.38,dist);
  vec2 kick=vec2(sin(uImpact.x*34.+.9),cos(uImpact.x*49.));
  uv+=uImpact.y*(axis*wave*.010+kick*.0045)/ratio;
  splitOffset=axis*(local*.002+wave*.004)*uImpact.z/ratio;
}
`;

export function createImpact(T) {
  const clock=impactClock(), point=new T.Vector3();
  const uniforms={uImpact:{value:new T.Vector4(1,0,0,0)},uImpactOrigin:{value:new T.Vector2(.5,.5)}};
  return {
    uniforms, advance:clock.advance, clear:clock.clear,
    strike(cam,x,y,z,power,stop,incoming=false) {
      cam.updateMatrixWorld();
      point.set(x,y,z).project(cam);
      if(Math.abs(point.x)>1.08 || Math.abs(point.y)>1.08 || Math.abs(point.z)>1)return;
      if(!clock.start(power,stop,incoming))return;
      uniforms.uImpactOrigin.value.set(.5+.5*point.x,.5+.5*point.y);
    },
    sync(cfg,calm) {
      const s=clock.sample(cfg,calm);
      uniforms.uImpact.value.set(s.phase,s.shake,s.split,s.bruise);
    }
  };
}
