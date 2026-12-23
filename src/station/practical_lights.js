// Practical fixture lighting is scene-local, not a photographic grade. Static
// visibility fields are shared with city street/puddle masks; only six nearest
// active sources are sampled by modular city facades. No extra shadow renders.
import {bakeCityLight,createCityRoadOcclusion,updateCityRoadOcclusion,CITY_LIGHT_EXTENT,CITY_LIGHT_SLOTS} from './city_light_occlusion.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// Existing station windows can sit a few centimetres inside the collision box.
// Offset just the occlusion origin to the nearest exterior face so the whole
// bulb is not swallowed by its own building. Do not move the artwork or actor.
export function exteriorLightOrigin(light,boxes,clearance=.16){
 let o={...light};
 for(const b of boxes){
  if(b.disabled||o.y>=b.ht||Math.abs(o.x-b.x)>=b.rx||Math.abs(o.z-b.z)>=b.rz)continue;
  const dx=o.x-b.x,dz=o.z-b.z;
  if(b.rx-Math.abs(dx)<b.rz-Math.abs(dz))o.x=b.x+(Math.sign(dx)||1)*(b.rx+clearance);
  else o.z=b.z+(Math.sign(dz)||1)*(b.rz+clearance);
 }
 return o;
}

export function stationPracticalVisibility(lights,sprites,buildings){
 const boxes=Object.values(buildings).map(b=>({x:b.x,z:b.z,rx:b.rx,rz:b.rz,ht:b.h}));
 for(const l of lights){
  if(l.dyn)continue;
  l.occlusion=bakeCityLight(exteriorLightOrigin(l,boxes),boxes);
 }
 for(const s of sprites){
  const u=s.userData;
  if(!u||!Number.isFinite(u.x)||!Number.isFinite(u.z))continue;
  const own=boxes.find(b=>b.x===u.x&&b.z===u.z);
  u.L=lights.filter(l=>l.dyn||spriteReceivesPractical(l,u,own));
 }
 return boxes;
}

// For a painted building card sample the actual source-facing edge instead of
// its solid centre. Other sprites sample standing/canopy height normally.
export function spriteReceivesPractical(l,u,own=null){
 let x=u.x,z=u.z;
 if(own){
  const dx=l.x-own.x,dz=l.z-own.z;
  const scale=1/Math.max(Math.abs(dx)/(own.rx+.10),Math.abs(dz)/(own.rz+.10),1e-5);
  x=own.x+dx*scale;z=own.z+dz*scale;
 }
 return Math.hypot(x-l.x,z-l.z)<l.R&&(!l.occlusion||l.occlusion.visible(x,z,Math.min(1.6,(u.h||1)*.45),own));
}

// The same finite radius is used by visual actor, facade and pool cues. Smooth
// shoulder near the source, squared falloff avoids uniform amber streets.
export function practicalAttenuation(distance,radius){
 if(!(radius>0)||!Number.isFinite(distance))return 0;
 const f=clamp(1-distance/radius,0,1);return f*(.20+.80*f);
}
export function practicalRadius(light){return Math.max(5,Math.min(light.cone?11:10,light.R||14));}
// Boost only occlusion-masked station pools; no additional scene exposure or
// point-light intensity. Lamp factor still switches the contribution off by day.
export function stationPoolOpacity(isStreet,I,f,wet,scatter,cloud,lampFactor){
 return Math.min(.32,((isStreet?.225:.15)+.035*wet+.025*scatter+.015*cloud)*Math.sqrt(I)*f)*lampFactor;
}
export function cityPracticalPower(flicker,lampFactor,power,blackout){
 return blackout?0:clamp(flicker,0,1)*clamp(lampFactor,0,1)*clamp(power,0,1);
}

export function nearestPracticalLights(lights,player,max=CITY_LIGHT_SLOTS){
 return lights.filter(l=>l.cc&&!l.dyn&&(l.renderI??0)>0&&Math.hypot(l.x-player.x,l.z-player.z)<32)
  .sort((a,b)=>((a.x-player.x)**2+(a.z-player.z)**2)-((b.x-player.x)**2+(b.z-player.z)**2)).slice(0,max);
}

