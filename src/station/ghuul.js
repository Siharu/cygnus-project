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

// A restrained, continuous mirage on the creature's own painted surface.
// The silhouette bends like damp air over a cold body, instead of being
// torn into TV scanlines. The creature and its emissive paint use the same
// displaced UV; foot contact stays pinned. No extra mesh/pass or RGB ghosts.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const f=clamp((v-a)/(b-a),0,1);return f*f*(3-2*f);};
export function phaseTarget(time,walking,enabled){
  if(!enabled)return 0;
  return walking?.82+.11*Math.sin(time*.91):.26+.07*Math.sin(time*.67);
}
export function phaseOffset(x,y,time,amount){
  if(!(amount>0)||y<=.08)return [0,0];
  const anchor=smooth(.08,.38,y);
  const envelope=anchor*(.72+.28*Math.sin(Math.PI*clamp(y,0,1)));
  const wx=.66*Math.sin(y*8.4+x*3.2-time*2.05)+.34*Math.sin(y*15.9-x*4.1+time*1.13);
  const wy=.73*Math.sin(x*9.2+y*5.7+time*1.42)+.27*Math.sin(y*12.4-x*6.7-time*.82);
  return [amount*envelope*3.35*wx/96,amount*envelope*1.35*wy/112];
}
export function phaseShade(x,y,time,amount){
  if(!(amount>0))return 1;
  const anchor=smooth(.08,.38,y);
  // Broad, neutral light compression; never a bright outline or fake color.
  const ripple=.5+.5*Math.sin(x*5.6+y*11.1-time*1.81);
  return 1.-amount*anchor*(.035+.085*ripple);
}

