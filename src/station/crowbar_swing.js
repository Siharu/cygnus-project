// Dedicated armed animation built from the authored eight-direction body
// poses. The bare-hand atlas remains untouched. The torso turns into the
// wind-up and follows through, while the iron's tip traces a projected arc.
// The contact/damage state machine is not changed.
import {crowbarPose} from './drifter_crowbar.js';
import {MELEE_CFG} from './combat_melee.js';
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=d=>((d%8)+8)%8;

// A 3D horizontal swing projected into the sprite plane, with a raised
// wrist path (especially the charged stroke). Negative y is visually up.
// The arm/shoulder poses come from the original rotating actor artwork.
function weaponFrom(bodyDir,bodyFrame,dir,yaw,lift,heavy,phase){
  const mirror=dir>4?-1:1,theta=dir*Math.PI/4+yaw*mirror;
  const x=Math.sin(theta),y=-Math.cos(theta)*.61+lift;
  const grip=crowbarPose('swinging',bodyDir,bodyFrame);
  // Shorten the sprite only as it points into the camera depth, like a
  // foreshortened rigid implement rather than a stretching sword.
  const length=Math.round(clamp(Math.hypot(x,y),.58,1.05)*(heavy?28:26));
  const angle=Math.round(Math.atan2(y,x)*180/Math.PI);
  return {...grip,angle,length,behind:phase==='coil'&&(bodyDir===0||bodyDir===1||bodyDir===7)};
}

export function crowbarSwingPose(dir,age,heavy=false,charge=null){
  dir=wrap(Math.round(dir));
  const handed=dir>4?-1:1;
  if(charge!==null){
    const q=clamp(charge/MELEE_CFG.holdThreshold);
    const turn=q>.28?-1:0,bodyDir=wrap(dir+turn*handed),bodyFrame=q>.24?1:0;
    const yaw=mix(-.85,-1.15,smooth(q)),lift=mix(-.12,-.73,smooth(q));
    return {state:'swinging',dir:bodyDir,frame:bodyFrame,weapon:weaponFrom(bodyDir,bodyFrame,dir,yaw,lift,true,'coil'),stage:'charge'};
  }
  const spec=heavy?MELEE_CFG.heavy:MELEE_CFG.quick;
  if(!Number.isFinite(age)||age<0||age>=spec.windup+spec.active+spec.recovery)return null;
  // 30Hz samples keep a finite number of sprite composites per swing without
  // throwing away the visible travel of the rigid bar across six body poses.
  age=Math.floor((age+1e-7)*30)/30;
  let yaw,lift,bodyDir,bodyFrame,stage;
  if(age<spec.windup){
    const q=clamp(age/spec.windup),uncoil=clamp((q-.60)/.40);
    stage='windup';
    if(q<.60){
      yaw=mix(heavy?-1.15:-.70,heavy?-1.28:-1.25,smooth(q/.60));
      lift=mix(heavy?-.73:-.18,heavy?-.82:-.47,smooth(q/.60));
      bodyDir=wrap(dir+((heavy||q>.22)?-handed:0));bodyFrame=heavy||q>.32?1:0;
    }else{
      // Enter the active contact crossing the target's direction: never
      // pause with the iron pointing straight ahead like a thrust.
      yaw=mix(heavy?-1.28:-1.25,.32,smooth(uncoil));
      lift=mix(heavy?-.82:-.47,heavy?.48:.28,smooth(uncoil));
      bodyDir=wrap(dir+(uncoil<.35?-handed:0));bodyFrame=uncoil>.82?2:1;
    }
  }else if(age<spec.windup+spec.active){
    const q=clamp((age-spec.windup)/spec.active);
    stage='active';yaw=mix(.32,1.78,smooth(q));
    lift=mix(heavy?.48:.28,heavy?.61:.43,smooth(q));
    bodyDir=wrap(dir+(q>.48?handed:0));bodyFrame=q>.48?3:2;
  }else{
    const q=clamp((age-spec.windup-spec.active)/spec.recovery);
    stage='recovery';
    // Let the torso settle and the weapon return to the genuine idle grip.
    if(q>.65)return {state:'idle',dir,frame:0,weapon:crowbarPose('idle',dir,0),stage:'settled'};
    yaw=mix(1.78,2.35,smooth(q/.65));lift=mix(heavy?.61:.43,.38,smooth(q/.65));
    bodyDir=wrap(dir+(q<.35?handed:0));bodyFrame=q<.32?4:5;
  }
  return {state:'swinging',dir:bodyDir,frame:bodyFrame,weapon:weaponFrom(bodyDir,bodyFrame,dir,yaw,lift,heavy,stage==='windup'&&bodyFrame===1?'coil':stage),stage,yaw,lift};
}
