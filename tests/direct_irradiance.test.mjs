import test from 'node:test';
import assert from 'node:assert/strict';
import {directIrradiance,DIRECT_IRRADIANCE_GLSL} from '../src/env/direct_irradiance.js';
import {SPRITE_SURFACE_LIGHT_GLSL} from '../src/env/sprite_surface_light.js';
const y=c=>c[0]*.24+c[1]*.67+c[2]*.09;
test('direct light increases light on sunny faces and shaded faces retain ambient sky energy',()=>{
 const lit=directIrradiance(.85,1,1),shade=directIrradiance(.85,0,1),cloud=directIrradiance(.85,1,0);
 assert.ok(y(lit)>1.5);assert.ok(y(shade)>.8&&y(shade)<1);
 assert.ok(lit[0]>lit[2]&&shade[2]>shade[0]);assert.deepEqual(cloud,[1,1,1]);
 assert.ok(y(directIrradiance(.85,.5,1))>y(shade));
});
test('same shared irradiance works on actual baked sprite relief and geometry visibility',()=>{
 assert.match(DIRECT_IRRADIANCE_GLSL,/sky\+key\*direct/);
 assert.match(SPRITE_SURFACE_LIGHT_GLSL,/reliefVisibility\(uv,m,sun\)/);
 assert.match(SPRITE_SURFACE_LIGHT_GLSL,/worldIrradiance\(face,visible,daylight/);
});

import {authoredSurfaceIrradiance} from '../src/env/direct_irradiance.js';
test('reference surface energy retains a cool shadow and much warmer direct key without black filter',()=>{
 const shade=authoredSurfaceIrradiance(.85,0,1),sun=authoredSurfaceIrradiance(.85,1,1);
 assert.ok(shade[2]>shade[0]&&sun[0]>sun[1]&&sun[1]>sun[2]);
 assert.ok(y(sun)>2.25*y(shade)); // Codex-provided reference-calibrated beam (2.35:1 at this incidence)
 assert.deepEqual(authoredSurfaceIrradiance(.85,1,0),[1,1,1]);
 assert.ok(y(authoredSurfaceIrradiance(.85,.5,1))>y(shade));
});
