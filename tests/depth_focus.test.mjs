import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Vector4, Matrix4, OrthographicCamera, PerspectiveCamera } from '../lib/three-r187/build/three.module.js';
import { FOCUS_PLANE,depthFocusTier,writeFocusAnchor } from '../src/env/depth_focus.js';
import { FOCUS_GLSL,CLOUD_SHADOW_GLSL } from '../src/env/light.js';

test('World lens uses distinct near/far slabs to keep the player and route sharp',()=>{
  const cam=new OrthographicCamera(-15,15,15,-15,.1,400);
  const center=new Vector3(1200,3,-80);
  cam.position.set(1222,25,-58);cam.lookAt(center);cam.updateMatrixWorld();
  const anchor=new Vector4();
  assert.equal(writeFocusAnchor(anchor,center.clone().project(cam),cam.far-cam.near),true);
  const towardEye=cam.position.clone().sub(center).normalize();
  const nearby=center.clone().addScaledVector(towardEye,FOCUS_PLANE.nearStart);
  const far=center.clone().addScaledVector(towardEye,-FOCUS_PLANE.farStart);
  const delta=p=>((p.clone().project(cam).z*.5+.5)-anchor.z)*anchor.w;
  assert.ok(Math.abs(delta(nearby)+FOCUS_PLANE.nearStart)<1e-8);
  assert.ok(Math.abs(delta(far)-FOCUS_PLANE.farStart)<1e-8);
  // Camera zoom changes framing but not physical focal depth.
  cam.zoom=1.15;cam.updateProjectionMatrix();
  const newAnchor=new Vector4();
  writeFocusAnchor(newAnchor,center.clone().project(cam),cam.far-cam.near);
  assert.ok(Math.abs(newAnchor.z-anchor.z)<1e-12);
});

test('Anchor rejects off-camera, impossible or stale focal projections',()=>{
  const camera=new PerspectiveCamera(55,1,.1,300);
  camera.position.set(2,3,6);camera.lookAt(0,1,0);camera.updateMatrixWorld();
  const out=new Vector4();
  assert.equal(writeFocusAnchor(out,new Vector3(0,1,0).project(camera),299.9),true);
  assert.ok(out.x>.49&&out.x<.51&&out.y>.49&&out.y<.51);
  for(const v of [new Vector3(NaN,0,0),new Vector3(0,0,1.1),new Vector3(2,0,0)]){
    assert.equal(writeFocusAnchor(out,v,399.9),false);
    assert.deepEqual(out.toArray(),[0,0,0,0]);
  }
});

test('Low graphics, zoom accessibility, reduced effects and cutscenes bypass world lens',()=>{
  assert.equal(depthFocusTier({tier:1}),1);
  assert.equal(depthFocusTier({tier:2}),2);
  assert.equal(depthFocusTier({tier:0}),-1);
  for(const override of [{calm:true},{reducedMotion:true},{motionEnabled:false},
    {zoom:1.2},{cinematic:true},{suspended:true}]){
    assert.equal(depthFocusTier({tier:2,...override}),-1);
  }
  assert.equal(depthFocusTier({tier:2,zoom:1.15}),2);
  assert.equal(depthFocusTier({tier:2,outdoor:false}),0);
});

test('Lens uses real depth, preserves clear sky, and caps taps without grading',()=>{
  assert.match(CLOUD_SHADOW_GLSL,/uniform vec4 uDepthFocus;/);
  assert.match(FOCUS_GLSL,/\(lensDepth-uDepthFocus\.z\)\*uDepthFocus\.w/);
  assert.match(FOCUS_GLSL,/if\(lensDepth>=\.999999 \|\| kt<=0\.\)defocus=0\./);
  assert.match(FOCUS_GLSL,/int taps=uFocusTier>1\.5\?13:9/);
  assert.match(FOCUS_GLSL,/float radiusCap=uFocusTier>1\.5\?8\.5:6\.0/);
  assert.match(FOCUS_GLSL,/1\.-\.65\*radial/);
  assert.ok(FOCUS_PLANE.nearStart>=7 && FOCUS_PLANE.nearEnd>=20 && FOCUS_PLANE.nearStrength<=.5);
  assert.match(FOCUS_GLSL,/0\.5\*smoothstep\(7\.0,20\.0,-delta\)/);
  assert.match(FOCUS_GLSL,/if\(uFocusTier<0\. && uAir\.x!=1\.\)defocus=0\./);
  assert.doesNotMatch(FOCUS_GLSL,/uDepthFocus[^;]+vec3\(/);
});

test('Depthless y=0 isometric ground plane reconstructs depth through camera rotations',()=>{
  for(const position of [new Vector3(22,22,22),new Vector3(-24,22,14)]){
    const cam=new OrthographicCamera(-20,20,15,-15,.1,400);
    cam.position.copy(position);cam.lookAt(0,0,0);cam.updateMatrixWorld();
    const inv=new Matrix4().multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse).elements;
    const a=-inv[1]/inv[9],b=-inv[5]/inv[9],c=.5+(inv[1]+inv[5]-inv[13])/(2*inv[9]);
    for(const point of [new Vector3(0,0,0),new Vector3(-6,0,8),new Vector3(5,0,-2)]){
      const ndc=point.clone().project(cam);
      const recovered=a*(ndc.x*.5+.5)+b*(ndc.y*.5+.5)+c;
      assert.ok(Math.abs(recovered-(ndc.z*.5+.5))<1e-9);
    }
  }
  assert.match(FOCUS_GLSL,/if\(groundLens && lensDepth>=\.999999\)/);
  assert.match(FOCUS_GLSL,/if\(groundLens && d>=\.999999\)/);
});
