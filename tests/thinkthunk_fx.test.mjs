import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createThinkThunkFx,thinkFocusRect,THINKTHUNK_FX_UV,THINKTHUNK_FX_COLOR} from '../src/station/thinkthunk_fx.js';

function scene(){
 const cam=new T.OrthographicCamera(-10,10,8,-8,.1,100);
 cam.position.set(12,12,12);cam.lookAt(0,0,0);cam.updateMatrixWorld();
 const sprite=new T.Mesh(new T.PlaneGeometry(1.5,2.25));sprite.position.set(2,1.1,3);sprite.quaternion.copy(cam.quaternion);sprite.updateMatrixWorld();
 const props=new Map(), root={style:{setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k)},querySelector:()=>null};
 return {cam,sprite,props,root};
}
test('ThinkThunk reframe centers the live actor without moving the actor or changing camera zoom',()=>{
 const fx=createThinkThunkFx(T),{cam,sprite,root}=scene();
 const actor=sprite.position.clone(), zoom=cam.zoom;
 fx.reframe({active:true,calm:true,dt:.016,cam,sprite,root,width:390,height:844});
 const p=sprite.position.clone().project(cam);
 assert.ok(Math.abs(p.x)<1e-5);assert.ok(Math.abs((1-p.y)*.5-.37)<1e-5);
 assert.deepEqual(sprite.position.toArray(),actor.toArray());assert.equal(cam.zoom,zoom);
});
test('screen focus includes the whole projected sprite and restores inactive uniforms and CSS',()=>{
 const fx=createThinkThunkFx(T),{cam,sprite,props,root}=scene();
 const f=fx.update({active:true,calm:true,dt:1,cam,sprite,planeWidth:1.5,planeHeight:2.25,width:840,height:637,root});
 assert.ok(f.rx>=42&&f.ry>=55);assert.equal(fx.uniforms.uThinkAmount.value,1);assert.equal(fx.uniforms.uThinkMotion.value,0);
 assert.equal(props.size,4);assert.ok(fx.uniforms.uThinkFocus.value.x>0&&fx.uniforms.uThinkFocus.value.x<1);
 fx.update({active:false,root});assert.equal(fx.uniforms.uThinkAmount.value,0);assert.equal(props.size,0);
 const off=thinkFocusRect([{x:-100,y:20}],840,637);assert.equal(off.x,420);assert.equal(off.y,318.5);
 assert.match(THINKTHUNK_FX_UV,/ttMask/);assert.match(THINKTHUNK_FX_COLOR,/uThinkMotion/);
});
