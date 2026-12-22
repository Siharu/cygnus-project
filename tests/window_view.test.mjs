import T from '../lib/three-r187/bootstrap.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fitGlass, windowView} from '../src/env/window_view.js';
import {getInteriorEnv} from '../src/env/maps_env.js';
import {HUB} from '../src/station/interiors_hub_layout.js';
import {LAYOUT} from '../src/station/interior_layout.js';

test('painted glass uses exactly one wall per opening and no overlay on the map', () => {
  for (const id of ['relay0','relay1','relay2','wtch','booth']) {
    const room = HUB.ROOMS[id] ?? LAYOUT.ROOMS[Number(id.at(-1))];
    const children = room.items.map(it => ({
      name: it.k, position: it, material: {map:{repeat:{x:it.flip?-1:1}}},
    }));
    const wins = getInteriorEnv(0,id).windows;
    for (const win of wins) {
      const pane = {visible:true};
      fitGlass({children},win,{},pane);
      assert.equal(pane.visible,false,id);
    }
    const bound = children.filter(c=>c.material.onBeforeCompile);
    assert.equal(bound.length,wins.length,id);
    assert.ok(!bound.some(c=>id==='wtch' && c.position.x===-2.74));
  }
});

test('an exterior pass tolerates mixed yard objects and restores the render target', async () => {

  const ground = new T.Mesh();
  const prop = new T.Sprite(new T.SpriteMaterial({map:new T.Texture()}));
  prop.userData = {key:'tree',w:2,x:0,z:-10};
  const mesh = new T.Mesh();
  mesh.userData = {...prop.userData};
  const original = {};
  let active = original;
  const yard = {
    buildings:{cottage:{x:0,z:0,rx:3,rz:3}},
    player:{x:0,z:0},ix:0,iz:0,ground,sprites:[mesh,prop],
    ren:{
      getRenderTarget:()=>active,
      setRenderTarget:target=>{active=target;},
      render(scene,camera){
        assert.ok(camera.isPerspectiveCamera);
        assert.equal(scene.children.length,2);
        assert.notEqual(active,original);
        throw new Error('interrupted');
      },
    },
  };
  const view = windowView(T,yard,'cottage',getInteriorEnv(0,'cottage').windows[0]);
  const env = {wx:{rain:.7},wind:{dirz:0,dirx:1},sky:{horizon:[1,1,1]},sun:{dir:{y:1}},quality:{tier:1}};
  assert.throws(()=>view.paint(env,1),/interrupted/);
  assert.equal(active,original);
  assert.equal(view.weather.y,.7);
});

test('framed cards replace only actual glass pixels and preserve original frames and mullions',()=>{
 for(const cardStyle of ['wood','metal']){
  const pane={visible:true,material:{}},card={material:{}};
  fitGlass({}, {hasGlass:true,card:true,cardStyle}, {},pane,card);
  assert.equal(pane.visible,false);
  assert.equal(pane.material.onBeforeCompile,undefined);
  const shader={uniforms:{},fragmentShader:'#include <fog_fragment>'};
  card.material.onBeforeCompile(shader);
  assert.deepEqual(shader.uniforms.aperture.value,[128,96,16,112]);
  assert.deepEqual(shader.uniforms.edges.value,[16,16,58]);
  assert.match(shader.fragmentShader,cardStyle==='wood'?/abs\(v-\.5\)>\.056/:/abs\(u-\.338\)>\.027/);
  assert.match(shader.fragmentShader,/glassWater/);
 }
 const pane={visible:true,material:{}};
 fitGlass({}, {hasGlass:false,card:true}, {},pane,{material:{}});
 assert.equal(pane.visible,true);
});

test('live view water follows rain preference and quality separately from outside weather',()=>{
 const ground=new T.Mesh(), yard={
   buildings:{cottage:{x:0,z:0,rx:3,rz:3}},player:{x:0,z:0},ix:0,iz:0,ground,sprites:[],
   ren:{getRenderTarget:()=>null,setRenderTarget(){},render(){}}
 };
 const view=windowView(T,yard,'cottage',getInteriorEnv(0,'cottage').windows[0]);
 const env={wx:{rain:.8},wind:{dirz:0,dirx:1,speed:1},sky:{horizon:[1,1,1]},sun:{dir:{y:1}},quality:{tier:1}};
 view.paint(env,1,true,.75);
 assert.equal(view.water.uRain.value,.75);
 assert.ok(view.water.uDrops.value.some((x,i)=>i%4===3&&x>0));
 view.paint(env,1.01,false,.75);
 assert.equal(view.water.uRain.value,0);
 assert.equal(view.weather.y,.8);
 env.wx.flash=.2;env.wx.flashExterior=.8;
 env.quality.tier=0;
 view.paint(env,2,true,.75);
 assert.equal(view.weather.z,.8);
 assert.equal(view.water.uRain.value,0);
});

