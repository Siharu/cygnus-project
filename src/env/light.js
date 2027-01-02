// ===== A DIFFERENT SKY — UNIFIED KEY LIGHTING, CLOUD SHADOWS & SHAFTS =====
// Single lighting adapter driven by ENV (src/env/env.js) for ALL maps (iso 0-2 and persp 3-6).
// Routes directional light, sprite shadow angle, ground shadows, post-shader sun-side falloff,
// wind-advected cloud shadows, and cloud-gap-gated light shafts through ENV.key + ENV.cloud + ENV.wind.
// Respects ENV.events automatically (reads mutated ENV fields; never hardcodes special cases).
// Pure ES module with no Three.js import.

import { GROUND_AIR_GLSL } from './ground_air.js';
import { FOCUS_PLANE } from './depth_focus.js';
import { naturalDayFromEnv, restoreDayDisplayHex } from './daylight_balance.js';
import { CLOUD_FIELD_GLSL, cloudProjectUV, octavesForTier } from './cloud_field.js';
import { moisture } from './moisture.js';
import { getMapEnv } from './maps_env.js';
import { shaftAim, shaftAimOrtho } from '../station/atmos_fx.js';
import {updateCityRoadOcclusion} from '../station/city_light_occlusion.js';
import {SECRET_MAP} from '../station/secret_access.js';

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const smoothstep = (e0, e1, x) => smooth((x - e0) / (e1 - e0));

// The camera adapts to high sunlight. Keep the golden hours and storm
// palette intact. Forest crowns intercept more direct light than skylight.
export function daylightAdaptation(env) {
  return smoothstep(.22, .69, env?.sun?.dir?.y ?? 0) *
    (1 - smoothstep(.48, .94, env?.cloud?.coverage ?? 0)) *
    (1 - (env?.wx?.mist ?? 0));
}

// Directional sunshine trades diffuse fill for a warm key, rather than
// raising every pixel together. Weather and authored event light stay intact.
export function clearSunContrast(env, wx) {
  if(env?.key?.body!=='sun' || env.events?.length) return 0;
  const elevation=env.sun?.dir?.y ?? env.key.dir?.y ?? 0;
  const cloud=clamp01(env.cloud?.coverage ?? 0);
  const rain=clamp01(env.wx?.rain ?? 0);
  const mist=clamp01(env.wx?.mist ?? 0);
  const sun=clamp01(wx?.sun ?? 1);
  return smoothstep(.075,.29,elevation)*(1-smoothstep(.30,.78,cloud))*
    (1-smoothstep(.02,.65,rain))*(1-.94*smoothstep(.24,.94,mist))*
    smoothstep(.25,.8,sun)*(1-clamp01(wx?.black ?? 0));
}

// Project each beam foot and ground pixel onto the same advected layer.
export const CLOUD_ALT = 18;
export const CLOUD_UV_SCALE = 1 / 38;
export const CLOUD_GAP_STEP = 0.28;
export const CLEAR_SKY_CLOUD_FLOOR = 0.14;

// The experimental landscape alone receives extra colour accents. Physical
// key strength/geometry, weather response and cloud shadows remain shared.
export const experimentDayGrade = map => map === 6 || map === 7;
// Deepwood and the experimental clearing's painted materials respond to the actual sun,
// moon and skylight. Do not duplicate that with display-space grading.
// Depth-aware cloud transmission, mist, beams and optical bloom still apply.
export const sceneOwnsLighting = map => map === 8 || map === SECRET_MAP;
export function cloudOpticalDayWeight(env) {
  if (env?.key?.body !== 'sun' || env.events?.length) return 0;
  return smoothstep(.075,.32,env.sun?.dir?.y ?? env.key.dir?.y ?? 0) *
    (1-smoothstep(.68,.84,env.cloud?.coverage ?? 0));
}

// Keep the dusk and moon direction/grade untouched while repairing high sun.
export function highDayShaftWeight(env) {
  return env?.key?.body === 'sun' ? smoothstep(.28,.55,env.sun?.dir?.y ?? env.key.dir?.y ?? 0) : 0;
}

// Actual source direction in the same curved-shell base density field as
// the shared sky. Unlike a bright framebuffer pixel, this cannot create a
// ray from a sunlit building, pavement or a cloudless sky.
export function skyCloudGap(env, t) {
  const coverage = clamp01(env?.cloud?.coverage ?? 0);
  if (coverage <= CLEAR_SKY_CLOUD_FLOOR || coverage >= .96 || !env?.key?.dir || typeof env.cloud.density !== 'function') return 0;
  const d = env.key.dir;
  if (d.y <= .01) return 0;
  const [u,v] = cloudProjectUV(d.x,d.y,d.z);
  return cloudGapAt(env.cloud.density,u,v,t,d.x,d.z,.18);
}

// Central weather response. No map IDs: any camera using the game post pass
// inherits the same response. The room system owns indoor exposure.
export function outdoorDarkness(env, daylight) {
  const wx = env.wx;
  return Math.min(.55, Math.max(0,env.cloud.coverage-.55)*.2 +
    wx.rain*.22 + wx.storm*.21) * (1-daylight*.45);
}

