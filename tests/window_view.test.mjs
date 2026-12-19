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
  const {default:T} = await import('../lib/three.min.js');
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
