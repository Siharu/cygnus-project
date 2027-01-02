import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkpointReason } from '../src/station/story/checkpoint_safety.js';
import {backroomSaveAllowed} from '../src/station/backrooms_layout.js';
import { resumeRelocationActive } from '../src/station/story/travel.js';
import { createDevSession } from '../src/station/story/dev_session.js';
const source=readFileSync(new URL('../src/station/story/game.js',import.meta.url),'utf8');
// Exercise the actual checkpoint and exit methods together; do not duplicate
// checkpoint policy in the fixture (or stub out the auto write they call).
const methods=source.slice(source.indexOf('    checkpointStatus('),source.indexOf('    newGame() {'));
const setup = new Function('cfg','checkpointReason','resumeRelocationActive','createDevSession','backroomSaveAllowed', `
  const a={started:true,busy:false,fainted:false,rope:false,map:0,room:-1,x:1,z:2,...cfg.a};
  const settings={dev:!!cfg.dev},sandbox=createDevSession();
  if(cfg.sandbox){sandbox.enter({dev:true},true);}
  const A=()=>a, enc={danger:cfg.danger};
  const api={exitDanger:()=>cfg.liveDanger}, persistent=!cfg.noStorage, restoreFailed=cfg.restoreFailed, loading=cfg.loading, introEnd=cfg.intro;
  const begun=cfg.begun!==false, beginning=!!cfg.beginning, resumeRelocation=cfg.resumeRelocation??null;
  let leaving=false,dirty=true,safeT=0;
  const events=[],diagnostics=[];
  const report=(level,code,message,detail)=>diagnostics.push({level,code,message,detail});
  const saves={latest:()=>cfg.checkpoint,write:(slot,state)=>{events.push(['write',slot,state]);return !cfg.failSave;}};
  const storage={removeItem:key=>events.push(['remove',key])};
  const location={href:'https://game.test/?nointro&debug#view',reload:()=>events.push('reload'),replace:v=>events.push(['replace',v])};
  const window={close:()=>events.push('close')};
  const setTimeout=(fn,ms)=>{events.push(['timer',ms]);fn();};
  const game={inDeveloperSandbox:()=>sandbox.active(),pursuit:()=>cfg.pursuit,snapshot:()=>{events.push('snapshot');return sandbox.snapshot({state:true,settings})},${methods}};
  return {game,events,diagnostics,get dirty(){return dirty},get leaving(){return leaving},get safeT(){return safeT}};
`);
const session=cfg=>setup(cfg,checkpointReason,resumeRelocationActive,createDevSession,backroomSaveAllowed);
for (const cfg of [{a:{map:27}},{sandbox:true},{noStorage:true},{restoreFailed:true},{loading:true},{intro:true},{begun:false},{beginning:true},{a:{started:false}},{a:{busy:true}},{a:{fainted:true}},{a:{rope:true}},{danger:true},{pursuit:true},{liveDanger:true}]) test('save & exit blocked '+JSON.stringify(cfg),()=>{
  const {game,events}=session(cfg); assert.equal(game.leaveStatus().canSave,false);assert.equal(game.leaveSession('title',true).ok,false);assert.deepEqual(events,[]);
});
const NORMAL_STATE={state:true,settings:{dev:false},developerSandbox:false};
test('return after save writes only auto, clears pending, and reloads',()=>{
  const h=session({checkpoint:true});
  assert.equal(h.game.leaveStatus().hasCheckpoint,true);assert.equal(h.game.leaveSession('title',true).ok,true);
  assert.deepEqual(h.events,['snapshot',['write','auto',NORMAL_STATE],['remove','drifter.pending'],'reload']);
  assert.equal(h.dirty,false);assert.equal(h.leaving,true);assert.equal(h.safeT,4);
  assert.equal(h.diagnostics[0].code,'checkpoint-written');
  assert.equal(h.game.leaveSession('title',true).ok,false,'repeated click cannot save or reload twice');
});
test('diagnostics alone allow normal save and exit; latched sandbox does not',()=>{
  const h=session({dev:true});
  assert.equal(h.game.leaveStatus().canSave,true);
  assert.equal(h.game.leaveSession('title',true).ok,true);
  assert.deepEqual(h.events,['snapshot',['write','auto',NORMAL_STATE],['remove','drifter.pending'],'reload']);
  const sandbox=session({dev:false,sandbox:true});
  assert.equal(sandbox.game.leaveStatus().canSave,false);
  assert.equal(sandbox.game.leaveSession('title',true).ok,false);
  assert.deepEqual(sandbox.events,[]);
});
test('recovered checkpoint remains unsafe until player genuinely moves away',()=>{
  const anchor={map:0,room:-1,x:1,z:2};
  const h=session({resumeRelocation:anchor});
  assert.match(h.game.leaveStatus().reason,/recovered location/);
  assert.equal(h.game.leaveSession('title',true).ok,false);
  assert.deepEqual(h.events,[]);
  const moved=session({resumeRelocation:anchor,a:{x:1.51}});
  assert.equal(moved.game.leaveStatus().canSave,true);
  assert.equal(moved.game.leaveSession('title',true).ok,true);
});
test('storage failure blocks checkpoint, but permits export from genuinely safe play',()=>{
  const {game}=session({noStorage:true});
  assert.equal(game.checkpointStatus().canSave,false);
  assert.equal(game.checkpointStatus({exporting:true}).canSave,true);
  assert.equal(session({noStorage:true,sandbox:true}).game.checkpointStatus({exporting:true}).canSave,false);
});
test('save failure does not navigate or clear dirty state',()=>{
  const h=session({failSave:true});assert.equal(h.game.leaveSession('title',true).ok,false);
  assert.deepEqual(h.events,['snapshot',['write','auto',NORMAL_STATE]]);
  assert.equal(h.dirty,true);assert.equal(h.safeT,0);assert.equal(h.leaving,false);
  assert.equal(h.diagnostics[0].code,'checkpoint-write-failed');
});
test('quit without save never writes and preserves query/hash in fallback',()=>{
  const {game,events}=session({danger:true});assert.equal(game.leaveSession('quit',false).ok,true);
  assert.deepEqual(events,[['remove','drifter.pending'],'close',['timer',300],['replace','https://game.test/?nointro=&debug=&quit=1#view']]);
});