// Shared display-space curve and near-ground air. uAir.x selects title (0),
// enclosed room (1), outdoor camera (2), or suspended camera (3).
// yzw carry normalized mist, storm and fog from the current ENV frame.
export const FOCUS_GLSL = `
// A golden-angle lens disk avoids
// square highlights. The sharp band follows the camera's framing.
float noon=uAir.x==2.?uHighSun*.78:0.;
float focalY=mix(.49,.35,uPer);
float defocus=kt>0.?smoothstep(.115,.47,abs(u.y-focalY)):0.;
// The sky dome leaves depth clear. Keep its fine detail out of the lens blur.
float skyMask=(uAir.x==2. && uPer>.5 && (!uHasDepth || texture2D(uReceiverDepth,uv).r>=1.))
  ? smoothstep(.54,.72,u.y):0.;
float nightSky=skyMask*(1.-smoothstep(.04,.4,uDay));
// Keep the fine sunlit edges visible through the tilt-shift pass.
defocus*=1.-mix(nightSky,skyMask,.78);
// Resolve distant ridgelines through the perspective lens.
if(uPer>.5 && uHasDepth && uAir.x==2.){
  float depth=texture2D(uReceiverDepth,uv).r;
  defocus*=1.-.93*smoothstep(.997,.9988,depth)*smoothstep(.48,.66,u.y);
}
// Deepwood's perspective landscape is not an isometric tilt-shift miniature.
// Use actual distance for focus: nearby out-of-focus foliage is allowed,
// but a high limestone summit is not blurred merely because it is at the
// top of the screen. Real atmospheric haze supplies distant depth.
if(uNativeLighting>.5 && uPer>.5 && uHasDepth && uAir.x==2.){
  float sceneDepth=texture2D(uReceiverDepth,uv).r;
  vec4 at=uIV*vec4(uv*2.-1.,sceneDepth*2.-1.,1.);
  float viewDist=length(at.xyz/max(at.w,.000001)-uCP);
  defocus=kt>0.?((1.-smoothstep(1.6,4.8,viewDist))*.32
        +smoothstep(135.,280.,viewDist)*.12):0.;
  if(sceneDepth>=.999999)defocus=0.;
}
// Actual orthographic depth is linear, so the sharp slab follows Drifter
// through terrain elevation, camera zoom/rotation and changing framing.
// Clear depth (sky) and distant perspectives stay readable.
bool worldLens=uFocusTier>0. && uDepthFocus.w>0. && uHasDepth && uAir.x==2.;
float lensDepth=1.;
// The legacy isometric composited ground meshes intentionally do NOT
// write depth (stencil/reflection path). Reconstruct their y=0 plane from
// the inverse orthographic camera, without changing render order or masks.
// Depth is affine in screen UV; derive its coefficients once, then reuse
// them for missing-depth lens taps. Perspective clear depth is still sky.
bool groundLens=worldLens && uPer<.5 && abs(uIV[2].y)>.001;
vec3 planeDepth=vec3(0.,0.,1.);
if(groundLens){
  planeDepth=vec3(-uIV[0].y/uIV[2].y,-uIV[1].y/uIV[2].y,
    .5+(uIV[0].y+uIV[1].y-uIV[3].y)/(2.*uIV[2].y));
}
if(worldLens){
  lensDepth=texture2D(uReceiverDepth,uv).r;
  if(groundLens && lensDepth>=.999999) lensDepth=clamp(dot(planeDepth,vec3(uv,1.)),0.,1.);
  if(uPer<.5){
    float delta=(lensDepth-uDepthFocus.z)*uDepthFocus.w;
    defocus=max(${FOCUS_PLANE.nearStrength}*smoothstep(${FOCUS_PLANE.nearStart.toFixed(1)},${FOCUS_PLANE.nearEnd.toFixed(1)},-delta),
               ${FOCUS_PLANE.farStrength}*smoothstep(${FOCUS_PLANE.farStart},${FOCUS_PLANE.farEnd},delta));
  }else if(uNativeLighting<.5){
    vec4 hit=uIV*vec4(uv*2.-1.,lensDepth*2.-1.,1.);
    float d=length(hit.xyz/max(hit.w,.000001)-uCP);
    // Perspective vistas and navigation landmarks are not miniatures.
    defocus=.58*(1.-smoothstep(2.,8.,d))+.12*smoothstep(135.,280.,d);
  }
  // A broad central envelope protects the actor, companions and prompts
  // even if a transparent effect has not contributed to receiver depth.
  vec2 focusUV=(u-uDepthFocus.xy)*vec2(px.y/px.x,1.);
  defocus*=smoothstep(.095,.24,length(focusUV));
  if(lensDepth>=.999999 || kt<=0.)defocus=0.;
}
if(uFocusTier<0. && uAir.x!=1.)defocus=0.;
float radius=defocus*min(8.,kt*2.9)*(1.-.32*noon)*(u.y>focalY?.77:1.);
if(worldLens){
  // A normalized lens diameter scales with screen height, rather than
  // becoming disproportionately weak at high device pixel ratios.
  // Foreground architecture keeps its painted texel clusters; the far
  // atmospheric depth remains independent of the softened near lens.
  float radiusCap=uFocusTier>1.5?${FOCUS_PLANE.highRadius.toFixed(1)}:${FOCUS_PLANE.mediumRadius.toFixed(1)};
  radius=defocus*min(radiusCap,kt*4.8)*clamp(1./(720.*px.y),.7,1.65);
}
vec3 c=vec3(0.),l=vec3(0.);
// Rooms retain the original softer bloom and narrower blur radius.
if(uAir.x==1.){
  defocus=0.;
  float blur=smoothstep(.16,.5,abs(u.y-.5))*kt;
  for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
    vec2 o=vec2(float(i),float(j));
    c+=texture2D(t,uv+o*px*blur).rgb;
    l+=max(texture2D(t,uv+o*px*4.).rgb-.40,0.);
  }
  c/=25.; l/=25.;
}else{
// Uniform lens weights prevent bright pavement from bleeding into shadows.
if(radius<.01) c=texture2D(t,uv).rgb;
else if(worldLens){
  // One-pass bounded bilateral disk: medium 9 taps, full 13 taps.
  // Weight rather than mix across foreground/deep-background edges.
  int taps=uFocusTier>1.5?13:9;
  float total=1.75;c=texture2D(t,uv).rgb*1.75;
  for(int i=1;i<13;i++){
    if(i>=taps)break;
    float fi=float(i);
    float radial=fi/float(taps-1);
    vec2 disk=vec2(cos(fi*2.399963),sin(fi*2.399963))*sqrt(radial);
    vec2 tap=clamp(uv+disk*px*radius,px*.5,1.-px*.5);
    float d=texture2D(uReceiverDepth,tap).r;
    if(groundLens && d>=.999999) d=clamp(dot(planeDepth,vec3(tap,1.)),0.,1.);
    float dw=abs(d-lensDepth);
    float sameLayer=uPer<.5 ? 1.-smoothstep(1.2,7.,dw*uDepthFocus.w)
                            : 1.-smoothstep(.003,.022,dw);
    // Favor the center over sparse outer-ring samples, reducing repeated
    // roof outlines at larger full-quality radii without extra taps.
    sameLayer*=(1.-step(.999999,d))*(1.-.65*radial);
    c+=texture2D(t,tap).rgb*sameLayer;total+=sameLayer;
  }
  c/=total;
}else {
  for(int i=0;i<25;i++){
    float fi=float(i);
    vec2 disk=vec2(cos(fi*2.399963),sin(fi*2.399963))*sqrt(fi/24.);
    c+=texture2D(t,uv+disk*px*radius).rgb;
  }
  c/=25.;
}
}
`;

