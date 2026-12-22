// Fractures in the cavern roof and groundwater seepage, independent of outdoor rain.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const hash=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
export const CAVERN_APERTURES=Object.freeze([
 {x:32.7,z:-10.8,y:8.1,r:1.06,ex:35.0,ez:-8.3,er:1.95},
 {x:32.5,z:1.2,y:7.85,r:.72,ex:34.7,ez:2.1,er:1.35},
]);
export const CAVERN_DRIPS=Object.freeze([
 {x:36,z:-5,y:7.75,r:1.75,period:1.74}, {x:35,z:3,y:7.1,r:1.05,period:2.46},
 {x:47,z:1,y:8.15,r:2.25,period:1.63}, {x:48,z:-11,y:7.65,r:1.12,period:2.75},
 {x:39,z:-13,y:8.4,r:1.58,period:2.04},
]);
export function cavernLightStrength(env){const elev=env?.sun?.dir?.y??0,day=smooth(-.025,.32,elev),cloud=clamp(env?.cloud?.coverage??.35),rain=clamp(env?.wx?.rain??0);return day*(.82-.60*cloud)*(1-.48*rain);}
export function seepPhase(t,site,i=0){const fall=Math.sqrt(2*site.y/9.81),cycle=Math.max(fall+.7,site.period),phase=((t+i*.713)%cycle+cycle)%cycle;return {fall,phase,y:Math.max(.018,site.y-.5*9.81*phase*phase),impact:phase-fall};}
function buildRoof(T,parent,stone){
 const p=[],uv=[],color=[],step=.45,x0=27.2,z0=-14.6,nx=21,nz=45;
 const ridge=(x,z)=>8.02+.21*Math.sin(x*.69+z*.23)+.17*Math.cos(z*.52-x*.13);
 const cell=(i,j)=>{if(i<0||j<0||i>=nx||j>=nz)return false;const x=x0+(i+.5)*step,z=z0+(j+.5)*step;if(x>35.85+.5*Math.sin(z*.85)+.28*Math.sin(z*2.3))return false;return !CAVERN_APERTURES.some(h=>Math.hypot(x-h.x,(z-h.z)/.83)<h.r*(.93+.17*hash(i,j)));};
 const v=(x,z,y)=>{const k=.65+.25*hash(x,z);return[x,y,z,x*.42,z*.42,k*.93,k*.99,k];};
 const tri=(a,b,c)=>{for(const q of[a,b,c]){p.push(q[0],q[1],q[2]);uv.push(q[3],q[4]);color.push(q[5],q[6],q[7]);}};
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)if(cell(i,j)){
  const a=x0+i*step,b=z0+j*step,c=a+step,d=b+step,corners=[[a,b],[a,d],[c,d],[c,b]];
  const top=corners.map(([x,z])=>v(x,z,ridge(x,z)));quad(...top);
  for(const [s,t,di,dj] of[[0,1,-1,0],[1,2,0,1],[2,3,1,0],[3,0,0,-1]])if(!cell(i+di,j+dj)){
    const q=corners[s],r=corners[t],depth=(i===0?1.9:.37+.25*hash(i,j));quad(top[s],top[t],v(r[0],r[1],ridge(...r)-depth),v(q[0],q[1],ridge(...q)-depth));
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(color,3));geo.computeVertexNormals();
 const mat=new T.MeshLambertMaterial({map:stone||null,vertexColors:true,side:T.DoubleSide,emissive:0x222927,emissiveMap:stone||null,emissiveIntensity:.35,transparent:true,opacity:.85,depthWrite:false,fog:false});const roof=new T.Mesh(geo,mat);roof.name='fractured ceiling cutaway';roof.renderOrder=2;parent.add(roof);return roof;
}
const VS=`varying vec3 vCavePos;void main(){vCavePos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SHAFT_FS=`uniform vec3 uTop;uniform vec3 uFoot;uniform vec2 uRadius;uniform vec3 uTint;uniform float uStrength;uniform float uTime;varying vec3 vCavePos;
void main(){
 vec3 ray=-normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));float sum=0.;
 for(int i=0;i<20;i++){
  vec3 p=vCavePos+ray*(float(i)+.5)*.34;float h=clamp((uTop.y-p.y)/(uTop.y-uFoot.y),0.,1.);
  vec3 center=mix(uTop,uFoot,h);float r=length(p.xz-center.xz)/mix(uRadius.x,uRadius.y,h);
  float inside=step(uFoot.y,p.y)*step(p.y,uTop.y);float edge=1.-smoothstep(.42,1.,r);
  float fade=smoothstep(0.,.075,h)*(1.-smoothstep(.82,1.,h));
  float air=.82+.18*sin(p.x*2.1+p.z*1.6+p.y*.7+uTime*.11)*sin(p.y*1.9-p.z*.9+uTime*.07);
  sum+=inside*edge*fade*air*.34;
 }
 gl_FragColor=vec4(uTint,clamp(sum*uStrength*.105,0.,.38));
}`;
function makeShaft(T,parent,h){
 const top=new T.Vector3(h.x,h.y,h.z),foot=new T.Vector3(h.ex,.06,h.ez),geo=new T.CylinderGeometry(h.r,h.er,h.y-.06,40,1,false),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i)+(h.y+.06)*.5,u=(h.y-y)/(h.y-.06);p.setXYZ(i,p.getX(i)+top.x*(1-u)+foot.x*u,y,p.getZ(i)+top.z*(1-u)+foot.z*u);}p.needsUpdate=true;geo.computeBoundingSphere();
 const uniforms={uTop:{value:top},uFoot:{value:foot},uRadius:{value:new T.Vector2(h.r,h.er)},uTint:{value:new T.Color(0xe7e6d6)},uStrength:{value:0},uTime:{value:0}};
 const mat=new T.ShaderMaterial({vertexShader:VS,fragmentShader:SHAFT_FS,uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true,side:T.FrontSide});const shaft=new T.Mesh(geo,mat);shaft.renderOrder=5;shaft.name='skylight dust volume';parent.add(shaft);
 const light=new T.SpotLight(0xe4e9df,0,13,.29,.68,2);light.position.copy(top);light.target.position.copy(foot);parent.add(light,light.target);
 const spillU={uTint:uniforms.uTint,uStrength:uniforms.uStrength};const spillMat=new T.ShaderMaterial({uniforms:spillU,vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 uTint;uniform float uStrength;varying vec2 q;void main(){float v=1.-smoothstep(.06,1.,length(q));gl_FragColor=vec4(uTint,v*v*uStrength*.16);}',transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});const spill=new T.Mesh(new T.PlaneGeometry(h.er*3.0,h.er*3.0).rotateX(-Math.PI/2),spillMat);spill.position.copy(foot);spill.position.y=.028;spill.renderOrder=3;parent.add(spill);return{shaft,light,spill,uniforms};
}
function lineBuffer(T,parent,max,name){const p=new Float32Array(max*3),c=new Float32Array(max*4),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.BufferAttribute(c,4).setUsage(T.DynamicDrawUsage));g.setDrawRange(0,0);const mesh=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=4;parent.add(mesh);let n=0;return {reset(){n=0;},point(x,y,z,alpha){if(n>=max)return;p[3*n]=x;p[3*n+1]=y;p[3*n+2]=z;c[4*n]=.57;c[4*n+1]=.68;c[4*n+2]=.71;c[4*n+3]=alpha;n++;},flush(){g.setDrawRange(0,n);g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;mesh.visible=n>0;},mesh};}
export function buildCavernFX(T,parent,layout,{stone=null,pathDistance=null}={}){
 const group=new T.Group();group.name='cavern skylights and seepages';parent.add(group);const roof=buildRoof(T,group,stone),shafts=CAVERN_APERTURES.map(h=>makeShaft(T,group,h));const drops=lineBuffer(T,group,50,'groundwater droplets'),rings=lineBuffer(T,group,5*2*22*2,'seep impact ripples');
 let lightNow=0;function update(t,player,env,quality=1){
  const x=player?.x??0,z=player?.z??0,near=Math.hypot(x-40,z+8)<27&&(pathDistance?pathDistance(36,-8)<32:true);group.visible=near;if(!near)return;
  roof.material.opacity=x<36.5&&z>-15&&z<7?.17:.84;roof.material.depthWrite=roof.material.opacity>.8;
  lightNow+=(cavernLightStrength(env)-lightNow)*.15;const c=env?.sun?.color||[.96,.96,.87];
  for(let i=0;i<shafts.length;i++){
    const s=shafts[i],v=lightNow*(i===1?.74:1);s.uniforms.uStrength.value=v;s.uniforms.uTime.value=t;s.uniforms.uTint.value.setRGB(.80+c[0]*.16,.82+c[1]*.14,.81+c[2]*.14);s.shaft.visible=quality!==0&&v>.012;s.spill.visible=v>.012;s.light.visible=v>.012;s.light.intensity=33*v;s.light.color.copy(s.uniforms.uTint.value);
  }
  drops.reset();rings.reset();
  for(let i=0;i<CAVERN_DRIPS.length;i++){
   const h=CAVERN_DRIPS[i],ph=seepPhase(t,h,i),drift=.045*Math.sin(t*.72+i);
   if(ph.phase<ph.fall){const y=ph.y,len=.055+.045*9.81*ph.phase;drops.point(h.x+drift,y,h.z,.82);drops.point(h.x+drift,y+len,h.z,.08);}
   else if(ph.impact<.78){for(let j=0;j<2;j++){const u=ph.impact-j*.13;if(u<0||u>.65)continue;const r=.055+u*.65,alpha=.35*(1-u/.65)*(j?.45:1);for(let k=0;k<22;k++){const a=k/22*Math.PI*2,b=(k+1)/22*Math.PI*2;rings.point(h.x+Math.cos(a)*r,.022,h.z+Math.sin(a)*r*.88,alpha);rings.point(h.x+Math.cos(b)*r,.022,h.z+Math.sin(b)*r*.88,alpha);}}}
  }
  drops.flush();rings.flush();
 }
 update(0,{x:layout.spawn[0],z:layout.spawn[1]},null);return {group,update};
}

export function passageSeepSites(layout){
 const out=[];
 for(let i=0;i<layout.tiles.length;i++){
  const [x,z]=layout.tiles[i];if(x>28||Math.hypot(x-layout.spawn[0],z-layout.spawn[1])<6)continue;
  if(hash(x+31,z+17)>.17||out.some(p=>Math.hypot(p.x-x,p.z-z)<4.2))continue;
  out.push({x:x+(hash(x,z+1)-.5)*.66,z:z+(hash(x+1,z)-.5)*.66,y:2.6+hash(z,x)*1.4,period:4.2+hash(x-1,z+5)*7.5,r:.12});
 }
 return out;
}
export function passageDripPhase(t,site,i){
 const offset=hash(i,41)*site.period,cycle=Math.floor((t+offset)/site.period);
 const jitter=hash(i,cycle)*.7;
 return seepPhase(t+offset+jitter,site,0);
}
export function buildPassageSeeps(T,parent,layout,pathDistance){
 const group=new T.Group();group.name='irregular ceiling seepage';parent.add(group);
 const sites=passageSeepSites(layout),drops=lineBuffer(T,group,sites.length*2,'scattered cave drips'),rings=lineBuffer(T,group,sites.length*24,'scattered cave splash rings');
 function update(t,player,quality=1){
  drops.reset();rings.reset();
  const p=player||{x:layout.spawn[0],z:layout.spawn[1]};
  for(let i=0;i<sites.length;i++){
   const h=sites[i];if(Math.hypot(p.x-h.x,p.z-h.z)>13||(pathDistance&&pathDistance(h.x,h.z)>16))continue;
   const ph=passageDripPhase(t,h,i);
   if(ph.phase<ph.fall){const y=ph.y,len=.06+.033*9.81*ph.phase;drops.point(h.x,y,h.z,.62);drops.point(h.x,y+len,h.z,.07);}
   else if(ph.impact<.44&&quality>0){const r=.035+ph.impact*.43,alpha=.22*(1-ph.impact/.44);for(let j=0;j<12;j++){const a=j/12*Math.PI*2,b=(j+1)/12*Math.PI*2;rings.point(h.x+Math.cos(a)*r,.021,h.z+Math.sin(a)*r*.8,alpha);rings.point(h.x+Math.cos(b)*r,.021,h.z+Math.sin(b)*r*.8,alpha);}}
  }
  drops.flush();rings.flush();
 }
 return {sites,group,update};
}
