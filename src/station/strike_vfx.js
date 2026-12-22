// Pixel-authored physical motion trails. Cosmetic only: no combat state or
// hitbox changes. A finite, reused atlas avoids allocations in the frame loop.
const SIZE=96, FRAMES=6;
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const noise=(x,y,seed)=>{let n=Math.imul(x+seed*41,374761393)^Math.imul(y+seed*9,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
export const STRIKE_FRAMES=FRAMES, STRIKE_SIZE=SIZE;

// A quick crowbar stroke is a narrow steel smear; a charged stroke has a
// broader, irregular wake. No full-white pixels or additive glow.
export function strikePixels(heavy, frame) {
  frame=clamp(Math.floor(frame),0,FRAMES-1);
  const out=new Uint8Array(SIZE*SIZE*4), t=frame/(FRAMES-1);
  const head=-.05+.38*smooth(t), span=(heavy?2.02:1.72)*(.72+.28*smooth(t));
  const tail=head-span, seed=heavy?29:11;
  for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
    const dx=x+.5-48,dy=y+.5-48,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
    const u=(a-tail)/span;if(u<=0||u>=1)continue;
    const n=noise(x,y,seed), roll=Math.sin(a*11+seed)*.65+Math.sin(a*23)*.35;
    const taper=Math.pow(Math.sin(Math.PI*u),.61), w=(heavy?12.0:8.9)*taper;
    const mid=39.5+3.0*u+roll;
    const off=r-mid, edge=Math.abs(off)/Math.max(.5,w*.5);
    const end=smooth(u*4.4)*smooth((1-u)*7.1);
    let alpha=0, col;
    if(edge<1.25){
      const grain=.70+.30*n;
      alpha=(1-smooth((edge-.42)/.83))*end*grain;
      // Shadowed inner root, smoky mid-body, fine cool edge at the actual
      // moving iron. The highlight breaks rather than tracing a uniform line.
      col=off>0.5*w-1.75&&edge<1.09&&n>.18?[211,213,207]:
        off>-.8?[164+Math.floor(n*24),170+Math.floor(n*20),168+Math.floor(n*20)]:
        [79+Math.floor(n*21),85+Math.floor(n*24),86+Math.floor(n*25)];
      if(edge>1.02&&n<.38)alpha*=.2;
    } else if(off<-w*.55-1.2 && off>-w*.55-4.0 && u<.81 && u>.16 && n>.53){
      // Sparse, discontinuous trailing filament. Never a second solid arc.
      alpha=.22*end*(.65+.35*n);col=[131,139,140];
    } else if(heavy&&off>w*.65&&off<w*.65+3&&u>.26&&u<.79&&n>.94){
      alpha=.16*end;col=[139,132,111];
    }
    if(!alpha)continue;
    // Final pose breaks up into faint isolated flecks rather than lingering.
    if(t>.70)alpha*=1-smooth((t-.70)/.55)*(.70+.30*n);
    const k=(y*SIZE+x)*4;out[k]=col[0];out[k+1]=col[1];out[k+2]=col[2];out[k+3]=Math.round(242*clamp(alpha));
  }
  return out;
}

export function strikePose(age,heavy,reduced=false){
  // Keep the old quick timing and just a little longer charged follow-through.
  const start=-.12,end=heavy?.19:.15;
  if(!Number.isFinite(age)||age<start||age>=end)return null;
  const u=clamp((age-start)/(end-start));
  return {frame:Math.min(FRAMES-1,Math.floor(u*FRAMES)),u,
    opacity:(reduced?.30:heavy?.92:.87)*Math.sin(Math.PI*u),
    scale:heavy?1.48:1.20};
}

export function createStrikeTextures(T){
  return [false,true].map(heavy=>Array.from({length:FRAMES},(_,frame)=>{
    const tex=new T.DataTexture(strikePixels(heavy,frame),SIZE,SIZE,T.RGBAFormat);
    tex.flipY=true;tex.colorSpace=T.SRGBColorSpace;
    tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;
    tex.needsUpdate=true;return tex;
  }));
}
