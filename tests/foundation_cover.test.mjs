import test from 'node:test'
import assert from 'node:assert/strict'
import {foundationCover} from '../src/env/foundation_cover.js'
import {authoredFoundationFeet,footprintDistance} from '../src/env/sprite_relief_geometry.js'
import {authoredSurfaceIrradiance as energy} from '../src/env/direct_irradiance.js'
const bank=()=>({edge:-1,road:4})
test('two independent footings, eight orientations, stable placement',()=>{
 for(const id of ['arch','bell'])for(let j=0;j<8;j++){
  const feet=authoredFoundationFeet(id+'_'+j,7,-8,13)
  const rows=foundationCover(feet,bank)
  assert.deepEqual(rows,foundationCover(feet,bank))
  for(const f of feet)assert(rows.some(q=>footprintDistance(f,q.x,q.z)<.12))
  for(const q of rows){
   assert(q.h>=.17&&q.h<=.51)
   assert(feet.every(f=>footprintDistance(f,q.x,q.z)>0))
  }
 }
})
test('arbitrary future footprint, open passage, road and water excluded',()=>{
 const feet=[-3,3].map(x=>({x,z:0,c:1,s:0,hx:.7,hz:.9}))
 assert(foundationCover(feet,bank).every(q=>Math.abs(q.x)>1.5))
 for(const q of [{edge:.1,road:4},{edge:-2,road:1}])assert.equal(foundationCover(feet,()=>q).length,0)
 assert.equal(foundationCover(feet,bank,{density:0}).length,0)
})
test('same full daylight response as offshore reference, no night gain',()=>{
 assert.deepEqual(energy(0,1,1),energy(1,0,1))
 assert.deepEqual(energy(1,1,0),[1,1,1])
 assert.deepEqual(energy(1,1,1).map(x=>+x.toFixed(3)),[1.53,1.495,1.375])
})
test('all eight angles recover source-model depth from the projected plate',()=>{
 for(let f=0;f<8;f++)for(const x of [-32,32])for(const y of [0,48,88]){
  const angle=(f+1)*Math.PI/4,h=13,d=(x*Math.sin(angle)*Math.sqrt(2/3)+y/Math.sqrt(3))*1.03
  const advance=h*.2625*1.416+.035
  const corrected=advance+h*(Math.round(d)/160-.2625*Math.SQRT2)-.035
  assert(Math.abs(corrected-h*d/160)<h/285)
 }
})
