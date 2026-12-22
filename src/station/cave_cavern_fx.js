// Fractures in the cavern roof and groundwater seepage, independent of outdoor rain.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const hash=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
export function cavernRoofHeight(x,z){const r=Math.hypot((x-69)/38,(z+5)/34);return 22+12*Math.sqrt(Math.max(0,1-Math.min(1,r*r)))+.9*Math.sin(x*.12+z*.09)+.65*Math.sin(z*.21);}
export const CAVERN_APERTURES=Object.freeze([
 {x:69,z:-7,y:cavernRoofHeight(69,-7),r:2.8,ex:69.5,ez:-6.3,ey:22.5,er:5.6},
 {x:91,z:-22,y:cavernRoofHeight(91,-22),r:2.0,ex:92,ez:-18,ey:.06,er:5.1},
]);
export const CAVERN_DRIPS=Object.freeze([
 [52,-19,3.9,5.2],[57,12,3.7,7.2],[78,-24,3.2,5.6],[83,-19,4.7,4.35],[91,-3,3.55,6.4],[83,13,4.3,7.8],[67,17,3.0,6.1],[47,-6,4.15,5.8],[95,8,1.65,8.1]
].map(([x,z,r,period])=>({x,z,y:cavernRoofHeight(x,z)-.25,r,period})));
export function cavernLightStrength(env){const elev=env?.sun?.dir?.y??0,day=smooth(-.025,.32,elev),cloud=clamp(env?.cloud?.coverage??.35),rain=clamp(env?.wx?.rain??0);return day*(.82-.60*cloud)*(1-.48*rain);}
export function seepPhase(t,site,i=0){const fall=Math.sqrt(2*site.y/9.81),cycle=Math.max(fall+.7,site.period),phase=((t+i*.713)%cycle+cycle)%cycle;return {fall,phase,y:Math.max(.018,site.y-.5*9.81*phase*phase),impact:phase-fall};}
function buildRoof(T,parent,stone,layout){
 const p=[],uv=[],color=[],step=1,x0=36,z0=-35,nx=65,nz=60,S=layout.cell||2;
 const tiles=new Set(layout.tiles.map(q=>q.join(','))),occupied=(x,z)=>tiles.has(`${Math.round(x/S)*S},${Math.round(z/S)*S}`);
 const cell=(i,j)=>{if(i<0||j<0||i>=nx||j>=nz)return false;const x=x0+(i+.5)*step,z=z0+(j+.5)*step;if(!occupied(x,z))return false;return !CAVERN_APERTURES.some(h=>Math.hypot(x-h.x,(z-h.z)/.87)<h.r*(.94+.17*hash(i,j)));};
 const v=(x,z,y)=>{const k=.32+.28*hash(x*.3,z*.3);return[x,y,z,x*.24,z*.24,k*.85,k*.98,k];};
 const tri=(a,b,c)=>{for(const q of[a,b,c]){p.push(q[0],q[1],q[2]);uv.push(q[3],q[4]);color.push(q[5],q[6],q[7]);}};
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)if(cell(i,j)){
  const a=x0+i*step,b=z0+j*step,c=a+step,d=b+step,corners=[[a,b],[a,d],[c,d],[c,b]],top=corners.map(([x,z])=>v(x,z,cavernRoofHeight(x,z)));quad(...top);
  for(const [s,t,di,dj] of[[0,1,-1,0],[1,2,0,1],[2,3,1,0],[3,0,0,-1]])if(!cell(i+di,j+dj)){const q=corners[s],r=corners[t],depth=.9+1.4*hash(i,j);quad(top[s],top[t],v(r[0],r[1],cavernRoofHeight(...r)-depth),v(q[0],q[1],cavernRoofHeight(...q)-depth));}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(color,3));geo.computeVertexNormals();
 const mat=new T.MeshLambertMaterial({map:stone||null,vertexColors:true,side:T.DoubleSide,emissive:0x20282b,emissiveMap:stone||null,emissiveIntensity:.26,fog:false});const roof=new T.Mesh(geo,mat);roof.name='high irregular vaulted roof cavities';roof.visible=false;parent.add(roof);return roof;
}
const VS=`varying vec3 vCavePos;varying vec3 vCaveWorld;void main(){vCavePos=position;vCaveWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const SHAFT_FS=`uniform vec3 uTop;uniform vec3 uFoot;uniform vec2 uRadius;uniform vec3 uTint;uniform float uStrength;uniform float uTime;varying vec3 vCavePos;varying vec3 vCaveWorld;uniform float uStep;uniform bool uPerspective;
void main(){
 vec3 ray=uPerspective?normalize(vCaveWorld-cameraPosition):-normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));float sum=0.;
 for(int i=0;i<28;i++){
  vec3 p=vCavePos+ray*(float(i)+.5)*uStep;float h=clamp((uTop.y-p.y)/(uTop.y-uFoot.y),0.,1.);
  vec3 center=mix(uTop,uFoot,h);float r=length(p.xz-center.xz)/mix(uRadius.x,uRadius.y,h);
  float inside=step(uFoot.y,p.y)*step(p.y,uTop.y);float edge=1.-smoothstep(.42,1.,r);
  float fade=smoothstep(0.,.075,h)*(1.-smoothstep(.82,1.,h));
  float air=.82+.18*sin(p.x*2.1+p.z*1.6+p.y*.7+uTime*.11)*sin(p.y*1.9-p.z*.9+uTime*.07);
  sum+=inside*edge*fade*air*uStep;
 }
 gl_FragColor=vec4(uTint,clamp(sum*uStrength*.043,0.,.31));
}`;
function makeShaft(T,parent,h){
 const top=new T.Vector3(h.x,h.y,h.z),foot=new T.Vector3(h.ex,h.ey??.06,h.ez),height=h.y-foot.y,geo=new T.CylinderGeometry(h.r,h.er,height,40,1,false),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){const y=p.getY(i)+(h.y+foot.y)*.5,u=(h.y-y)/height;p.setXYZ(i,p.getX(i)+top.x*(1-u)+foot.x*u,y,p.getZ(i)+top.z*(1-u)+foot.z*u);}p.needsUpdate=true;geo.computeBoundingSphere();
 const uniforms={uTop:{value:top},uFoot:{value:foot},uRadius:{value:new T.Vector2(h.r,h.er)},uTint:{value:new T.Color(0xe7e6d6)},uStrength:{value:0},uTime:{value:0},uStep:{value:.67},uPerspective:{value:false}};
 const mat=new T.ShaderMaterial({vertexShader:VS,fragmentShader:SHAFT_FS,uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true,side:T.FrontSide});const shaft=new T.Mesh(geo,mat);shaft.renderOrder=5;shaft.name='skylight dust volume';parent.add(shaft);
 const light=new T.SpotLight(0xe4e9df,0,h.y+12,.46,.96,2);light.position.copy(top);light.target.position.copy(foot);parent.add(light,light.target);
 const spillU={uTint:uniforms.uTint,uStrength:uniforms.uStrength};const spillMat=new T.ShaderMaterial({uniforms:spillU,vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 uTint;uniform float uStrength;varying vec2 q;void main(){float v=1.-smoothstep(.06,1.,length(q));gl_FragColor=vec4(uTint,v*v*uStrength*.026);}',transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});const spill=new T.Mesh(new T.PlaneGeometry(h.er*3.0,h.er*3.0).rotateX(-Math.PI/2),spillMat);spill.position.copy(foot);spill.position.y=.028;spill.renderOrder=3;parent.add(spill);return{shaft,light,spill,uniforms};
}
function mistBank(T,parent,x,z,rx,rz,h=2.3){
 const u={uCenter:{value:new T.Vector3(x,h*.48,z)},uSize:{value:new T.Vector3(rx,h,rz)},uTime:{value:0},uPerspective:{value:false},uTint:{value:new T.Color(.43,.36,.49)}};
 const geo=new T.BoxGeometry(rx*2,h,rz*2).translate(x,h*.5,z);
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:`uniform vec3 uCenter;uniform vec3 uSize;uniform float uTime;uniform bool uPerspective;uniform vec3 uTint;varying vec3 vCavePos;varying vec3 vCaveWorld;
 void main(){vec3 ray=uPerspective?normalize(vCaveWorld-cameraPosition):-normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));float sum=0.;for(int i=0;i<18;i++){vec3 p=vCavePos+ray*(float(i)+.5)*.58;vec3 q=(p-uCenter)/uSize;float d=length(q.xz);float v=(1.-smoothstep(.48,1.,d))*(1.-smoothstep(.0,.58,abs(q.y)));float n=.64+.21*sin(p.x*.32+p.z*.19+uTime*.06)+.14*sin(p.x*.71-p.z*.48+uTime*.04);sum+=v*n*.58;}gl_FragColor=vec4(uTint,clamp(sum*.036,0.,.19));}`,transparent:true,depthWrite:false,depthTest:true,side:T.FrontSide,blending:T.AdditiveBlending});
 const m=new T.Mesh(geo,mat);m.name='low cavern moisture haze';m.renderOrder=4;parent.add(m);return {m,u};
}
function lineBuffer(T,parent,max,name){const p=new Float32Array(max*3),c=new Float32Array(max*4),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.BufferAttribute(c,4).setUsage(T.DynamicDrawUsage));g.setDrawRange(0,0);const mesh=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}));mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=4;parent.add(mesh);let n=0;return {reset(){n=0;},point(x,y,z,alpha){if(n>=max)return;p[3*n]=x;p[3*n+1]=y;p[3*n+2]=z;c[4*n]=.57;c[4*n+1]=.68;c[4*n+2]=.71;c[4*n+3]=alpha;n++;},flush(){g.setDrawRange(0,n);g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;mesh.visible=n>0;},mesh};}
export function buildCavernFX(T,parent,layout,{stone=null,pathDistance=null}={}){
 const group=new T.Group();group.name='cavern skylights and seepages';parent.add(group);const roof=buildRoof(T,group,stone,layout),shafts=CAVERN_APERTURES.map(h=>makeShaft(T,group,h));const drops=lineBuffer(T,group,50,'groundwater droplets'),rings=lineBuffer(T,group,CAVERN_DRIPS.length*2*22*2,'seep impact ripples');
 const bounce=new T.HemisphereLight(0x918d9c,0x28252d,.30);bounce.name='subtle cavern bounced ambient light';group.add(bounce);
 const haze=[mistBank(T,group,68,-4,22,16,2.2),mistBank(T,group,83,-8,13,14,3.5),mistBank(T,group,58,11,12,9,2.0),mistBank(T,group,83,-20,13,9,2.6),mistBank(T,group,88,7,9,10,1.65)];
 let lightNow=0;function update(t,player,env,quality=1,view={}){
  const x=player?.x??0,z=player?.z??0,near=Math.hypot(x-69,z+7)<68&&x>38&&(pathDistance?pathDistance(69,-7)<80:true);group.visible=near;if(!near)return;
  roof.visible=!!view.cinematic;for(const a of haze){a.m.visible=quality!==0;a.u.uTime.value=t;a.u.uPerspective.value=!!view.cinematic;}
  lightNow+=(cavernLightStrength(env)-lightNow)*.15;bounce.intensity=.28+lightNow*.38;const c=env?.sun?.color||[.96,.96,.87];
  for(let i=0;i<shafts.length;i++){
    const s=shafts[i],v=lightNow*(i===1?.74:1);s.uniforms.uStrength.value=v;s.uniforms.uTime.value=t;s.uniforms.uPerspective.value=!!view.cinematic;s.uniforms.uTint.value.setRGB(.80+c[0]*.16,.82+c[1]*.14,.81+c[2]*.14);s.shaft.visible=quality!==0&&v>.012;s.spill.visible=i!==0&&v>.012;s.light.visible=v>.012;s.light.intensity=(i===0?3.6:27)*v;s.light.color.copy(s.uniforms.uTint.value);
  }
  drops.reset();rings.reset();
  for(let i=0;i<CAVERN_DRIPS.length;i++){
   const h=CAVERN_DRIPS[i],ph=passageDripPhase(t,h,i),drift=.045*Math.sin(t*.72+i);
   if(ph.phase<ph.fall){const y=ph.y,len=Math.min(.65,.055+.045*9.81*ph.phase);drops.point(h.x+drift,y,h.z,.82);drops.point(h.x+drift,y+len,h.z,.08);}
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
