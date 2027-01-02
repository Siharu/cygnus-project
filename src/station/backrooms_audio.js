// Diegetic fluorescent ballast hum. No score, external recordings or tracks.
// Fade independently of outdoor ambience and honor the existing Ambience bus.
export function createBackroomsHum(getContext,getOutput){
 let unit=null;
 function update(active,t=0){
  const ac=getContext(),out=getOutput();
  if(!ac||!out)return;
  if(active&&!unit){
   const gain=ac.createGain(),lp=ac.createBiquadFilter();
   gain.gain.value=0;lp.type='lowpass';lp.frequency.value=470;lp.Q.value=.65;
   lp.connect(gain);gain.connect(out);
   const osc=[100,101.8,200,300].map((f,i)=>{
    const o=ac.createOscillator(),g=ac.createGain();o.type=i===0?'triangle':'sine';o.frequency.value=f;
    g.gain.value=[.58,.22,.14,.06][i];o.connect(g);g.connect(lp);o.start();return o;
   });
   unit={gain,osc,active:false};
  }
  if(!unit)return;
  if(active!==unit.active){unit.active=active;unit.gain.gain.setTargetAtTime(active?.041:0,ac.currentTime,.13);}
  if(active){const trem=.035*Math.sin(t*.8)+.015*Math.sin(t*3.1);unit.osc[1].frequency.setTargetAtTime(101.8+trem,ac.currentTime,.08);}
 }
 return {update};
}
