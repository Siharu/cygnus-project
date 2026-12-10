// ===== DRIFTER — SHARED ATMOSPHERIC SKY, MOON PHASES & OCEAN =====
// One sky shader used by City Sea, Overlook, Meadow, Rain Road, Embankment and Title.
// Driven continuously by sun elevation (uSun.y), moon direction/phase (uMoonDir, uMoonPhase, uMoonLight),
// weather cloud/rain occlusion and black-rain override.
export const SKY_GLSL = `
uniform float uDay,uTwil,uMoonPhase,uMoonLight,uBlack,uStarAngle;
uniform vec3 uSun,uMoonDir;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.3;a*=.5;}return s;}
vec3 skyCol(vec3 d,vec3 fog,float rain,float t){
 vec3 v=normalize(d);
 float y=max(v.y,0.);
 vec3 sDir=normalize(uSun),mDir=normalize(uMoonDir);
 float se=sDir.y;
 float dayK=smoothstep(-.02,.30,se);
 float lowK=smoothstep(-.10,.03,se)*(1.-smoothstep(.08,.34,se));
 float blueK=smoothstep(-.16,-.06,se)*(1.-smoothstep(-.025,.05,se));
 float goldK=smoothstep(.00,.11,se)*(1.-smoothstep(.20,.44,se));
 float nightK=1.-smoothstep(-.14,.02,se);
 vec2 sHz=normalize(vec2(sDir.x,sDir.z)+vec2(1e-5,0.));
 vec2 vHz=normalize(vec2(v.x,v.z)+vec2(1e-5,0.));
 float sunSide=clamp(dot(vHz,sHz)*.5+.5,0.,1.);
 // Elevation-driven zenith / mid / horizon bands (muted, post-collapse palette; stays below bloom blowout; no mustard-yellow)
 vec3 nTop=mix(vec3(.012,.018,.044),vec3(.026,.042,.088),uMoonLight);
 vec3 nMid=mix(vec3(.032,.046,.088),vec3(.068,.090,.162),uMoonLight);
 vec3 nHor=mix(vec3(.068,.088,.142),vec3(.145,.160,.255),uMoonLight);
 vec3 bTop=vec3(.034,.064,.160),bMid=vec3(.082,.122,.250),bHor=mix(vec3(.13,.16,.28),vec3(.34,.21,.30),pow(sunSide,2.8));
 vec3 tTop=vec3(.078,.118,.255),tMid=mix(vec3(.16,.17,.30),vec3(.34,.23,.33),pow(sunSide,1.4));
 vec3 tHor=mix(vec3(.26,.27,.39),vec3(.60,.33,.27),pow(sunSide,2.0));
 vec3 gMid=mix(vec3(.24,.40,.60),vec3(.56,.46,.42),pow(sunSide,2.0));
 vec3 gHor=mix(vec3(.44,.55,.67),vec3(.74,.52,.38),pow(sunSide,1.8));
 vec3 dTop=vec3(.11,.28,.54),dMid=vec3(.28,.49,.69),dHor=vec3(.52,.65,.76);
 vec3 top=mix(nTop,dTop,dayK); top=mix(top,bTop,blueK*.76); top=mix(top,tTop,lowK*.80);
 vec3 mid=mix(nMid,dMid,dayK); mid=mix(mid,gMid,goldK*.58); mid=mix(mid,bMid,blueK*.78); mid=mix(mid,tMid,lowK*.84);
 vec3 hor=mix(nHor,dHor,dayK); hor=mix(hor,gHor,goldK*.68); hor=mix(hor,bHor,blueK*.80); hor=mix(hor,tHor,lowK*.88);
 vec3 c=mix(hor,mid,smoothstep(0.,.18,y));
 c=mix(c,top,smoothstep(.14,.62,y));
 // Localized directional horizon glow on the sun's side (never blows out the whole sky)
 float hBand=exp(-y*10.5)*pow(sunSide,4.0);
 vec3 glowCol=mix(vec3(.66,.26,.28),vec3(.82,.44,.28),smoothstep(-.09,.07,se));
 glowCol=mix(glowCol,vec3(.86,.64,.44),smoothstep(.08,.26,se));
 glowCol=mix(glowCol,vec3(.84,.76,.66),smoothstep(.26,.44,se));
 c+=glowCol*hBand*(lowK*.32+goldK*.24+blueK*.22+dayK*.05)*(1.-rain*.80);
 // Solar Mie forward scatter aura (focused around the sun direction)
 float sDot=max(dot(v,sDir),0.);
 float sAura=pow(sDot,8.5)*smoothstep(-.05,.08,se)*(1.-rain*.86);
 vec3 auraCol=mix(vec3(.86,.44,.26),vec3(.92,.68,.44),smoothstep(.04,.24,se));
 auraCol=mix(auraCol,vec3(.92,.86,.76),smoothstep(.24,.44,se));
 c+=auraCol*sAura*(.11*dayK+.24*lowK+.20*goldK);
 // Subtle moonlit atmospheric scatter around the moon when above horizon
 float mIllum=.5*(1.-cos(uMoonPhase*6.2831853));
 float mUp=smoothstep(-.02,.12,mDir.y);
 float mDot=max(dot(v,mDir),0.);
 c+=vec3(.30,.36,.54)*pow(mDot,7.0)*mIllum*mUp*nightK*.24*(1.-rain*.88);
 // Overcast / rain desaturation & fog pull
 vec3 wetFog=mix(fog*1.15+vec3(.025,.035,.05),fog*1.05,dayK);
 c=mix(c,mix(wetFog,fog*.88,smoothstep(0.,.55,y)),rain*.82);
 // Black rain override
 vec3 blk=mix(vec3(.048,.038,.075),vec3(.016,.014,.030),smoothstep(0.,.5,y));
 c=mix(c,blk,clamp(uBlack,0.,1.)*.92);
 return c;
}
`;

