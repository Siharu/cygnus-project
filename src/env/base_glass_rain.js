// Interior glazing shared by painted and scene-backed windows. Rain runs by gravity on the glass instead
// of repeating a high frequency sparkling image. No random calls per frame;
// each lane has a seeded release time, travel distance and quiet interval.
export const GLASS_RIVULET_COUNT = 8;
const clamp01 = x => Math.max(0,Math.min(1,x));
const frac = x => x-Math.floor(x);
const hash = x => frac(Math.sin(x*127.1+311.7)*43758.5453);
const smooth = (a,b,x) => {const f=clamp01((x-a)/(b-a));return f*f*(3-2*f);};

// Each vec4 is (x, world-up pane y, trailing length, coverage).
// Two lanes per pane; no motion ever travels through a mullion.
export const glassGrid = (win, native=false) => native || win.nativeGlazing || win.cardStyle==='wood' ? [2,2] :
  win.cardStyle==='metal' ? [3,1] : win.kind==='slit' || win.kind==='boarded' ? [1,1] :
  win.size?.[0]/win.size?.[1]>2 ? [2,1] : [1,1];

export function baseGlassRunoff(seconds,rain,seed,out=new Float32Array(GLASS_RIVULET_COUNT*4),grid=[2,2]){
  const t=Number.isFinite(seconds)?seconds:0, r=clamp01(Number.isFinite(rain)?rain:0);
  for(let i=0;i<GLASS_RIVULET_COUNT;i++){
    const cols=grid[0],rows=grid[1],lanes=cols*rows===1?4:2;
    const pane=Math.floor(i/lanes),lane=i%lanes,px=(pane%cols)/cols,py=Math.floor(pane/cols)/rows,key=seed*43.71+i*13.89;
    if(pane>=cols*rows){out.fill(0,i*4,i*4+4);continue;}
    const period=4.8+hash(key+1.8)*3.9, clock=t+period*hash(key+2.4);
    const cycle=Math.floor(clock/period), f=frac(clock/period);
    const active=0.63+hash(key+3.7)*.18;
    const travel=clamp01(f/active);
    // Surface tension slows the start, then the drop accelerates.
    const slide=.55*travel+.45*travel*travel;
    const jitter=(hash(key+cycle*7.17+4.2)-.5)*.105;
    const x=px+(.12+(lane+.5)*.76/lanes+jitter)/cols;
    const y=py+(1.08-1.25*slide)/rows;
    const span=(.32+.22*hash(key+5.1))/rows;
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

// Shared normal-blended surface detail. The body darkens transmitted light;
// the crescent catches the sky, not a fictitious glowing particle.
export const GLASS_RUNOFF_GLSL = `
uniform vec4 uDrops[${GLASS_RIVULET_COUNT}];
uniform vec2 uGrid;
uniform float uSeed,uRain;
float band(float v,float w,float aa){
  return 1.-smoothstep(max(0.,w-aa),w+aa,abs(v));
}
float glassHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed*13.7)*43758.5453);}
vec2 glassWater(vec2 uv){
  vec2 w=fract(uv*uGrid);
  float border=smoothstep(.045,.10,w.x)*smoothstep(.045,.10,1.-w.x)*
    smoothstep(.045,.12,w.y)*smoothstep(.045,.12,1.-w.y);
  float aaX=max(.002,fwidth(uv.x)*.65),aaY=max(.002,fwidth(uv.y)*.65);
  float body=0.,rim=0.;
  for(int i=0;i<${GLASS_RIVULET_COUNT};i++){
    vec4 d=uDrops[i];
    // The lane's original cell is derived from its index, even while the
    // head has left the pane; it may never draw across a rail.
    float lanes=uGrid.x*uGrid.y<1.5?4.:2.;
    float pane=floor(float(i)/lanes);
    vec2 cell=vec2(mod(pane,uGrid.x),floor(pane/uGrid.x));
    if(any(notEqual(floor(uv*uGrid),cell)))continue;
    float dy=uv.y-d.y;
    float dx=uv.x-d.x-.004*sin(uv.y*24.+float(i)*3.1);
    float tail=smoothstep(-aaY,.02,dy)*(1.-smoothstep(d.z*.65,d.z,dy));
    float head=band(dy,.021,aaY)*band(dx,.014,aaX);
    float wet=band(dx,.008,aaX)*tail;
    float edge=band(dx-.006,.005,aaX)*tail*.8+
      band(dy+.009,.010,aaY)*band(dx-.005,.007,aaX)*.7;
    body=max(body,(wet*.70+head*.96)*d.w);
    rim=max(rim,edge*d.w);
  }
  // Clinging beads: a stable, sparse staggered field rather than flickering
  // noise. A dark lens with a short upper-side crescent sits on the glass.
  vec2 cells=vec2(12.,8.)*uv;
  vec2 index=floor(cells);
  float h=glassHash(index);
  vec2 q=fract(cells)-vec2(.25+.50*glassHash(index+17.),.25+.50*glassHash(index+41.));
  float radius=.09+.06*glassHash(index+53.);
  float beadGate=smoothstep(.82,.94,h)*smoothstep(.18,.72,uRain);
  float bead=(1.-smoothstep(radius*.55,radius+.045,length(q)))*beadGate;
  float crescent=(1.-smoothstep(.028,.08,abs(length(q)-radius*.65)))*smoothstep(-.01,.07,q.y)*beadGate;
  return vec2(max(body,bead*.95),max(rim,crescent*.72))*border*clamp(uRain*1.22,0.,1.);
}
`;

export const BASE_GLASS_RAIN_FRAG = `
${GLASS_RUNOFF_GLSL}
uniform vec3 uColor;
uniform float uFlash;
varying vec2 vUv;
void main(){
  vec2 wet=glassWater(vUv);
  float a=wet.x*.47+wet.y*.45;
  if(a<.003)discard;
  vec3 dark=clamp(uColor*.28+vec3(.025,.035,.043),0.,.36);
  vec3 light=clamp(uColor*.65+vec3(.12,.14,.17)+uFlash*.14,0.,.67);
  vec3 color=mix(dark,light,wet.y/(wet.x+wet.y+.0001));
  gl_FragColor=vec4(color,min(a,.60));
}`;
