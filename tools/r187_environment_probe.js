// Real production map builders and mirror passes in a smaller deterministic
// renderer. This omits the full game's HUD, Drifter and final screen grade.
import T from '../lib/three-r187/bootstrap.js';
import { A } from '../src/station/assets.js';
import { createDayNight } from '../src/station/day_night.js';
import { bindGameSky } from '../src/station/city_sea.js';
import { ENV, updateEnv } from '../src/env/env.js';
import { createLightSystem } from '../src/env/light.js';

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
  const zone = map === 6
    ? await (await import('../src/station/embankment.js')).buildEmbankment({ T, sc:scene, IM })
    : await (await import('../src/station/experiment_base.js')).buildExperimentBase({ T, sc:scene, IM });
  zone.setVisible(true);
  const { OZ } = await import('../src/station/embankment.js');
  const fog = new T.Color(zone.fog);
  scene.background = fog; scene.fog = new T.FogExp2(fog, zone.fogD);
  let clock = 10;
  window.captureMap = ({ hour=12, rain=0, cloud=null, z=-155, x=5991, baseZ=5986, zoom=9, wind=1, windAngle=-.6435011088 }={}) => {
    clock += 12;
    const cover=cloud??(rain>.1?.92:.16);
    const W = { name:rain>.85?'storm':rain?'rain':cover>.4?'cloudy':'clear', rain, wet:rain, cloud:cover,
      sun:rain>.1?.35:cover>.4?.82:1, hemi:rain>.1?.77:1, mist:rain>.1?1.55:1,
      fogW:rain>.1?.6:0, black:0, flash:0, wind, windNow:wind, wdx:Math.cos(windAngle), wdz:Math.sin(windAngle), amb:[1,1,1] };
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
    lighting.updateLights(.016,clock,{env:ENV,tod,wx:W,map,outd:true,dl,hemi});
    const update = time => map===6
      ? zone.update(time,cam.position,W,tod,fog)
      : zone.update(time,cam.position,W,tod,fog,{hemi,dl});
    // Glass deliberately updates one visible facade per simulation time.
    for(let i=0;i<(map===7?8:1);i++){
      update(clock+i*.05);
      zone.renderReflections(ren,cam);
    }
    ren.setRenderTarget(null);ren.render(scene,cam);
    const mirrors=[];
    scene.traverse(o=>{
      const u=o.material?.uniforms;
      if(u?.uMirrorReady || u?.uGlassReady) mirrors.push(u.uMirrorReady?.value ?? u.uGlassReady?.value);
    });
    return { image:ren.domElement.toDataURL('image/png'), map,hour,rain,cloud:cover,
      mirrors, wind, canopyCasters:zone.canopyCasterCount??0,calls:ren.info.render.calls,glError:ren.getContext().getError() };
  };
  window.mapProbeReady=true;
} catch(e) {
  window.mapProbeError=String(e.stack||e);console.error(e);
}
