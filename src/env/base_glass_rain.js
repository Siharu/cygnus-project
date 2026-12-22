// Native Map7 four-pane windows. Rain runs by gravity on the glass instead
// of repeating a high frequency sparkling image. No random calls per frame;
// each lane has a seeded release time, travel distance and quiet interval.
export const GLASS_RIVULET_COUNT = 8;
const clamp01 = x => Math.max(0,Math.min(1,x));
const frac = x => x-Math.floor(x);
const hash = x => frac(Math.sin(x*127.1+311.7)*43758.5453);
const smooth = (a,b,x) => {const f=clamp01((x-a)/(b-a));return f*f*(3-2*f);};

// Each vec4 is (x, world-up pane y, trailing length, coverage).
// Two lanes per pane; no motion ever travels through a mullion.
export function baseGlassRunoff(seconds,rain,seed,out=new Float32Array(GLASS_RIVULET_COUNT*4)){
  const t=Number.isFinite(seconds)?seconds:0, r=clamp01(Number.isFinite(rain)?rain:0);
  for(let i=0;i<GLASS_RIVULET_COUNT;i++){
    const pane=i>>1,lane=i&1,px=(pane&1)*.5,py=(pane>>1)*.5, key=seed*43.71+i*13.89;
    const period=4.8+hash(key+1.8)*3.9, clock=t+period*hash(key+2.4);
    const cycle=Math.floor(clock/period), f=frac(clock/period);
    const active=0.63+hash(key+3.7)*.18;
    const travel=clamp01(f/active);
    // Surface tension slows the start, then the drop accelerates.
    const slide=.55*travel+.45*travel*travel;
    const jitter=(hash(key+cycle*7.17+4.2)-.5)*.105;
    const x=px+.5*(.28+lane*.43+jitter);
    const y=py+.5*(1.08-1.25*slide);
    const span=.5*(.32+.22*hash(key+5.1));
    // A light shower only feeds a subset of lanes. The gate is stable for
    // a whole drop, and edges gently fade before a new cycle gets released.
    const threshold=.06+.74*hash(key+cycle*5.21+6.3);
    const feed=smooth(threshold-.08,threshold+.14,r);
    const cover=feed*smooth(0,.095,travel)*(1-smooth(.82,1,travel))*(f<active?1:0);
    const at=i*4;
    out[at]=x;out[at+1]=y;out[at+2]=span;out[at+3]=r>.02?cover:0;
  }
  return out;
}

export const BASE_GLASS_RAIN_FRAG = `
uniform vec4 uDrops[${GLASS_RIVULET_COUNT}];
uniform vec3 uColor;
uniform float uFlash,uRain;
varying vec2 vUv;
float band(float v,float w,float aa){
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(v));
}
void main(){
  vec2 uv=vUv;
  vec2 w=fract(uv*2.);
  // Real glass pixels only, leave the painted midrails and mullions alone.
  float border=smoothstep(.055,.13,w.x)*smoothstep(.055,.13,1.-w.x)*
    smoothstep(.06,.15,w.y)*smoothstep(.06,.15,1.-w.y);
  float aaX=max(.003,fwidth(uv.x)*.68);
  float aaY=max(.003,fwidth(uv.y)*.68);
  float body=0.,rim=0.;
  for(int i=0;i<${GLASS_RIVULET_COUNT};i++){
    vec4 d=uDrops[i];
    float pane=float(i/2);
    vec2 cell=vec2(mod(pane,2.),floor(pane*.5));
    if(any(notEqual(floor(uv*2.),cell)))continue;
    float dy=uv.y-d.y;
    // Wet path follows the slowly descending head: mostly vertical, with
    // a small fixed deviation as the drop finds a channel in dirty glass.
    float dx=uv.x-d.x-.005*sin(uv.y*24.+float(i)*3.1);
    float tail= smoothstep(-aaY,.025,dy)*(1.-smoothstep(d.z*.60,d.z,dy));
    float head=band(dy,.025,aaY)*band(dx,.022,aaX);
    float wet=band(dx,.016,aaX)*tail;
    float edge=band(dx-.010,.010,aaX)*tail*.88+
      band(dy+.012,.013,aaY)*band(dx-.010,.011,aaX)*.66;
    body=max(body,(wet*.66+head*.9)*d.w);
    rim=max(rim,edge*d.w);
  }
  // Transmission/shading is normal alpha rather than additive emission.
  // A wet trace is darker, with a subdued captured highlight on one edge.
  float a=(body*.37+rim*.53)*border*clamp(uRain*1.25,0.,1.);
  if(a<.003)discard;
  vec3 dark=clamp(uColor*.37+vec3(.035,.042,.046),0.,.46);
  vec3 light=clamp(uColor*.92+vec3(.13,.15,.17)+uFlash*.10,0.,.72);
  vec3 color=mix(dark,light,rim/(body+rim+.0001));
  gl_FragColor=vec4(color,min(a,.60));
}`;
