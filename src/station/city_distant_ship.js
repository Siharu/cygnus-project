// A fixed offshore civilian vessel: real tapered 3D hull, hold hatches,
// stern deckhouse and funnel, with no signal lights or explanation.
// The atmospheric material shares the existing ocean's actual sky model.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const finite=(x,f=0)=>Number.isFinite(x)?x:f;
export const DISTANT_SHIP=Object.freeze({x:82,offshore:390,length:76,beam:13.9,scale:.66,heading:-.16,waterY:-.02});
export function distantShipPose(t,weather={},out={}){
 const time=finite(t),rough=clamp(finite(weather.rough),0,1);
 const windX=clamp(finite(weather.dx,1),-1,1),windZ=clamp(finite(weather.dz),-1,1);
 // Long swell is much slower than the pixel-sized surface ripples.
 const a=.085+.115*rough;
 out.y=DISTANT_SHIP.waterY+.04+Math.sin(time*.41+.9)*a+Math.sin(time*.27+1.7)*a*.31;
 out.roll=(.004+.008*rough)*Math.sin(time*.47+windZ*.7);
 out.pitch=(.002+.006*rough)*Math.cos(time*.36+windX*.8);
 out.yaw=DISTANT_SHIP.heading+(.001+.003*rough)*Math.sin(time*.17+windZ);
 out.x=DISTANT_SHIP.x+.18*Math.sin(time*.12);
 out.z=DISTANT_SHIP.offshore+.14*Math.sin(time*.09+.7);
 return out;
}
export function distantShipVisible(view,camZ,oz,water){
 // During orthographic play the distant sea itself is not in view.
 return view>.35&&camZ>=oz+water-65;
}
class HullMesh {
 constructor(){this.p=[];this.c=[];this.i=[];}
 face(a,b,c,d,paint){
  const n=this.p.length/3;
  for(const v of [a,b,c,d]){this.p.push(...v);this.c.push(...paint);}
  this.i.push(n,n+1,n+2,n,n+2,n+3);
 }
 box(x,y,z,w,h,d,paint){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2;
  this.face([l,b,f],[r,b,f],[r,t,f],[l,t,f],paint);
  this.face([r,b,n],[l,b,n],[l,t,n],[r,t,n],paint);
  this.face([l,b,n],[l,b,f],[l,t,f],[l,t,n],paint);
  this.face([r,b,f],[r,b,n],[r,t,n],[r,t,f],paint);
  this.face([l,t,f],[r,t,f],[r,t,n],[l,t,n],paint);
  this.face([l,b,n],[r,b,n],[r,b,f],[l,b,f],paint);
 }
 geom(T){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
}
export function distantShipGeometry(T){
 const m=new HullMesh();
 // Stations from blunt stern to high, narrow raked bow. Lower hull points
 // are modeled beneath the physical sea plane and clipped by the shader.
 const sections=[
  [-38,3.7,4.8,.63],[-35.5,5.9,4.6,.77],[-27,6.95,4.35,.82],
  [-10,6.95,4.2,.86],[9,6.7,4.3,.86],[23,5.2,4.7,.72],
  [33.5,2.65,5.7,.44],[38,.12,6.65,.05]
 ];
 const ring=([x,b,y,k])=>[
  [x,-2.65,-b*.48*k],[x,-1.45,-b*.87*k],[x,.02,-b*.98],[x,y,-b],
  [x,y,b],[x,.02,b*.98],[x,-1.45,b*.87*k],[x,-2.65,b*.48*k]
 ];
 const paints=[[.055,.069,.074],[.068,.074,.077],[.075,.087,.092],
  [.108,.111,.103],[.077,.087,.091],[.060,.071,.074],[.053,.064,.068],[.05,.058,.063]];
 for(let i=0;i<sections.length-1;i++){
  const a=ring(sections[i]),b=ring(sections[i+1]);
  for(let j=0;j<8;j++){const k=(j+1)%8;m.face(a[j],a[k],b[k],b[j],paints[j]);}
 }
 for(const a of [ring(sections[0]),ring(sections.at(-1))])for(let i=0;i<3;i++)m.face(a[i],a[i+1],a[6-i],a[7-i],paints[2]);
 // Aft service deck and recognisable raised bridge, not a warship silhouette.
 const paint=[.106,.121,.127],top=[.13,.144,.15],dark=[.054,.066,.071];
 m.box(-24,5.85,0,15.6,3.2,11.1,paint);
 m.box(-25,8.65,0,13.5,2.4,10.25,paint);
 m.box(-22.5,10.4,0,10.3,1.45,9.7,top);
 m.box(-18.4,9.9,0,2.1,.72,11.3,dark); // bridge window belt
 m.box(-22.5,11.23,0,11.0,.28,10.4,dark);
 m.box(-31.6,9.65,0,3.5,5.2,4.8,dark); // engine exhaust
 m.box(-31.6,12.28,0,3.9,.38,5.1,paint);
 // Deck hatches and uneven cargo load. Leave the bow and sheer visible.
 for(const [x,w,h] of [[-8,10,1.8],[4.5,11.2,2.5],[17.2,9.8,1.55]]){
  m.box(x,4.55,0,w,.65,10.15,dark);
  m.box(x,4.85+h*.5,0,w-.7,h,8.7,paint);
  if(x===4.5)m.box(x-1.9,7.55,-1.35,5.6,1.02,5.1,top);
 }
 m.box(30,5.65,0,4.8,.75,4.0,paint);
 // Simple slender navigational posts and rigging silhouettes. No weapons.
 m.box(-22.0,13.3,0,.42,4.0,.45,dark);
 m.box(-22,14.8,0,.40,.24,4.5,dark);
 m.box(27.8,7.65,0,.42,3.7,.45,dark);
 m.box(27.8,9.1,0,.36,.22,2.8,dark);
 return m.geom(T);
}
export function buildDistantShip(T,parent,{ox,oz,water,skyUniforms,skyGLSL}){
 const group=new T.Group();group.name='city-offshore-vessel';group.scale.setScalar(DISTANT_SHIP.scale);group.visible=false;parent.add(group);
 const hull=new T.Mesh(distantShipGeometry(T),new T.ShaderMaterial({
  uniforms:{...skyUniforms,uWaterline:{value:DISTANT_SHIP.waterY},uShipView:{value:0}},
  fog:false,vertexColors:true,side:T.DoubleSide,
  vertexShader:'varying vec3 vP,vN,vPaint,vLocal;void main(){vLocal=position;vPaint=color;vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`
   uniform float uT,uRain,uCloud,uFlash,uShipView,uWaterline;
   uniform vec3 uFog;
   varying vec3 vP,vN,vPaint,vLocal;
   ${skyGLSL}
   void main(){
    // Sea uses a flat geometry with procedural shading. Clip the modeled
    // submerged hull at that real water plane rather than painting a fake
    // floating silhouette which could expose itself during the swell.
    float swell=.065*sin(vP.x*.09+uT*.58)+.03*sin(vP.z*.13-uT*.37);
    if(vP.y<uWaterline+swell)discard;
    vec3 ray=normalize(vP-cameraPosition);
    float dist=length(vP-cameraPosition),day=smoothstep(-.04,.24,uSun.y);
    float storm=clamp(max(uRain*.92,uBlack*.95),0.,1.);
    vec3 air=skyCol(vec3(ray.x,max(.008,ray.y),ray.z),uFog,uRain,uT);
    float light=.78+.22*max(0.,dot(normalize(vN),normalize(uSun)));
    float grain=.93+.10*h(floor(vLocal.xz*4.+vLocal.y*vec2(2.,3.)));
    vec3 steel=vPaint*mix(.22,.76,day)*light*grain*(1.-uBlack*.62);
    steel+=vec3(.013,.016,.021)*uMoonLight*(1.-day)*max(0.,dot(normalize(vN),normalize(uMoonDir)));
    steel+=uFlash*.08;
    float trans=clamp(exp(-dist*mix(.00115,.00365,storm))*1.48,.12,.74)*smoothstep(.35,.88,uShipView);
    vec3 c=mix(air,steel,trans);
    gl_FragColor=vec4(c,1.);
   }`,
 }));
 hull.name='tapered-freighter';hull.renderOrder=-99.1;group.add(hull);
 // A dim, wave-broken contact shadow/reflection beneath the hull, aligned
 // to its actual heading. At this distance it is much less visible than
 // the silhouette and never resembles a second ship.
 const reflection=new T.Mesh(new T.PlaneGeometry(83,22).rotateX(-Math.PI/2),new T.ShaderMaterial({
  uniforms:{...skyUniforms,uView:{value:0}},
  transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
  vertexShader:'varying vec2 uvLocal;varying vec3 w;void main(){uvLocal=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`
    uniform float uT,uRain,uCloud,uView;
    varying vec2 uvLocal;varying vec3 w;
    float h(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      vec2 uv=uvLocal;float ripple=sin(uv.y*44.+uT*.84)*.024;
      float side=1.-smoothstep(.35,.5,abs(uv.x-.5+ripple));
      float along=1.-smoothstep(0.,.46,abs(uv.y-.52));
      float broken=.38+.62*h(floor(w.xz*vec2(.30,1.15)+uT*.22));
      float a=side*along*broken*.39*(1.-uRain*.72)*smoothstep(.35,.88,uView);
      gl_FragColor=vec4(.012,.018,.024,a);
    }`,
 }));
 reflection.name='ship-water-contact';reflection.scale.setScalar(DISTANT_SHIP.scale);reflection.renderOrder=-99.2;reflection.visible=false;parent.add(reflection);
 const pose={},weather={};
 function update(t,cam,view,waterMotion){
  const visible=distantShipVisible(view,cam?.z??-Infinity,oz,water);
  group.visible=reflection.visible=visible;
  if(!visible)return;
  const m=waterMotion?.uWaterMotion?.value,d=waterMotion?.uWaterWind?.value;
  weather.rough=m?.z??0;weather.dx=d?.x??1;weather.dz=d?.y??0;
  distantShipPose(t,weather,pose);
  group.position.set(ox+pose.x,pose.y,oz+water+pose.z);
  group.rotation.set(pose.roll,pose.yaw,pose.pitch,'YXZ');
  reflection.position.set(group.position.x,DISTANT_SHIP.waterY+.008,group.position.z-2.25*DISTANT_SHIP.scale);
  reflection.rotation.y=pose.yaw;
  hull.material.uniforms.uShipView.value=reflection.material.uniforms.uView.value=view;
 }
 return {group,hull,reflection,update};
}
