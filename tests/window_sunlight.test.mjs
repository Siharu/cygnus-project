import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createApertureLighting,solarDirectionInRoom,rayAperture,directApertureAt,directApertureStrength,aperturePaneMask,apertureOpen} from '../src/env/window_sunlight.js';

const dir={x:0,y:.6,z:-.8};
const win={pos:[0,2,-4],size:[2,2],facing:[0,0,-1],kind:'glass',hasGlass:true,cardStyle:'wood'};
const clear={sun:{dir,up:true,intensity:.9,color:[1,.9,.7]},cloud:{coverage:.1},wx:{name:'clear',rain:0},sky:{horizon:[.8,.85,.93]},quality:{tier:2}};
const floorPoint=(u,v)=>[win.pos[0]+win.size[0]*u,0,win.pos[2]-dir.z*(win.pos[1]+win.size[1]*v)/dir.y];
test('the four glass panes project from actual world direction, bars are dark',()=>{
 const p=floorPoint(.25,.25),q=floorPoint(0,.25),r=floorPoint(.25,0);
 const hit=rayAperture(win,dir,...p);
 assert.ok(Math.abs(hit.u-.25)<1e-8&&Math.abs(hit.v-.25)<1e-8);
 assert.equal(directApertureAt(win,dir,[],...p),1);
 assert.equal(directApertureAt(win,dir,[],...q),0);
 assert.equal(directApertureAt(win,dir,[],...r),0);
 assert.equal(rayAperture(win,{x:0,y:.6,z:.8},...p),null,'Sun on the rear side cannot pass through the wall');
 assert.equal(rayAperture(win,dir,0,0,-5),null,'Outside points do not receive interior sunlight');
});
test('window beam is blocked by real photo-optical footprint and only by foreground ray segments',()=>{
 const p=floorPoint(.25,.25);
 const blocker={x:.5,z:-2,rx:.5,rz:.42,height:2,owner:2};
 assert.equal(directApertureAt(win,dir,[blocker],...p),0);
 assert.equal(directApertureAt(win,dir,[blocker],...p,2),1,'receiver can skip its own proxy');
 assert.equal(directApertureAt(win,dir,[{...blocker,height:.2}],...p),1,'ray passes over low furniture');
 assert.equal(directApertureAt(win,dir,[{...blocker,z:-5}],...p),1,'blocker beyond pane does not cast through wall');
 assert.equal(directApertureAt(win,dir,[{...blocker,active:false}],...p),1,'removed object no longer casts');
});
test('weather, day and curtain states gate direct light independently of diffuse',()=>{
 const high=directApertureStrength(clear,win,dir);
 assert.ok(high>.5);
 assert.equal(directApertureStrength({...clear,sun:{...clear.sun,up:false}},win,dir),0);
 assert.equal(directApertureStrength({...clear,wx:{name:'storm',rain:1}},win,dir),0);
 assert.equal(directApertureStrength({...clear,wx:{name:'black',rain:0}},win,dir),0);
 assert.equal(directApertureStrength({...clear,cloud:{coverage:1}},win,dir),0);
 assert.equal(directApertureStrength(clear,{...win,curtain:1},dir),0);
 assert.ok(Math.abs(directApertureStrength(clear,{...win,curtain:.5},dir)-high*.5)<1e-8);
 assert.ok(directApertureStrength(clear,win,dir,.15)<high*.16);
 assert.equal(aperturePaneMask(0,0,0),1,'single aperture has no artificial mullion');
 assert.equal(apertureOpen({...win,cardStyle:'single'}),.86,'clear single pane is still glass');
});
test('rotated rooms inherit canonical physical sun direction once',()=>{
 const d=solarDirectionInRoom(clear,Math.PI/2);
 assert.ok(Math.abs(d.x-.8)<1e-8&&Math.abs(d.z)<1e-8);
 assert.equal(d.y,.6);
});
test('binding preserves material shader hook and caches variants; local sample follows uniforms and bounded room',()=>{
 const rig=createApertureLighting(T,{windows:[win],bounds:[-4,4,-4,4],origin:[300,0,300]});
 const mat=new T.MeshBasicMaterial();
 let prior=0;mat.onBeforeCompile=()=>prior++;
 mat.customProgramCacheKey=()=> 'authored-interior';
 assert.equal(rig.bind(mat),true);assert.equal(rig.bind(mat),false);
 const shader={vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader,uniforms:{}};
 mat.onBeforeCompile(shader,null);
 assert.equal(prior,1);
 assert.ok(mat.customProgramCacheKey().startsWith('authored-interior|'));
 assert.ok(shader.vertexShader.includes('vWindowReceiver=(modelMatrix'));
 assert.ok(shader.fragmentShader.includes('outgoingLight *= roomWindowLighting'));
 rig.update(clear);
 assert.ok(rig.sample(...floorPoint(.25,.25)).strength>rig.sample(...floorPoint(0,.25)).strength+.4);
 assert.equal(rig.sample(20,0,20).strength,0);
 assert.ok(rig.uniforms.uRoomWindowOptics.value[0].z>.5);
 win.curtain=1;rig.update(clear);assert.equal(rig.sample(...floorPoint(.25,.25)).strength,0);delete win.curtain;
 const sm=new T.SpriteMaterial();
 rig.bind(sm,{floor:true});
 const spriteShader={vertexShader:T.ShaderLib.sprite.vertexShader,fragmentShader:T.ShaderLib.sprite.fragmentShader,uniforms:{}};
 sm.onBeforeCompile(spriteShader,null);assert.ok(spriteShader.vertexShader.includes('cameraPosition-wp'));
});