export const ATMOSPHERE_GLSL = `
if (uAir.x > .5) {
  float y = dot(c, vec3(.24,.67,.09));
  float shade = 1.0 - smoothstep(.13,.70, y);
  float leaf = smoothstep(.015,.21,c.g - max(c.r,c.b));
  float keep = smoothstep(.06,.28,c.r-c.b) * smoothstep(.24,.68,y);
  // Yellow-green leaf tips used to receive the same highlight treatment
  // as amber lamps. Keep the warm accent on reds and neutralize sunlit lime.
  float foliage=smoothstep(.01,.15,c.g-c.b)*smoothstep(-.15,.02,c.g-c.r);
  // Preserve warm windows, but let yellow foliage follow scene exposure.
  float amber=uAir.x==1.?1.:smoothstep(.015,.15,c.r-c.g);
  keep*=(1.-noon)*amber;
  vec3 film = mix(vec3(y), c, .88 - .19 * leaf - noon*(.11+.17*foliage) + .18*foliage*(1.-smoothstep(.48,.78,y)));
  film *= mix(vec3(.94,.96,.98), vec3(.74,.80,.85), shade * (.56+.44*uDay));
  film += vec3(.004,.008,.012) * shade;
  film *= 1.0 - .13 * smoothstep(.34,.72,length(u-.5));
  // Silver-blue shadows and a warm shoulder. Keep midtones on the
  // sheltered side of the frame darker than the open sky.
  float wetSky = smoothstep(.64,.95,uCldCov);
  float shelter = (1.-smoothstep(.09,.63,y))*uDay;
  film *= mix(vec3(1.),vec3(.59,.78,.86),shelter*(.68+.32*wetSky));
  film += vec3(.006,.014,.019)*shade*uDay;
  float skyLight = smoothstep(.34,.87,y)*uDay;
  film *= mix(vec3(1.),mix(vec3(1.12,1.04,.91),vec3(.91,1.03,1.07),wetSky),skyLight);
  film = mix(film,vec3(dot(film,vec3(.25,.65,.10))),.19*wetSky);
  bool room = uAir.x < 1.5;
  // Keep authored interior pools warm. Darken the unlit periphery and
  // allow a little warm spill around lamps using the existing bloom samples.
  float strength = room ? .38 : (uPer>.5 ? 1. : .73);
  film*=mix(vec3(1.),vec3(.88,.94,.99),noon*smoothstep(.16,.7,y));
  if(uNativeLighting<.5) c = mix(c,film,mix(strength,1.,noon)*(1.-keep*.92)*(1.-uNaturalDay));
  if(room){
    float edge=smoothstep(.18,.69,length(u-.5));
    c*=1.-edge*(.13+.09*uAir.z)*(1.-keep);
    c+=wg*(.012+.006*uAir.z)*vec3(1.,.75,.49);
  }
  // Depthless terrain uses a ground intersection. For nearby visible surfaces
  // sample only the air between the receiver and camera.
  float airLight=1.;
  if(uAir.x==2. && uCldOct>1.){
    vec2 world=g0+gx*u.x+gy*u.y;
    float path=smoothstep(.18,.97,u.y);
    if(uPer>.5){
      vec4 farPoint=uIV*vec4(u*2.-1.,1.,1.);
      vec3 ray=normalize(farPoint.xyz/farPoint.w-uCP);
      float down=max(.001,-ray.y);
      float distanceToLayer=max(.4,uCP.y-uGndY-.7)/down;
      // Compress the sampling footprint at grazing angles. A hard far
      // cutoff here draws a horizontal stripe across shallow views.
      float travel=distanceToLayer/(1.+distanceToLayer/48.);
      world=uCP.xz+ray.xz*travel;
      path=.60*smoothstep(5.,30.,distanceToLayer)*smoothstep(-.055,.14,-ray.y);
    }
    vec3 foot=vec3(world.x,uGndY,world.y);
    vec3 towardEye=vec3(0.,1.,0.);
    float local=uHasDepth?1.:0.;
    if(uHasDepth){
      if(uPer<.5) towardEye=normalize((uIV*vec4(0.,0.,-1.,0.)).xyz);
      float depth=texture2D(uReceiverDepth,uv).r;
      if(depth<1.){
        vec4 hit=uIV*vec4(uv*2.-1.,depth*2.-1.,1.);
        vec3 surface=hit.xyz/hit.w;
        local=1.-smoothstep(26.,52.,distance(surface.xz,uCP.xz))*uPer;
        foot=mix(foot,surface,local);
      }
    }
    if(uPer>.5) towardEye=normalize(uCP-foot);
    vec3 segment=towardEye*min(3.6,distance(foot,uCP));
    world=(foot+segment*.35).xz;
    float density=0.;
    float shadeInAir=0.;
    for(int j=0;j<3;j++){
      vec3 pos=foot+segment*((float(j)+.5)/3.);
      float low=1.-smoothstep(.35,3.2+uAir.y*1.6,pos.y-uGndY);
      // Let outdoor mist drift past the opening without filling the recess.
      if(low>.01 && local>0.) low*=1.-.78*airCover(pos,uGndY);
      density+=low;
      if(uObjectShade>.001 && low>.01){
        vec3 q=(uFixedVP*vec4(pos,1.)).xyz*.5+.5;
        float edge=max(abs(q.x-.5),abs(q.y-.5));
        if(edge<.5) shadeInAir+=low*(1.-smoothstep(.39,.5,edge))*
          smoothstep(.002,.005,q.z-texture2D(uFixedDepth,q.xy).r);
      }
    }
    airLight=1.-.65*local*min(1.,uObjectShade*5.)*shadeInAir/max(.01,density);
    path*=mix(1.,.18+.36*density,local);
    vec2 drift=world*vec2(.049,.082)-uCldOff*.72;
    float bank=.68*cfNoise(drift)+.32*cfNoise(2.3*drift+uCldOff*.21);
    // After the rain, streaks of humid air slip across low ground.
    // Soil changes slowly while the wet surface supplies the initial lift.
    vec3 water=groundWater(world);
    // Broken specular streaks on exposed pavement, stretching toward the eye.
    // Reject walls, props and sky using the same depth hit as ground mist.
    if(uRoadLights[0].z>0. && abs(foot.y-uGndY)<.14 && uHasDepth && uDay<.5){
      float wetRoad=smoothstep(.1,.9,groundWater(foot.xz).x);
      vec2 axis=towardEye.xz/max(.001,length(towardEye.xz));
      float grit=cfNoise(foot.xz*12.);
      float ripple=cfNoise(foot.xz*3.);
      vec3 sheen=vec3(0.);
      for(int j=0;j<6;j++){
        vec3 lamp=uRoadLights[j*2];
        vec2 delta=foot.xz-lamp.xy;
        float along=dot(delta,axis);
        float side=dot(delta,vec2(-axis.y,axis.x))+.35*(ripple-.5);
        float streak=exp(-side*side*2.6)*smoothstep(-.8,1.,along)*(1.-smoothstep(1.,7.,along));
        float spread=exp(-.14*dot(delta,delta));
        vec2 occUV=vec2(.5+delta.x/32.,.5-delta.y/32.);
        float mask=0.;
        if(all(greaterThanEqual(occUV,vec2(0.)))&&all(lessThanEqual(occUV,vec2(1.)))){
          vec2 occPacked=vec2(clamp(occUV.x,.5/64.,63.5/64.),(float(j)*64.+clamp(occUV.y*64.,.5,63.5))/384.);
          mask=texture2D(uRoadOcclusion,occPacked).r;
        }
        sheen+=uRoadLights[j*2+1]*lamp.z*(.17*spread+.48*streak)*mask;
      }
      c+=sheen*wetRoad*(.28+1.3*grit*ripple)*(1.-smoothstep(0.,.5,uDay));
    }
    float recovery=uWaterState.w*(.68*water.x+.32*water.y)*(1.-uAir.y);
    float strands=cfNoise(world*vec2(.075,.18)-uCldOff*1.42);
    float lifting=recovery*(.48+.52*strands)*(.6+.4*uDay);
    float wet=.035+.30*uAir.y+.14*uAir.w+.08*uAir.z;
    path*=mix(mix(.48,1.,water.z),1.,local);
    float veil=path*wet*smoothstep(.18,.82,bank)*(1.-keep);
    vec3 air=mix(mix(vec3(.105,.145,.155),vec3(.11,.15,.24),smoothstep(0.,.5,uTwil)),vec3(.60,.73,.79),uDay);
    air=mix(air,vec3(.85,.53,.36),.56*uTwil);
    c=mix(c,air*(1.-.39*uAir.z)*mix(.68,1.,airLight),veil);
    // Thin, warm air near ground at low morning/afternoon sunlight, not a
    // radial screen flare. The fixed object depth and shelter samples above
    // constrain scattering below canopy and behind terrain.
    float sunHeight=uTerrainSun.z;
    float goldAir=uSunContrast*smoothstep(.075,.145,sunHeight)*(1.-smoothstep(.29,.50,sunHeight));
    if(goldAir>.001){
      vec3 sunlightDir=normalize(vec3(uTerrainSun.x,sunHeight,uTerrainSun.y));
      float forward=.13+.87*pow(max(0.,dot(-towardEye,sunlightDir)),5.);
      float airAmount=path*goldAir*forward*(.025+.075*uWaterState.w)*
        smoothstep(.18,.78,bank)*airLight*(1.-keep);
      c=mix(c,vec3(.90,.72,.47),airAmount);
    }
    float ribbon=smoothstep(.24,.74,.68*bank+.32*strands);
    float glow=path*lifting*ribbon*(1.-keep);
    vec3 vapor=mix(vec3(.18,.28,.39),vec3(.72,.84,.86),uDay);
    vapor=mix(vapor,vec3(.99,.70,.42),uTwil*.76);
    c=mix(c,vapor,.42*glow*airLight);
  }
  if(!room && uNativeLighting<.5){
    vec3 beforeLegacyGrade=c;
    float leafLight=foliage*smoothstep(.24,.73,y)*uDay;
    // The previous broad daylight desaturation made lit crowns as flat
    // as shaded grass. Reduce that wash only on already bright foliage.
    float sunLeaf=smoothstep(.36,.72,y)*uSunContrast;
    c=mix(c, mix(c,vec3(dot(c,vec3(.24,.67,.09))),.23)*vec3(.69,.76,.83),leafLight*(1.-.68*sunLeaf));
    // Frame the in-focus strip with cool corners and luminous midtones.
    // Preserve lamp colour as daylight gives way to moonlight.
    vec2 frame=(u-vec2(.5,focalY))*vec2(1.38,1.72);
    float edgeFall=smoothstep(.28,1.04,length(frame));
    float pool=exp(-dot(frame,frame)*2.8);
    // Preserve the sky and bright lamps. Lose the broad warm fill on
    // shaded surfaces while the sun is close to the horizon.
    float land=uPer>.5?1.-smoothstep(.38,.72,u.y):1.;
    float twilightShade=lowSun()*land*(1.-smoothstep(.47,.85,y));
    float dusk=uTwil*(1.-.67*uAir.z);
    float night=(1.-uDay)*(1.-dusk);
    // Leave the dome and twilight alone. Unlit terrain loses chroma first.
    // Keep enough diffuse light to read silhouettes on moonless roads.
    // Terrain enters shade before high clouds lose direct sunlight.
    float darkHours=1.-smoothstep(-.115,.055,uTerrainSun.z);
    float terrainNight=darkHours*(1.-nightSky);
    float source=max(keep,smoothstep(.34,.72,y));
    float unlit=terrainNight*(1.-source);
    float value=dot(c,vec3(.24,.67,.09));
    vec3 neutral=mix(c,vec3(value),.43-.23*foliage)*vec3(.93,1.04,.97);
    c=mix(c,neutral*mix(.66,.88,uMoonReach),unlit);
    vec3 moonFill=vec3(.025,.16,.28)*night*(1.-terrainNight);
    vec3 honey=vec3(.34,.11,-.09)*dusk*(1.-.8*foliage);
    vec3 wash=moonFill+honey*(1.-.85*twilightShade);
    vec3 stage=c*(1.+wash);
    stage*=1.-twilightShade*vec3(.29,.21,.13);
    stage*=1.-.32*unlit*uTwil;
    stage*=1.+pool*(1.-twilightShade)*(.24*(1.-noon)+.17*night)*(1.-.92*terrainNight)-edgeFall*.37;
    stage+=vec3(.018,.045,.071)*night*(1.-terrainNight)*pool*smoothstep(.018,.20,y);
    // Ease saturated light back into display range as a single RGB ratio.
    // Channel-wise clipping would turn the entire sunset into a white strip.
    float peak=max(stage.r,max(stage.g,stage.b));
    // Roll back bright outdoor midtones without crushing night fill or lamp cores.
    stage*=1.-.115*uDay*land*smoothstep(.19,.66,peak)*(1.-keep);
    peak=max(stage.r,max(stage.g,stage.b));
    float excess=max(0.,peak-.78);
    stage*=1.-(excess*excess)/((.22+excess)*max(.001,peak));
    c=mix(mix(stage,c,keep*.17),beforeLegacyGrade,uNaturalDay);
  }
  // Integrate bright openings towards the projected key. Canopy silhouettes
  // interrupt the source. Attenuate as the ray passes into the undergrowth.
  if(uAir.x==2. && uBeam.z>.005 && uCldOct>1. && u.y<uBeam.y){
    vec2 axis=uBeam.xy-u;
    float reach=min(1.,.58/max(.001,length(axis)));
    float energy=0.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float highDay=smoothstep(.28,.55,uTerrainSun.z);
    for(int i=0;i<16;i++){
      float f=(float(i)+jitter)/16.;
      vec2 tap=u+axis*(f*reach);
      if(tap.y>1. || tap.x<0. || tap.x>1.) break;
      vec3 source=texture2D(t,tap).rgb;
      float gap=smoothstep(.58,.94,min(source.r,source.g));
      // A bright surface isn't a directional light source. Reject opaque
      // geometry, the horizon and foreground in high daylight. Actual
      // cloud contours modulate the remaining screen taps.
      if(highDay>.001){
        float skySource=(uHasDepth && texture2D(uReceiverDepth,tap).r<.99995)?0.:1.;
        skySource*=smoothstep(.54,.73,tap.y);
        gap*=mix(1.,skySource,highDay);
      }
      energy+=gap*(1.-f)*smoothstep(.48,.78,tap.y);
    }
    vec3 sun=mix(vec3(1.,.94,.8),vec3(1.,.63,.3),uBeam.w);
    c+=sun*(energy*.061*uBeam.z*airLight)*(1.-smoothstep(.34,.86,y));
  }
}
`;

