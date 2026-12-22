// Optional, user-installed local audio. The public game always works with its
// built-in synthesis; no external service, credentials or sample downloads.
export const PHYSICAL_CUES=Object.freeze({
 wet_footstep:{gain:.058,pitch:.15,lp:6500,limit:3},
 rusty_door:{gain:.13,pitch:.09,lp:5200,limit:2},
 paper:{gain:.095,pitch:.12,lp:6500,limit:2},
 radio_click:{gain:.085,pitch:.06,lp:3800,limit:2},
 clothing:{gain:.075,pitch:.13,lp:5000,limit:2},
 distant_metal:{gain:.10,pitch:.08,lp:1300,limit:2},
});
export const PHYSICAL_PACK_KEY='cygnus.physicalAudioPack';
export function physicalPackSelection(){try{const v=globalThis.localStorage?.getItem(PHYSICAL_PACK_KEY);if(v==='1')return Object.keys(PHYSICAL_CUES);if(!v)return [];const a=JSON.parse(v);return Array.isArray(a)?[...new Set(a.filter(k=>Object.hasOwn(PHYSICAL_CUES,k)))]:[]}catch{return []}}
export function hasPhysicalPack(){return physicalPackSelection().length>0;}
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
// Per AudioContext, caches both success and failure to avoid retries or
// map-transition requests; a successful decode can be reused for every cue.
export function createPhysicalAudio({enabled=hasPhysicalPack,selection=()=>enabled===hasPhysicalPack?physicalPackSelection():Object.keys(PHYSICAL_CUES),fetcher=(...args)=>fetch(...args),random=Math.random}={}){
 const cache=new WeakMap();
 function prepare(ac){
  if(!ac||!enabled()||!ac.decodeAudioData)return Promise.resolve();
  if(cache.has(ac))return cache.get(ac).ready;
  const entry={buffers:new Map(),active:new Map(),last:new Map(),ready:null};
  cache.set(ac,entry);
  entry.ready=Promise.all(selection().filter(key=>Object.hasOwn(PHYSICAL_CUES,key)).map(async key=>{
   try{
    const url=new URL('../../assets/game/audio/physical/'+key+'.wav',import.meta.url);
    const response=await fetcher(url);
    if(!response.ok)return;
    const buffer=await ac.decodeAudioData(await response.arrayBuffer());
    if(buffer&&buffer.duration>0&&buffer.duration<=10){
     // Normalize once to consistent peak loudness (with a safety floor for
     // near-silent imported recordings), never rescan PCM during gameplay.
     let peak=0;
     if(buffer.getChannelData)for(let ch=0;ch<buffer.numberOfChannels;ch++){
      const data=buffer.getChannelData(ch);for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));
     }
     entry.buffers.set(key,{buffer,normalization:peak>0?1/Math.max(.18,peak):1});
    }
   }catch{/* missing, blocked or corrupt pack: procedural fallback */}
  })).then(()=>undefined);
  return entry.ready;
 }
 // true = cue played (or intentionally suppressed by voice limit); false =
 // caller should synthesize immediately, never replay after delayed decode.
 function play(ac,dst,key,v,opts={}){
  const entry=ac&&cache.get(ac),spec=PHYSICAL_CUES[key],clip=entry?.buffers.get(key);
  if(!clip||!dst||!spec)return false;
  const {buffer,normalization}=clip;
  if(!Number.isFinite(v)||v<=0||ac.state==='suspended'||ac.state==='closed')return true;
  const count=entry.active.get(key)||0;
  if(count>=spec.limit||(entry.last.get(key)??-Infinity)+.025>ac.currentTime)return true;
  let source,filter,gain;
  try{
   source=ac.createBufferSource();source.buffer=buffer;
   source.playbackRate.value=clamp((opts.pitch??1)*(1+(random()*2-1)*spec.pitch),.65,1.5);
   filter=ac.createBiquadFilter();filter.type='lowpass';filter.frequency.value=clamp(opts.lp??spec.lp,300,12000);
   gain=ac.createGain();gain.gain.value=spec.gain*normalization*clamp(v,0,1)*(.9+random()*.2);
   source.connect(filter);filter.connect(gain);gain.connect(dst);
   source.onended=()=>{entry.active.set(key,Math.max(0,(entry.active.get(key)||1)-1));source.disconnect();filter.disconnect();gain.disconnect()};
   source.start();entry.active.set(key,count+1);entry.last.set(key,ac.currentTime);return true;
  }catch{for(const n of [source,filter,gain])try{n?.disconnect()}catch{}return false}
 }
 return {prepare,play};
}
