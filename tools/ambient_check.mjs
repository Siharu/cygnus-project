// Exercise the actual Web Audio graph in isolation, with no sound output.
// Run against the same local server as env_benchmark.mjs.
import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const page=await browser.newPage();
  await page.goto(new URL('/tools/world_studio.json',process.argv[2]||'http://127.0.0.1:3000/').href);
  console.log(await page.evaluate(async()=>{
    const {createAmbience,ambienceStats}=await import('/src/env/ambience.js');
    const ac=new AudioContext();
    await ac.resume();
    const sources=[];
    const create=ac.createBufferSource.bind(ac);
    ac.createBufferSource=()=>{
      const source=create();
      sources.push(source);
      return source;
    };
    const ambient=createAmbience({ac,amb:ac.createGain()});
    const loops=()=>sources.filter(s=>s.loop).length;
    const initial=loops();
    const env={wx:{name:'storm',wet:1,rain:1,storm:1},wind:{speed:2,gust:.6},exposure:{roofed:0}};
    const ctx={map:0,env,player:{x:0,z:0},interiorOrigin:{x:0,z:0}};
    ambient.setActive(true);
    for(let i=0;i<10;i++){
      env.interior=i%2?null:{id:'cottage'};
      const mix=ambient.update(.1,i,ctx);
      if(mix.indoors!==!!env.interior || !ambienceStats.activeBeds || !Number.isFinite(mix.rainBodyGain))
        throw Error('Invalid mix at transition '+i);
    }
    ctx.muted=true;
    ambient.update(.1,10,ctx);
    if(ambienceStats.activeBeds) throw Error('Mute failed');
    ctx.muted=false;
    ambient.setActive(false);
    ambient.update(0,11,ctx);
    if(ambienceStats.activeBeds) throw Error('Inactive mix');
    ambient.setActive(true);
    ambient.update(.1,12,ctx);
    if(!ambienceStats.activeBeds || !initial || initial!==loops()) throw Error('Loop count or resume failed');
    await ac.close();
    return {transitions:10,initial,final:loops(),resumedBeds:ambienceStats.activeBeds};
  }));
} finally {await browser.close();}