// Match the sky and CPU gap samples, including integrated wind drift.
export const CLOUD_SHADOW_GLSL = `
${CLOUD_FIELD_GLSL}
uniform vec3 uRoadLights[12];
uniform sampler2D uRoadOcclusion;
uniform vec4 uBeam, uAir;
// Interior halation only.
vec3 lampSample(vec3 rgb){
  return max(rgb-.28,0.)*(.1+.9*smoothstep(-.02,.1,rgb.r-rgb.b));
}
uniform float uCldOct, uHighSun, uMoonReach, uSunContrast, uCldOptics, uExperimentGrade, uNativeLighting, uNaturalDay;
uniform vec2 uCldOrigin;

${GROUND_AIR_GLSL}
uniform sampler2D uReceiverDepth;
uniform bool uHasDepth;
// Optional game lens anchor. Zero-initialized legacy journal renders retain their old focus.
uniform vec4 uDepthFocus;
uniform float uFocusTier;
// Low-deck optical body from the visible-sky field (city_sea.js).
// Use broad density and contour only, not noisy fine rim erosion. The
// atlas is referenced to the world section origin, and advected by the
// same wind-integrated offsets as the clouds. No screen-space patterns.
float cloudOpticalFootprint(vec2 ground) {
  float sy=clamp(uTerrainSun.z,0.,1.);
  vec2 radial=uTerrainSun.xy;
  vec2 plane=(ground-uCldOrigin)*${CLOUD_UV_SCALE}
             +radial*(3.25/(.49+sy));
  vec2 p=plane-uCldOff*2.1;
  vec2 shear=vec2(.006,-.0035)*time;
  float lift=smoothstep(.39,.76,cfNoise(p*.68+vec2(.004,-.002)*time))*smoothstep(.14,.58,uCldCov);
  p+=radial*.40*lift*smoothstep(.02,.3,sy);
  float oct=clamp(uCldOct+1.,2.,4.);
  vec2 warp=vec2(cfFbm(p*1.46+3.5+shear,min(3.,uCldOct)),
                 cfFbm(p*1.62-9.2-shear.yx,min(3.,uCldOct)))-.5;
  vec2 q=p+warp*.18;
  float base=cfFbm(q,oct),cells=cfFbm(q*3.6+warp*.21,oct);
  float bodyCut=.566-.155*uCldCov;
  float optical=.82*base+.18*cells+.05*lift;
  float body=smoothstep(bodyCut-.115,bodyCut+.175,optical);
  // Thin wisps barely interrupt diffuse sky; opaque cores remove the key.
  return body*smoothstep(bodyCut-.06,bodyCut+.11,optical);
}
vec3 cloudTransmission(vec2 ground, float lit, float warmPixel, vec2 screen, float fade) {
  // Alpha-tested sprites and opaque meshes write depth. Terrain decals and
  // clear depth retain the plane intersection and sky rejection from main.
  if (uHasDepth) {
    float depth=texture2D(uReceiverDepth,screen).r;
    if (depth<1.) {
      vec4 hit=uIV*vec4(screen*2.-1.,depth*2.-1.,1.);
      vec3 world=hit.xyz/hit.w;
      float height=world.y-uGndY;
      // Back-project along the key to the equivalent point on the ground.
      ground=world.xz-uCldKey*(height/${CLOUD_ALT}.0);
      fade=1.-smoothstep(55.,185.,distance(world,uCP));
      fade*=1.-smoothstep(.85,1.,height/${CLOUD_ALT}.0);
    }
  }
  if (fade<=0.) return vec3(0.);
  vec2 uv = (ground + uCldKey) * ${CLOUD_UV_SCALE} - uCldOff;
  // Bright dirt and grass still receive shadows; warm lamps retain
  // their original nighttime protection. At full daylight skip the legacy
  // fine cloud evaluator altogether to keep the receiver pass bounded.
  float litMask=mix(lit*.8, .22*warmPixel, uDay);
  float occlusion=0.;
  if(uCldOptics<.999) {
    float cloud=cfCloudDensity(uv,0.,uCldCov,vec2(1.,0.),0.,uCldOct);
    occlusion=mix(cloud,smoothstep(.07,.79,cloud),uDay);
    float highDay=smoothstep(.28,.55,uTerrainSun.z);
    occlusion=mix(occlusion,smoothstep(.15,.69,cloud),highDay*.72*(1.-smoothstep(.68,.84,uCldCov)));
  }
  if(uCldOptics>.001) occlusion=mix(occlusion,cloudOpticalFootprint(ground),uCldOptics);
  return fade*(1.-litMask)*occlusion*mix(vec3(1.,.91,.76),vec3(1.,.97,.92),uCldOptics);
}
`;

