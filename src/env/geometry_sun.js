import {DIRECT_IRRADIANCE_GLSL} from './direct_irradiance.js';
// Shared, world-space sunlight scattering over the existing static shadow atlas.
// No authored beam props, framebuffer-brightness inference or map identifiers.
// The atlas includes the actual alpha-cut tree cards and solid architecture.
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};

// Humid clear air still scatters light through real geometry gaps. Uniform
// open sky does not produce a shaft: the sampler requires nearby occlusion.
export function geometrySunStrength(env,wx,{outdoors=true,hang=false,quality=1}={}){
  if(!outdoors||hang||!quality||env?.quality?.tier===0||env?.key?.body!=='sun'||env.events?.length)return 0;
  const y=env.sun?.dir?.y??0, cov=env.cloud?.coverage??0;
  const rain=Math.max(env.wx?.rain??0,wx?.rain??0);
  const storm=env.wx?.storm??0,mist=env.wx?.mist??0;
  return smooth(.055,.19,y)*(1-smooth(.54,.91,cov))*
    (1-smooth(.02,.6,rain))*(1-smooth(.15,.75,storm))*
    (1-.92*smooth(.38,.95,mist))*(1-sat(wx?.black??0))*
    smooth(.15,.60,wx?.sun??1)*sat(quality);
}

// Kept separate from the optical sky rays: the same actual shadow depth
// defines the illuminated air, neighboring shade and its ground footprint.
export const GEOMETRY_SUN_GLSL=`
uniform vec2 uGeometrySun; // x direction/weather envelope; y sample quality
uniform float uSceneDirectLight;
${DIRECT_IRRADIANCE_GLSL}
float geoOcclusion(vec3 q){
  if(q.z<=0.||q.z>=1.||any(lessThan(q.xy,vec2(.0)))||any(greaterThan(q.xy,vec2(1.))))return 0.;
  return smoothstep(.0016,.0042,q.z-texture2D(uFixedDepth,q.xy).r);
}
vec3 geometrySun(vec3 c,vec2 screen,float cloudSun,float nativeReceiver){
  float strength=uGeometrySun.x*cloudSun;
  if(uAir.x!=2. || strength<.002 || uObjectShade<.012 || !uHasDepth)return c;
  float depth=texture2D(uReceiverDepth,screen).r;
  vec4 farPt=uIV*vec4(screen*2.-1.,1.,1.);
  vec4 nearPt=uIV*vec4(screen*2.-1.,-1.,1.);
  vec3 toEye=normalize(nearPt.xyz/nearPt.w-farPt.xyz/farPt.w);
  vec3 hit;
  if(depth<.999999){
    vec4 p=uIV*vec4(screen*2.-1.,depth*2.-1.,1.);
    hit=p.xyz/p.w;
  }else{
    // Isometric stencil/composite terrain deliberately has no depth.
    // Perspective clear depth is the sky, so never light that as ground.
    if(uPer>.5||toEye.y<.01)return c;
    vec3 origin=nearPt.xyz/nearPt.w;
    hit=origin-toEye*((origin.y-uGndY)/toEye.y);
  }
  vec3 q=(uFixedVP*vec4(hit,1.)).xyz*.5+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  float fade=(1.-smoothstep(.35,.48,edge))*(1.-smoothstep(30.,52.,distance(hit.xz,uCP.xz))*uPer);
  if(fade<.001||q.z<=0.||q.z>=1.)return c;
  // Actual canopy/roof silhouette, a few adjacent light-space meters.
  // This gate excludes open air, not bright/dark artwork.
  float surface=geoOcclusion(q);
  vec2 side=vec2(.032,0.);
  float neighbor=max(geoOcclusion(q+vec3(side,0.)),geoOcclusion(q-vec3(side,0.)));
  float shade=surface;
  float spot=(1.-surface)*neighbor;
  float s=strength*fade;
  vec3 honey=mix(vec3(1.,.94,.72),vec3(1.,.79,.49),1.-smoothstep(.20,.57,uTerrainSun.z));
  // Legacy receivers still inherit visible key light from the world atlas.
  // Native materials have already separated direct and ambient energy, so
  // apply only a small local bounce here instead of darkening them twice.
  float diffuseLum=dot(c,vec3(.24,.67,.09));
  float highlightRoom=1.-smoothstep(.64,.96,diffuseLum);
  float own=clamp(nativeReceiver,0.,1.);
  float surfaceEnergy=s*.72*(1.-own)*highlightRoom;
  vec3 response=worldIrradiance(.92,1.-surface,surfaceEnergy,uTwil);
  // The object-depth pass already casts the shadow. This receiver operation
  // adds the sun-facing contribution and a small warm bounced light pool.
  c*=max(vec3(.97),response);
  float pool=(1.-surface)*s*(.033+.072*spot)*highlightRoom*(1.-own);
  c+=honey*pool*smoothstep(.015,.15,diffuseLum);
  // Integrate direct light along the part of the view ray in front of the
  // first opaque surface. Adjacent shadow columns make a beam visible.
  // Stable sampling in world/light space, not scrolling screen stripes.
  float reach=min(12.,distance(hit,uCP));
  if(uPer<.5)reach=12.;
  vec3 stepQ=(uFixedVP*vec4(toEye,0.)).xyz*.5;
  int taps=uGeometrySun.y>.75?12:7;
  // Stable ordered sub-step offsets remove the repeated silhouettes from
  // a regular march. Light positions still use actual world geometry.
  float jitter=fract(dot(mod(floor(gl_FragCoord.xy),4.),vec2(.25,.4375)));
  float lit=0.,contrast=0.,total=0.;
  for(int i=0;i<12;i++){
    if(i>=taps)break;
    float t=(float(i)+.18+.64*jitter)/float(taps);
    float dist=t*reach;
    vec3 at=q+stepQ*dist;
    float inside=1.-smoothstep(.40,.50,max(abs(at.x-.5),abs(at.y-.5)));
    float occ=geoOcclusion(at);
    float around=.5*(geoOcclusion(at+vec3(side,0.))+geoOcclusion(at-vec3(side,0.)));
    float density=inside*(1.-.45*t);
    lit+=(1.-occ)*density;
    contrast+=max(occ,around)*density;
    total+=density;
  }
  float direct=lit/max(.001,total);
  float aperture=smoothstep(.15,.63,contrast/max(.001,total));
  float veil=direct*aperture*s*min(1.,reach/9.);
  // Attenuate in front of bright surfaces; distant rays and unoccluded
  // open areas stay subtle. Scattering never changes UI or sky pixels.
  float luminance=dot(c,vec3(.25,.65,.10));
  c+=honey*veil*.53*(1.-smoothstep(.48,.94,luminance));
  return c;
}
`;
