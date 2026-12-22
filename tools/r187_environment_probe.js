// Real production map builders and mirror passes in a smaller deterministic
// renderer. This omits the full game's HUD, Drifter and final screen grade.
import T from '../lib/three-r187/bootstrap.js';
import { A } from '../src/station/assets.js';
import { createDayNight } from '../src/station/day_night.js';
import { bindGameSky } from '../src/station/city_sea.js';
import { ENV, updateEnv } from '../src/env/env.js';
import { createLightSystem } from '../src/env/light.js';
import { createWeather } from '../src/station/weather.js';
import { createWet } from '../src/station/wet.js';
import { updateGroundAir } from '../src/env/ground_air.js';
import { moisture } from '../src/env/moisture.js';
import { withPuddleReflection } from '../src/station/puddle_reflection_state.js';

const map = new URLSearchParams(location.search).get('map') === '7' ? 7 : 6;
const width = 800, height = 450, scene = new T.Scene(), IM = {};
try {
  await Promise.all(Object.entries(A).filter(([k]) =>
    map === 7 ? /^(fol_|rok_|bld_|tile_)/.test(k) : /^(fol_|rok_|player)/.test(k)
  ).map(([k,url]) => new Promise((res,rej) => {
    const im = new Image();
    im.onload = () => { IM[k] = im; res(); }; im.onerror = () => rej(Error(k)); im.src = url;
  })));
  const ren = new T.WebGLRenderer({ antialias:false, stencil:true, preserveDrawingBuffer:true });
  ren.outputColorSpace = T.LinearSRGBColorSpace;
  ren.setSize(width,height); document.body.append(ren.domElement);
  const tod = createDayNight({T, search:'?hour=12'}), lighting = createLightSystem();
  bindGameSky(tod);
  const hemi = new T.HemisphereLight(), dl = new T.DirectionalLight();
  scene.add(hemi,dl,dl.target);
  const PUD=createWet(T),pondRT=new T.WebGLRenderTarget(width/2,height/2,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  PUD.setReflection(pondRT.texture);
  const zone = map === 6
    ? await (await import('../src/station/embankment.js')).buildEmbankment({ T, sc:scene, IM })
    : await (await import('../src/station/experiment_base.js')).buildExperimentBase({ T, sc:scene, IM, PUD });
  zone.setVisible(true);
  const reflectedQuad=zone.reflectionSprites?.[0]?.geometry.clone();
  if(reflectedQuad){const uv=reflectedQuad.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));}
  const emptyShadows={hideAll(){},restoreAll(){}};
  const { OZ } = await import('../src/station/embankment.js');
  const fog = new T.Color(zone.fog);
  scene.background = fog; scene.fog = new T.FogExp2(fog, zone.fogD);
  // Real falling precipitation and impact particles from the game, not just
  // a wet material state. Seed only pool creation for comparable images.
  const random=Math.random;let seed=73821;
  Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  let weather;
  try { weather=createWeather({T,sc:scene,FXK:{rn:1450,sp:280,ff:0},search:''}); }
  finally {Math.random=random;}
  let clock = 10;
  window.captureMap = ({ hour=12, rain=0, cloud=null, z=-155, x=5991, baseZ=5986, zoom=9, wind=1, windAngle=-.6435011088, precipitation=true, phase=null, legacyRain=false, historySeconds=.016, wetness=null, planar=true }={}) => {
    clock = phase??(clock+12);
    const cover=cloud??(rain>.1?.92:.16);
    const W = { name:rain>.85?'storm':rain?'rain':cover>.4?'cloudy':'clear', rain, wet:wetness??rain, cloud:cover,
      sun:rain>.1?.35:cover>.4?.82:1, hemi:rain>.1?.77:1, mist:rain>.1?1.55:1,
      fogW:rain>.1?.6:0, fogM:1+rain*.5, black:0, flash:0, wind, windNow:wind, wdx:Math.cos(windAngle), wdz:Math.sin(windAngle), amb:[1,1,1] };
    tod.setHour(hour);tod.update(0,W);
    if(map===7){const look=tod.mapLook(7,W);fog.setHex(look.fogHex);scene.fog.color.copy(fog);scene.fog.density=look.fogD*(1+rain*.65);}
    let cam, P;
    if(map===6){
      cam=new T.PerspectiveCamera(57,width/height,.5,900);
      const a={x:4900,z:OZ+z},b={x:5100,z:OZ+z};
      zone.col(a);zone.col(b);P={x:(a.x+b.x)/2,z:OZ+z};
      const target=new T.Vector3();zone.pose(P,cam.position,target);cam.lookAt(target);
    } else {
      cam=new T.OrthographicCamera(-zoom*width/height,zoom*width/height,zoom,-zoom,.5,400);
      P={x,z:baseZ};cam.position.set(x+22,22,baseZ+22);cam.lookAt(x,0,baseZ);
    }
    cam.updateMatrixWorld();
    updateEnv(.016,clock,{tod,wx:W,map,player:P,room:-1,quality:{envTier:1}});
    updateGroundAir(T,historySeconds,ENV,map);
    const water=moisture.state(map),live=map===7&&planar&&!!reflectedQuad&&Math.max(water.open[0],water.pond)>.18;
    PUD.update(W,0,width,height,live,tod,fog);
    lighting.updateLights(.016,clock,{env:ENV,tod,wx:W,map,outd:true,dl,hemi});
    weather.load({name:W.name,wet:W.wet,timer:100});
    Object.assign(weather,W);
    weather.setOpts({rain:precipitation,density:1,flashes:false});
    weather.update(0,clock,{map:legacyRain?0:map,daylight:tod.daylight,sunY:tod.sunDir.y,cx:P.x,cz:P.z,hw:zoom*width/height,hh:zoom,ppu:height/(2*zoom),out:true,
      persp:map===6?{cam,ppu:height/2,ground:true}:null});
    weather.stormHooks.sync({persp:map===6?{cam}:null,windSpeed:wind,windDirX:W.wdx,windDirZ:W.wdz,gustPhase:clock*.05,gustEnv:.4,storm:Math.max(0,(rain-.65)/.35),tierScale:1,out:true});
    const update = time => map===6
      ? zone.update(time,cam.position,W,tod,fog)
      : zone.update(time,cam.position,W,tod,fog,{hemi,dl,rainFx:precipitation,rainDensity:1});
    // Glass deliberately updates one visible facade per simulation time.
    for(let i=0;i<(map===7?8:1);i++){
      update(clock+i*.05);
      zone.renderReflections(ren,cam);
    }
    if(live){
      const oldColor=ren.getClearColor(new T.Color()),oldAlpha=ren.getClearAlpha();
      try{
        withPuddleReflection({scene,hide:[zone.reflectionGround,...(zone.reflectionFx||[]),...weather.fxMeshes],sprites:zone.reflectionSprites,actors:zone.reflectionActors||[],glows:[],shadows:emptyShadows,reflectedQuad,elevatedSprites:zone.reflectionSprites,up:new T.Vector3(0,1,0)},()=>{
          ren.setClearColor(0,0);ren.setRenderTarget(pondRT);ren.clear();ren.render(scene,cam);
        });
      } finally {ren.setRenderTarget(null);ren.setClearColor(oldColor,oldAlpha);}
    }
    ren.setRenderTarget(null);ren.render(scene,cam);
    const mirrors=[];
    scene.traverse(o=>{
      const u=o.material?.uniforms;
      if(u?.uMirrorReady || u?.uGlassReady) mirrors.push(u.uMirrorReady?.value ?? u.uGlassReady?.value);
    });
    return { image:ren.domElement.toDataURL('image/png'), map,hour,rain,cloud:cover,
      mirrors, wind, pond:water.pond,film:water.open[0],livePuddles:live, runoff:zone.runoffCounts??null, visibleRainMeshes:weather.fxMeshes.filter(m=>m.visible).length, canopyCasters:zone.canopyCasterCount??0,calls:ren.info.render.calls,glError:ren.getContext().getError() };
  };
  window.mapProbeReady=true;
} catch(e) {
  window.mapProbeError=String(e.stack||e);console.error(e);
}
