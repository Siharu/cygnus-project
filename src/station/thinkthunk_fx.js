// ThinkThunk isolates the actual player sprite in the live world.
// The effect is a momentary optical distortion, never a persistent map grade.
export const THINKTHUNK_FX_DECL = `
uniform vec4 uThinkFocus; // centre UV, elliptical radii UV
uniform float uThinkAmount,uThinkMotion;
`;
export const THINKTHUNK_FX_UV = `
float ttDistance=length((u-uThinkFocus.xy)/max(uThinkFocus.zw,vec2(.001)));
float ttMask=smoothstep(.82,1.48,ttDistance)*uThinkAmount;
if(ttMask>.001 && uThinkMotion>.5){
  float ttRow=floor(u.y*72.);
  float ttBeat=floor(time*3.);
  float ttBreak=step(.80,h1(vec2(ttRow,ttBeat+7.)));
  float ttShift=(h1(vec2(ttRow+3.,ttBeat+13.))-.5)*2.;
  uv.x+=ttMask*ttBreak*ttShift*min(px.x*16.,.025);
  uv=clamp(uv,px*.5,vec2(1.)-px*.5);
}
`;
export const THINKTHUNK_FX_COLOR = `
if(ttMask>.001){
  float ttLuma=dot(c,vec3(.299,.587,.114));
  c=mix(c,vec3(ttLuma)*vec3(.84,.95,1.02),ttMask*.64);
  c*=1.-ttMask*.41;
  // Static, low-contrast interruption bands also work in reduced motion.
  float ttRowLine=step(.92,fract(u.y*72.));
  c*=1.-ttMask*ttRowLine*.07;
  if(uThinkMotion>.5){
    float ttBand=step(.85,h1(vec2(floor(u.y*72.),floor(time*3.)+7.)));
    float ttGhost=ttMask*ttBand*.16;
    vec2 ttOffset=vec2(min(px.x*7.,.012),0.);
    c.r=mix(c.r,texture2D(t,clamp(uv+ttOffset,px*.5,vec2(1.)-px*.5)).r*.76,ttGhost);
    c.b=mix(c.b,texture2D(t,clamp(uv-ttOffset,px*.5,vec2(1.)-px*.5)).b*.76,ttGhost);
  }
}
`;

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function thinkFocusRect(points,width,height){
  width=Math.max(1,width);height=Math.max(1,height);
  const fallback={x:width*.5,y:height*.5,rx:Math.min(70,width*.22),ry:Math.min(95,height*.23)};
  if(!points.length||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return fallback;
  const x0=Math.min(...points.map(p=>p.x)),x1=Math.max(...points.map(p=>p.x));
  const y0=Math.min(...points.map(p=>p.y)),y1=Math.max(...points.map(p=>p.y));
  const x=(x0+x1)/2,y=(y0+y1)/2;
  if(x<0||x>width||y<0||y>height)return fallback;
  // Whole sprite (including its pixel outline), not just a point at its feet.
  return {x,y,rx:clamp((x1-x0)*.72+20,Math.min(42,width*.16),Math.max(42,width*.33)),
    ry:clamp((y1-y0)*.77+20,Math.min(55,height*.17),Math.max(55,height*.36))};
}
export function createThinkThunkFx(T){
  const uniforms={uThinkFocus:{value:new T.Vector4(.5,.5,.12,.19)},uThinkAmount:{value:0},uThinkMotion:{value:0}};
  const work=new T.Vector3(),desired=new T.Vector3(),from=new T.Vector3(),corners=[];
  let previous='',frameWeight=0,frameTarget={x:.5,y:.42},layoutKey='';
  function reframe({active=false,calm=false,dt=0,cam,sprite,width,height,root}){
    if(!active){frameWeight=0;layoutKey='';return;}
    if(!cam||!sprite||!width||!height)return;
    const stage=root?.querySelector('.tt-stage'),anchor=root?.querySelector('.tt-anchor-space');
    const key=[width,height,stage?.className].join('/');
    if(key!==layoutKey&&(!stage||stage.scrollTop<5)){
      const r=anchor?.getBoundingClientRect();
      const fallback=width<height?.37:.47;
      frameTarget={x:.5,y:r&&r.height>24?clamp((r.top+r.height*.5)/height,width<height?.23:.28,width<height?.44:.56):fallback};
      layoutKey=key;
    }
    frameWeight=calm?1:Math.min(1,frameWeight+Math.max(0,dt)*5);
    cam.updateMatrixWorld();sprite.updateWorldMatrix(true,false);
    work.setFromMatrixPosition(sprite.matrixWorld).project(cam);
    if(!Number.isFinite(work.z)||work.z>1)return;
    from.copy(work).unproject(cam);
    desired.set(frameTarget.x*2-1,1-frameTarget.y*2,work.z).unproject(cam);
    // Translate the live lens in its plane at the actor's depth; no teleport,
    // zoom or permanent follow-target mutation. The ordinary aim restores it
    // cleanly on the next frame when ThinkThunk closes.
    cam.position.addScaledVector(from.sub(desired),frameWeight);
    cam.updateMatrixWorld();
  }
  function update({active=false,calm=false,dt=0,cam,sprite,planeWidth,planeHeight,width,height,root}){
    if(!active){
      uniforms.uThinkAmount.value=0;uniforms.uThinkMotion.value=0;
      if(previous&&root){for(const key of ['--tt-anchor-x','--tt-anchor-y','--tt-focus-rx','--tt-focus-ry'])root.style.removeProperty(key);}
      previous='';return;
    }
    const target=calm?1:Math.min(1,uniforms.uThinkAmount.value+Math.max(0,dt)*5.5);
    uniforms.uThinkAmount.value=target;uniforms.uThinkMotion.value=calm?0:1;
    corners.length=0;
    if(cam&&sprite&&Number.isFinite(planeWidth)&&Number.isFinite(planeHeight)){
      cam.updateMatrixWorld();sprite.updateWorldMatrix(true,false);
      for(const x of [-planeWidth/2,planeWidth/2])for(const y of [-planeHeight/2,planeHeight/2]){
        work.set(x,y,0).applyMatrix4(sprite.matrixWorld).project(cam);
        corners.push({x:(work.x*.5+.5)*width,y:(1-(work.y*.5+.5))*height});
      }
    }
    const f=thinkFocusRect(corners,width,height);
    uniforms.uThinkFocus.value.set(f.x/width,1-f.y/height,f.rx/width,f.ry/height);
    if(root){
      const key=[(100*f.x/width).toFixed(2),(100*f.y/height).toFixed(2),Math.round(f.rx),Math.round(f.ry)];
      const value=key.join('/');
      if(value!==previous){
        root.style.setProperty('--tt-anchor-x',key[0]+'%');root.style.setProperty('--tt-anchor-y',key[1]+'%');
        root.style.setProperty('--tt-focus-rx',key[2]+'px');root.style.setProperty('--tt-focus-ry',key[3]+'px');
        previous=value;
      }
    }
    return f;
  }
  return {uniforms,update,reframe};
}
