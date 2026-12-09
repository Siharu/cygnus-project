// ===== DRIFTER — SKY AND OCEAN (south of the "???" city) =====
// Both are only seen once the camera has come round to face the water, so they cost nothing elsewhere.
//   const SEA = createSea({ T, grp, ox, oz, water, pierW, pierEnd })
//   SEA.update(t, camPos, view 0..1, fogColor, rain 0..1, flash 0..1, cloud 0..1)
export const SKY_GLSL = `
uniform float uDay,uTwil;
uniform vec3 uSun;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.3;a*=.5;}return s;}
const vec3 MOON=vec3(.2588,.2023,.9445);
vec3 skyCol(vec3 d,vec3 fog,float rain,float t){
 float y=max(d.y,0.);
 // Night palette
 vec3 nHor=mix(vec3(.30,.23,.38),fog*1.5,rain*.8),nMid=mix(vec3(.12,.13,.27),fog,rain*.8),nTop=vec3(.025,.035,.085);
 vec3 nCol=mix(nHor,nMid,smoothstep(0.,.17,y));nCol=mix(nCol,nTop,smoothstep(.14,.62,y));
 nCol+=vec3(.20,.12,.18)*exp(-y*22.)*(1.-rain);
 // Dawn / Dusk golden-violet palette
 vec3 tHor=mix(vec3(.92,.54,.36),fog*1.2,rain*.75),tMid=mix(vec3(.48,.34,.52),fog*.95,rain*.8),tTop=vec3(.16,.20,.42);
 vec3 tCol=mix(tHor,tMid,smoothstep(0.,.18,y));tCol=mix(tCol,tTop,smoothstep(.15,.64,y));
 // Day sky palette
 vec3 dHor=mix(vec3(.68,.84,.96),fog*1.15,rain*.78),dMid=mix(vec3(.36,.66,.92),fog,rain*.82),dTop=vec3(.10,.40,.80);
 vec3 dCol=mix(dHor,dMid,smoothstep(0.,.16,y));dCol=mix(dCol,dTop,smoothstep(.14,.62,y));
 float sunGlow=pow(max(dot(normalize(d),normalize(uSun)),0.),5.)*(1.-rain*.85);
 vec3 c=mix(nCol,dCol,uDay);
 c=mix(c,tCol,uTwil*.88);
 c+=mix(vec3(1.,.65,.35),vec3(1.,.92,.74),uDay)*sunGlow*(.28*uDay+.45*uTwil);
 return c;}
`;
// the sky dome on its own, moon/sun towards +z (turn the mesh to move it); also used by cliff/field/title
export function createSky(T, u) {
  if (!u.uDay) u.uDay = { value: 0 };
  if (!u.uTwil) u.uTwil = { value: 0 };
  if (!u.uSun) u.uSun = { value: new T.Vector3(-0.32, 0.36, 0.88).normalize() };
  const sky = new T.Mesh(new T.SphereGeometry(500, 40, 24), new T.ShaderMaterial({
    uniforms: u, side: T.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uT,uRain,uFlash,uCloud;uniform vec3 uFog;varying vec3 d;${SKY_GLSL}
void main(){vec3 v=normalize(d);float cv=clamp(max(uCloud,uRain)*1.3,0.,1.);vec3 fog2=uFog*1.1+vec3(.05,.05,.08)*cv;vec3 c=skyCol(v,uFog,uRain,uT);float y=max(v.y,0.);
 float nightVis=1.-smoothstep(.15,.65,uDay+uTwil*.65);
 vec2 sp=vec2(atan(v.x,v.z)*160.,v.y*190.);float st=step(.9965,h(floor(sp)));
 c+=st*(.35+.35*sin(uT*1.7+h(floor(sp)+3.)*30.))*smoothstep(.05,.2,y)*(1.-cv)*nightVis;
 // Moon at night
 float m=distance(v,MOON);
 c+=vec3(.58,.46,.66)*exp(-m*11.)*.34*(1.-cv*.85)*nightVis;
 float disc=smoothstep(.034,.031,m);vec3 face=vec3(.80,.68,.70)*(.82+.28*fb((v.xy-MOON.xy)*75.));c=mix(c,face,disc*(1.-cv*.92)*nightVis);
 // Sun disc & warm corona during day / dawn / dusk
 vec3 sDir=normalize(uSun);
 float sd=distance(v,sDir),sunVis=smoothstep(.08,.35,uDay+uTwil*.85)*smoothstep(-.02,.04,sDir.y);
 float sCore=smoothstep(.040,.032,sd),sHalo=exp(-sd*9.);
 vec3 sunCol=mix(vec3(1.,.64,.30),vec3(1.,.97,.86),uDay);
 c+=sunCol*sHalo*(.35+.25*uTwil)*(1.-cv*.82)*sunVis;
 c=mix(c,mix(vec3(1.,.82,.52),vec3(1.,1.,.94),uDay),sCore*(1.-cv*.9)*sunVis);
 // Clouds (cumulus in day, coral-gold at dawn/dusk, deep slate at night)
 vec2 q=vec2(atan(v.x,v.z)*2.6,y*15.);
 float cl=smoothstep(.78-cv*.72,.98-cv*.58,fb(q+vec2(uT*.012,0.))+cv*.3);
 float lo=smoothstep(.62-cv*.3,.8-cv*.2,fb(q*vec2(1.7,2.4)+vec2(-uT*.02,4.)));
 vec3 nCC=mix(mix(vec3(.055,.05,.10),fog2+vec3(.06,.06,.1),cv),vec3(.30,.25,.40),exp(-m*3.5)*(.35+.65*(1.-cv)));
 vec3 dCC=mix(vec3(.96,.95,.92),vec3(.56,.62,.68),cv*.65);
 vec3 tCC=mix(vec3(.95,.66,.52),vec3(.42,.34,.46),cv*.5);
 vec3 cc=mix(nCC,dCC,uDay);cc=mix(cc,tCC,uTwil*.85);
 c=mix(c,cc,cl*(.82+.15*cv)*smoothstep(.015,.09,y));
 c=mix(c,fog2*.85,smoothstep(.55,1.,cv)*.5*smoothstep(.0,.5,y));
 // Heavy overcast storm deck
 float cd=smoothstep(.45,1.,cv);vec2 q2=vec2(atan(v.x,v.z)*3.+uT*.008,y*8.);
 float bil=fb(q2*vec2(1.,1.5)+vec2(2.,7.))*.65+fb(q2*vec2(2.6,3.4)+vec2(uT*.02,1.))*.35,lit=fb(q2*vec2(.8,1.2)+vec2(-uT*.006,19.));
 vec3 bellyBase=mix(vec3(.035,.045,.06),vec3(.32,.37,.44),uDay);
 vec3 belly=mix(bellyBase,fog2*.65,smoothstep(.2,.8,lit)),crest=mix(fog2*1.25+vec3(.05,.06,.07),vec3(.78,.82,.86),uDay*.65);
 c=mix(c,mix(belly,crest,smoothstep(.35,.85,bil)),cd*smoothstep(.0,.05,y)*(.62+.35*smoothstep(.3,.7,bil)));
 c=mix(c,mix(vec3(.09,.07,.13),vec3(.58,.45,.52),uDay+uTwil*.6),lo*.55*smoothstep(.0,.03,y)*(1.-smoothstep(.07,.17,y)));
 c+=uFlash*vec3(.35,.38,.5)*(.4+cl);
 gl_FragColor=vec4(c,1.);}`,
  }));
  sky.renderOrder = -200; sky.frustumCulled = false; return sky;
}
export function createSea({ T, grp, ox, oz, water, pierW, pierEnd, aniso = 8 }) {
  const u = { uT: { value: 0 }, uFog: { value: new T.Color() }, uRain: { value: 0 }, uFlash: { value: 0 }, uCloud: { value: 0 }, uShore: { value: oz + water }, uDay: { value: 0 }, uTwil: { value: 0 }, uSun: { value: new T.Vector3(-0.32, 0.36, 0.88).normalize() } };
  const sky = createSky(T, u);
  grp.add(sky);

  const sea = new T.Mesh(new T.PlaneGeometry(1800, 900).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: u, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float uT,uRain,uFlash,uShore;uniform vec3 uFog;varying vec3 w;${SKY_GLSL}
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
 vec3 deep=mix(vec3(.018,.040,.070),vec3(.04,.16,.26),uDay);
 deep=mix(deep,vec3(.05,.09,.15),uTwil*.5);
 float fr=.12+.88*pow(1.-clamp(-v.y,0.,1.),4.);
 vec3 c=mix(deep,skyCol(r,uFog,uRain,uT),fr);
 c+=wave*mix(vec3(.05,.06,.09),vec3(.08,.12,.16),uDay);
 vec3 sDir=normalize(uSun);
 float col=exp(-pow((v.x-v.z*MOON.x/MOON.z)*(9.-4.*fade),2.));
 float sCol=exp(-pow((v.x-v.z*sDir.x/max(.15,sDir.z))*(7.-3.*fade),2.));
 float gl=smoothstep(.55,.92,n(p*vec2(.9,2.6)+vec2(uT*.6,-uT*1.3))*.6+a*.4);
 c+=vec3(.78,.74,.86)*col*(gl*.75+.09)*(1.-uRain*.85)*smoothstep(0.,6.,off)*(1.-smoothstep(.15,.65,uDay+uTwil*.6));
 c+=mix(vec3(1.,.72,.42),vec3(1.,.96,.82),uDay)*sCol*(gl*.95+.14)*(1.-uRain*.85)*smoothstep(0.,6.,off)*smoothstep(.08,.45,uDay+uTwil*.85);
 float edge=off+(n(vec2(w.x*.9,uT*.3))-.5)*1.1;
 float roll=fract(uT*.085+n(vec2(w.x*.04,1.))*.5);
 float f1=smoothstep(1.1,.25,edge)*smoothstep(-.35,.2,edge),f2=smoothstep(.9,0.,abs(edge-1.-(1.-roll)*12.))*roll;
 float lace=.45+.55*n(p*2.4+vec2(0.,uT*.9));
 float foam=clamp((f1+f2*.8)*lace,0.,1.);
 c=mix(mix(vec3(.11,.12,.15),vec3(.34,.36,.34),uDay),c,smoothstep(0.,7.,off));   // shallows take the colour of the sand
 c=mix(c,mix(vec3(.55,.58,.68),vec3(.88,.92,.95),uDay),foam);
 c=mix(c,skyCol(vec3(v.x,0.,v.z),uFog,uRain,uT),smoothstep(90.,520.,dist));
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

  pier({ T, grp, ox, oz, water, pierW, pierEnd, aniso });
  return {
    update(t, cam, view, fog, rain, flash, cloud = 0, tod = null) {
      sky.visible = view > .001; sky.position.copy(cam);
      u.uT.value = t; u.uFog.value.copy(fog); u.uRain.value = Math.max(Math.min(1, rain), cloud * .85); u.uCloud.value = cloud; u.uFlash.value = flash;
      if (tod) {
        u.uDay.value = tod.daylight; u.uTwil.value = tod.twilight;
        if (tod.sunLocal) u.uSun.value.set(tod.sunLocal.x, tod.sunLocal.y, tod.sunLocal.z);
      }
    },
  };
}

// ---------- the pier ----------
// Weathered planks painted once, lit from the moon (low, to the south and a little east): bright south edges, long
// shadows from the east rail falling north-west across the deck, and enough timber under the edge to stand it off
// the water.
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
      g.fillStyle = 'rgba(206,196,226,.34)'; g.fillRect(x, y + d - gap - 3.5, w, 2.5);      // south edge catches the moon
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, y, w, 4);
      for (const nx of [x + 14, x + w - 14]) for (const ny of [y + d * .24, y + d * .64]) {   // nails and their rust
        g.fillStyle = 'rgba(92,38,22,.38)'; g.beginPath(); g.ellipse(nx, ny + 4, 4, 8, 0, 0, 7); g.fill();
        g.fillStyle = '#0d0a0c'; g.beginPath(); g.arc(nx, ny, 3.2, 0, 7); g.fill();
        g.fillStyle = 'rgba(214,200,214,.55)'; g.fillRect(nx - 1, ny + .6, 2.4, 1.6);
      }
      g.restore();
    }
    y += d;
  }
  const spot = (x, y, rx, ry, c) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  for (let i = 0; i < 90; i++) spot(rr(0, W), rr(0, H), rr(25, 110), rr(14, 60), 'rgba(8,10,16,.42)');          // damp and grime
  for (let i = 0; i < 45; i++) spot(rr(0, W), rr(H * .15, H), rr(20, 80), rr(6, 20), 'rgba(122,118,170,.26)');   // wet patches holding the sky
  for (let i = 0; i < 50; i++) spot(R() < .5 ? rr(0, 60) : rr(W - 60, W), rr(0, H), rr(14, 46), rr(10, 40), 'rgba(52,72,46,.4)');   // moss along the edges
  // moon shadows: each point at height h lands north-west of it
  const posts = []; for (let z = water; z <= pierEnd; z += 4.1) posts.push(z);
  g.save(); g.filter = 'blur(3px)'; g.strokeStyle = 'rgba(3,2,10,.7)'; g.lineCap = 'butt';
  const cast = (x, z, h) => [X(x - h * .7), Z(z - h * .8)];         // slanted further across than true, so each post's shadow reads on its own
  const line = (p, q, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); };
  for (const side of [-1, 1]) {
    const x = side * (pierW - .12);
    for (const z of posts) line([X(x), Z(z)], cast(x, z, 3.4), .4 * sx);
    line(cast(x, water + 1, 1.9), cast(x, pierEnd, 1.9), .16 * sx);
  }
  line(cast(-pierW, pierEnd, 1.7), cast(pierW, pierEnd, 1.7), .16 * sx);
  for (let x = -pierW; x <= pierW + .1; x += pierW / 2) line([X(x), Z(pierEnd)], cast(x, pierEnd, 3), .34 * sx);
  g.restore();
  for (const side of [-1, 1]) {                    // darkness gathered under the rails and round the posts
    const edge = g.createLinearGradient(X(side * pierW), 0, X(side * (pierW - 1.1)), 0);
    edge.addColorStop(0, 'rgba(2,2,8,.48)'); edge.addColorStop(1, 'rgba(2,2,8,0)'); g.fillStyle = edge; g.fillRect(side < 0 ? 0 : W - 1.1 * sx, Z(water), 1.1 * sx, H);
    for (const z of posts) spot(X(side * (pierW - .05)), Z(z), .75 * sx, .75 * sz, 'rgba(0,0,0,.8)');
  }
  const moon = g.createLinearGradient(0, 0, 0, H); moon.addColorStop(0, 'rgba(10,8,22,.28)'); moon.addColorStop(.55, 'rgba(10,8,22,0)'); moon.addColorStop(1, 'rgba(150,134,200,.16)');
  g.fillStyle = moon; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in';   // the landward end sinks into the sand
  const into = g.createLinearGradient(0, 0, 0, Z(water - 5)); into.addColorStop(0, 'rgba(0,0,0,0)'); into.addColorStop(1, '#000');
  g.fillStyle = into; g.fillRect(0, 0, W, H);

  const deck = new T.Mesh(new T.PlaneGeometry(pierW * 2, len).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: texture(dc), alphaTest: .35, fog: true }));
  // PlaneGeometry puts the canvas top at -z, which is the north end. It writes depth so the timbers under it stay under it.
  deck.position.set(ox, 0, oz + z0 + len / 2); deck.renderOrder = -97; deck.frustumCulled = false; grp.add(deck);

  // shadow and broken reflection on the water: wider than the deck, thrown to the west
  const [sc2, s] = canvas(256, 1024), wide = pierW * 2 + 7, long = pierEnd - water + 4;
  for (let y = 0; y < 1024; y += 3) {
    const wob = Math.sin(y * .09) * 5 + Math.sin(y * .031) * 7, l = 256 / wide;
    const x0 = (wide / 2 - pierW - 2.2) * l + wob + rr(-5, 5), x1 = (wide / 2 + pierW + .8) * l + wob * .6 + rr(-5, 5);
    const q = s.createLinearGradient(x0 - 22, 0, x1 + 22, 0);
    q.addColorStop(0, 'rgba(1,3,10,0)'); q.addColorStop(.18, 'rgba(1,3,10,.72)'); q.addColorStop(.82, 'rgba(1,3,10,.72)'); q.addColorStop(1, 'rgba(1,3,10,0)');
    s.fillStyle = q; s.fillRect(x0 - 22, y, x1 - x0 + 44, y > 940 ? 2 : 3);
  }
  const shade = new T.Mesh(new T.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: texture(sc2), fog: false, depthWrite: false, depthTest: false,
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor }));
  shade.position.set(ox, -.01, oz + water + long / 2); shade.renderOrder = -98; shade.frustumCulled = false; grp.add(shade);

  // timber: one grain texture, tinted per face so every beam has a lit side, a dim side and a bright top
  const [wc, w] = canvas(256, 64); w.fillStyle = '#75605a'; w.fillRect(0, 0, 256, 64); grain(w, 0, 0, 256, 64, 90);
  for (let i = 0; i < 26; i++) { w.fillStyle = `rgba(6,4,6,${rr(.2, .5)})`; w.fillRect(rr(0, 250), rr(0, 62), rr(6, 40), rr(1, 3)); }
  const along = texture(wc), up = texture(wc); up.center.set(.5, .5); up.rotation = Math.PI / 2;   // posts: grain runs upright
  const faces = map => [0xb0a6c4, 0x4a4452, 0xe6dcf6, 0x241f28, 0xf2e8ff, 0x6a6070].map(color => new T.MeshBasicMaterial({ map, color, fog: true }));   // +x -x +y -y +z -z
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
}
