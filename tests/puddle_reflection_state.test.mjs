import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import { withPuddleReflection } from '../src/station/puddle_reflection_state.js';

test('puddle capture restores exact custom geometry, positions, and duplicate visibility on failure', () => {
  const scene = new T.Scene();
  scene.background = new T.Color(0x234567); scene.fog = new T.Fog(0x123456, 1, 100);
  const background = scene.background, fog = scene.fog;
  const sprite = new T.Sprite(new T.SpriteMaterial());
  const custom = sprite.geometry.clone();
  sprite.geometry = custom; sprite.center.y = .073; sprite.scale.y = 5;
  const hidden = new T.Object3D(), actor = new T.Object3D(), mesh = new T.Object3D();
  mesh.scale.y = 3; actor.scale.y = 4; actor.position.y = 2.4;
  const glow = new T.Object3D(); glow.position.set(.01, 3.2, .8);
  const glowBefore = glow.position.toArray();
  const reflectedQuad = custom.clone(), towerMirror = custom.clone();
  let shadowVisible = true;
  const shadows = { hideAll() { shadowVisible = false; }, restoreAll() { shadowVisible = true; } };
  assert.throws(() => withPuddleReflection({
    scene, hide:[hidden,hidden], sprites:[sprite,mesh,mesh], actors:[actor,actor,mesh],
    glows:[{s:glow,dv:.71}], shadows, reflectedQuad, tower: sprite, towerMirror,
    up: new T.Vector3(.2,.9,.3)
  }, () => {
    assert.equal(scene.background, null); assert.equal(scene.fog,null);
    assert.equal(sprite.geometry,towerMirror); assert.equal(sprite.center.y,1-.073);
    assert.equal(mesh.scale.y,-3); assert.equal(actor.position.y,-2.4);
    assert.equal(actor.scale.y,-4); assert.equal(hidden.visible,false);
    assert.equal(shadowVisible,false);
    throw new Error('simulated draw failure');
  }), /simulated draw failure/);
  assert.equal(scene.background,background); assert.equal(scene.fog,fog);
  assert.equal(sprite.geometry,custom); assert.equal(sprite.center.y,.073);
  assert.equal(sprite.scale.y,5); assert.equal(mesh.scale.y,3);
  assert.equal(actor.position.y,2.4); assert.equal(actor.scale.y,4);
  assert.deepEqual(glow.position.toArray(),glowBefore);
  assert.equal(hidden.visible,true); assert.equal(shadowVisible,true);
});

test('raised compound tree cards reflect their real elevation and recover after a capture', () => {
  const scene=new T.Scene(),root=new T.Group();root.position.set(6000,0,6000);scene.add(root);
  const tree=new T.Sprite(new T.SpriteMaterial());tree.position.set(7,3.2,5);tree.center.y=.5;
  const groundCard=new T.Sprite(new T.SpriteMaterial());groundCard.position.set(4,.2,8);root.add(tree,groundCard);
  const mirror=tree.geometry.clone(),treeGeo=tree.geometry,groundGeo=groundCard.geometry;
  withPuddleReflection({scene,hide:[],sprites:[tree,groundCard],actors:[],glows:[],shadows:{hideAll(){},restoreAll(){}},reflectedQuad:mirror,up:new T.Vector3(0,1,0),elevatedSprites:[tree]},()=>{
    assert.equal(tree.position.y,-3.2);assert.equal(tree.geometry,mirror);
    assert.equal(groundCard.position.y,.2,'historical ground-anchor path unchanged');
    assert.equal(tree.getWorldPosition(new T.Vector3()).x,6007);
  });
  assert.equal(tree.position.y,3.2);assert.equal(tree.geometry,treeGeo);
  assert.equal(groundCard.geometry,groundGeo);assert.equal(groundCard.position.y,.2);
});
