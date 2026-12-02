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
 float pud=smoothstep(.56,.7,low)*pooling*smoothstep(.35,1.,uWet);
 c=mix(c,vec3(.115,.135,.235)+.05*wn(p*vec2(.3,1.4)),pud*.5);
 c+=vec3(.30,.36,.52)*ripple(p*2.1)*pud*(1.-smoothstep(18.,40.,dist));
 return c;}
`;
export const WET_GLSL = `uniform float uWet,uPour,uClock;` + CORE;

export function createWet(T) {
  const uniforms = { uWet: { value: 0 }, uPour: { value: 0 }, uClock: { value: 0 }, uAmb: { value: new T.Color(1, 1, 1) }, uHaze: { value: 1 } };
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
    update(W, haze) {
      uniforms.uClock.value = performance.now() / 1000 % 997;
      uniforms.uWet.value = Math.min(1, W.wet); uniforms.uPour.value = Math.min(1, W.rain * 1.1);
      uniforms.uAmb.value.setRGB(W.amb[0] + W.flash * .2, W.amb[1] + W.flash * .22, W.amb[2] + W.flash * .26);
      uniforms.uHaze.value = 1 + Math.max(0, Math.min(.8, W.fogM - 1)) * haze;
    },
  };
}