/**
 * Evaluates whether a world point (worldX, worldZ) sits beneath a cloud gap along ENV.key.dir:
 * bright sky / thin opening bordering denser cloud.
 * Returns 0 in clear sky (coverage <= 0.14), uniform flat layers, or solid overcast.
 */
export function sampleCloudGap(env, worldX, worldZ, t = 0) {
  if (!env || !env.cloud || !env.key || !env.key.dir) return 0;
  const cov = clamp01(env.cloud.coverage ?? 0);
  if (cov <= CLEAR_SKY_CLOUD_FLOOR || cov >= 0.96) return 0;

  const dir = env.key.dir;
  if (!(dir.y > 0.01)) return 0;
  const densityFn = env.cloud.density;
  if (typeof densityFn !== 'function') return 0;

  // Project ground point up along key light ray to cloud layer
  const invY = 1 / Math.max(0.25, dir.y);
  const u0 = (worldX + dir.x * CLOUD_ALT * invY) * CLOUD_UV_SCALE;
  const v0 = (worldZ + dir.z * CLOUD_ALT * invY) * CLOUD_UV_SCALE;

  return cloudGapAt(densityFn,u0,v0,t,dir.x,dir.z,CLOUD_GAP_STEP);
}

function cloudGapAt(densityFn,u0,v0,t,dx,dz,s) {
  // Align the fixed-size stencil along & across horizontal key direction.
  const hl = Math.hypot(dx, dz);
  const kx = hl > 1e-5 ? dx / hl : 1;
  const kz = hl > 1e-5 ? dz / hl : 0;

  const d0 = clamp01(densityFn(u0, v0, t));
  const dFwd = clamp01(densityFn(u0 + kx * s, v0 + kz * s, t));
  const dBack = clamp01(densityFn(u0 - kx * s, v0 - kz * s, t));
  const dSideA = clamp01(densityFn(u0 - kz * s, v0 + kx * s, t));
  const dSideB = clamp01(densityFn(u0 + kz * s, v0 - kx * s, t));

  const neighborMax = Math.max(dFwd, dBack, dSideA, dSideB);
  const bright = 1 - smoothstep(0.18, 0.86, d0);
  const border = smoothstep(0.24, 0.72, neighborMax);
  const contrast = smoothstep(0.05, 0.28, neighborMax - d0);

  return clamp01(bright * border * contrast);
}

/**
 * Pure per-frame key lighting state derived from ENV (zero allocations when `out` is provided).
 * Smoothly transitions directional light across sun/moon handover so there is zero pop when
 * ENV.key.body flips at shadowStrength === 0.
 */
