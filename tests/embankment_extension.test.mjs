import T from '../lib/three-r187/bootstrap.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { META } from '../src/station/meta.js';
import { MAP_ENV } from '../src/env/maps_env.js';
import { moisture } from '../src/env/moisture.js';
import { buildEmbankment, OX, OZ, channelX, channelW, channelHalfWidth, channelShoreDistance, groundY, CHANNEL_WATER_Y } from '../src/station/embankment.js';

// The terrain albedo and directional canopy CanvasTextures need a canvas;
// the mesh and reflection checks below exercise real Three.js geometry in Node.
if(typeof document==='undefined')globalThis.document={createElement:()=>({width:1,height:1,getContext(){return {setTransform(){},clearRect(){},drawImage(){},fillRect(){},strokeRect(){},fillText(){},getImageData:(x,y,w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){}}}})};
const IM = Object.fromEntries(Object.entries(META).map(([k,m]) => [k,{width:m.w,height:m.h}]));
IM.tile_soil0={width:300,height:300};

test('experimental extension builds with the real Three.js r187 mesh and existing texture dimensions', async () => {
  const sc = new T.Scene();
  const zone = await buildEmbankment({T,sc,IM});
  assert.equal(T.REVISION,'187');
  assert.deepEqual(zone.bounds,MAP_ENV[6].bounds);
  assert.equal(zone.objects[0].to,0);
  assert.equal(zone.objects[1].to,7);
  assert.ok(zone.spawnEnd.z > zone.bounds.z0 && zone.spawnEnd.z < zone.bounds.z0 + 15);
  assert.equal(zone.bounds.z0,OZ-265);
  assert.ok(zone.spawn.z > OZ);
  assert.ok(groundY(11.5,-9)-.6<-.25);
  const lone=zone.shadowCasters.find(s=>s.position.x===OX+11.5&&s.position.z===OZ-9);
  assert.ok(lone&&lone.userData.canopyGround,'signature tree registered');
  const trees=zone.shadowCasters.filter(s=>s.userData.canopyGround);
  assert.equal(trees.length,zone.canopyCasterCount);
  assert.ok(trees.length>=100);
  assert.ok(trees.some(s=>s.userData.key==='fol_sapling'));
  console.log('Map6 registered alpha casters:',trees.length,'of',zone.shadowCasters.length,'live proxies');

  zone.setVisible(true);
  let meshes=0, water=0;
  sc.traverse(o=>{
    if(!o.isMesh) return;
    meshes++;
    const p=o.geometry.attributes.position;
    assert.ok(p.count>0);
    assert.ok(p.array.every(Number.isFinite));
    if(o.material.fragmentShader?.includes('vec3 mineralGround')) {
      const soil=o.material.uniforms.uSoil.value;
      assert.ok(soil.isTexture);
      assert.equal(soil.image.width,80);assert.equal(soil.image.height,80);
      assert.equal(soil.magFilter,T.NearestFilter);
      assert.equal(soil.minFilter,T.LinearMipmapLinearFilter);
    }
    if(o.material.fragmentShader?.includes('float fres=pow')) {
      water++;
      assert.ok(o.material.uniforms.uMirror.value.isTexture);
      assert.ok(o.material.uniforms.uMirrorVP.value.isMatrix4);
      assert.equal(o.material.uniforms.uDropRain.value,0);
      moisture.step(.016,{wx:{rain:.78,wet:.95},wind:{speed:2,dirx:1,dirz:0},sun:{dir:{y:.7}},cloud:{coverage:.92}});
      zone.update(2,new T.Vector3(OX,7,OZ),{rain:.78,wet:.95,cloud:.92},null,new T.Color(zone.fog));
      assert.equal(o.material.uniforms.uDropRain.value,.78);
      assert.equal(o.material.uniforms.uRoadWet.value,moisture.state(6).open[0]);
      assert.equal(o.material.uniforms.uRoadPond.value,moisture.state(6).pond);
      const c=new T.PerspectiveCamera(57,16/9,.5,900);
      c.position.set(OX,7,OZ-150);c.lookAt(OX,3,OZ-180);c.updateMatrixWorld();
      let renderCalls=0, active={name:'main target'}, clear=new T.Color(.2,.3,.4),alpha=1,face=2,mip=1,fail=false;
      const originalTarget=active;
      const renderer={xr:{enabled:true},shadowMap:{autoUpdate:true},
        getRenderTarget:()=>active,getActiveCubeFace:()=>face,getActiveMipmapLevel:()=>mip,setRenderTarget:(v,f=0,m=0)=>{active=v;face=f;mip=m;},
        getClearAlpha:()=>alpha,getClearColor:v=>v.copy(clear),
        setClearColor:(v,a)=>{clear.set(v);alpha=a;},clear:()=>{},
        render:(scene,cam)=>{
          renderCalls++;assert.notEqual(scene,sc);
          assert.ok(Math.abs(cam.position.y-(-.24-c.position.y))<1e-8);
          assert.ok(cam.projectionMatrixInverse.equals(c.projectionMatrixInverse));
          let clipped=0;scene.traverse(m=>{if(m.isMesh){assert.match(m.material.fragmentShader,/if\(w\.y<-\.12\)discard/);clipped++;}});
          assert.ok(clipped>0);if(fail)throw new Error('mock reflection failure');
        }};
      zone.renderReflections(renderer,c);
      assert.equal(renderCalls,1);assert.equal(active,originalTarget);
      assert.equal(renderer.xr.enabled,true);assert.equal(renderer.shadowMap.autoUpdate,true);
      assert.equal(alpha,1);assert.equal(face,2);assert.equal(mip,1);
      assert.equal(o.material.uniforms.uMirrorReady.value,1);
      const vp=o.material.uniforms.uMirrorVP.value.clone();
      c.position.x+=8;c.updateMatrixWorld();zone.reset();fail=true;
      zone.renderReflections(renderer,c);
      assert.equal(renderCalls,2);assert.equal(active,originalTarget);
      assert.equal(o.material.uniforms.uMirrorReady.value,0);
      assert.ok(o.material.uniforms.uMirrorVP.value.equals(vp));
      assert.equal(face,2);assert.equal(mip,1);assert.equal(alpha,1);
    }
  });
  assert.ok(meshes>=18);
  assert.equal(water,1);
  // Walking/clamping and the road surface remain valid all the way past the old terminus.
  let previous=null;
  for(let z=OZ+22;z>=zone.bounds.z0;z--){
    const lo={x:zone.bounds.x0-10,z}, hi={x:zone.bounds.x1+10,z};
    zone.col(lo);zone.col(hi);
    const x=(lo.x+hi.x)/2;
    assert.ok(lo.x>=zone.bounds.x0 && hi.x<=zone.bounds.x1);
    assert.ok(Math.abs(hi.x-lo.x-8.8)<1e-6);
    assert.equal(zone.surfaceAt(x,z),'earth');
    assert.ok(Math.abs(zone.elev(x,z)-3.4)<.05);
    if(previous!==null)assert.ok(Math.abs(x-previous)<.6);
    previous=x;
    const pos=new T.Vector3(),target=new T.Vector3();
    zone.pose({x,z},pos,target);
    assert.ok([...pos.toArray(),...target.toArray()].every(Number.isFinite));
  }
  zone.setVisible(true);
  assert.equal(sc.children[0].visible,true);
  zone.setVisible(false);
  assert.equal(sc.children[0].visible,false);
});

test('canal tips taper and the irregular shoreline shares the bank water height',()=>{
  for(const z of [-110,-312])assert.equal(channelW(z),0);
  for(let z=-311.5;z< -110.1;z+=.5){const w=channelW(z);if(w<.01)continue;const c=channelX(z);assert.ok(groundY(c,z)<CHANNEL_WATER_Y);for(const side of [-1,1]){const x=c+side*channelHalfWidth(z,side);assert.ok(Math.abs(groundY(x,z)-CHANNEL_WATER_Y)<1e-8);assert.ok(Math.abs(channelShoreDistance(x,z))<1e-8);assert.ok(groundY(x+side*.35,z)>CHANNEL_WATER_Y);}}
});
