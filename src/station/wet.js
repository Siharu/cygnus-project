// ===== DRIFTER — WET GROUND (low-camera maps: the meadow and the overlook ledge) =====
// Rain darkens the ground, water gathers in the low places and shows the sky, and rings spread on it while it falls.
// Driven by the one weather state (weather.js): .wet builds up and dries slowly, .rain drives the rings.
//
//   const wx = createWet(T);  wx.uniforms (uWet, uPour, uClock, uAmb, uHaze)
//   wx.patch(material, [ox, oz])    adds the effect to a built-in material lying flat on the ground
//   WET_GLSL                        wet(colour, localXZ, pooling 0..1, distance) for custom ground shaders (needs n())
//   wx.update(WX, hazeStrength)

const CORE = `
float wh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
float ripple(vec2 p){vec2 c=floor(p),f=fract(p)-.5;float k=wh(c),ph=fract(uClock*(.7+k*.6)+k*7.);
 vec2 o=vec2(wh(c+3.1),wh(c+7.7))-.5;return smoothstep(.045,0.,abs(length(f-o*.4)-ph*.34))*(1.-ph)*step(wh(c+floor(uClock*(.7+k*.6)+k*7.)),uPour);}
vec3 wet(vec3 c,vec2 p,float pooling,float dist){
 c*=1.-.17*uWet;
 float lum=dot(c,vec3(.3,.59,.11));c=mix(vec3(lum),c,1.+.3*uWet); // damp earth keeps its colour instead of greying out
 float low=wn(p*.55)*.65+wn(p*1.7+9.)*.35;
 float edge=mix(.74,.56,smoothstep(.3,1.,uWet)); // drying: each puddle shrinks to its middle, then goes
 float pud=smoothstep(edge,edge+.1,low)*pooling*smoothstep(.3,.6,uWet);
 c=mix(c,vec3(.115,.135,.235)+.05*wn(p*vec2(.3,1.4)),pud*.5);
 c+=vec3(.30,.36,.52)*ripple(p*2.1)*pud*(1.-smoothstep(18.,40.,dist));
 return c;}
`;
export const WET_GLSL = `uniform float uWet,uPour,uClock;` + CORE;

