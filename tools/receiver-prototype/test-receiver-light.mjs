import assert from 'node:assert/strict';
import {receiverLighting,receiverFlicker} from './receiver-lighting.mjs';
const day=receiverLighting({daylight:1,cloud:0,shade:1});
const night=receiverLighting({daylight:0,moon:.12,shade:1});
const lamp=receiverLighting({daylight:0,moon:.12,shade:1,visibleLamp:.8,lampColor:[1,.56,.2]});
const inside=receiverLighting({daylight:1,indoors:true,openness:.03,shade:.65});
assert.ok(day.caseBrightness>night.caseBrightness);
assert.ok(lamp.caseBrightness>night.caseBrightness);
assert.ok(lamp.warm>night.warm);
assert.ok(inside.caseBrightness<day.caseBrightness);
assert.ok(night.backlight>day.backlight);
assert.ok(receiverLighting({daylight:1,cloud:1}).caseBrightness<day.caseBrightness);
let min=1,max=0,count=0;
for(let i=0;i<30000;i++){const t=i/60;for(let signal=0;signal<=5;signal++){const f=receiverFlicker(t,signal,true);assert.ok(f>=.90&&f<=1);assert.equal(receiverFlicker(t,signal,false),1);min=Math.min(min,f);max=Math.max(max,f);count+=2;}}
console.log(JSON.stringify({checks:count+6,day,night,lamp,inside,min,max},null,2));
