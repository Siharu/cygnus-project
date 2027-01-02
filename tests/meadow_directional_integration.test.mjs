import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {WORLD_IRRADIANCE_GLSL} from '../src/env/world_irradiance.js';
import {buildCanopyHeight,CANOPY_BOUNDS,MEADOW_CANOPY_GLSL} from '../src/station/meadow_canopy_light.js';
import {FIELD_LIGHT} from '../src/station/meadow_light.js';
import {readFileSync} from 'node:fs';
const b=CANOPY_BOUNDS;
function texel(tex,x,z){
 const i=Math.floor((x-b.x)*b.size/b.w),j=Math.floor((z-b.z)*b.size/b.h);
 if(i<0||i>=b.size||j<0||j>=b.size)return [0,0,0];
 const k=(j*b.size+i)*4;return [tex.image.data[k]*b.height/255-b.offset,tex.image.data[k+1]/255,tex.image.data[k+2]*b.height/255-b.offset];
}
function visibility(tex,p,sun){
 const h=Math.hypot(sun[0],sun[2]),slope=sun[1]/h;
 let shade=0;
 for(let j=0;j<12;j++){const d=.85+j*.84+j*j*.28,[top,coverage,base]=texel(tex,p[0]+sun[0]/h*d,p[2]+sun[2]/h*d);
 const t=Math.max(0,Math.min(1,(top-(p[1]+slope*d)-.15)/.7));const low=Math.max(0,Math.min(1,(p[1]+slope*d-base+.35)/.63));shade=Math.max(shade,coverage*t*t*(3-2*t)*low*low*(3-2*low));}
 return 1-.9*shade;
}
test('Canopy shadow falls opposite the real light, reverses, and clears above the crown',()=>{
 const tex=buildCanopyHeight(T,[{x:100,z:25,y:0,width:4,height:7,key:'fol_round_canopy_tree'}]);
 const a=[.866,.5,0],c=[-.866,.5,0];
 assert.ok(visibility(tex,[95,0,25],a)<.3);
 assert.ok(visibility(tex,[95,0,25],c)>.95);
 assert.ok(visibility(tex,[105,0,25],c)<.3);
 assert.ok(visibility(tex,[105,0,25],a)>.95);
 assert.ok(visibility(tex,[95,8,25],a)>.95);
 tex.dispose();
});
test('Meadow surface, actor and foliage use the same no-floor directional kernel',()=>{
 assert.match(WORLD_IRRADIANCE_GLSL,/max\(0\.,ndl\)\+max\(0\.,-ndl\)\*transmission/);
 assert.match(WORLD_IRRADIANCE_GLSL,/key\*direct\*cosine\*clamp\(visibility/);
 assert.ok(FIELD_LIGHT.includes(WORLD_IRRADIANCE_GLSL)&&FIELD_LIGHT.includes(MEADOW_CANOPY_GLSL));
 const src=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
 assert.match(src('station/meadow_grass.js'),/cross\(dFdx\(vBladePoint\),dFdy\(vBladePoint\)\)/);
 assert.match(src('station/meadow_volumetric_flowers.js'),/fieldLightWithTransmission\(n,vPlantPoint/);
 assert.match(src('station/village_terrain.js'),/worldIrradiance\(leafNormal,fieldSun,fieldDay,fieldDirect,fieldWarm,visibility/);
 assert.match(src('station/village_terrain.js'),/meadowRootNormal/);
 assert.match(src('env/actor_surface_light.js'),/worldIrradiance\(normal,actorSun,actorDay,actorSkyPower/);
 assert.match(src('station/village_meadow_landscape.js'),/worldIrradiance\(normal,uSun,uDay,uDirect/);
});