const CITY_FACADE_LIGHT_GLSL=`
uniform vec4 uPracticalPos[${CITY_LIGHT_SLOTS}];
uniform vec4 uPracticalTint[${CITY_LIGHT_SLOTS}];
uniform sampler2D uPracticalMask;
uniform float uPracticalCount;
vec3 cityPracticalIrradiance(vec3 world,vec3 worldNormal){
 vec3 result=vec3(0.0);
 for(int i=0;i<${CITY_LIGHT_SLOTS};i++){
  if(float(i)>=uPracticalCount)break;
  vec4 source=uPracticalPos[i];
  if(source.w<=0.0)continue;
  vec4 tint=uPracticalTint[i]; vec3 delta=source.xyz-world;
  float dist=length(delta);
  if(dist>=tint.w||dist<0.001)continue;
  float facing=max(0.0,dot(worldNormal,delta/dist));
  if(facing<=0.0)continue;
  // Sample just outside the receiving wall, not within its solid box. The
  // height-aware static ground field remains conservative behind other walls.
  vec2 surface=world.xz+worldNormal.xz*.52;
  vec2 uv=vec2(surface.x-source.x,source.z-surface.y)/${(CITY_LIGHT_EXTENT*2).toFixed(1)}+0.5;
  if(any(lessThanEqual(uv,vec2(0.0)))||any(greaterThanEqual(uv,vec2(1.0))))continue;
  float mask=texture2D(uPracticalMask,vec2(uv.x,(float(i)+clamp(uv.y,0.008,0.992))/${CITY_LIGHT_SLOTS.toFixed(1)})).r;
  float f=clamp(1.0-dist/tint.w,0.0,1.0);
  result+=tint.rgb*source.w*f*(.20+.80*f)*facing*mask;
 }
 return min(result,vec3(1.25));
}
`;

export function createCityFacadeLighting(T){
 const uniforms={uPracticalPos:{value:new Float32Array(CITY_LIGHT_SLOTS*4)},uPracticalTint:{value:new Float32Array(CITY_LIGHT_SLOTS*4)},uPracticalMask:{value:createCityRoadOcclusion(T)},uPracticalCount:{value:0}};
 const patched=new Set();
 return {
  uniforms,
  install(material){
   if(!material?.isMeshLambertMaterial||patched.has(material))return;
   patched.add(material);
   const before=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
   material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.fragmentShader=shader.fragmentShader.replace('void main() {',CITY_FACADE_LIGHT_GLSL+'\nvoid main() {')
      .replace('#include <envmap_fragment>',`vec3 practicalWorld=cameraPosition+transpose(mat3(viewMatrix))*(-vViewPosition);
       vec3 practicalNormal=normalize(transpose(mat3(viewMatrix))*normal);
       outgoingLight+=diffuseColor.rgb*cityPracticalIrradiance(practicalWorld,practicalNormal);
       #include <envmap_fragment>`);
   };
   material.customProgramCacheKey=()=>key()+'|local-city-practical-v1';
   material.needsUpdate=true;
  },
  update(lights,player,tier=2){
   const selected=nearestPracticalLights(lights,player,tier<=0?2:tier===1?4:CITY_LIGHT_SLOTS),p=uniforms.uPracticalPos.value,c=uniforms.uPracticalTint.value;
   p.fill(0);c.fill(0);uniforms.uPracticalCount.value=selected.length;
   for(let i=0;i<selected.length;i++){
    const l=selected[i],origin=l.occlusion?.light??l,j=i*4;
    p.set([origin.x,origin.y||2.4,origin.z,l.renderI],j);c.set([...l.cc,practicalRadius(l)],j);
   }
   updateCityRoadOcclusion(uniforms.uPracticalMask.value,selected);
  },
  clear(){uniforms.uPracticalPos.value.fill(0);uniforms.uPracticalCount.value=0;}
 };
}