export function createSkyUniforms(T, extra = {}) {
  return Object.assign({
    uT: { value: 0 },
    uFog: { value: new T.Color(0x0c1520) },
    uRain: { value: 0 },
    uFlash: { value: 0 },
    uCloud: { value: 0 },
    uBlack: { value: 0 },
    uDay: { value: 0 },
    uTwil: { value: 0 },
    uSun: { value: new T.Vector3(0.42, 0.20, 0.88).normalize() },
    uMoonDir: { value: new T.Vector3(-0.20, 0.22, 0.95).normalize() },
    uMoonPhase: { value: 0.44 },
    uMoonLight: { value: 0.8 },
    uStarAngle: { value: 0 },
  }, extra);
}

export function syncSkyUniforms(u, tod, W, t, fog = null) {
  u.uT.value = t;
  if (fog && u.uFog) u.uFog.value.copy(fog);
  const rain = W ? (W.rain || 0) : 0;
  const cloud = W ? (W.cloud || 0) : 0;
  const black = W ? (W.black || 0) : 0;
  const flash = W ? (W.flash || 0) : 0;
  u.uRain.value = Math.max(Math.min(1, rain), cloud * 0.82);
  u.uCloud.value = cloud;
  u.uBlack.value = black;
  u.uFlash.value = flash;
  if (tod) {
    u.uDay.value = tod.daylight;
    u.uTwil.value = tod.twilight;
    if (tod.sunDir) u.uSun.value.copy(tod.sunDir);
    if (tod.moonDir) u.uMoonDir.value.copy(tod.moonDir);
    u.uMoonPhase.value = tod.moonPhase;
    u.uMoonLight.value = tod.moonLight;
    u.uStarAngle.value = (tod.day * 0.25 + tod.hour * 0.261799) + t * 0.0018;
  }
}