const PHASE_GLSL=`
uniform float phaseTick, phaseAmount;
vec2 ghuulPhaseUv(vec2 uv) {
  float anchor=smoothstep(.08,.38,uv.y);
  float envelope=anchor*(.72+.28*sin(3.14159265*clamp(uv.y,0.,1.)));
  float wx=.66*sin(uv.y*8.4+uv.x*3.2-phaseTick*2.05)+.34*sin(uv.y*15.9-uv.x*4.1+phaseTick*1.13);
  float wy=.73*sin(uv.x*9.2+uv.y*5.7+phaseTick*1.42)+.27*sin(uv.y*12.4-uv.x*6.7-phaseTick*.82);
  vec2 delta=phaseAmount*envelope*vec2(3.35*wx/96.,1.35*wy/112.);
  return clamp(uv+delta,vec2(.5/96.,.5/112.),vec2(1.-.5/96.,1.-.5/112.));
}
float ghuulPhaseShade(vec2 uv) {
  float anchor=smoothstep(.08,.38,uv.y);
  float ripple=.5+.5*sin(uv.x*5.6+uv.y*11.1-phaseTick*1.81);
  return 1.-phaseAmount*anchor*(.035+.085*ripple);
}
`;
export function phaseMaterial(mat) {
  const tick={value:0},amount={value:0};
  let previous=null;
  mat.customProgramCacheKey=()=> 'ghuul-mirage-2';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.phaseTick=tick;
    shader.uniforms.phaseAmount=amount;
    shader.fragmentShader=PHASE_GLSL+shader.fragmentShader
      .replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec2 uvPhase=vMapUv;
        if(phaseAmount>0.) uvPhase=ghuulPhaseUv(uvPhase);
        vec4 sampledDiffuseColor=texture2D(map,uvPhase);
        #ifdef DECODE_VIDEO_TEXTURE
          sampledDiffuseColor=sRGBTransferEOTF(sampledDiffuseColor);
        #endif
        if(phaseAmount>0.) sampledDiffuseColor.rgb*=ghuulPhaseShade(vMapUv);
        diffuseColor*=sampledDiffuseColor;
      #endif
    `)
      .replace('#include <emissivemap_fragment>', `
      #ifdef USE_EMISSIVEMAP
        vec2 emissionPhase=vEmissiveMapUv;
        if(phaseAmount>0.) emissionPhase=ghuulPhaseUv(emissionPhase);
        vec4 emissiveColor=texture2D(emissiveMap,emissionPhase);
        #ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
          emissiveColor=sRGBTransferEOTF(emissiveColor);
        #endif
        if(phaseAmount>0.) emissiveColor.rgb*=ghuulPhaseShade(vEmissiveMapUv);
        totalEmissiveRadiance*=emissiveColor.rgb;
      #endif
    `);
  };
  return (time,walking,enabled)=>{
    const t=Number.isFinite(time)?time:0;
    tick.value=t;
    const target=phaseTarget(t,walking,enabled);
    if(!enabled){amount.value=0;previous=t;return;}
    // Ease the walk/idle envelope, but disable instantly for reduced FX.
    if(previous===null||t<previous){amount.value=target;previous=t;return;}
    const dt=clamp(t-previous,0,.15);
    amount.value+=(target-amount.value)*(1-Math.exp(-dt*6.8));
    previous=t;
  };
}

// Local atmospheric refraction in the existing scene-colour pass. The ellipse
// follows the *visible, walking* blackout actor, rather than the global screen
// or the player's strike. The creature already shimmers in its own material;
// protect it and nearer scenery using the available receiver depth.
export function ghuulDepthTransmission(sceneDepth,actorDepth){
  return smooth(.000025,.00015,sceneDepth-actorDepth);
}
export function ghuulAirOffset(x,y,field,air,sceneDepth=1,targetDepth=1){
  if(!(air[1]>0&&air[2]>0&&field[2]>0&&field[3]>0))return [0,0];
  const qx=(x-field[0])/field[2],qy=(y-field[1])/field[3],r=Math.hypot(qx,qy);
  if(r<=.28||r>=1)return [0,0];
  const band=smooth(.28,.56,r)*(1-smooth(.72,1,r))*smooth(-1,-.45,qy);
  const t=air[0],wx=.72*Math.sin(qy*7.1+qx*3.4-t*1.55)+.28*Math.sin(qy*11.7-qx*6.2+t*.68);
  const wy=.65*Math.sin(qx*6.4+qy*4.2+t*1.09)+.35*Math.sin(qx*10.4-qy*5.7-t*.81);
  const visibility=Math.min(ghuulDepthTransmission(sceneDepth,air[3]),ghuulDepthTransmission(targetDepth,air[3]));
  if(!visibility)return [0,0];
  return [air[1]*band*wx*visibility,air[2]*band*wy*visibility];
}

export const GHUUL_REFRACTION_GLSL=`
if(uGhuulAir.y>0.&&uHasDepth){
  vec2 ghuulQ=(u-uGhuulField.xy)/max(uGhuulField.zw,vec2(.000001));
  float ghuulR=length(ghuulQ);
  if(ghuulR>.28&&ghuulR<1.){
    float ghuulBand=smoothstep(.28,.56,ghuulR)*(1.-smoothstep(.72,1.,ghuulR))*smoothstep(-1.,-.45,ghuulQ.y);
    float ghuulWx=.72*sin(ghuulQ.y*7.1+ghuulQ.x*3.4-uGhuulAir.x*1.55)+.28*sin(ghuulQ.y*11.7-ghuulQ.x*6.2+uGhuulAir.x*.68);
    float ghuulWy=.65*sin(ghuulQ.x*6.4+ghuulQ.y*4.2+uGhuulAir.x*1.09)+.35*sin(ghuulQ.x*10.4-ghuulQ.y*5.7-uGhuulAir.x*.81);
    vec2 ghuulDelta=uGhuulAir.yz*ghuulBand*vec2(ghuulWx,ghuulWy);
    float ghuulSceneDepth=texture2D(uReceiverDepth,u).r;
    float ghuulTargetDepth=texture2D(uReceiverDepth,clamp(uv+ghuulDelta,px*.5,1.-px*.5)).r;
    float ghuulDepthGate=min(smoothstep(.000025,.00015,ghuulSceneDepth-uGhuulAir.w),smoothstep(.000025,.00015,ghuulTargetDepth-uGhuulAir.w));
    ghuulDelta*=ghuulDepthGate;
    if(dot(ghuulDelta,ghuulDelta)>0.)uv=clamp(uv+ghuulDelta,px*.5,1.-px*.5);
  }
}
`;

export function createGhuulRefraction(T){
  const field=new T.Vector4(.5,.5,0,0),air=new T.Vector4(0,0,0,1);
  const center=new T.Vector3(),side=new T.Vector3(),top=new T.Vector3();
  const right=new T.Vector3(),up=new T.Vector3();
  const clear=()=>{air.y=air.z=0;};
  return {
    uniforms:{uGhuulField:{value:field},uGhuulAir:{value:air}},
    clear,
    update(cam,px,{actor,time=0,enabled=true}={}){
      clear();
      // ENEMIES.blackout is assigned only during crossJunction's walk.
      // Refuse any absent/departed/hidden/non-Ghuul actor as a second guard.
      if(!enabled||!cam||!px||!(px.x>0&&px.y>0)||!actor?.mesh?.visible||actor.departed||actor.kind!=='ghuul_specimen_b')return false;
      const pos=actor.mesh.position;
      if(!pos||!Number.isFinite(actor.w)||!Number.isFinite(actor.h)||actor.w<=0||actor.h<=0)return false;
      cam.updateMatrixWorld();
      center.copy(pos).project(cam);
      if(![center.x,center.y,center.z].every(Number.isFinite)||Math.abs(center.z)>=1)return false;
      right.set(1,0,0).applyQuaternion(cam.quaternion).multiplyScalar(actor.w*.66);
      up.set(0,1,0).applyQuaternion(cam.quaternion).multiplyScalar(actor.h*.61);
      side.copy(pos).add(right).project(cam);
      top.copy(pos).add(up).project(cam);
      const rawX=Math.abs(side.x-center.x)*.5,rawY=Math.abs(top.y-center.y)*.5;
      if(!Number.isFinite(rawX)||!Number.isFinite(rawY)||rawX<px.x*2||rawY<px.y*2)return false;
      const rx=Math.min(rawX,.15),ry=Math.min(rawY,.21),u=.5+.5*center.x,v=.5+.5*center.y;
      if(u+rx<=0||u-rx>=1||v+ry<=0||v-ry>=1)return false;
      // Pixel-scaled cap: background bends by at most 1.65 render pixels,
      // less for a distant/small apparition. Vertical displacement is gentler.
      const amplitude=Math.min(1.65,rx/px.x*.045,ry/px.y*.035);
      if(!(amplitude>0))return false;
      field.set(u,v,rx,ry);
      air.set(Number.isFinite(time)?time:0,amplitude*px.x,amplitude*.58*px.y,.5+.5*center.z);
      return true;
    }
  };
}
