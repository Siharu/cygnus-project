// Dry one-shots on the existing effects bus. Never seek or start a late cue.
export function createTideAudio(ctx,out,live,load=url=>fetch(url)) {
 const failed=new Set(),buffers={},pending={},sources=new Set()
 let bed,bedLevel,bedKey=''
 async function prepare(bank){
  const ac=ctx()
  if(!ac||!ac.decodeAudioData||buffers[bank]||pending[bank])return pending[bank]
  return pending[bank]=(async()=>{
   try{
    const r=await load(new URL('../../../assets/audio/ten/'+bank+'.wav',import.meta.url))
    if(r.ok)buffers[bank]=await ac.decodeAudioData(await r.arrayBuffer())
   }catch{/* The game still has its ordinary effects. */}

  })().finally(()=>{if(!buffers[bank])failed.add(bank);delete pending[bank]})
 }
 function stop(source){
  if(!source)return
  const t=ctx().currentTime
  source.g.gain.cancelScheduledValues(t);source.g.gain.setTargetAtTime(0,t,.012);source.stop(t+.055)
 }
 function play(id,level=.35){
  const ac=ctx(),bus=out(),buf=buffers.choir
  if(!ac||!live()||!bus||!buf||ac.state==='suspended')return
  const s=ac.createBufferSource(),g=ac.createGain(),at=ac.currentTime
  const unit=2
  s.buffer=buf;s.connect(g);g.connect(bus);s.g=g
  s.playbackRate.value=.87+.16*Math.random()
  g.gain.value=level
  g.gain.setValueAtTime(level,at+1.45);g.gain.linearRampToValueAtTime(0,at+1.89)
  s.onended=()=>{sources.delete(s);s.disconnect();g.disconnect()}
  s.start(at,unit*id,unit-.015);sources.add(s);return s
 }
 function listen(map,combat=false){
  const ac=ctx(),key=map===10?'tide':map===11?'field':''
  if(!ac||!key||!live()){
   if(bed){stop(bed);bed=null;bedKey=''}
   return
  }
  const v=(key==='field'?.144:.12)*(combat?.42:1)
  if(bedKey===key&&bed){
   if(v!==bedLevel){bed.g.gain.setTargetAtTime(v,ac.currentTime,.31);bedLevel=v}
   return
  }
  if(!buffers[key]){if(!pending[key]&&!failed.has(key))void prepare(key);return}
  if(bed)stop(bed)
  const b=ac.createBufferSource(),g=ac.createGain()
  b.buffer=buffers[key];b.loop=true;b.connect(g);g.connect(out());b.g=g
  g.gain.value=0;g.gain.setTargetAtTime(v,ac.currentTime,.59)
  b.onended=()=>{sources.delete(b);b.disconnect();g.disconnect()}
  b.start();bed=b;bedLevel=v;bedKey=key;sources.add(b)
 }
 return {prepare,listen,call:play,clear(){for(const s of sources)stop(s);sources.clear();bed=null;bedKey=''}}
}
