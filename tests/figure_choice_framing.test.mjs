import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import T from '../lib/three-r187/bootstrap.js';
import {figureChoiceFramed,figureVisible} from '../src/station/story/encounter.js';
const figure={x:-5,z:1025};
function camera(player,width,height,zoom=1){
 const half=height<560||width<height?11:15,asp=width/height,bias=1.6/.816;
 const cam=new T.OrthographicCamera(-half*asp,half*asp,half,-half,.1,400),target=new T.Vector3(player.x-bias,0,player.z-bias);
 cam.position.copy(target).add(new T.Vector3(22,22,22));cam.lookAt(target);
 cam.zoom=zoom;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);return cam;
}
test('actual short city Watch repro is LOS-visible but not fully framed; moving closer makes the choice available',()=>{
 const p={x:0,z:1047.3385347383776};
 assert.equal(figureVisible(p,figure,[],23),true);
 assert.equal(figureChoiceFramed(T,camera(p,480,270),figure),false);
 const close={x:-3,z:1036};
 assert.equal(figureChoiceFramed(T,camera(close,480,270),figure),true);
 assert.equal(figureChoiceFramed(T,camera({x:-4,z:1030},390,720,1.5),figure),true);
 // The wider standard landscape camera may offer the choice at the earlier spot.
 assert.equal(figureChoiceFramed(T,camera(p,1280,720),figure),true);
});
test('choice framing rejects invalid/offscreen actor but retains approach from any side',()=>{
 for(const p of [{x:-5,z:1027},{x:-5,z:1023},{x:-7,z:1025},{x:-3,z:1025}])
   assert.equal(figureChoiceFramed(T,camera(p,320,568,1.5),figure),true);
 assert.equal(figureChoiceFramed(T,camera({x:50,z:1025},390,720),figure),false);
 assert.equal(figureChoiceFramed(T,camera({x:0,z:1040},480,270),{x:NaN,z:0}),false);
});
test('modal source uses camera gate without changing the story encounter simulation',()=>{
 const game=readFileSync(new URL('../src/station/story/game.js',import.meta.url),'utf8');
 const main=readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 assert.match(game,/enc\.choiceReady&&\(api\.figureChoiceFramed\?\.\(enc\.f\)\?\?true\)/);
 assert.match(main,/figureChoiceFramed:figure=>MAP===2&&IN<0&&figureChoiceFramed\(T,cam,figure\)/);
});
