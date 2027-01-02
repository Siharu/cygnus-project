import {sampleDayNight,createDayNight} from '../../../src/station/day_night.js';
import {updateEnv,ENV,registerSkyEvent,unregisterSkyEvent} from '../../../src/env/env.js';
import {actorLightState} from '../../../src/env/actor_surface_light.js';
import {sampleMeadowPlantLight} from '../../../src/station/meadow_plant_light.js';
import {deepwoodIrradiance} from '../../../src/station/deepwood_natural_light.js';
import {MAP_ENV} from '../../../src/env/maps_env.js';
import {computeKeyLightState} from '../../../src/env/light.js';
const climate=[['clear',{cloud:.1,rain:0}],['storm',{cloud:.94,rain:.95}],['black',{cloud:1,rain:1,black:1}]];
const src=(s)=>({dir:[s.dir.x,s.dir.y,s.dir.z].map(x=>+x.toFixed(5)),body:s.body,direct:+s.direct.toFixed(5),intensity:+s.intensity.toFixed(5),shadow:+(s.shadowStrength??0).toFixed(5),color:[...s.color]});
let data={mapYaw:Object.entries(MAP_ENV).map(([id,p])=>[Number(id),p.skyYaw]),samples:[],event:{}};
for(const map of [0,4,7,10,12,17,26,27]) for(const [name,wx] of climate) for(const hour of [8.5,12.5,16.5,18.9,.5]){
 const tod=sampleDayNight(hour,{moonPhase:.5});
 updateEnv(0,0,{tod,wx,map,room:-1});
 const f=ENV.worldLight,a=actorLightState(tod,wx,{worldLight:f}),p=sampleMeadowPlantLight(tod,wx,{worldLight:f});
 const light=computeKeyLightState(ENV,{tod,wx,map});
 data.samples.push({map,name,hour,key:src(f.key),actorDirect:a.direct,plantDirect:p.direct,dlIntensity:light.dlIntensity,castStr:light.castStr});
}
// Test the public extension hook, not a real story event: changes source color,
// or intensity through documented ENV.sun fields.
const tod=sampleDayNight(12.5,{moonPhase:.5});
updateEnv(0,0,{tod,wx:{cloud:.1},map:0,room:-1});
data.event.baseline={source:src(ENV.sun),key:src(ENV.key),actor:actorLightState(tod,{}, {worldLight:ENV.worldLight}),meadow:sampleMeadowPlantLight(tod,{}, {worldLight:ENV.worldLight}),deepwood:deepwoodIrradiance(tod,{},null,{worldLight:ENV.worldLight})};
registerSkyEvent({id:'audit-eclipse',apply(e){e.sun.intensity=0;e.sun.color.splice(0,3,1,0,0)}});
updateEnv(0,0,{tod,wx:{cloud:.1},map:0,room:-1});
data.event.eclipse={source:src(ENV.sun),key:src(ENV.key),actor:actorLightState(tod,{}, {worldLight:ENV.worldLight}),meadow:sampleMeadowPlantLight(tod,{}, {worldLight:ENV.worldLight}),deepwood:deepwoodIrradiance(tod,{},null,{worldLight:ENV.worldLight})};unregisterSkyEvent('audit-eclipse');
registerSkyEvent({id:'audit-red',apply(e){e.sun.color.splice(0,3,1,0,0)}});
updateEnv(0,0,{tod,wx:{cloud:.1},map:0,room:-1});
data.event.red={source:src(ENV.sun),key:src(ENV.key),actor:actorLightState(tod,{}, {worldLight:ENV.worldLight}),meadow:sampleMeadowPlantLight(tod,{}, {worldLight:ENV.worldLight})};unregisterSkyEvent('audit-red');
console.log(JSON.stringify(data,null,2));
