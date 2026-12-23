import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainAreaSample,terrainTileSide,setTerrainFilters,drawTerrainTile} from '../src/station/terrain_pixels.js';

test('world-space tile density is stable across source resolution, camera and device',()=>{
  assert.equal(terrainTileSide('soil'),112);
  assert.equal(terrainTileSide('grass'),112);
  assert.equal(terrainTileSide('asphalt'),126);
  assert.equal(terrainTileSide('pave'),140);
  assert.equal(terrainTileSide('grass',14),224);
  assert.throws(()=>terrainTileSide('soil',0),RangeError);
});
test('area sampling rejects artificial hard grit rather than picking alias-prone points',()=>{
  const full=new Uint8Array(4*4*4);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){
    const value=(x<2?60:140)+((x+y)%2===0?-20:20);
    full.set([value,value+5,value+10,255],(y*4+x)*4);
  }
  const sample=terrainAreaSample(full,4,4,2,2);
  assert.deepEqual([...sample],[60,65,70,255,140,145,150,255,60,65,70,255,140,145,150,255]);
  // Fractional integration at noninteger scaling still preserves total energy.
  const fractional=terrainAreaSample(full,4,4,3,3);
  assert.ok(fractional.every((v,k)=>k%4!==3||v===255));
  const mean=(p,c)=>p.filter((v,k)=>k%4===c).reduce((sum,v)=>sum+v,0)/(p.length/4);
  for(let i=0;i<4;i++)assert.ok(Math.abs(mean(full,i)-mean(fractional,i))<1);
  assert.throws(()=>terrainAreaSample(full,4,4,5,5),RangeError);
});
test('terrain near filter is pixel-like, distance retains smooth mip interpolation',()=>{
  const three={NearestFilter:100,LinearMipmapLinearFilter:101},texture={anisotropy:4};
  assert.equal(setTerrainFilters(three,texture),texture);
  assert.deepEqual(texture,{magFilter:100,minFilter:101,anisotropy:4});
});
test('terrain helper restores canvas smoothing and never modifies authored sources',()=>{
  // The test fixture is already at target resolution; no DOM allocation required.
  const image=Object.freeze({width:112,height:112});
  const calls=[],context={imageSmoothingEnabled:true,drawImage(...args){calls.push({args,smoothed:this.imageSmoothingEnabled});}};
  drawTerrainTile(context,image,'soil',3,4,90,90);
  assert.equal(context.imageSmoothingEnabled,true);
  assert.deepEqual(calls,[{args:[image,3,4,90,90],smoothed:false}]);
});
