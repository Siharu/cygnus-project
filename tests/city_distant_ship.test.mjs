import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {DISTANT_SHIP,distantShipGeometry,distantShipPose,distantShipVisible,buildDistantShip} from '../src/station/city_distant_ship.js';
import {createSkyUniforms,SKY_GLSL} from '../src/station/city_sea.js';

test('offshore ship is genuinely modeled with a raked bow, submerged hull and compact freighter superstructure',()=>{
 const g=distantShipGeometry(T);g.computeBoundingBox();
 assert.ok(g.index.count>700&&g.attributes.color.count===g.attributes.position.count);
 assert.equal(g.boundingBox.max.x-g.boundingBox.min.x,DISTANT_SHIP.length);
 assert.ok(g.boundingBox.min.y<-2&&g.boundingBox.max.y>12&&g.boundingBox.max.y<16);
 assert.ok(g.boundingBox.max.z-g.boundingBox.min.z<15);
 assert.ok(g.attributes.position.array.every(Number.isFinite));
 // The scaled coastal cargo vessel at the fixed offshore position reads as small, not a foreground set piece.
 const angular=2*Math.atan(DISTANT_SHIP.length*DISTANT_SHIP.scale/(2*DISTANT_SHIP.offshore))*180/Math.PI;
 assert.ok(angular>5&&angular<8);
});
test('a swell produces small continuous heave/roll/pitch with no camera-linked jumps',()=>{
 for(let i=0;i<1000;i++){
  const a=distantShipPose(i*.03,{rough:1,dx:0,dz:1}),b=distantShipPose((i+1)*.03,{rough:1,dx:0,dz:1});
  assert.ok(Math.abs(a.y-DISTANT_SHIP.waterY)<.33&&Math.abs(a.roll)<.013&&Math.abs(a.pitch)<.009);
  assert.ok(Math.abs(a.y-b.y)<.004&&Math.abs(a.x-b.x)<.002);
 }
 assert.equal(distantShipVisible(0,2133,2000,133),false);
 assert.equal(distantShipVisible(1,2000,2000,133),false);
 assert.equal(distantShipVisible(1,2125,2000,133),true);
});
test('scene-backed ship shares ocean atmosphere uniforms, waterline and stable distant placement',()=>{
 const parent=new T.Group(),sky=createSkyUniforms(T),s=buildDistantShip(T,parent,{ox:1000,oz:2000,water:133,skyUniforms:sky,skyGLSL:SKY_GLSL});
 assert.equal(s.hull.material.uniforms.uSun,sky.uSun);
 assert.match(s.hull.material.fragmentShader,/vP\.y<uWaterline\+swell/);
 s.update(5,{z:2120},1,{});assert.ok(s.group.visible&&s.reflection.visible);
 const pos=s.group.position.clone();
 s.update(5,{z:2170},1,{});assert.deepEqual(s.group.position.toArray(),pos.toArray());
 assert.ok(Math.abs(s.group.position.z-(2000+133+DISTANT_SHIP.offshore))<.2);
 assert.ok(s.reflection.position.y<DISTANT_SHIP.waterY+.02);
 s.update(6,{z:2170},0,{});assert.equal(s.group.visible,false);assert.equal(s.reflection.visible,false);
});
