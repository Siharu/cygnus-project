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
  const prop = new T.Sprite();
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
