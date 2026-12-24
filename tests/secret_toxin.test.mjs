import test from 'node:test';
import assert from 'node:assert/strict';
import {SECRET_TOXIN_CFG as C,createSecretToxin,noteSecretToxinBite,stepSecretToxin,getSecretToxinEffects,resetSecretToxin} from '../src/station/secret_toxin.js';
const hit=s=>noteSecretToxinBite(s);
const poison=s=>{hit(s);hit(s);return hit(s);};
test('only three successful actual bites cause delayed dizziness, no poison damage/stun',()=>{
 const s=createSecretToxin();
 assert.equal(hit(s).effects.active,false);assert.equal(hit(s).effects.stacks,2);
 for(const opts of [{successful:false},{evading:true},{paused:true}])assert.equal(noteSecretToxinBite(s,opts).accepted,false);
 assert.equal(s.stacks,2);
 const third=hit(s);assert.equal(third.onset,true);assert.equal(third.effects.phase,'onset');assert.equal(third.effects.intensity,0);
 const half=stepSecretToxin(s,C.onsetSeconds*.5);assert.ok(half.intensity>0&&half.intensity<C.baseSeverity);
 const full=stepSecretToxin(s,C.onsetSeconds*.5);
 assert.equal(full.intensity,C.baseSeverity);assert.ok(full.movementMul>=C.minMoveMul);assert.equal(full.phase,'dizzy');
 assert.equal('damage' in full,false);assert.equal('stun' in full,false);
});
test('separated bites lose stacks; slow isolated bites never poison',()=>{
 const s=createSecretToxin();
 for(let i=0;i<18;i++){assert.equal(hit(s).effects.active,false);stepSecretToxin(s,C.decaySeconds+.01);assert.equal(s.stacks,0);}
 hit(s);hit(s);stepSecretToxin(s,C.decaySeconds+.1);assert.equal(s.stacks,1);
 stepSecretToxin(s,C.decaySeconds);assert.equal(s.stacks,0);
});
test('crowding may escalate severity but cannot stack toxin indefinitely',()=>{
 const s=createSecretToxin();poison(s);const end=s.startedAt+C.episodeHardCap;
 for(let t=0;t<C.episodeHardCap-.1;t+=.2){hit(s);const e=stepSecretToxin(s,.2);assert.ok(e.intensity>=0&&e.intensity<=1);assert.ok(e.movementMul>=C.minMoveMul&&e.movementMul<=1);assert.ok(s.endsAt<=end+1e-8);}
 stepSecretToxin(s,.5);assert.equal(getSecretToxinEffects(s).phase,'cooldown');
 assert.equal(hit(s).accepted,false);assert.equal(s.stacks,0);
 stepSecretToxin(s,C.immunitySeconds+.01);assert.equal(hit(s).effects.stacks,1);
});
test('pause freezes exposure, fade, cooldown and reduced motion suppresses dizzy optics',()=>{
 const s=createSecretToxin();poison(s);stepSecretToxin(s,2);
 const before=getSecretToxinEffects(s);assert.deepEqual(stepSecretToxin(s,99,{paused:true}),before);
 assert.equal(noteSecretToxinBite(s,{paused:true}).accepted,false);
 const accessible=getSecretToxinEffects(s,{reducedMotion:true});
 assert.equal(accessible.intensity,before.intensity);assert.equal(accessible.movementMul,before.movementMul);
 assert.equal(accessible.blurPx,0);assert.equal(accessible.dizziness,0);assert.ok(accessible.vignette>0);
 stepSecretToxin(s,5);assert.equal(getSecretToxinEffects(s).phase,'recovering');
 stepSecretToxin(s,5);assert.equal(getSecretToxinEffects(s).phase,'clear');
 resetSecretToxin(s);assert.deepEqual(s,createSecretToxin());assert.equal(getSecretToxinEffects(s).movementMul,1);
});
test('fixed gameplay time is independent of render rate, invalid dt does nothing',()=>{
 const run=fps=>{const s=createSecretToxin();poison(s);for(let i=0;i<2*fps;i++)stepSecretToxin(s,1/fps);return getSecretToxinEffects(s);};
 assert.ok(Math.abs(run(30).intensity-run(144).intensity)<1e-9);
 const s=createSecretToxin();poison(s);const before=getSecretToxinEffects(s);
 for(const dt of [-1,NaN,Infinity,0])assert.deepEqual(stepSecretToxin(s,dt),before);
});
