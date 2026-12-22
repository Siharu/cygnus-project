import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../src/station/story/game.js',import.meta.url),'utf8');
const methods=source.slice(source.indexOf('    leaveStatus() {'),source.indexOf('    newGame() {'));
const setup = new Function('cfg', `
  const a={started:true,busy:false,fainted:false,rope:false,...cfg.a};
  const A=()=>a, S=()=>({settings:{dev:cfg.dev}}), enc={danger:cfg.danger};
  const api={exitDanger:()=>cfg.liveDanger}, persistent=!cfg.noStorage, restoreFailed=cfg.restoreFailed, loading=cfg.loading, introEnd=cfg.intro;
  let leaving=false,dirty=true;
  const events=[];
  const saves={latest:()=>cfg.checkpoint,write:(slot,state)=>{events.push(['write',slot,state]);return !cfg.failSave;}};
  const storage={removeItem:key=>events.push(['remove',key])};
  const location={href:'https://game.test/?nointro&debug#view',reload:()=>events.push('reload'),replace:v=>events.push(['replace',v])};
  const window={close:()=>events.push('close')};
  const setTimeout=(fn,ms)=>{events.push(['timer',ms]);fn();};
  const game={pursuit:()=>cfg.pursuit,snapshot:()=>{events.push('snapshot');return {state:true}},${methods}};
  return {game,events};
`);
for (const cfg of [{dev:true},{noStorage:true},{restoreFailed:true},{loading:true},{intro:true},{a:{busy:true}},{a:{fainted:true}},{a:{rope:true}},{danger:true},{pursuit:true},{liveDanger:true}]) test('save & exit blocked '+JSON.stringify(cfg),()=>{
  const {game,events}=setup(cfg); assert.equal(game.leaveStatus().canSave,false);assert.equal(game.leaveSession('title',true).ok,false);assert.deepEqual(events,[]);
});
test('return after save writes only auto, clears pending, and reloads',()=>{const {game,events}=setup({checkpoint:true});assert.equal(game.leaveSession('title',true).ok,true);assert.deepEqual(events,['snapshot',['write','auto',{state:true}],['remove','drifter.pending'],'reload']);});
test('save failure does not navigate',()=>{const {game,events}=setup({failSave:true});assert.equal(game.leaveSession('title',true).ok,false);assert.deepEqual(events,['snapshot',['write','auto',{state:true}]]);});
test('quit without save never writes and preserves query/hash in fallback',()=>{const {game,events}=setup({danger:true});assert.equal(game.leaveSession('quit',false).ok,true); assert.deepEqual(events,[['remove','drifter.pending'],'close',['timer',300],['replace','https://game.test/?nointro=&debug=&quit=1#view']]);});
