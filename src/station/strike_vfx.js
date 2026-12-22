// Attack pressure is a local optical distortion in the existing scene colour
// pass. No painted slash, emissive geometry, additive particles, or new pass.
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
const rotate=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];

export function strikePose(age,heavy,reduced=false){
  // Only around the actual release, not while the crowbar is held back.
  const start=-.055,end=heavy?.215:.17;
  if(reduced||!Number.isFinite(age)||age<start||age>=end)return null;
  const u=clamp((age-start)/(end-start)), envelope=Math.pow(Math.sin(Math.PI*u),.82);
  return {u, radiusWorld:(heavy?1.04:.91)+(heavy?1.17:.92)*u,
    strength:(heavy?.25:.22)*envelope, sweep:.70-1.4*u,
    width:heavy?.24:.21};
}

// Head height normalized coordinates: x is already multiplied by aspect.
// Pure counterpart of the shader, used for numerical locality tests.
export function strikeOffset(x,y,lens,arc){
  const radius=lens[2],amp=lens[3];
  if(!(radius>0&&amp>0))return [0,0];
  const d=Math.hypot(x,y);if(d<1e-6)return [0,0];
  const ax=x/d,ay=y/d,n=(d-radius)/Math.max(.003,radius*arc[3]);
  const angular=smooth(.02,.68,ax*arc[0]+ay*arc[1]);
  const band=(1-smooth(.13,1.3,Math.abs(n)))*(.66+.34*Math.cos(n*1.75));
  const inner=(1-smooth(.0,.84,Math.abs(n+1.12)))*.28;
  const ripple=(band-inner)*angular;
  const variation=.88+.12*Math.sin(Math.atan2(ay,ax)*9+arc[2]*7);
  const shift=amp*ripple*variation,tangent=shift*.13*Math.sin(arc[2]*3.14159265);
  return [ax*shift-ay*tangent,ay*shift+ax*tangent];
}

export const STRIKE_REFRACTION_GLSL=`
if(uStrikeLens.w>0.){
  vec2 strikeRatio=vec2(px.y/px.x,1.);
  vec2 strikeP=(u-uStrikeLens.xy)*strikeRatio;
  float strikeD=length(strikeP);
  vec2 strikeAxis=strikeP/max(strikeD,.000001);
  float strikeN=(strikeD-uStrikeLens.z)/max(.003,uStrikeLens.z*uStrikeArc.w);
  float strikeFacing=smoothstep(.02,.68,dot(strikeAxis,uStrikeArc.xy));
  float strikeBand=(1.-smoothstep(.13,1.3,abs(strikeN)))*(.66+.34*cos(strikeN*1.75));
  float strikeInner=(1.-smoothstep(0.,.84,abs(strikeN+1.12)))*.28;
  float strikeGrain=.88+.12*sin(atan(strikeAxis.y,strikeAxis.x+.000001)*9.+uStrikeArc.z*7.);
  float strikeShift=uStrikeLens.w*(strikeBand-strikeInner)*strikeFacing*strikeGrain;
  vec2 strikeTangent=vec2(-strikeAxis.y,strikeAxis.x);
  vec2 strikeDelta=(strikeAxis*strikeShift+strikeTangent*strikeShift*.13*sin(uStrikeArc.z*3.14159265))/strikeRatio;
  if(abs(strikeShift)>.00000001)uv=clamp(uv+strikeDelta,px*.5,1.-px*.5);
}
`;

export function createStrikeRefraction(T){
  const lens=new T.Vector4(.5,.5,0,0),arc=new T.Vector4(1,0,0,.21);
  const center=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3(),right=new T.Vector3();
  return {
    uniforms:{uStrikeLens:{value:lens},uStrikeArc:{value:arc}},
    clear(){lens.w=0;},
    update(cam,px,{x,y,z,dx,dz,pose}){
      lens.w=0;
      if(!pose||!cam||!px||!(px.x>0&&px.y>0))return false;
      const len=Math.hypot(dx,dz);if(len<.00001)return false;
      dx/=len;dz/=len;
      cam.updateMatrixWorld();
      const ax=x+dx*.34,az=z+dz*.34;
      center.set(ax,y,az).project(cam);
      if(![center.x,center.y,center.z].every(Number.isFinite)||Math.abs(center.z)>1||Math.abs(center.x)>1.25||Math.abs(center.y)>1.25)return false;
      forward.set(ax+dx,y,az+dz).project(cam);
      right.set(1,0,0).applyQuaternion(cam.quaternion).multiplyScalar(pose.radiusWorld);
      side.set(ax+right.x,y+right.y,az+right.z).project(cam);
      const aspect=px.y/px.x;
      const r=Math.hypot((side.x-center.x)*aspect,side.y-center.y)*.5;
      if(!Number.isFinite(r)||r<.001)return false;
      const vx=(forward.x-center.x)*aspect,vy=forward.y-center.y,n=Math.hypot(vx,vy);
      const dir=n>.00001?rotate(vx/n,vy/n,pose.sweep):rotate(1,0,pose.sweep);
      const radius=clamp(r,.007,.17),amp=Math.min(.014,radius*pose.strength);
      if(!Number.isFinite(amp)||amp<=0)return false;
      lens.set(.5+.5*center.x,.5+.5*center.y,radius,amp);
      arc.set(dir[0],dir[1],pose.u,pose.width);
      return true;
    },
  };
}
