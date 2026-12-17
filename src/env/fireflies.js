// World cells repeat only in the buffer. Each patch keeps its own position
// and flash rhythm as the camera pans and on subsequent visits.
const unit = x => Math.max(0,Math.min(1,x));
function hash(x,z,seed) {
  let h=Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(seed,1597334677);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}

export function createFireflies(capacity,history) {
  const copies=capacity>=98?2:1;
  const width=copies===2?7:5;
  const span=copies===2?7:9;
  const radius=(width-1)*span*.5;
  const slots=Array.from({length:Math.min(capacity,width*width*copies)},()=>({}));
  const site={};
  return function update(t,dt,map,env,day,player,positions,colors) {
    const state=history.state(map);
    if(!state || !slots.length) return 0;
    const {profile}=state;
    const habitat=profile.biome==='forest'?1:profile.biome==='station'?.72:0;
    const activity=habitat*unit(1-day*1.6)*unit(1-env.wx.rain*1.8)*(1-state.disturbance)**2;
    if(activity<.005) return 0;
    const b=profile.map.bounds;
    const x0=Math.floor(player.x/span)-(width>>1), z0=Math.floor(player.z/span)-(width>>1);
    let n=0;
    for(let i=0;i<slots.length;i++){
      const cell=Math.floor(i/copies);
      const ix=x0+cell%width, iz=z0+Math.floor(cell/width);
      const index=(((iz%width+width)%width)*width+(ix%width+width)%width)*copies+i%copies;
      const s=slots[index];
      if(!s) continue;
      const seed=map*31+5;
      const x=(ix+.14+.72*hash(ix,iz,seed))*span;
      const z=(iz+.14+.72*hash(ix,iz,seed+1))*span;
      const dx=x-player.x,dz=z-player.z,d=Math.hypot(dx,dz);
      if(d>radius || x<b.x0 || x>b.x1 || z<b.z0 || z>b.z1) continue;
      if(s.ix!==ix || s.iz!==iz || s.map!==map){
        Object.assign(s,{ix,iz,map,scatter:0,angle:0});
      }
      history.sample(map,env,x,z,site);
      const wind=Math.hypot(site.windX,site.windZ);
      const strength=activity*(1-site.shelter)*unit((radius-d)/5)*unit((2.6-wind)/1.4);
      if(strength<.005) continue;
      const phase=hash(ix,iz,seed+2+i%copies)*6.283;
      const beat=t*(1.35+.8*hash(ix,iz,seed+4+i%copies))+phase;
      const flash=(.5+.5*Math.sin(beat))**4;
      const proximity=unit((3.2-d)/2.4);
      if(proximity>s.scatter) s.angle=Math.atan2(dz,dx);
      s.scatter+=(proximity-s.scatter)*(1-Math.exp(-dt*(proximity>s.scatter?7:.85)));
      const away=s.angle+(i%copies-.5)*.85;
      const drift=t*.72+phase;
      const k=n++*3;
      positions[k]=x+Math.cos(drift)*1.15+Math.cos(away)*s.scatter*1.9+site.windX*.26;
      positions[k+1]=.52+.48*(1+Math.sin(drift*1.6))+s.scatter*.86;
      positions[k+2]=z+Math.sin(drift*.8)*1.12+Math.sin(away)*s.scatter*1.9+site.windZ*.26;
      const light=strength*(.12+.88*flash)*(.76+.24*site.saturation)*(1-.62*s.scatter);
      colors[k]=colors[k+1]=colors[k+2]=light;
    }
    return n;
  };
}
