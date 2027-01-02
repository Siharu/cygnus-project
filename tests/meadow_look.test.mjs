import test from 'node:test';
import assert from 'node:assert/strict';
import {MEADOW_LOOK,meadowDrift,meadowClearing,meadowNoise} from '../src/station/meadow_look.js';
test('Flower drifts use persistent, spatially coherent color and density fields; rest clearing is sparse',()=>{
 let same=0,change=0,empty=0,full=0,total=0;
 for(let x=69;x<120;x+=.7)for(let z=10;z<41;z+=.7){
 const a=meadowDrift(x,z),b=meadowDrift(x+.32,z);
 assert.deepEqual(a,meadowDrift(x,z));if(a.color===b.color)same++;
 change+=Math.abs(a.cover-b.cover);if(a.cover<.2)empty++;if(a.cover>.75)full++;total++;
 }
 assert.ok(same/total>.86);assert.ok(change/total<.1);
 assert.ok(empty/total>.07&&full/total>.12);
 assert.ok(meadowClearing(91,25)>.8);assert.ok(meadowDrift(91,25).cover<.17);
 assert.ok(meadowNoise(91,25,1)!==meadowNoise(91,25,2));
 assert.ok(MEADOW_LOOK.fogStart<MEADOW_LOOK.fogEnd);
});
