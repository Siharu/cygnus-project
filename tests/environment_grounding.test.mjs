import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {groundKind,groundedPlacement,groundingFootprint,createGroundingField,ENV_GROUNDING_GLSL} from '../src/env/environment_grounding.js';
import {activateReceivers,receiverUniforms,groundingDiagnostics,contactAt,coverAt,receiverProxies} from '../src/env/receivers.js';
const bounds={x0:-10,x1:10,z0:-10,z1:10};
const sample=(f,x,z)=>{const i=Math.floor((x-f.region[0])*f.region[2]*f.w),j=Math.floor((z-f.region[1])*f.region[3]*f.h);return f.texture.image.data.slice((j*f.w+i)*4,(j*f.w+i)*4+3)};
test('physical contact is strongest beneath prop and fades into bare world, not camera space',()=>{
 const p={x:1,z:2,rx:1,rz:.6,kind:'rock'};
 const f=createGroundingField(T,bounds,x=>x*.12,[p,p]);
 assert.equal(f.count,1);
 assert.ok(sample(f,1,2)[0]>.7);
 assert.ok(sample(f,2,2)[0]>0);
 assert.equal(sample(f,7,7)[0],0);
 assert.ok(Math.abs(sample(f,5,0)[1]-.6)<.03);
 assert.equal(sample(f,1,2)[2],0);
 assert.ok(sample(f,2,2)[2]>0);
});
test('natural rock burial is bounded and leaves x/z untouched; architecture and authored offsets unchanged',()=>{
 const buried=groundedPlacement({key:'rok_31',x:3,z:4,height:10,terrainY:2});assert.deepEqual({...buried,y:+buried.y.toFixed(2)},{x:3,z:4,baseY:2,y:1.86,burial:.14});
 assert.equal(groundedPlacement({key:'bld_shed',x:3,z:4,height:10,terrainY:2}).y,2);
 assert.equal(groundedPlacement({key:'rok_31',x:3,z:4,height:3,terrainY:2,offsetY:-.3}).y,1.7);
 assert.equal(groundedPlacement({key:'rok_31',x:3,z:4,height:3,terrainY:2,fixed:true}).y,2);
 assert.equal(groundKind('grass_tuft'),null);assert.equal(groundKind('fol_round_canopy_tree'),'tree');
 assert.equal(groundingFootprint('fol_white_wildflower_patch',0,0,2,2),null);
});
test('shared receiver auto inherits grounding from unlisted map and immutable batch anchors',()=>{
 const map={id:999,bounds};const z={elev:()=>1,groundingFootprints:[{x:1,z:2,rx:1,rz:1,kind:'rock'}]};
 const s={position:{x:-3,z:-2},scale:{x:2,y:4},userData:{key:'fol_young_tree'}};
 activateReceivers(T,map,z,[s]);
 assert.equal(groundingDiagnostics().map,999);assert.equal(groundingDiagnostics().footprints,2);
 // Art grounding does not mutate weather, collision or contact height.
 assert.equal(coverAt(map.id,1,2,0),0);assert.equal(contactAt(1,2),1);assert.equal(receiverProxies(map.id).length,0);
 const tex=receiverUniforms.uGroundingField.value;let disposed=0;tex.addEventListener('dispose',()=>disposed++);
 activateReceivers(T,map,z,[s]);assert.equal(receiverUniforms.uGroundingField.value,tex);
 z.environmentRevision=1;z.groundingFootprints=[];activateReceivers(T,map,z,[]);
 assert.equal(groundingDiagnostics().footprints,0);assert.equal(disposed,1);
});
test('grounding clamps GPU budget and uses scene inverse depth, with no sky fallback',()=>{
 const f=createGroundingField(T,{x0:0,x1:200,z0:0,z1:200},()=>0,[]);
 assert.equal(f.w,384);assert.equal(f.h,384);
 assert.match(ENV_GROUNDING_GLSL,/uIV\*vec4/);
 assert.match(ENV_GROUNDING_GLSL,/if\(uPer>\.5\)return c/);
 assert.match(ENV_GROUNDING_GLSL,/uAir.x!=2\./);
 assert.match(ENV_GROUNDING_GLSL,/abs\(level\)/);
});
import {surfaceMaterial,surfaceWetFactor} from '../src/env/environment_grounding.js';
test('shared wet materials respond differently, sheltered and dry unaffected',()=>{
 assert.equal(surfaceMaterial('rok_31'),'stone');assert.equal(surfaceMaterial('crate_01'),'wood');assert.equal(surfaceMaterial('street_lamp'),'metal');
 assert.ok(surfaceWetFactor('wood',1)<surfaceWetFactor('metal',1));
 for(const m of ['stone','wood','metal','vegetation',null]){
  assert.equal(surfaceWetFactor(m,0),1);assert.equal(surfaceWetFactor(m,1,1),1);
 }
});
