import {sampleSite} from './site.js';
import {roofUniforms} from './roof_height.js';

// Use the same static overhead mask as visible rain. Reject geometry outside
// the walkable area before passing a destination to the existing navigator.
export function overhead(x,z){
  const tex=roofUniforms.uRoofHeight.value;
  if(!tex)return 0;
  const [x0,z0,sx,sz]=roofUniforms.uRoofRegion.value;
  const {width,height,data}=tex.image;
  const i=Math.floor((x-x0)*sx*width),j=Math.floor((z-z0)*sz*height);
  return i>=0 && j>=0 && i<width && j<height && data[j*width+i]>0 ? 1 : 0;
}

export function nearbyCover(profile,env,player,col,clamp,radius){
  const site={},p={};
  let best=null,score=.3;
  for(let ring=0;ring<=4;ring++){
    for(let j=0;j<(ring?12:1);j++){
      const x=player.x+ring*Math.cos(j*Math.PI/6),z=player.z+ring*Math.sin(j*Math.PI/6);
      sampleSite(profile,env,x,z,site);
      const wind=Math.hypot(site.windX,site.windZ);
      const lee=1-wind/Math.max(.01,env.wind.speed*profile.windExposure);
      const value=Math.max(site.shelter,overhead(x,z),env.wind.speed>.6?.72*lee:0)-ring*.04;
      if(value<=score)continue;
      p.x=x;p.z=z;clamp(p);col(p,radius);
      if(Math.hypot(p.x-x,p.z-z)>.05)continue;
      score=value;best={x,z};
    }
  }
  return best;
}
