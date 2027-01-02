// Room-local aperture lighting for the native HD-2D renderer.
// The same ray test is used by the painted and real-mesh receivers and actor
// tint. Sun travels from ENV's sky direction through the actual wall opening;
// mullions and furniture/partition prisms stop it before reaching a receiver.
// No extra Three lights, scene-wide tint or screen-space pass is required.
export const MAX_WINDOW_APERTURES=8, MAX_WINDOW_BLOCKERS=32;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export function apertureKind(w){
  return w.kind==='opening'||w.hasGlass===false||w.cardStyle==='none'||w.cardStyle==='single' ? 0 : w.kind==='boarded' ? 3 :
    w.kind==='slit' ? 4 : w.cardStyle==='metal' ? 2 : 1;
}
export function apertureOpen(w){
  return (1-clamp(Number.isFinite(w.curtain)?w.curtain:0))*clamp(w.transmission??(w.kind==='opening'||w.hasGlass===false?1:apertureKind(w)===3?.62:apertureKind(w)===4?.70:.86));
}
export function aperturePaneMask(u,v,kind,soft=.026){
  let m=ss(0,soft,Math.min(.5-Math.abs(u),.5-Math.abs(v)));
  const bar=(dist,width)=>ss(width-soft*.55,width+soft*.55,dist);
  if(kind===1)m*=bar(Math.abs(u),.036)*bar(Math.abs(v),.040);
  else if(kind===2)m*=bar(Math.abs(u-.165),.026)*bar(Math.abs(u+.165),.026);
  else if(kind===3)m*=bar(Math.abs(v-.02),.06)*bar(Math.abs(v+.19),.055)*bar(Math.abs(v+.36),.055);
  else if(kind===4)m*=bar(Math.abs(u),.04);
  return m;
}
export function solarDirectionInRoom(env,yaw=0){
  const d=(env?.worldLight?.ready?env.worldLight.key.dir:env?.sun?.dir)||{x:0,y:-1,z:0},c=Math.cos(yaw),s=Math.sin(yaw);
  return {x:d.x*c-d.z*s,y:d.y,z:d.z*c+d.x*s};
}
export function directApertureStrength(env,w,dir,cloudPass=1){
  const rain=clamp(env?.wx?.rain??0),cov=clamp(env?.cloud?.coverage??0);
  const frame=env?.worldLight?.ready?env.worldLight:null,source=frame?.key??env?.sun;
  if(env?.wx?.name==='black'||dir.y<=.015||!source?.up)return 0;
  const face=dir.x*w.facing[0]+dir.z*w.facing[2];
  return clamp((source.intensity??0)*1.05*ss(.025,.19,face)*ss(.02,.12,dir.y)*
    clamp(cloudPass)*(frame?1:(1-rain)**2*(1-ss(.68,.98,cov)))*apertureOpen(w));
}
// Ray from local receiver toward a window plane. No hit when light is on the
// back of the wall or the receiver is behind its plane (including exterior).
export function rayAperture(w,d,x,y,z){
  const n=w.facing, p=w.pos;
  const dot=d.x*n[0]+d.z*n[2];
  if(dot<=.025)return null;
  const distance=((p[0]-x)*n[0]+(p[2]-z)*n[2])/dot;
  if(distance<=.015)return null;
  const qx=x+d.x*distance,qy=y+d.y*distance,qz=z+d.z*distance;
  const u=(Math.abs(n[2])>Math.abs(n[0])?qx-p[0]:qz-p[2])/w.size[0];
  const v=(qy-p[1])/w.size[1];
  return {distance,u,v,mask:aperturePaneMask(u,v,apertureKind(w),.025+Math.min(.028,distance*.0015))};
}
// Optical boxes are physical, not navigation gates for rays: a pane can
// transmit light only if the segment to it is unobstructed.
function boxHit(b,d,x,y,z,limit){
  let lo=.045, hi=limit-.045;
  for(const [p,v,min,max] of [[x,d.x,b.x-b.rx,b.x+b.rx],[y,d.y,b.bottom??0,b.height],[z,d.z,b.z-b.rz,b.z+b.rz]]){
    if(Math.abs(v)<1e-6){if(p<min||p>max)return false;continue;}
    const a=(min-p)/v,c=(max-p)/v;lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));
    if(hi<lo)return false;
  }
  return hi>=lo;
}
export function directApertureAt(w,d,boxes,x,y,z,owner=0){
  const hit=rayAperture(w,d,x,y,z);
  if(!hit||hit.mask<=0)return 0;
  for(const b of boxes)if(b.active!==false&&(!owner||b.owner!==owner)&&boxHit(b,d,x,y,z,hit.distance))return 0;
  return hit.mask;
}