export function computeKeyLightState(env, opts = null, out = null) {
  const o = out || {
    dir: { x: 0, y: 1, z: 0 },
    dlDir: { x: 0, y: 1, z: 0 },
    color: [1, 1, 1],
    shaftColor: [1, 1, 1],
    shadowAng: 0,
    shadowAng2: 0,
    shadowStrength: 0,
    handoverK: 0,
    castStr: 0,
    dlIntensity: 0.4,
    hemiIntensity: 0.5,
    keyWarmth: 0,
    cloudShadowStrength: 0,
    cloudProjX: 0,
    cloudProjZ: 0,
    shaftBase: 0,
    dayContrast: 0, gradeContrast: 0, cloudOptics: 0,
  };

  const c = opts || {};
  const outd = c.outd !== false;
  const mapId = Number.isFinite(c.map) ? c.map : 0;
  const wx = c.wx || null;
  const tod = c.tod || null;

  const key = env && env.key ? env.key : null;
  const kDir = key && key.dir ? key.dir : { x: 0, y: 1, z: 0 };
  const kLen = Math.hypot(kDir.x, kDir.y, kDir.z) || 1;
  const dx = kDir.x / kLen, dy = kDir.y / kLen, dz = kDir.z / kLen;

  o.dir.x = dx; o.dir.y = dy; o.dir.z = dz;

  const shStr = clamp01(key && Number.isFinite(key.shadowStrength) ? key.shadowStrength : 0);
  o.shadowStrength = shStr;

  // Smooth handover weight: reaches 0 whenever shadowStrength hits 0 (sun/moon flip),
  // gliding dlDir smoothly through zenith (0, 1, 0) so directional shading never pops.
  const handoverK = smoothstep(0.0, 0.25, shStr);
  o.handoverK = handoverK;
  const ddx = dx * handoverK;
  const ddy = 1 + (dy - 1) * handoverK;
  const ddz = dz * handoverK;
  const dlLen = Math.hypot(ddx, ddy, ddz) || 1;
  o.dlDir.x = ddx / dlLen;
  o.dlDir.y = ddy / dlLen;
  o.dlDir.z = ddz / dlLen;

  // Unified shadow cast angles for ALL maps (0-6):
  //   shadowAng  : baked ground shadow azimuth (lighting.js)
  //   shadowAng2 : stencil sprite shadow rotation (SSH, player pls, companions)
  o.shadowAng = Math.atan2(-dz, -dx);
  o.shadowAng2 = Math.atan2(dz, -dx);

  const flash = clamp01(env?.wx?.flash ?? 0);
  const rain = clamp01(env?.wx?.rain ?? 0);
  const mist = clamp01(env?.wx?.mist ?? 0);
  const cov = clamp01(env && env.cloud ? env.cloud.coverage : 0);
  const wxSun = wx && Number.isFinite(wx.sun) ? clamp01(wx.sun) : clamp01(1 - cov * 0.65 - rain * 0.3);
  const wxHemi = wx && Number.isFinite(wx.hemi) ? wx.hemi : 1;
  const todHemiI = tod && Number.isFinite(tod.hemiI) ? tod.hemiI : 0.7;
  const daylight = tod && Number.isFinite(tod.daylight) ? tod.daylight : smoothstep(-0.04, 0.28, env && env.sun ? env.sun.dir.y : 0);
  const twilight = tod && Number.isFinite(tod.twilight) ? tod.twilight : 0;

  // Key colour from ENV.key.color (honours ENV.events such as red moon / eclipse automatically)
  const kc = key && key.color ? key.color : [1, 1, 1];
  o.color[0] = kc[0]; o.color[1] = kc[1]; o.color[2] = kc[2];

  // Warmth for screen-space sun-side falloff derived from ENV.key.color + twilight
  // (cool silver moon stays neutral/cool, golden sun and warm sky events like red_moon warm up naturally)
  const colorWarm = clamp01((kc[0] - kc[2]) * 2.1);
  const isMoon = key && key.body === 'moon';
  o.keyWarmth = clamp01(isMoon ? colorWarm * 0.85 : (0.30 + 0.55 * twilight + 0.35 * colorWarm));

  // Scene light intensities (preserves Station 01 relay balance; unified across maps 3-6)
  const keyI = Math.max(0, key && Number.isFinite(key.intensity) ? key.intensity : 0);
  const dayContrast=outd ? clearSunContrast(env,wx) : 0;
  o.dayContrast=dayContrast;
  o.gradeContrast=experimentDayGrade(mapId)?dayContrast:0;
  // Keep physical sun/fill contrast shared; only the experiment gets an
  // extra honey-warm source beyond the authored TOD colour.
  const warmth=o.gradeContrast*(1-smoothstep(.30,.63,dy));
  o.color[1]*=1-.045*warmth;
  o.color[2]*=1-.17*warmth;
  if (outd) {
    const profile = getMapEnv(mapId);
    const station = profile.biome === 'station';
    const hemiScale = station ? 0.96 : 1.12;
    const dlScale = station ? 1.0 : profile.camera === 'iso' ? 1.26 : 0.96;
    const shade = daylightAdaptation(env) * (moisture.state(mapId)?.profile.canopy ?? 0);
    o.hemiIntensity = hemiScale * todHemiI * wxHemi * (1-.10*shade) * (1-.28*dayContrast) + flash * 1.2;
    o.dlIntensity = dlScale * keyI * (1-.31*shade) * (1+.20*dayContrast) + flash * 1.6;
  } else {
    o.hemiIntensity = 0.5;
    o.dlIntensity = 0.4;
  }

  // Cast shadow strength (fade cleanly to 0 at handover, soften under cloud/rain, snap on lightning)
  o.castStr = outd ? clamp01(shStr * (0.20 + wxSun * 0.85 + flash * 0.65)) : 0;

  // Cloud shadow strength & key-projected offset (zero in clear sky, zero at handover, fades in solid overcast)
  const clClear = smoothstep(CLEAR_SKY_CLOUD_FLOOR, 0.28, cov);
  const clSolid = 1 - smoothstep(0.72, 0.96, cov);
  const clBody = isMoon ? 0.26 : (0.45 + .11 * highDayShaftWeight(env) * (1-smoothstep(.68,.84,cov))) * (1 - .72 * mist);
  const clRain = 1 - rain * 0.75;
  const legacyShadow=clBody * clClear * clSolid * clRain * handoverK;
  o.cloudOptics=outd?cloudOpticalDayWeight(env):0;
  // WX 'clear' is not literally cloudless (coverage .10); the visible sky
  // still has sparse cumulus. Permit opaque bodies to interrupt direct
  // light, while cloudless/overcast, mist/storm and night stay honest.
  const sparse=smoothstep(.025,.28,cov);
  const opticalShadow=(.22+.47*sparse)*smoothstep(.025,.105,cov)*clSolid*
    (1-.84*mist)*(1-.80*rain)*handoverK;
  o.cloudShadowStrength=outd ? legacyShadow+(opticalShadow-legacyShadow)*o.cloudOptics : 0;

  // Cloud shadow horizontal projection along key light direction (capped to avoid horizon stretch)
  const projScale = CLOUD_ALT / Math.max(0.25, dy);
  o.cloudProjX = dx * projScale;
  o.cloudProjZ = dz * projScale;

  // Shaft master envelope: zero in clear sky, zero at handover, fades in heavy rain and dense mist
  const wxShaft = wx && Number.isFinite(wx.shaft) ? wx.shaft : 1;
  // In cloudy/misty weather WX.shaft can be modest (0.35), while clearGate=0 already suppresses clear sky.
  // Keep strong crepuscular presence when gaps exist, while scaling smoothly with weather & key strength.
  const weatherShaft = Math.max(wxShaft, clClear * (1 - rain) * 0.65);
  const bodyMul = isMoon ? 0.88 : (0.55 + 0.55 * daylight);
  const eventShaftScale = key && Number.isFinite(key.shaftScale) ? Math.max(0, key.shaftScale) : 1;
  o.shaftBase = outd
    ? clamp01(shStr * clClear * clSolid * weatherShaft * bodyMul * (1 - rain) * (1 - 0.87 * smoothstep(0.25, 1, mist)) * eventShaftScale)
    : 0;

  // Shaft tint: blends base TOD shaft colour with ENV.key.color so ENV.events tint shafts naturally
  const hasEvents = env && Array.isArray(env.events) && env.events.length > 0;
  if (Number.isFinite(tod?.shaftC?.r) && !hasEvents) {
    o.shaftColor[0] = tod.shaftC.r;
    o.shaftColor[1] = tod.shaftC.g;
    o.shaftColor[2] = tod.shaftC.b;
  } else {
    // Derive from ENV.key.color with a soft atmospheric lift toward sky/white
    o.shaftColor[0] = clamp01(kc[0] * 0.82 + 0.18);
    o.shaftColor[1] = clamp01(kc[1] * 0.82 + 0.18);
    o.shaftColor[2] = clamp01(kc[2] * 0.82 + 0.18);
  }

  return o;
}

function shaftOpacity(q, t, base, front, gap, dayWeight=0, shaftQuality=1) {
  // Lift partial openings, preserving zero energy at uniform cover and clear sky.
  const pulse = 0.82 + 0.18 * Math.sin(t * 0.5 + q.ph);
  const legacy=Math.min(0.26, q.b * 6.2 * pulse * base * front * Math.sqrt(gap));
  const daylight=Math.min(.12, q.b*5.2*base*front*smoothstep(.10,.80,gap))*clamp01(shaftQuality);
  return legacy+(daylight-legacy)*dayWeight;
}