// The shared sky dome (canonical +Z horizon; rotate mesh around Y only so y=0 stays level)
export function createSky(T, u) {
  if (!u.uDay) u.uDay = { value: 0 };
  if (!u.uTwil) u.uTwil = { value: 0 };
  if (!u.uSun) u.uSun = { value: new T.Vector3(0.42, 0.20, 0.88).normalize() };
  if (!u.uMoonDir) u.uMoonDir = { value: new T.Vector3(-0.20, 0.22, 0.95).normalize() };
  if (!u.uMoonPhase) u.uMoonPhase = { value: 0.44 };
  if (!u.uMoonLight) u.uMoonLight = { value: 0.8 };
  if (!u.uBlack) u.uBlack = { value: 0 };
  if (!u.uStarAngle) u.uStarAngle = { value: 0 };
  const sky = new T.Mesh(new T.SphereGeometry(500, 48, 28), new T.ShaderMaterial({
    uniforms: u, side: T.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uT,uRain,uFlash,uCloud;uniform vec3 uFog;varying vec3 d;${SKY_GLSL}
void main(){
 vec3 v=normalize(d);
 float y=max(v.y,0.);
 float cv=clamp(max(uCloud,uRain)*1.25,0.,1.);
 float clearSky=(1.-cv*.94)*(1.-uBlack*.92);
 vec3 sDir=normalize(uSun),mDir=normalize(uMoonDir);
 float se=sDir.y;
 float dayK=smoothstep(-.02,.30,se);
 float lowK=smoothstep(-.10,.03,se)*(1.-smoothstep(.08,.34,se));
 vec3 fog2=uFog*1.08+vec3(.035,.04,.065)*cv;
 vec3 c=skyCol(v,uFog,uRain,uT);

 // ---- Stars: gradual fade-in by sun elevation + slow celestial drift ----
 float starBase=(1.-smoothstep(-.145,-.015,se))*clearSky;
 float mDist=distance(v,mDir);
 float mIllum=.5*(1.-cos(uMoonPhase*6.2831853));
 if(starBase>.004&&y>.015){
  // Rotate sky ray slowly around a tilted pole for gentle sidereal drift
  float ca=cos(uStarAngle),sa=sin(uStarAngle);
  vec3 sv=vec3(v.x*ca-v.z*sa,v.y,v.x*sa+v.z*ca);
  sv=normalize(vec3(sv.x,sv.y*.92+sv.z*.39,-sv.y*.39+sv.z*.92));
  float sAz=atan(sv.x,sv.z),sEl=asin(clamp(sv.y,-1.,1.));
  vec2 sp1=vec2(sAz*130.,sEl*160.);
  vec2 sp2=vec2(sAz*235.,sEl*280.);
  float r1=h(floor(sp1)),r2=h(floor(sp2)+17.3);
  // Bright stars emerge first during blue hour; fainter field fills in at deep night
  float sBright=step(.9962,r1)*smoothstep(-.02,-.09,se);
  float sFaint=step(.9958,r2)*smoothstep(-.06,-.15,se)*.55;
  vec2 f1=fract(sp1)-.5,f2=fract(sp2)-.5;
  float p1=sBright*smoothstep(.45,.08,length(f1));
  float p2=sFaint*smoothstep(.44,.10,length(f2));
  float tw1=.65+.35*sin(uT*1.6+r1*90.),tw2=.7+.3*sin(uT*2.3+r2*120.);
  vec3 stTint=mix(vec3(.82,.88,1.),vec3(1.,.92,.82),fract(r1*37.));
  float mGlare=exp(-mDist*6.5)*mIllum*smoothstep(-.02,.10,mDir.y);
  float starMask=smoothstep(.02,.18,y)*(1.-mGlare*.65);
  c+=stTint*(p1*tw1+p2*tw2)*starMask*starBase*.95;
 }

 // ---- Phased Moon disc with real terminator & faint earthshine ----
 float mHoriz=smoothstep(-.018,.025,mDir.y)*smoothstep(-.008,.012,v.y);
 float mRad=.027;
 vec3 mRight=normalize(cross(mDir,vec3(0.,1.,0.)));
 vec3 mUp=cross(mRight,mDir);
 vec3 dv=v-mDir;
 vec2 mp=vec2(dot(dv,mRight),dot(dv,mUp))/mRad;
 float r2m=dot(mp,mp);
 // Atmospheric corona scales with illuminated fraction (new moon has no glow)
 float mHaloVis=mHoriz*mIllum*(1.-dayK*.88)*(1.-cv*.85)*(1.-uBlack*.9);
 c+=vec3(.44,.48,.66)*exp(-mDist*13.)*.28*mHaloVis;
 c+=vec3(.26,.30,.48)*exp(-mDist*5.0)*.08*mHaloVis;
 if(r2m<1.05&&mHoriz>.001){
  float disc=1.-smoothstep(.84,1.0,r2m);
  vec3 nM=vec3(mp.x,mp.y,sqrt(max(0.,1.-min(1.,r2m))));
  float pa=uMoonPhase*6.2831853;
  vec3 lM=normalize(vec3(sin(pa),.14*sin(pa),-cos(pa)));
  float ndl=dot(nM,lM);
  float term=smoothstep(-.07,.15,ndl);
  float maria=.76+.34*fb(mp*3.2+vec2(1.4,2.8))-.14*smoothstep(.45,.78,fb(mp*1.6-vec2(.6,1.1)));
  float limb=.84+.16*nM.z;
  vec3 litCol=mix(vec3(.92,.78,.64),vec3(.88,.89,.86),smoothstep(0.,.18,mDir.y))*maria*limb;
  vec3 earthshine=mix(vec3(.06,.08,.14),vec3(.12,.15,.22),maria)*limb*(1.-dayK*.85);
  vec3 mFace=mix(earthshine,litCol,term);
  float mOcc=disc*mHoriz*(1.-cv*.92)*(1.-uBlack*.92);
  // In daylight, dark side blends into bright blue sky (only lit crescent shows faintly)
  float dayAlpha=mix(1.,term*.45,dayK);
  c=mix(c,max(c*dayK*.7,mFace),mOcc*dayAlpha);
 }

 // ---- Sun disc & warm corona (rises and sets cleanly through y=0 without blowing out) ----
 float sDist=distance(v,sDir);
 float sHoriz=smoothstep(-.022,.020,sDir.y)*smoothstep(-.008,.010,v.y);
 float sCore=smoothstep(.030,.021,sDist);
 float sHalo=exp(-sDist*16.)*.26+exp(-sDist*5.5)*.08;
 vec3 sunHaloCol=mix(vec3(.92,.46,.28),vec3(.96,.78,.54),smoothstep(.02,.26,se));
 sunHaloCol=mix(sunHaloCol,vec3(.96,.90,.80),smoothstep(.26,.46,se));
 vec3 sunCoreCol=mix(vec3(.98,.72,.48),vec3(1.,.90,.74),smoothstep(.02,.26,se));
 sunCoreCol=mix(sunCoreCol,vec3(1.,.97,.90),smoothstep(.26,.44,se));
 float sVis=sHoriz*(1.-cv*.88)*(1.-uBlack*.94);
 c+=sunHaloCol*sHalo*(1.+lowK*.28)*sVis;
 c=mix(c,sunCoreCol,sCore*sHoriz*(1.-cv*.94)*(1.-uBlack*.96));

 // ---- Clouds: side-lit from whichever body is active (sun or moon) ----
 vec3 actL=se>-.04?sDir:mDir;
 float vAz=atan(v.x,v.z);
 vec2 q=vec2(vAz*2.5,y*14.5);
 float cl0=fb(q+vec2(uT*.010,0.));
 float cl=smoothstep(.76-cv*.68,.97-cv*.55,cl0+cv*.28);
 if(cl>.004&&y>.01){
  // Step cloud sample toward the active light's azimuth/altitude for directional side-lighting
  vec2 lStep=vec2(clamp(actL.x-v.x,-.35,.35)*.45,clamp(actL.y-y,-.12,.22)*.55);
  float clL=fb(q+vec2(uT*.010,0.)+lStep);
  float litEdge=clamp(.5+(cl0-clL)*2.4,0.,1.);
  float fwd=pow(max(dot(v,actL),0.),4.0);
  // Cloud dark underside vs lit rim across night / blue hour / twilight / day
  vec3 nUnder=mix(vec3(.032,.038,.068),fog2*.75,cv*.6);
  vec3 nRim=mix(vec3(.09,.11,.19),vec3(.30,.33,.46),uMoonLight)*(.4+.6*fwd);
  vec3 tUnder=mix(vec3(.24,.20,.32),fog2*.85,cv*.5);
  vec3 tRim=mix(vec3(.88,.54,.44),vec3(.98,.72,.52),fwd);
  vec3 dUnder=mix(vec3(.56,.64,.72),vec3(.44,.50,.57),cv*.65);
  vec3 dRim=mix(vec3(.93,.94,.95),vec3(.74,.78,.82),cv*.55);
  vec3 cUnder=mix(nUnder,dUnder,dayK); cUnder=mix(cUnder,tUnder,lowK*.85);
  vec3 cRim=mix(nRim,dRim,dayK);       cRim=mix(cRim,tRim,lowK*.88);
  vec3 cc=mix(cUnder,cRim,clamp(litEdge*.85+fwd*.35,0.,1.));
  cc=mix(cc,vec3(.04,.035,.06),uBlack*.88);
  c=mix(c,cc,cl*(.80+.16*cv)*smoothstep(.012,.09,y));
 }
 c=mix(c,fog2*.88,smoothstep(.55,1.,cv)*.48*smoothstep(.0,.5,y));

 // Heavy overcast / rain storm deck
 float cd=smoothstep(.45,1.,cv);
 if(cd>.005&&y>.002){
  vec2 q2=vec2(vAz*3.+uT*.008,y*8.);
  float bil=fb(q2*vec2(1.,1.5)+vec2(2.,7.))*.65+fb(q2*vec2(2.6,3.4)+vec2(uT*.02,1.))*.35;
  float lit=fb(q2*vec2(.8,1.2)+vec2(-uT*.006,19.));
  vec3 bellyBase=mix(vec3(.032,.042,.062),vec3(.30,.36,.43),dayK);
  vec3 belly=mix(bellyBase,fog2*.68,smoothstep(.2,.8,lit));
  vec3 crest=mix(fog2*1.20+vec3(.04,.05,.065),vec3(.72,.78,.84),dayK*.62);
  vec3 storm=mix(mix(belly,crest,smoothstep(.35,.85,bil)),vec3(.035,.028,.055),uBlack*.85);
  c=mix(c,storm,cd*smoothstep(.0,.05,y)*(.62+.35*smoothstep(.3,.7,bil)));
 }
 if(y<.18){
  float lo=smoothstep(.64-cv*.28,.82-cv*.20,fb(q*vec2(1.7,2.4)+vec2(-uT*.018,4.)));
  vec3 loCol=mix(mix(vec3(.07,.07,.12),vec3(.48,.52,.58),dayK),vec3(.52,.36,.44),lowK*.75);
  loCol=mix(loCol,vec3(.03,.025,.05),uBlack*.88);
  c=mix(c,loCol,lo*.48*smoothstep(.0,.03,y)*(1.-smoothstep(.07,.17,y)));
 }
 c+=uFlash*vec3(.35,.38,.5)*(.4+cl);
 // Subtle screen-space dither to prevent 8-bit sky gradient banding
 c+=(h(gl_FragCoord.xy+fract(uT)*7.)-.5)/255.;
 gl_FragColor=vec4(c,1.);}`,
  }));
  sky.renderOrder = -200; sky.frustumCulled = false; return sky;
}

export function createSea({ T, grp, ox, oz, water, pierW, pierEnd, aniso = 8 }) {
  const u = createSkyUniforms(T, { uShore: { value: oz + water } });
  const sky = createSky(T, u);
  grp.add(sky);

  const sea = new T.Mesh(new T.PlaneGeometry(1800, 900).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: u, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float uT,uRain,uFlash,uCloud,uShore;uniform vec3 uFog;varying vec3 w;${SKY_GLSL}
void main(){
 float coast=uShore+.9+sin(w.x*.13)*.75+sin(w.x*.047+2.)*.55+(n(vec2(w.x*.31,3.))-.5)*1.3;   // an uneven waterline
 float tide=sin(uT*.62+n(vec2(w.x*.05,7.))*5.)*.5+.5;                                      // the wash running up and back
 float off=w.z-coast+tide*1.5;
 vec3 v=normalize(w-cameraPosition);float dist=length(w-cameraPosition);
 float fade=1./(1.+dist*.012);
 vec2 p=w.xz;
 float a=n(p*vec2(.16,.52)+vec2(uT*.22,-uT*.55)),b=n(p*vec2(.42,1.1)+vec2(-uT*.35,-uT*.8)),s=n(p*vec2(.055,.15)+vec2(0.,-uT*.17));
 float wave=((a-.5)*.9+(b-.5)*.55+(s-.5))*(.25+fade);
 vec3 r=reflect(v,normalize(vec3((a-.5)*.16*fade,1.,(b+a-1.)*.2*fade)));r.y=abs(r.y);
 vec3 sDir=normalize(uSun),mDir=normalize(uMoonDir);
 float se=sDir.y;
 float dayK=smoothstep(-.04,.28,se);
 float lowK=smoothstep(-.15,.02,se)*(1.-smoothstep(.06,.32,se));
 float cv=clamp(max(uCloud,uRain)*1.25,0.,1.);
 vec3 deep=mix(vec3(.016,.034,.062)*mix(.72,1.1,uMoonLight),vec3(.04,.15,.25),dayK);
 deep=mix(deep,vec3(.06,.08,.14),lowK*.55);
 deep=mix(deep,vec3(.015,.012,.025),uBlack*.8);
 float fr=.12+.88*pow(1.-clamp(-v.y,0.,1.),4.);
 vec3 c=mix(deep,skyCol(r,uFog,uRain,uT),fr);
 c+=wave*mix(vec3(.045,.055,.085),vec3(.08,.11,.15),dayK);
 // Sun and Moon specular paths on water (both read canonical uSun / uMoonDir)
 float gl=smoothstep(.54,.92,n(p*vec2(.9,2.6)+vec2(uT*.6,-uT*1.3))*.6+a*.4);
 float mIllum=.5*(1.-cos(uMoonPhase*6.2831853));
 float mUp=smoothstep(0.,.10,mDir.y)*mIllum*(1.-dayK*.88)*(1.-cv*.9)*(1.-uBlack*.9);
 float mCol=exp(-pow((v.x-v.z*mDir.x/max(.18,mDir.z))*(9.-4.*fade),2.));
 c+=vec3(.78,.82,.94)*mCol*(gl*.85+.10)*smoothstep(0.,6.,off)*mUp;
 float sUp=smoothstep(-.02,.08,sDir.y)*(1.-cv*.88)*(1.-uBlack*.92);
 float sCol=exp(-pow((v.x-v.z*sDir.x/max(.18,sDir.z))*(6.5-2.8*fade),2.));
 vec3 sPathCol=mix(vec3(.98,.58,.36),vec3(1.,.95,.84),smoothstep(.02,.30,se));
 c+=sPathCol*sCol*(gl*.98+.15)*smoothstep(0.,6.,off)*sUp;
 float edge=off+(n(vec2(w.x*.9,uT*.3))-.5)*1.1;
 float roll=fract(uT*.085+n(vec2(w.x*.04,1.))*.5);
 float f1=smoothstep(1.1,.25,edge)*smoothstep(-.35,.2,edge),f2=smoothstep(.9,0.,abs(edge-1.-(1.-roll)*12.))*roll;
 float lace=.45+.55*n(p*2.4+vec2(0.,uT*.9));
 float foam=clamp((f1+f2*.8)*lace,0.,1.);
 c=mix(mix(vec3(.10,.11,.14),vec3(.32,.34,.33),dayK),c,smoothstep(0.,7.,off));   // shallows take the colour of the sand
 c=mix(c,mix(vec3(.48,.52,.64),vec3(.86,.90,.93),dayK),foam);
 c=mix(c,skyCol(vec3(v.x,.008,v.z),uFog,uRain,uT),smoothstep(90.,520.,dist));
 c+=uFlash*.12;
 float alpha=smoothstep(-.1,5.5,off);
 float sheet=smoothstep(-.25,.25,off)*.34;                         // the thin film at the leading edge
 float wet=smoothstep(-2.8,-.2,w.z-coast)*(1.-step(0.,off))*.34;   // sand the last wave left dark
 alpha=max(max(alpha,sheet),foam*.9*step(-.35,edge));
 if(off<0.&&foam<.01){c=vec3(.025,.03,.065);alpha=wet;}
 gl_FragColor=vec4(c,alpha);}`,
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor,
  }));
  // drawn after the painted sand (-100) and before the pier, starting a little way up the beach
  sea.position.set(ox, -.02, oz + water - 5 + 450); sea.renderOrder = -99.5; sea.frustumCulled = false; grp.add(sea);

  const pierObj = pier({ T, grp, ox, oz, water, pierW, pierEnd, aniso });
  return {
    update(t, cam, view, fog, rain, flash, cloud = 0, tod = null, black = 0) {
      sky.visible = view > .001; sky.position.copy(cam);
      syncSkyUniforms(u, tod, { rain, cloud, flash, black }, t, fog);
      pierObj.update(t, tod, rain, cloud, black);
    },
  };
}