export function createWet(T) {
  const uniforms = { uWet: { value: 0 }, uPour: { value: 0 }, uClock: { value: 0 }, uAmb: { value: new T.Color(1, 1, 1) }, uHaze: { value: 1 }, uFlash: { value: 0 }, uBlack: { value: 0 } };
  return {
    uniforms,
    patch(mat, [ox, oz]) {
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, { uWet: uniforms.uWet, uPour: uniforms.uPour, uClock: uniforms.uClock, uAmb: uniforms.uAmb });
        sh.vertexShader = 'varying vec3 vWetW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWetW=(modelMatrix*vec4(position,1.)).xyz;');
        sh.fragmentShader = 'varying vec3 vWetW;uniform vec3 uAmb;\n' + WET_GLSL + sh.fragmentShader.replace('#include <fog_fragment>',
          `{vec3 b0=gl_FragColor.rgb;float warm=smoothstep(.0,.06,b0.r-b0.b)*uWet; // the dirt path keeps its warmth and a little light in rain, so its edge stays readable
 gl_FragColor.rgb=wet(b0*mix(uAmb,vec3(1.),warm*.6)*(1.+.28*warm),vWetW.xz-vec2(${ox.toFixed(1)},${oz.toFixed(1)}),.85,length(vWetW-cameraPosition));}\n#include <fog_fragment>`);
      };
      mat.customProgramCacheKey = () => 'wet' + ox + ',' + oz;
    },
    // the station's lit ground. surf says what each spot is made of (R soil, G asphalt, B paving, none grass):
    // asphalt and paving take a film that smears nearby lights; soil and grass drink the light and pool in small muddy patches.
    puddles(mat, lights, surf, span) {
      const n = Math.min(12, lights.length), L = lights.slice(0, n);
      const own = { uLamp: { value: L.map(l => new T.Vector2(l.x, l.z)) }, uTint: { value: L.map(l => new T.Color(l.c)) }, uSurf: { value: surf } };
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, { uWet: uniforms.uWet, uPour: uniforms.uPour, uClock: uniforms.uClock, uFlash: uniforms.uFlash, uBlack: uniforms.uBlack }, own);
        sh.vertexShader = 'varying vec3 vWetW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWetW=(modelMatrix*vec4(position,1.)).xyz;');
        sh.fragmentShader = `varying vec3 vWetW;uniform vec2 uLamp[${n}];uniform vec3 uTint[${n}];uniform sampler2D uSurf;uniform float uFlash,uBlack;\n` + WET_GLSL + sh.fragmentShader.replace('#include <fog_fragment>', `{
 vec2 p=vWetW.xz;
 vec3 su=texture2D(uSurf,p/${span.toFixed(1)}+.5).rgb;
 float hard=clamp(su.g+su.b*.75,0.,1.),soil=su.r,soak=smoothstep(.05,.7,uWet);
 // surface water that never sits still
 vec2 wob=vec2(wn(p*2.3+uClock*.7),wn(p*2.1-uClock*.55+5.))-.5;
 float ring=ripple(p*2.1)+.6*ripple(p*3.7+4.3);
 wob*=.1+.35*uPour; wob+=ring*.22;
 // standing water: broad on asphalt, scattered and small on soil
 float low=mix(wn(p*.34)*.7+wn(p*1.3+9.)*.3, wn(p*.9+3.)*.6+wn(p*2.4)*.4, soil);
 float edge=mix(.8,.62,smoothstep(.3,1.,uWet))+soil*.07;
 float pud=smoothstep(edge,edge+.035,low)*smoothstep(.3,.6,uWet);
 // lamps stretched toward the viewer
 vec3 smear=vec3(0.),sharp=vec3(0.);
 for(int i=0;i<${n};i++){vec2 d=p+wob*.9-uLamp[i];float along=(d.x+d.y)*.7071,side=(d.x-d.y)*.7071;
  float tail=smoothstep(-.8,.5,along)*exp(-max(along,0.)*.16);
  sharp+=uTint[i]*exp(-side*side*2.6)*tail;
  smear+=uTint[i]*exp(-side*side*.55)*tail;}
 // 1. what the material does
 float damp=wn(p*.8)*.6+wn(p*3.1)*.4;
 vec3 c=gl_FragColor.rgb;
 float lum=dot(c,vec3(.3,.59,.11));
 vec3 mud=mix(vec3(lum),c,1.35)*vec3(.86,.76,.66)*(1.-.3*smoothstep(.35,.7,damp));
 c=mix(c,mud,soil*soak);
 c*=1.-soak*(.3*su.g+.2*su.b+.12*(1.-hard)*(1.-soil));
 float film=hard*soak*(.35+.65*smoothstep(.3,.75,wn(p*vec2(1.9,.8)+7.))); // patchy, not one gloss
 c+=smear*film*1.4+vec3(.05,.07,.12)*film*wn(p*.45+wob);
 c+=vec3(.16,.19,.28)*soil*soak*smoothstep(.86,.97,wn(p*7.+wob*3.)); // small glints on the clods
 // 2. the water itself
 if(pud>0.){
  vec2 q=p+wob;
  vec3 mir=mix(vec3(.022,.034,.07),vec3(.17,.22,.36),smoothstep(.2,.85,wn(q*vec2(.22,.5)+uClock*.015))); // sky and cloud
  mir+=sharp*1.5;
  mir*=mix(vec3(1.),vec3(.9,.72,.5),soil*.8); // muddy water
  mir+=vec3(.4,.46,.66)*uFlash*smoothstep(.25,.85,wn(q*1.4+uClock*.3));
  mir=mix(mir,vec3(.006,.005,.012)+sharp*.35+vec3(.09,.03,.12)*wn(q*1.6+uClock*.1)+vec3(0.,.07,.07)*wn(q*2.3-uClock*.07)+uFlash*.5,uBlack); // Obsedia: black, with an oily sheen
  mir+=mix(vec3(.38,.45,.62),vec3(.2,.17,.3),uBlack)*ring;
  float rim=pud*(1.-smoothstep(edge+.035,edge+.09,low));
  c=mix(c,mir,pud*mix(.82,.62,soil))+vec3(.05,.065,.1)*rim;
 }
 c+=vec3(.2,.24,.34)*uFlash*film*.5;
 gl_FragColor.rgb=c;
}\n#include <fog_fragment>`);
      };
      mat.customProgramCacheKey = () => 'surfaces' + n;
      mat.needsUpdate = true;
    },
    update(W, haze) {
      uniforms.uFlash.value = W.flash; uniforms.uBlack.value = Math.min(1, W.black);
      uniforms.uClock.value = performance.now() / 1000 % 997;
      uniforms.uWet.value = Math.min(1, W.wet); uniforms.uPour.value = Math.min(1, W.rain * 1.1);
      uniforms.uAmb.value.setRGB(W.amb[0] + W.flash * .2, W.amb[1] + W.flash * .22, W.amb[2] + W.flash * .26);
      uniforms.uHaze.value = 1 + Math.max(0, Math.min(.8, W.fogM - 1)) * haze;
    },
  };
}