export function createLightSystem() {
  const state = computeKeyLightState(null);
  const _shA = {};

  return {
    state,

    /**
     * Updates directional and hemisphere lights from the shared key.
     */
    updateLights(dt, t, { env, tod, wx, map, outd, dl, hemi }) {
      computeKeyLightState(env, { outd, map, tod, wx }, state);

      if (dl && hemi) {
        if (outd) {
          if (tod) {
            hemi.color.setHex(tod.skyHex);
            hemi.groundColor.setHex(tod.gndHex);
            const nativeDay=naturalDayFromEnv(env,wx);
            restoreDayDisplayHex(hemi.color,tod.skyHex,nativeDay);
            restoreDayDisplayHex(hemi.groundColor,tod.gndHex,nativeDay);
          } else if (env && env.sky) {
            hemi.color.setRGB(env.sky.zenith[0], env.sky.zenith[1], env.sky.zenith[2]);
          }
          // Skies supply cooler reflected fill; only the direct source gets amber.
          const cool=state.gradeContrast*(1-naturalDayFromEnv(env,wx));
          if(cool>0 && Number.isFinite(hemi.color.r)){
            hemi.color.r*=1-.085*cool; hemi.color.g*=1-.025*cool;
            hemi.groundColor.r*=1-.08*cool;
          }
          dl.color.setRGB(state.color[0], state.color[1], state.color[2]);
          hemi.intensity = state.hemiIntensity;
          dl.intensity = state.dlIntensity;
          dl.position.set(state.dlDir.x * 26, state.dlDir.y * 26, state.dlDir.z * 26);
        } else {
          hemi.intensity = 0.5;
          dl.intensity = 0.4;
          hemi.color.setHex(0x5a78a0);
          hemi.groundColor.setHex(0x16202b);
          dl.color.setHex(0x7090c0);
        }
      }
      return state;
    },

    /**
     * Updates post-shader screen-space key-side falloff (pu.uSun) and returns unified shadow state.
     */
    updateFrame(dt, t, { env, tod, wx, outd, hang, cam, pu }) {
      if (pu && pu.uSun && cam) {
        const e = cam.matrixWorld.elements;
        const rl = Math.hypot(e[0], e[2]) || 1;
        const lx = state.dir.x, ly = state.dir.y, lz = state.dir.z;
        const hl = Math.hypot(lx, lz);
        const side = hl > 0.001 ? (e[0] * lx + e[2] * lz) / (rl * hl) : 0;
        const cosEl = hl / Math.hypot(hl, ly);
        const cov = env && env.cloud ? env.cloud.coverage : 0;
        const k = outd && !hang ? state.shadowStrength * (0.30 + 0.70 * cosEl) * (1 - cov * 0.6) : 0;
        const w = state.keyWarmth;
        const uS = pu.uSun.value;
        const f = Math.min(1, dt * 2.5);
        uS.set(uS.x + (side - uS.x) * f, uS.y + (k - uS.y) * f, uS.z + (w - uS.z) * f);
      }
      return state;
    },

    /**
     * Updates post-shader ground cloud shadow uniforms for BOTH ortho (maps 0-2) and persp (maps 3-6).
     * Call AFTER aim() so camera matrices are current-frame.
     */
    updatePostCloud({ lights, player, env, outd, view, hang, map, cam, pu, el = 0, cdir, cpt, shaftQuality = 1, surfaceOwned=false }) {
      if (!pu || !cam) return;
      const per = (view > 0 || cam.isPerspectiveCamera === true) && !hang;
      if (pu.uRoadLights) {
        const slots = pu.uRoadLights.value, selected=[];
        slots.fill(0);
        // Station puddles already have their own reflection pass.
        if (outd && !hang && map != null && getMapEnv(map)?.biome === 'city' && lights && player) {
          for (const l of lights) {
            if (!l.cc || l.dyn || !((l.renderI??l.I) > 0)) continue;
            const dist = (l.x-player.x)**2 + (l.z-player.z)**2;
            if (dist >= 32*32) continue;
            let i = 0;
            while (i < slots.length && slots[i+2] > 0 &&
              (slots[i]-player.x)**2 + (slots[i+1]-player.z)**2 <= dist) i += 6;
            if (i === slots.length) continue;
            slots.copyWithin(i+6, i, slots.length-6);
            selected.splice(i/6,0,l);if(selected.length>6)selected.length=6;
            slots[i] = l.x; slots[i+1] = l.z; slots[i+2] = l.renderI??l.I;
            slots.set(l.cc, i+3);
          }
        }
        if(pu.uRoadOcclusion)updateCityRoadOcclusion(pu.uRoadOcclusion.value,selected);
      }
      // ENV already accounts for phase, altitude and weather attenuation.
      if (pu.uMoonReach) pu.uMoonReach.value = clamp01((env?.moon?.intensity ?? 0) / .58);
      if (pu.uHighSun) pu.uHighSun.value = outd && !hang ? daylightAdaptation(env) : 0;
      if(pu.uNaturalDay) pu.uNaturalDay.value=outd&&!hang?naturalDayFromEnv(env):0;
      if(pu.uSunContrast)pu.uSunContrast.value=outd&&!hang?state.gradeContrast:0;
      if(pu.uExperimentGrade)pu.uExperimentGrade.value=outd&&!hang&&experimentDayGrade(map)?1:0;
      if(pu.uNativeLighting)pu.uNativeLighting.value=outd&&!hang&&(sceneOwnsLighting(map)||surfaceOwned)?1:0;
      if (pu.uAir) pu.uAir.value.set(!outd ? 1 : hang ? 3 : 2,
        Math.min(1,env.wx.mist+(moisture.state(map)?.climate.haze || 0)), env.wx.storm, env.wx.fog);
      if (pu.uBeam) pu.uBeam.value.set(0,0,0,0);
      const on = outd && !hang && (per || cam.isOrthographicCamera);
      pu.ck.value = on ? state.cloudShadowStrength : 0;
      pu.uPer.value = on && per ? 1 : 0;
      if (pu.uCldOff) pu.uCldOff.value.set(env.cloud.offsetX, env.cloud.offsetZ);
      if (pu.uCldOct) pu.uCldOct.value = octavesForTier(env.quality?.tier);
      if (pu.uCldKey) pu.uCldKey.value.set(state.cloudProjX, state.cloudProjZ);
      if(pu.uCldOptics)pu.uCldOptics.value=on?state.cloudOptics:0;
      if(pu.uCldOrigin){
        // Section coordinates have artificial 1000-unit translations;
        // remove those offsets, never receiver or camera movement.
        const b=getMapEnv(map)?.bounds;
        pu.uCldOrigin.value.set(b?Math.round((b.x0+b.x1)/2000)*1000:0,b?Math.round((b.z0+b.z1)/2000)*1000:0);
      }
      if (pu.uCldCov) pu.uCldCov.value = env && env.cloud ? clamp01(env.cloud.coverage) : 0.1;
      if (pu.uGndY) pu.uGndY.value = Number.isFinite(el) ? el : 0;
      if (!on) return;
      cam.updateMatrixWorld();
      if (per || pu.uHasDepth?.value) {
        pu.uIV.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
        pu.uCP.value.setFromMatrixPosition(cam.matrixWorld);
      }
      if (per) {
        if (pu.uBeam && !surfaceOwned) {
          const beam = pu.uBeam.value, dir = state.dir;
          beam.set(dir.x,dir.y,dir.z,0).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
          if (beam.w > .15) {
            const x = .5 + .5 * beam.x / beam.w, y = .5 + .5 * beam.y / beam.w;
            const fade = 1 - smoothstep(.5,1.1,Math.hypot(x-.5,y-.5));
            const highDay=highDayShaftWeight(env);
            const quality=octavesForTier(env.quality?.tier)>1?clamp01(shaftQuality):0;
            const source=highDay>0 && quality>0 ? skyCloudGap(env) : 0;
            // Only the real open cloud edge may emit a daytime screen ray.
            const gate=1-highDay+highDay*source*quality;
            beam.set(x,y,state.shaftBase * fade * pu.uDay.value * gate,state.keyWarmth);
          } else beam.set(0,0,0,0);
        }
      } else if (cdir && cpt) {
        // Parallel light rays for an orthographic camera. A distant
        // vanishing point follows the projected key as the camera rotates.
        if (pu.uBeam) {
          const e = cam.matrixWorld.elements, d = state.dir;
          const dx=e[0]*d.x+e[1]*d.y+e[2]*d.z;
          const dy=e[4]*d.x+e[5]*d.y+e[6]*d.z;
          const aspect=(cam.right-cam.left)/(cam.top-cam.bottom);
          pu.uBeam.value.set(.5+4*dx/aspect,.5+4*dy,
            state.shaftBase*pu.uDay.value*smoothstep(.05,.5,dy)*(1-highDayShaftWeight(env)),state.keyWarmth);
        }
        cam.getWorldDirection(cdir);
        const gp = (nx, ny, o) => {
          cpt.set(nx, ny, 0).unproject(cam);
          const k = -cpt.y / cdir.y;
          return o.set(cpt.x + cdir.x * k, cpt.z + cdir.z * k);
        };
        gp(-1, -1, pu.g0.value);
        gp(1, -1, pu.gx.value).sub(pu.g0.value);
        gp(-1, 1, pu.gy.value).sub(pu.g0.value);
      }
    },

    /**
     * Updates all light shafts (persp maps 3-6 via shaftAim, iso maps 0-2 via shaftAimOrtho).
     * Every shaft is modulated by sampleCloudGap(ENV, x, z, t) -> zero shafts in clear sky or solid cloud.
     */
    updateShafts(dt, t, { env, outd, view, map, cam, pv, P, zn, SHAFT, NATM, cdir, shaftQuality=1, geometrySun=0, surfaceOwned=false }) {
      if (!SHAFT || !SHAFT.length) return;
      // Ground gaps cannot tell whether the visible moon has a cloud edge.
      // In sky views let the dome alone scatter moonlight through its banks.
      const base = (view > 0 && env.key?.body === "moon") || (surfaceOwned && env.key?.body==="sun") ? 0 : state.shaftBase * (env.key?.body==="sun" ? 1-clamp01(geometrySun) : 1);
      const dayWeight=highDayShaftWeight(env);
      const quality=clamp01(shaftQuality);
      const limit=1.15-.52*dayWeight;
      const lx = state.dir.x, ly = state.dir.y, lz = state.dir.z;
      const sr = state.shaftColor[0], sg = state.shaftColor[1], sb = state.shaftColor[2];
      const ce = cam.matrixWorld.elements;

      // The same sprites serve the city seafront, the low-camera maps and the
      // isometric maps. Retain legacy forest clearing lights only for non-solar key light.
      for (let i = 0; i < SHAFT.length; i++) {
        const q = SHAFT[i];
        q.s.visible = outd && base > .001 && (i < NATM || (env.key?.body !== 'sun' && getMapEnv(map).biome === 'forest'));
        if (!q.s.visible) q.s.material.opacity = 0;
      }
      if (base <= .001 || !outd) return;
      if (view > 0) {
        cam.getWorldDirection(cdir);
        const tanH = Math.tan(pv.fov * 0.00872665);
        const fwdAng = Math.atan2(cdir.z, cdir.x);
        let ai = 0, totalOpacity = 0;
        for (const q of SHAFT) {
          if (ai++ >= NATM) break;
          const sp = q.s.position;
          const needSpawn = q.pm !== map || (sp.x - P.x) ** 2 + (sp.z - P.z) ** 2 > 3600
            || (sp.x - ce[12]) * cdir.x + (sp.y - ce[13]) * cdir.y + (sp.z - ce[14]) * cdir.z < 0.5;
          if (needSpawn) {
            q.pm = map;
            // Pick best candidate among 6 angles so shafts preferentially sit at real cloud gaps
            let bestX = P.x, bestZ = P.z, bestGap = -1;
            for (let tries = 0; tries < 6; tries++) {
              // Stratify candidate angles so several shafts do not all
              // choose the same bright opening and bleach the landscape.
              const a = fwdAng + ((ai - 1 + Math.random()) / NATM - 0.5) * 1.55;
              const d = 16 + Math.random() * 34;
              const cx = P.x + Math.cos(a) * d;
              const cz = P.z + Math.sin(a) * d;
              const g = base > 0 ? sampleCloudGap(env, cx, cz, t) : 0;
              if (g > bestGap) { bestGap = g; bestX = cx; bestZ = cz; if (g > 0.55) break; }
            }
            sp.x = bestX;
            sp.z = bestZ;
            sp.y = (zn && zn.elev ? zn.elev(sp.x, sp.z) : 0) || 0;
          }
          if (!q.h0) { q.h0 = q.s.scale.y; q.w0 = q.s.scale.x; }
          const A = shaftAim(_shA, ce, sp.x, sp.y, sp.z, lx, ly, lz);
          if (A.ok) {
            const edge = (A.zc * tanH * 1.1 - A.yc) / Math.max(0.3, Math.cos(A.ang));
            const h = Math.max(q.h0 * 0.45, Math.min(q.h0 * 4, Math.min((edge + 0.2 * q.h0) / 0.75, A.len + 0.2 * q.h0)));
            q.s.scale.set(q.w0 * Math.sqrt(h / q.h0) * (1 + 0.72 * (env.wx?.mist ?? 0)), h, 1);
            q.s.center.y = 0.2 * q.h0 / h;
          }
          q.s.material.color.setRGB(sr, sg, sb);
          q.s.material.rotation = A.ang;
          const gap = (A.ok && base > 0.001) ? sampleCloudGap(env, sp.x, sp.z, t) : 0;
          q.s.material.opacity = A.ok ? shaftOpacity(q, t, base, A.front, gap, dayWeight, quality) : 0;
          totalOpacity += q.s.material.opacity;
        }
        // Additive sprites converge at the key. Limit their combined energy
        // when mist opens many gaps at once, independently of quality preset.
        if(totalOpacity>limit){
          for(let i=0;i<NATM;i++)SHAFT[i].s.material.opacity*=limit/totalOpacity;
        }
      } else {
        // Isometric / orthographic maps (0-2): project ENV.key.dir into screen space via shaftAimOrtho
        const A = shaftAimOrtho(_shA, ce, lx, ly, lz);
        let totalOpacity=0;
        for (let i = 0; i < SHAFT.length; i++) {
          const q = SHAFT[i];
          if (!q.s.visible) continue;
          const sp = q.s.position;
          if (i < NATM) {
            // Repeat world-fixed anchors beyond the viewport. Without rebasing,
            // returning from a perspective map leaves every shaft kilometres away.
            const x = Math.sin(q.ph) * 36, z = Math.cos(2.7 * q.ph) * 36;
            sp.x = x + 72 * Math.round((P.x - x) / 72);
            sp.z = z + 72 * Math.round((P.z - z) / 72);
            sp.y = zn?.elev?.(sp.x, sp.z) || 0;
            q.pm = null;
          }
          if (q.h0) { q.s.scale.set(q.w0, q.h0, 1); q.s.center.y = 0.2; q.h0 = 0; }
          q.s.material.color.setRGB(sr, sg, sb);
          q.s.material.rotation = A.ang;
          if (!A.ok) {
            q.s.material.opacity = 0;
          } else {
            const gap = sampleCloudGap(env, sp.x, sp.z, t);
            q.s.material.opacity = shaftOpacity(q, t, base, A.front, gap, dayWeight, quality);
          }
          totalOpacity+=q.s.material.opacity;
        }
        if(dayWeight>0 && totalOpacity>limit){
          // Existing night ortho beams were uncapped; transition smoothly.
          const scale=1-dayWeight+dayWeight*limit/totalOpacity;
          for(const q of SHAFT)q.s.material.opacity*=scale;
        }
      }
    },
  };
}