// ---------- the pier ----------
// Weathered planks with static contact AO, plus a dynamic shadow overlay re-baked when the active body moves >= ~3 deg.
function pier({ T, grp, ox, oz, water, pierW, pierEnd, aniso }) {
  let a = 0x91E7;
  const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (p, q) => p + R() * (q - p);
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const texture = c => { const t = new T.CanvasTexture(c); t.anisotropy = aniso; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  const grain = (g, x, y, w, h, n) => {            // fibres running along x
    for (let i = 0; i < n; i++) {
      const gy = y + rr(1, h - 1), gx = x + rr(-20, w), len = rr(w * .12, w * .7), bend = rr(-2.5, 2.5);
      g.strokeStyle = R() < .62 ? `rgba(14,8,8,${rr(.18, .55)})` : `rgba(214,188,164,${rr(.07, .22)})`; g.lineWidth = rr(.6, 2);
      g.beginPath(); g.moveTo(gx, gy); g.bezierCurveTo(gx + len * .33, gy + bend, gx + len * .66, gy - bend, gx + len, gy + rr(-1.5, 1.5)); g.stroke();
    }
  };

  // deck: canvas top = north end, one canvas for the whole length
  const z0 = water - 9, len = pierEnd - z0, W = 512, H = 2048, sx = W / (pierW * 2), sz = H / len;
  const [dc, g] = canvas(W, H);
  const X = x => (x + pierW) * sx, Z = z => (z - z0) * sz;
  g.fillStyle = '#070508'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H;) {
    const d = rr(.55, .82) * sz, gap = rr(2.5, 5.5), l = rr(.78, 1.16), warm = rr(-7, 10);
    const joint = R() < .38 ? rr(.28, .72) * W : 0;                        // some boards are two shorter ones
    for (const [bx, bw] of joint ? [[0, joint - 2], [joint + 2, W - joint - 2]] : [[0, W]]) {
      const x = bx + rr(0, 5), w = bw - rr(4, 9), k = l * rr(.9, 1.1);
      g.save(); g.beginPath(); g.moveTo(x, y + rr(0, 2)); g.lineTo(x + w, y + rr(0, 2)); g.lineTo(x + w - rr(0, 4), y + d - gap); g.lineTo(x + rr(0, 4), y + d - gap - rr(0, 2)); g.closePath(); g.clip();
      const base = g.createLinearGradient(0, y, 0, y + d - gap);          // a slightly cupped board
      const c = v => `rgb(${(96 + warm) * k * v | 0},${78 * k * v | 0},${(70 - warm * .4) * k * v | 0})`;
      base.addColorStop(0, c(.72)); base.addColorStop(.5, c(1)); base.addColorStop(.86, c(1.08)); base.addColorStop(1, c(.9));
      g.fillStyle = base; g.fillRect(x - 4, y - 4, w + 8, d + 8);
      grain(g, x, y, w, d - gap, 34);
      if (R() < .45) {                                                     // knot, with the grain going round it
        const kx = x + rr(20, w - 20), ky = y + rr(6, d - gap - 6);
        for (let i = 4; i >= 0; i--) { g.strokeStyle = `rgba(16,9,8,${.5 - i * .08})`; g.lineWidth = 1.3; g.beginPath(); g.ellipse(kx, ky, 4 + i * 5, 2 + i * 1.7, 0, 0, 7); g.stroke(); }
        g.fillStyle = '#1b100e'; g.beginPath(); g.ellipse(kx, ky, 4, 2.4, 0, 0, 7); g.fill();
      }
      for (let i = 0; i < 2; i++) if (R() < .5) {                          // split running in from an end
        let cx = i ? x + w : x, cy = y + rr(5, d - gap - 5); g.strokeStyle = 'rgba(5,3,4,.85)'; g.lineWidth = rr(1.4, 3); g.beginPath(); g.moveTo(cx, cy);
        for (let j = 0; j < 4; j++) { cx += (i ? -1 : 1) * rr(8, 28); cy += rr(-2.5, 2.5); g.lineTo(cx, cy); } g.stroke();
      }
      g.fillStyle = 'rgba(206,196,226,.22)'; g.fillRect(x, y + d - gap - 3.5, w, 2.5);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, y, w, 4);
      for (const nx of [x + 14, x + w - 14]) for (const ny of [y + d * .24, y + d * .64]) {   // nails and their rust
        g.fillStyle = 'rgba(92,38,22,.38)'; g.beginPath(); g.ellipse(nx, ny + 4, 4, 8, 0, 0, 7); g.fill();
        g.fillStyle = '#0d0a0c'; g.beginPath(); g.arc(nx, ny, 3.2, 0, 7); g.fill();
        g.fillStyle = 'rgba(214,200,214,.45)'; g.fillRect(nx - 1, ny + .6, 2.4, 1.6);
      }
      g.restore();
    }
    y += d;
  }
  const spot = (x, y, rx, ry, c) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  for (let i = 0; i < 90; i++) spot(rr(0, W), rr(0, H), rr(25, 110), rr(14, 60), 'rgba(8,10,16,.42)');          // damp and grime
  for (let i = 0; i < 45; i++) spot(rr(0, W), rr(H * .15, H), rr(20, 80), rr(6, 20), 'rgba(122,118,170,.24)');   // wet patches holding the sky
  for (let i = 0; i < 50; i++) spot(R() < .5 ? rr(0, 60) : rr(W - 60, W), rr(0, H), rr(14, 46), rr(10, 40), 'rgba(52,72,46,.4)');   // moss along the edges
  const posts = []; for (let z = water; z <= pierEnd; z += 4.1) posts.push(z);
  for (const side of [-1, 1]) {                    // static contact occlusion gathered right under the rails & post bases
    const edge = g.createLinearGradient(X(side * pierW), 0, X(side * (pierW - 1.0)), 0);
    edge.addColorStop(0, 'rgba(2,2,8,.42)'); edge.addColorStop(1, 'rgba(2,2,8,0)'); g.fillStyle = edge; g.fillRect(side < 0 ? 0 : W - 1.0 * sx, Z(water), 1.0 * sx, H);
    for (const z of posts) spot(X(side * (pierW - .05)), Z(z), .70 * sx, .70 * sz, 'rgba(0,0,0,.75)');
  }
  g.globalCompositeOperation = 'destination-in';   // the landward end sinks into the sand
  const into = g.createLinearGradient(0, 0, 0, Z(water - 5)); into.addColorStop(0, 'rgba(0,0,0,0)'); into.addColorStop(1, '#000');
  g.fillStyle = into; g.fillRect(0, 0, W, H);

  const deckMat = new T.MeshBasicMaterial({ map: texture(dc), alphaTest: .35, fog: true });
  const deck = new T.Mesh(new T.PlaneGeometry(pierW * 2, len).rotateX(-Math.PI / 2), deckMat);
  deck.position.set(ox, 0, oz + z0 + len / 2); deck.renderOrder = -97; deck.frustumCulled = false; grp.add(deck);

  // Dynamic directional cast shadows across the pier deck (re-baked only when active light moves >= ~3 deg)
  const SW = 256, SH = 1024, ssx = SW / (pierW * 2), ssz = SH / len;
  const SX = x => (x + pierW) * ssx, SZ = z => (z - z0) * ssz;
  const [shC, sg] = canvas(SW, SH);
  const shTex = new T.CanvasTexture(shC); shTex.minFilter = shTex.magFilter = T.LinearFilter; shTex.generateMipmaps = false;
  const deckShMat = new T.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0.72, depthWrite: false, fog: true });
  const deckSh = new T.Mesh(new T.PlaneGeometry(pierW * 2, len).rotateX(-Math.PI / 2), deckShMat);
  deckSh.position.set(ox, .018, oz + z0 + len / 2); deckSh.renderOrder = -96.8; deckSh.frustumCulled = false; grp.add(deckSh);

  let lastLX = 0, lastLY = 1, lastLZ = 0, lastBakeT = -999, hasBaked = false;
  function bakeDeckShadows(lx, ly, lz, soft = 0.5, shRGB = [5, 8, 18]) {
    sg.clearRect(0, 0, SW, SH);
    const invY = Math.min(3.2, 0.78 / Math.max(0.18, ly));
    const dx = -lx * invY, dz = -lz * invY;
    const cast = (x, z, h) => [SX(x + h * dx), SZ(z + h * dz)];
    const line = (p, q, w) => { sg.lineWidth = w; sg.beginPath(); sg.moveTo(p[0], p[1]); sg.lineTo(q[0], q[1]); sg.stroke(); };
    sg.save();
    sg.filter = `blur(${(1.6 + soft * 2.4).toFixed(1)}px)`;
    sg.strokeStyle = `rgba(${shRGB[0]},${shRGB[1]},${shRGB[2]},.72)`;
    sg.lineCap = 'butt';
    for (const side of [-1, 1]) {
      const x = side * (pierW - .12);
      for (const z of posts) line([SX(x), SZ(z)], cast(x, z, 1.45), .38 * ssx);
      line(cast(x, water + .5, 1.05), cast(x, pierEnd, 1.05), .15 * ssx);
    }
    line(cast(-pierW, pierEnd, 1.0), cast(pierW, pierEnd, 1.0), .15 * ssx);
    for (let x = -pierW; x <= pierW + .1; x += pierW / 2) line([SX(x), SZ(pierEnd)], cast(x, pierEnd, 1.35), .32 * ssx);
    sg.restore();
    // Fade shadow out smoothly where deck sinks into beach sand
    sg.save();
    sg.globalCompositeOperation = 'destination-in';
    const fadeIn = sg.createLinearGradient(0, 0, 0, SZ(water - 4)); fadeIn.addColorStop(0, 'rgba(0,0,0,0)'); fadeIn.addColorStop(1, '#000');
    sg.fillStyle = fadeIn; sg.fillRect(0, 0, SW, SH);
    sg.restore();
    shTex.needsUpdate = true;
    lastLX = lx; lastLY = ly; lastLZ = lz; hasBaked = true;
  }

  // shadow and broken reflection on the water: wider than the deck, shifted dynamically away from active light
  const [sc2, s] = canvas(256, 1024), wide = pierW * 2 + 8, long = pierEnd - water + 4;
  for (let y = 0; y < 1024; y += 3) {
    const wob = Math.sin(y * .09) * 5 + Math.sin(y * .031) * 7, l = 256 / wide;
    const x0 = (wide / 2 - pierW - 1.5) * l + wob + rr(-5, 5), x1 = (wide / 2 + pierW + 1.5) * l + wob * .6 + rr(-5, 5);
    const q = s.createLinearGradient(x0 - 22, 0, x1 + 22, 0);
    q.addColorStop(0, 'rgba(1,3,10,0)'); q.addColorStop(.18, 'rgba(1,3,10,.68)'); q.addColorStop(.82, 'rgba(1,3,10,.68)'); q.addColorStop(1, 'rgba(1,3,10,0)');
    s.fillStyle = q; s.fillRect(x0 - 22, y, x1 - x0 + 44, y > 940 ? 2 : 3);
  }
  const shadeMat = new T.MeshBasicMaterial({ map: texture(sc2), fog: false, depthWrite: false, depthTest: false,
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const shade = new T.Mesh(new T.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), shadeMat);
  shade.position.set(ox, -.01, oz + water + long / 2); shade.renderOrder = -98; shade.frustumCulled = false; grp.add(shade);

  // timber: one grain texture, tinted per face so every beam has a lit side, a dim side and a bright top
  const [wc, w] = canvas(256, 64); w.fillStyle = '#75605a'; w.fillRect(0, 0, 256, 64); grain(w, 0, 0, 256, 64, 90);
  for (let i = 0; i < 26; i++) { w.fillStyle = `rgba(6,4,6,${rr(.2, .5)})`; w.fillRect(rr(0, 250), rr(0, 62), rr(6, 40), rr(1, 3)); }
  const along = texture(wc), up = texture(wc); up.center.set(.5, .5); up.rotation = Math.PI / 2;   // posts: grain runs upright
  const baseFaceHex = [0xb0a6c4, 0x4a4452, 0xe6dcf6, 0x241f28, 0xf2e8ff, 0x6a6070];
  const faces = map => baseFaceHex.map(color => {
    const m = new T.MeshBasicMaterial({ map, color, fog: true });
    m.userData.base = new T.Color(color);
    return m;
  });
  const beam = faces(along), pile = faces(up);
  const box = (bw, bh, bd, x, y, z, m, lean = 0) => { const o = new T.Mesh(new T.BoxGeometry(bw, bh, bd), m); o.position.set(ox + x, y, oz + z); o.rotation.z = lean; grp.add(o); return o; };
  const foam = new T.MeshBasicMaterial({ color: 0x4d5478, fog: true });
  const L = pierEnd - water, mid = (water + pierEnd) / 2;
  for (const side of [-1, 1]) {
    const x = side * (pierW + .12);
    box(.22, .42, L, side * (pierW + .06), -.22, mid, beam);                                  // fascia under the edge
    for (const z of posts) {
      const lean = rr(-.045, .045), h = rr(1.22, 1.42);
      box(.36, h + 1.5, .36, x, (h - 1.5) / 2, z, pile, lean);                                // post, carried down as a pile
      box(.46, .09, .46, x - Math.sin(lean) * (h + 1.5) / 2, h + .02, z, beam, lean);         // cap
      box(.46, .16, .46, x, 1.02, z, beam);                                                   // lashing at the rail
      box(.42, .04, .42, x, -1.43, z, foam);  // foam at the waterline
    }
    for (let i = 0; i + 1 < posts.length; i++) {  // rails sag a little between posts
      const za = posts[i], zb = posts[i + 1];
      box(.15, .13, zb - za, x, 1.05 + rr(-.035, .035), (za + zb) / 2, beam);
      if (R() < .8) box(.09, .09, zb - za, x, .56 + rr(-.04, .04), (za + zb) / 2, beam);
    }
    box(.15, .13, pierEnd - posts[posts.length - 1], x, 1.05, (pierEnd + posts[posts.length - 1]) / 2, beam);
  }
  box(pierW * 2 + .5, .42, .22, 0, -.22, pierEnd + .06, beam);
  for (let x = -pierW; x <= pierW + .1; x += pierW / 2) { box(.34, 2.7, .34, x, -.2, pierEnd + .24, pile); box(.44, .09, .44, x, 1.18, pierEnd + .24, beam); }
  box(pierW * 2 + .3, .13, .15, 0, .98, pierEnd + .24, beam);

  const allTimber = [...beam, ...pile];
  return {
    update(t, tod, rain, cloud, black) {
      const day = tod ? tod.daylight : 0;
      const tw = tod ? tod.twilight : 0;
      const ml = tod ? tod.moonLight : 0.8;
      const l = tod && tod.lightDir ? tod.lightDir : { x: 0.25, y: 0.35, z: 0.90 };
      const str = tod ? tod.shadowStrength : 0.8;
      const wxCover = Math.min(1, Math.max(rain * 0.85, Math.max(0, cloud - 0.35) * 0.9, black));
      // Re-bake deck cast shadows only when active light moves >= ~3 degrees (throttled)
      const lenL = Math.hypot(l.x, l.y, l.z) || 1;
      const nx = l.x / lenL, ny = l.y / lenL, nz = l.z / lenL;
      const dot = Math.max(-1, Math.min(1, nx * lastLX + ny * lastLY + nz * lastLZ));
      const ang = Math.acos(dot);
      if (!hasBaked || (ang >= 0.052 && (t - lastBakeT >= 0.25 || t < lastBakeT))) {
        lastBakeT = t;
        bakeDeckShadows(nx, ny, nz, tod ? tod.shadowSoftness : 0.5, tod ? tod.shadowRGB : [5, 8, 18]);
      }
      const shOp = str * (1 - wxCover * 0.78);
      deckSh.visible = shOp > 0.015;
      deckShMat.opacity = shOp;
      // Water shadow beneath pier drifts slightly away from active light
      shade.position.x = ox - nx * 1.6 * shOp;
      shadeMat.opacity = Math.max(0.28, 0.32 + 0.55 * shOp);
      // Harmonize deck & timber brightness with day / twilight / moon phase
      const nMul = 0.72 + 0.34 * ml;
      const r = (nMul * (1 - day) + 1.38 * day + tw * 0.28) * (1 - black * 0.45);
      const g2 = (nMul * (1 - day) + 1.32 * day + tw * 0.08) * (1 - black * 0.48);
      const b = (nMul * (1 - day) + 1.22 * day + tw * 0.04) * (1 - black * 0.38);
      deckMat.color.setRGB(r, g2, b);
      for (const m of allTimber) {
        const c0 = m.userData.base;
        m.color.setRGB(c0.r * r, c0.g * g2, c0.b * b);
      }
    },
  };
}