const GLSL=`
varying vec3 vWindowReceiver;
uniform vec3 uRoomOrigin,uRoomSun,uRoomSunColor,uRoomSkyColor;
uniform vec4 uRoomBounds;
uniform vec3 uRoomWindowPos[${MAX_WINDOW_APERTURES}],uRoomWindowFacing[${MAX_WINDOW_APERTURES}];
uniform vec4 uRoomWindowOptics[${MAX_WINDOW_APERTURES}];
uniform vec4 uRoomBoxXZ[${MAX_WINDOW_BLOCKERS}];
uniform vec4 uRoomBoxY[${MAX_WINDOW_BLOCKERS}];
uniform int uRoomWindowCount,uRoomBoxCount;
uniform float uRoomOwner,uRoomDiffuse;
float roomBar(float d,float w,float s){return smoothstep(w-s*.55,w+s*.55,d);}
float roomPane(vec2 p,float kind,float soft){
  float m=smoothstep(0.,soft,min(.5-abs(p.x),.5-abs(p.y)));
  if(kind>.5&&kind<1.5)m*=roomBar(abs(p.x),.036,soft)*roomBar(abs(p.y),.04,soft);
  else if(kind>1.5&&kind<2.5)m*=roomBar(abs(p.x-.165),.026,soft)*roomBar(abs(p.x+.165),.026,soft);
  else if(kind>2.5&&kind<3.5)m*=roomBar(abs(p.y-.02),.06,soft)*roomBar(abs(p.y+.19),.055,soft)*roomBar(abs(p.y+.36),.055,soft);
  else if(kind>3.5)m*=roomBar(abs(p.x),.04,soft);
  return m;
}
float roomBlocked(vec3 p,float distance){
  vec3 inv=1./(sign(uRoomSun+vec3(.0000001))*max(abs(uRoomSun),vec3(.000001)));
  for(int i=0;i<${MAX_WINDOW_BLOCKERS};i++){
    if(i>=uRoomBoxCount)break;
    vec4 b=uRoomBoxXZ[i],h=uRoomBoxY[i];
    if(h.w<.5||(uRoomOwner>.5&&abs(uRoomOwner-h.z)<.5))continue;
    vec3 a=(vec3(b.x,h.x,b.z)-p)*inv,c=(vec3(b.y,h.y,b.w)-p)*inv;
    vec3 mins=min(a,c),maxs=max(a,c);
    float lo=max(.045,max(mins.x,max(mins.y,mins.z)));
    float hi=min(distance-.045,min(maxs.x,min(maxs.y,maxs.z)));
    if(hi>=lo)return 0.;
  }
  return 1.;
}
vec2 roomWindowFlux(vec3 p){
  if(p.x<uRoomBounds.x||p.x>uRoomBounds.y||p.z<uRoomBounds.z||p.z>uRoomBounds.w||p.y<-.2)return vec2(0.);
  float direct=0.,bounce=0.;
  for(int i=0;i<${MAX_WINDOW_APERTURES};i++){
    if(i>=uRoomWindowCount)break;
    vec3 wp=uRoomWindowPos[i],n=uRoomWindowFacing[i],delta=wp-p;
    vec4 optical=uRoomWindowOptics[i];
    float d=dot(delta,n);
    if(d<.015)continue;
    float dist=length(delta);
    // Diffuse sky and the reflected floor bounce stay local to the aperture.
    // Soft ambient only; no sharp false sun stripe on north-facing windows.
    bounce+=uRoomDiffuse*fract(optical.w)*2.*optical.x*optical.y/(2.+dist*dist)*(.3+.7*smoothstep(.0,2.,d));
    float face=dot(uRoomSun,n);
    if(face<=.025||optical.z<.001)continue;
    float distance=d/face;
    vec3 hit=p+uRoomSun*distance-wp;
    vec2 uv=vec2(abs(n.z)>abs(n.x)?hit.x:hit.z,hit.y)/optical.xy;
    float m=roomPane(uv,mod(floor(optical.w+.0001),8.),.025+min(.028,distance*.0015));
    if(m>.001)direct+=m*optical.z*roomBlocked(p,distance);
  }
  // Since the native paint is already diffuse-lit, modulate its existing
  // luminance instead of adding a white transparent texture over the art.
  return vec2(min(direct,1.1),min(bounce,.26));
}
vec3 roomWindowLighting(vec3 p){
  vec2 f=roomWindowFlux(p);return vec3(1.)+uRoomSunColor*f.x*1.95+uRoomSkyColor*f.y;
}
`;
// w optical holds kind and transmission separately via fractional packing.
// GLSL decodes integer kind, fractional aperture transmission.
const SHADER_LIGHT=GLSL;
const arr=(n,make)=>Array.from({length:n},make);
export function createApertureLighting(T,{origin=[0,0,0],windows=[],bounds=[-10,10,-10,10],boxes=[],yaw=0}={}){
  windows=windows.slice(0,MAX_WINDOW_APERTURES);
  boxes=boxes.slice(0,MAX_WINDOW_BLOCKERS);
  const strength=windows.map(()=>0);
  let dir={x:0,y:-1,z:0}, diffuse=0, sunColor=[1,.81,.54], skyColor=[.85,.90,1];
  const uniforms={
    uRoomOrigin:{value:new T.Vector3(...origin)},uRoomBounds:{value:new T.Vector4(...bounds)},
    uRoomSun:{value:new T.Vector3(0,-1,0)},uRoomSunColor:{value:new T.Color(1,.81,.54)},
    uRoomSkyColor:{value:new T.Color(.85,.90,1)},uRoomDiffuse:{value:0},
    uRoomWindowCount:{value:windows.length},uRoomBoxCount:{value:boxes.length},
    uRoomWindowPos:{value:arr(MAX_WINDOW_APERTURES,()=>new T.Vector3())},
    uRoomWindowFacing:{value:arr(MAX_WINDOW_APERTURES,()=>new T.Vector3())},
    uRoomWindowOptics:{value:arr(MAX_WINDOW_APERTURES,()=>new T.Vector4())},
    uRoomBoxXZ:{value:arr(MAX_WINDOW_BLOCKERS,()=>new T.Vector4())},
    uRoomBoxY:{value:arr(MAX_WINDOW_BLOCKERS,()=>new T.Vector4())}
  };
  for(let i=0;i<windows.length;i++){
    uniforms.uRoomWindowPos.value[i].set(...windows[i].pos);
    uniforms.uRoomWindowFacing.value[i].set(...windows[i].facing);
  }
  const updateBoxes=()=>{
    for(let i=0;i<boxes.length;i++){
      const b=boxes[i];
      uniforms.uRoomBoxXZ.value[i].set(b.x-b.rx,b.x+b.rx,b.z-b.rz,b.z+b.rz);
      uniforms.uRoomBoxY.value[i].set(b.bottom??0,b.height,b.owner??0,b.active===false?0:1);
    }
  };
  updateBoxes();
  const bound=new WeakSet();
  return {
    windows,boxes,bounds,strength,uniforms,
    get direction(){return dir;},
    bind(material,{sprite=!!material?.isSpriteMaterial,floor=false,owner=0,volume=false}={}){
      if(!material||bound.has(material)||material.isShaderMaterial||(!sprite&&!material.isMeshBasicMaterial&&!material.isMeshLambertMaterial&&!material.isMeshStandardMaterial&&!material.isMeshPhongMaterial))return false;
      if(!windows.length)return false;
      bound.add(material);
      const prior=material.onBeforeCompile, cache=material.customProgramCacheKey.bind(material);
      const key=cache();
      material.customProgramCacheKey=()=>key+'|room-aperture-v1|'+volume+'|'+(sprite?(floor?'floorSprite':'uprightSprite'):'mesh');
      material.onBeforeCompile=function(shader,renderer){
        prior.call(this,shader,renderer);
        Object.assign(shader.uniforms,uniforms,{uRoomOwner:{value:owner}});
        shader.vertexShader='varying vec3 vWindowReceiver;\nuniform vec3 uRoomOrigin;\n'+shader.vertexShader;
        // Billboards show painted volume in a flat plane. Ground tiles use
        // exact camera-ray intersection with the physical floor; standing
        // art reconstructs a vertical receiver at its world anchor.
        if(sprite){
          const project=floor?`
            vec3 wp=modelMatrix[3].xyz+transpose(mat3(viewMatrix))*vec3(rotatedPosition,0.);
            vec3 back=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
            vec3 ray=isPerspectiveMatrix(projectionMatrix)?normalize(cameraPosition-wp):back;
            wp-=ray*(wp.y-uRoomOrigin.y)/max(.1,ray.y);
            vWindowReceiver=wp-uRoomOrigin;`:`
            vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
            vec3 wp=modelMatrix[3].xyz+right*rotatedPosition.x;
            wp.y+=rotatedPosition.y/max(.35,abs(viewMatrix[1][1]));
            vWindowReceiver=wp-uRoomOrigin;`;
          shader.vertexShader=shader.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;',project+'\ngl_Position = projectionMatrix * mvPosition;');
        }else shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWindowReceiver=(modelMatrix*vec4(transformed,1.)).xyz-uRoomOrigin;');
        shader.fragmentShader=SHADER_LIGHT+shader.fragmentShader.replace('#include <opaque_fragment>',(volume?'diffuseColor.a *= roomWindowFlux(vWindowReceiver).x;':'outgoingLight *= roomWindowLighting(vWindowReceiver);')+'\n#include <opaque_fragment>');
      };
      material.needsUpdate=true;
      return true;
    },
    update(env,t=0,cloudPassArray){
      dir=solarDirectionInRoom(env,yaw);
      uniforms.uRoomSun.value.set(dir.x,dir.y,dir.z);
      const cov=clamp(env?.cloud?.coverage??0),rain=clamp(env?.wx?.rain??0),day=env?.worldLight?.ready?env.worldLight.skyDay:ss(-.10,.28,dir.y);
      diffuse=(.11+.66*day)*(env?.wx?.name==='black'?.25:1)*(.85+.15*cov);
      // Warm but not orange-painted noon highlights; sunrise/sunset inherit
      // the solar spectrum produced by the shared day/night environment.
      const warm=1-ss(.08,.55,dir.y),c=(env?.worldLight?.ready?env.worldLight.key.color:env?.sun?.color)??[1,.95,.83];
      sunColor=env?.worldLight?.ready&&env.worldLight.key.body==='moon'?[...c]:[clamp(.95+.15*c[0],0,1.1),.83-.19*warm,.58-.22*warm];
      skyColor=env?.sky?.horizon??[.80,.86,.93];
      uniforms.uRoomSunColor.value.setRGB(...sunColor);
      uniforms.uRoomSkyColor.value.setRGB(...skyColor);
      uniforms.uRoomDiffuse.value=diffuse;
      for(let i=0;i<windows.length;i++){
        const w=windows[i],p=w.pos;
        const cloud=env?.cloud;
        const sampled=cloud?.density?.(p[0]*.11+w.facing[0]*.35,p[2]*.11+w.facing[2]*.35,t);
        const pass=cloudPassArray?.[i]??clamp(1-(Number.isFinite(sampled)?sampled:cov*.6)*(.22+cov*.78)*.78,.16,1);
        strength[i]=directApertureStrength(env,w,dir,pass);
        uniforms.uRoomWindowOptics.value[i].set(w.size[0],w.size[1],strength[i],apertureKind(w)+apertureOpen(w)*.49);
      }
      updateBoxes();
    },
    sample(x,y,z,owner=0){
      if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return {strength:0,color:[1,1,1]};
      let direct=0,bounce=0;
      for(let i=0;i<windows.length;i++){
        const w=windows[i],dx=w.pos[0]-x,dy=w.pos[1]-y,dz=w.pos[2]-z,d=dx*w.facing[0]+dz*w.facing[2];
        if(d<.015)continue;
        bounce+=diffuse*apertureOpen(w)*w.size[0]*w.size[1]/(2+dx*dx+dy*dy+dz*dz)*(.3+.7*ss(0,2,d));
        if(strength[i]>.001)direct+=strength[i]*directApertureAt(w,dir,boxes,x,y,z,owner);
      }
      return {strength:clamp(direct+bounce*.45),color:direct>.01?sunColor:skyColor};
    }
  };
}
