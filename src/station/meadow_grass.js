import {FIELD_LIGHT} from './meadow_light.js';
import {MEADOW_LOOK,meadowNoise,meadowClearing,MEADOW_AIR_GLSL} from './meadow_look.js';
import {isVillageRoseMeadow} from './village_layout.js';
// Two bounded instanced meshes, actual thin folded blade geometry. Each
// tuft has dark roots and olive tips; all wind is from existing weather.
export function buildMeadowGrass({T,group,elevLocal,uniforms,hasGrassArt=false}){
 const frac=x=>x-Math.floor(x),r=(i,j,k)=>frac(Math.sin(i*73.19+j*19.38+k*51.81)*17439.71);
 const meshes=[];let count=0;
 for(const far of [false,true]){
  const pos=[],tones=[],anchors=[],shape=[];
  for(let b=0;b<(far?4:7);b++){
   const a=b*2.39996,dx=Math.cos(a),dz=Math.sin(a),len=.17+.16*r(b,2,3),w=.025+.01*r(b,4,6),h=.43+.46*r(b,1,8);
   const root=[dx*.045,0,dz*.045],l=[root[0]-dz*w,0,root[2]+dx*w],rr=[root[0]+dz*w,0,root[2]-dx*w];
   const mid=[root[0]+dx*len*.42,h*.55,root[2]+dz*len*.42],ml=[mid[0]-dz*w*.66,mid[1],mid[2]+dx*w*.66],mr=[mid[0]+dz*w*.66,mid[1],mid[2]-dx*w*.66],tip=[root[0]+dx*len,h,root[2]+dz*len];
   for(const [v,k] of [[l,.45],[rr,.48],[mr,.79],[l,.45],[mr,.79],[ml,.88],[ml,.88],[mr,.79],[tip,1.12]]){pos.push(...v);tones.push(k)}
  }
  const step=far?1.7:.52, nx=far?73:105,nz=far?65:68;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   const x=(far?124.2:68)+step*(i+.15+.7*r(i,j,1)),z=(far?-29:6)+step*(j+.15+.7*r(i,j,2));
   if(!far&&!isVillageRoseMeadow(x,z,.25))continue;
   if(far&&Math.abs(z-25)>55)continue;
   const clearing=meadowClearing(x,z),p=MEADOW_LOOK.grassDensity*(.61+.39*meadowNoise(x*.17,z*.17,63))*(1-clearing*.25);
   if(r(i,j,3)>p)continue;
   const shoulder=!far&&Math.hypot(x-91,z-25)<6;
   if(!far&&!shoulder&&hasGrassArt)continue;
   for(let tuft=0;tuft<(shoulder?9:1);tuft++){
   const tx=x+.50*(r(i,j,20+tuft)-.5),tz=z+.50*(r(i,j,30+tuft)-.5);
   anchors.push(tx,elevLocal(tx,tz)-.017,tz);
   shape.push((far?.71+r(i,j,4)*.35:(.22+r(i,j,4+tuft)*.21)*(1-.37*clearing)),.73+r(i,j,5)*.60,r(i,j,6+tuft)*6.283,r(i,j,7+tuft));
   }
  }
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('aTone',new T.Float32BufferAttribute(tones,1));g.setAttribute('aRoot',new T.InstancedBufferAttribute(new Float32Array(anchors),3));g.setAttribute('aShape',new T.InstancedBufferAttribute(new Float32Array(shape),4));g.instanceCount=anchors.length/3;count+=g.instanceCount;
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,depthWrite:true,depthTest:true,vertexShader:`
 attribute vec3 aRoot;attribute vec4 aShape;attribute float aTone;uniform vec2 uWind;uniform float uTime,uSway;
 varying vec2 vRootXZ;varying vec3 vBladePoint;varying float vRootY,vTone,vDepth,vHue;
 void main(){float c=cos(aShape.z),s=sin(aShape.z);vec3 p=position;
 p.xz=mat2(c,s,-s,c)*p.xz*aShape.x*2.;p.y*=aShape.x*aShape.y;
 float bend=sin(dot(aRoot.xz,uWind)*.42-uTime*1.42);
 p.xz+=uWind*p.y*p.y*uSway*(.25+.22*bend);
 vec4 eye=modelViewMatrix*vec4(aRoot+p,1.);vRootXZ=aRoot.xz;vRootY=aRoot.y;vBladePoint=aRoot+p;vTone=aTone;vDepth=-eye.z;vHue=aShape.w;gl_Position=projectionMatrix*eye;}`,
 fragmentShader:`
 uniform vec3 uSolar,uFogColor;uniform float uDirect,uDay,uBlood,uFogDensity;
 varying vec2 vRootXZ;varying vec3 vBladePoint;varying float vRootY,vTone,vDepth,vHue;
 ${FIELD_LIGHT}
 ${MEADOW_AIR_GLSL}
 void main(){vec3 c=leafTone(vRootXZ,vTone*(1.03+.34*vHue));
 vec3 bladeNormal=normalize(cross(dFdx(vBladePoint),dFdy(vBladePoint)));
 c*=fieldLightWithTransmission(bladeNormal,vBladePoint,.58);
 c=mix(c,c*vec3(.48,.13,.18),uBlood*.8);
 float haze=1.-exp(-pow(max(vDepth,0.)*uFogDensity,2.));c=mix(c,uFogColor,haze);
 gl_FragColor=vec4(meadowAerial(c,vDepth,uDay,uBlood),mix(1.,.125,fieldReceiver()));}`});
  const m=new T.Mesh(g,mat);m.name=far?'Meadow distant grass tufts':'Meadow rooted grass blades';m.frustumCulled=false;m.userData.scenicOnly=true;group.add(m);meshes.push(m);
 }
 return {count,meshes,update(low,tier,hasArt=false){meshes[0].visible=true;meshes[1].visible=!!low&&tier>0&&!hasArt}};
}
