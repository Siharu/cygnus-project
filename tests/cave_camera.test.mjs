import test from 'node:test';import assert from 'node:assert/strict';
import {caveRevealFrame,caveRevealWeight,caveCinematicPose,canRevealCavern,CAVE_REVEAL_DURATION} from '../src/station/cave_camera.js';
import {caveCanStand,CAVE_FUNGI} from '../src/station/cave_layout.js';
test('a discovery is triggered only in the vast terminal cavern approach',()=>{
 assert.equal(canRevealCavern(31,-9),false);assert.equal(canRevealCavern(52,-9),true);
 assert.equal(canRevealCavern(52,-25),false);assert.equal(caveRevealWeight(0,5),0);
 assert.equal(caveRevealWeight(56,-7),1);assert.ok(caveCanStand(52,-9));
});
test('projection change is hidden by full black and returns to exploration',()=>{
 assert.equal(caveRevealFrame(-1).active,false);assert.equal(caveRevealFrame(.32).veil,1);
 assert.equal(caveRevealFrame(2).perspective,true);assert.equal(caveRevealFrame(2).veil,0);
 assert.equal(caveRevealFrame(4.43).veil,1);assert.equal(caveRevealFrame(CAVE_REVEAL_DURATION).active,false);
});
test('lower cave lens frames giant against a human-scale view',()=>{
 const h=CAVE_FUNGI.find(f=>f.kind==='tower'),p=caveCinematicPose(52,-9,h);
 assert.ok(h.size>=20);assert.ok(p.position.y<3.1&&p.target.y>=9);assert.ok(p.position.x<52&&p.target.x>52);
 assert.ok(p.fov>=60&&p.fov<75);
});
