// The city ocean is a flat, shaded plane. Share its exact world height with
// the sighting material rather than pretending the sea writes a depth buffer.
export const CITY_SEA_Y=-.02;
export const AQUATIC_TIME=Object.freeze({rise:2.8,glimpse:3.4,dive:3.6,settle:1.5});
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const riseEnd=AQUATIC_TIME.rise;
const diveStart=riseEnd+AQUATIC_TIME.glimpse;
const diveEnd=diveStart+AQUATIC_TIME.dive;
const end=diveEnd+AQUATIC_TIME.settle;

// Horizontal motion is authored in metres from the submerged spawn. No
// movement ever heads toward the pier. The dive glides away under the sea.
function offset(t){
  if(t<riseEnd){const u=ease(t/riseEnd);return {x:.38*u,z:.30*u};}
  if(t<diveStart){const u=ease((t-riseEnd)/AQUATIC_TIME.glimpse);return {x:.38+.35*u,z:.30+.46*u};}
  const u=ease((t-diveStart)/AQUATIC_TIME.dive);return {x:.73+.58*u,z:.76+3.35*u};
}

const rings=[
  {born:.55,life:2.45,opacity:.43,r0:.60,r1:2.95},
  {born:1.45,life:2.25,opacity:.32,r0:.78,r1:3.45},
  {born:4.1,life:1.8,opacity:.21,r0:.84,r1:2.7},
  {born:diveStart+.18,life:2.55,opacity:.42,r0:.82,r1:3.45},
  {born:diveStart+1.85,life:2.8,opacity:.34,r0:.52,r1:3.5},
];

export function aquaticPose(t,height=2.6,heading=0,reduced=false){
  t=Number.isFinite(t)?Math.max(0,t):0;
  const off=offset(t);
  let stage,center,angle,anim;
  // The top of the whole billboard is below the surface at either end;
  // at its highest pose the lower body remains submerged, unlike a walk
  // animation on top of an ocean with no physical depth.
  const hidden=-height*.64,peak=height*.23;
  if(t<riseEnd){
    const u=clamp(t/riseEnd),k=ease(u);
    stage='surfacing';center=mix(hidden,peak,k);angle=turn(heading,1.12,.38*k);anim='idle';
  }else if(t<diveStart){
    const u=(t-riseEnd)/AQUATIC_TIME.glimpse;
    stage='glimpse';center=peak+(reduced?0:Math.sin(Math.PI*2*u)*Math.sin(Math.PI*u)**2*.065);
    angle=turn(heading,1.12,.38+.62*ease(u));anim='feed';
  }else if(t<diveEnd){
    const u=clamp((t-diveStart)/AQUATIC_TIME.dive),k=ease(u);
    stage='submerging';center=mix(peak,hidden,k);angle=turn(1.12,0,ease(u/.75));anim='feed';
  }else{
    stage=t<end?'settling':'gone';center=hidden;angle=0;anim='idle';
  }
  const active=[];
  if(stage!=='gone')for(const event of rings){
    const u=(t-event.born)/event.life;
    if(u<0||u>=1)continue;
    const at=offset(event.born),fade=ease(u/.16)*(1-u)**1.3;
    // In reduced motion retain a soft, stationary contact ripple.
    active.push({x:at.x,z:at.z,radius:reduced?1.45:mix(event.r0,event.r1,ease(u)),opacity:event.opacity*fade});
  }
  return {stage,visible:center+height*.5>0,centerY:CITY_SEA_Y+center,x:off.x,z:off.z,hx:Math.sin(angle),hz:Math.cos(angle),anim,ripples:active};
}

export function stepAquatic(actor,dt,{trigger,heading,reduced=false}={}){
  let event;
  const previousTime=actor.aqT||0;
  if(actor.aqState==='waiting'){
    if(trigger&&dt>0){actor.aqState='surfacing';actor.aqT=0;actor.aqHeading=heading??0;event='start';}
    else return {stage:'waiting',visible:false,ripples:[]};
  }else if(actor.aqState==='gone')return {stage:'gone',visible:false,ripples:[]};
  else if(dt>0)actor.aqT=(actor.aqT||0)+dt;
  const prev=actor.aqState,pose=aquaticPose(actor.aqT||0,actor.h,actor.aqHeading??heading??0,reduced);
  actor.aqState=pose.stage;
  if(prev==='surfacing'&&pose.stage!=='surfacing')event='surfaced';
  else if(prev==='surfacing'&&previousTime<1.38&&actor.aqT>=1.38)event='break';
  else if(prev==='glimpse'&&pose.stage!=='glimpse')event='dive';
  return {...pose,event};
}

// A started sighting belongs to world time, not the current camera. Advance
// silently while hidden, without triggering a new sighting or replaying any
// splash/observation when the player comes back. Paused game time stays paused.
export function advanceAquaticOffscreen(actor,dt){
  if(actor.kind!=='aquatic'||actor.aqState==='waiting'||actor.aqState==='gone'||!(dt>0))return;
  const pose=stepAquatic(actor,dt,{trigger:false});
  if(pose.x!==undefined){
    actor.x=actor.homeX+pose.x;actor.z=actor.homeZ+pose.z;
    actor.hx=pose.hx;actor.hz=pose.hz;
    actor.mesh?.position?.set(actor.x,pose.centerY,actor.z);
  }
}

// Clip by the world-space water plane, not UV.y. A camera-facing billboard
// tilts in perspective, so a UV-only crop would slide above/below the sea.
export function aquaticMaterial(mat){
  mat.customProgramCacheKey=()=> 'aquatic-waterline-1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uAquaticWaterY={value:CITY_SEA_Y};
    shader.vertexShader='varying float vAquaticWorldY;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vAquaticWorldY=(modelMatrix*vec4(transformed,1.)).y;
      #include <project_vertex>
    `);
    shader.fragmentShader='varying float vAquaticWorldY;uniform float uAquaticWaterY;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float aboveAquaticWater=vAquaticWorldY-uAquaticWaterY;
      if(aboveAquaticWater<0.) discard;
      // A narrow damp contact strip; never recolour the whole creature.
      diffuseColor.rgb*=mix(vec3(.69,.80,.84),vec3(1.),smoothstep(0.,.22,aboveAquaticWater));
    `);
  };
}