test('city and base native glazing fills only original alpha holes before alpha discard',()=>{
 for(const [map,id] of [[2,'city_shop'],[2,'city_office'],[7,'army_command'],[7,'army_mess'],[7,'army_stores']]){
  const children=HUB.ROOMS[id].items.map(it=>({name:it.k,position:it,material:{map:{repeat:{x:it.flip?-1:1}}}}));
  const wins=getInteriorEnv(map,id).windows;
  for(const win of wins){
   const pane={visible:true};const view=windowView(T,null,id,win);
   assert.equal(fitGlass({children},win,view,pane),true,id);
   assert.equal(pane.visible,false);
   assert.deepEqual(view.water.uGrid.value.toArray(),[2,2]);
   assert.equal(view.sceneReady.value,0);
  }
  const bound=children.filter(c=>c.material.onBeforeCompile);
  assert.equal(bound.length,wins.length);
  for(const c of bound){
   const shader={uniforms:{},fragmentShader:'#include <map_fragment>\n#include <alphatest_fragment>\n#include <fog_fragment>'};
   c.material.onBeforeCompile(shader);
   assert.deepEqual(shader.uniforms.aperture.value,[86,148,30,56]);
   assert.match(shader.fragmentShader,/diffuseColor\.a<\.50/);
   assert.match(shader.fragmentShader,/diffuseColor\.a=1\./);
   assert.ok(shader.fragmentShader.indexOf('diffuseColor.a=1.')<shader.fragmentShader.indexOf('#include <alphatest_fragment>'));
   assert.match(shader.fragmentShader,/glassWater/);
  }
 }
});
test('weather-only native fallback updates sky, runoff and lightning even without exterior geometry',()=>{
 const win=getInteriorEnv(2,'city_shop').windows[0],view=windowView(T,null,'city_shop',win);
 const env={wx:{rain:.82,flashExterior:0},sky:{horizon:[.2,.25,.3]},sun:{dir:{y:-.5}},quality:{tier:1}};
 view.paint(env,3,true,.8);assert.equal(view.water.uRain.value,.8);
 const night=view.skyView.value.clone();
 env.sun.dir.y=.8;env.wx.flashExterior=.7;env.sky.horizon=[.7,.7,.8];
 view.paint(env,4,false,.8);
 assert.equal(view.water.uRain.value,0);
 assert.equal(view.weather.z,.7);
 assert.ok(view.skyView.value.r>night.r*2);
 assert.equal(view.sceneReady.value,0);
});
test('scene-backed city windows copy nearby geometry with correct world transform and restore render target',()=>{
 const group=new T.Group(),ground=new T.Mesh(new T.BoxGeometry(12,.1,20),new T.MeshBasicMaterial({color:0x888888}));
 group.position.set(1000,0,1000);group.add(ground);ground.position.z=-10;ground.renderOrder=-100;
 const near=new T.Mesh(new T.BoxGeometry(4,4,3),new T.MeshBasicMaterial({color:0x777777}));near.position.set(4,2,-12);group.add(near);
 const far=new T.Mesh(new T.BoxGeometry(3,2,3),new T.MeshBasicMaterial({color:0x888888}));far.position.z=100;group.add(far);
 group.visible=false;
 let active=null,renders=0;
 const yard={windowSite:()=>({building:{x:1000,z:1000,rx:3,rz:3},groups:[group],sprites:[],rotation:0}),player:{x:300,z:300},ix:300,iz:300,ren:{getRenderTarget:()=>active,setRenderTarget:t=>{active=t;},render(scene,cam){renders++;assert.equal(scene.children.length,2);assert.ok(scene.children.every(o=>o.geometry!==far.geometry));assert.ok(cam.position.z<997);assert.ok(cam.position.x>999&&cam.position.x<1001);assert.equal(scene.children.find(o=>o.geometry===near.geometry).matrix.elements[12],1004);assert.equal(group.visible,false);}}};
 const win=getInteriorEnv(2,'city_shop').windows[0],view=windowView(T,yard,'city_shop',win);
 const env={wx:{rain:.2},sky:{horizon:[.5,.5,.5]},sun:{dir:{y:.5}},quality:{tier:1},wind:{speed:0}};
 view.paint(env,1,true,.2);assert.equal(view.sceneReady.value,1);assert.equal(active,null);assert.equal(renders,1);
 view.paint(env,1.02,true,.2);assert.equal(renders,1,'capture rate limited');
});
