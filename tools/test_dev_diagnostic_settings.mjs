// Run with node --experimental-default-type=module tools/test_dev_diagnostic_settings.mjs
// Settings contract: inspecting is never the same operation as entering a sandbox.
import assert from 'node:assert/strict';
import {cloneSettings} from '../src/station/story/core.js';
import {renderDeveloper,applySettingAction} from '../src/station/story/settings_ui.js';
const settings=cloneSettings();
const tools={started:true,ready:true,sandbox:false,enemyKinds:[{id:'husk',label:'Husk'}],enemyCount:0,spawnAllowed:true};
const checks=[];
const test=(label,fn)=>{fn();checks.push(label);};
const action=a=>applySettingAction(settings,a);
test('Default off with independent layers ready',()=>{
 assert.equal(settings.dev,false);
 for(const key of ['devPlacement','devOverlap','devOversize'])assert.equal(settings[key],false);
 assert.match(renderDeveloper(settings,tools),/Dev mode: off/);
 assert.doesNotMatch(renderDeveloper(settings,tools),/Area jump|Asset diagnostics|Test mode does not save/);
});
test('Pure live toggle never emits any sandbox or area action',()=>{
 const before={...settings};
 const result=action('toggle:dev');
 assert.deepEqual(result,{changed:true,redraw:true});
 assert.deepEqual(settings,{...before,dev:true});
});
test('Readable and color-matched layer legend',()=>{
 for(const key of ['devPlacement','devOverlap','devOversize'])action('toggle:'+key);
 const html=renderDeveloper(settings,tools);
 for(const [key,color] of [['devPlacement','#42d8f0'],['devOverlap','#ff5757'],['devOversize','#ffc04d']]){
  assert.ok(html.includes('toggle:'+key+'" class="on" aria-pressed="true"'));
  assert.ok(html.includes(color));
 }
 assert.match(html,/not proof of mesh collision/);
 assert.match(html,/Separate test sandbox/);
 assert.doesNotMatch(html,/End test sandbox/);
});
test('Independent toggles do not affect other settings',()=>{
 for(const key of ['devPlacement','devOverlap','devOversize']){
  const before={...settings};
  assert.equal(action('toggle:'+key).changed,true);
  assert.deepEqual(settings,{...before,[key]:false});
  assert.ok(renderDeveloper(settings,tools).includes('toggle:'+key+'" class="" aria-pressed="false"'));
  assert.equal(action('toggle:'+key).changed,true);
  assert.deepEqual(settings,before);
 }
});
test('Test actions remain available but do not mutate settings',()=>{
 const before={...settings};
 assert.equal(action('go:0').goArea,'0');
 assert.equal(action('dev-weather:rain').devAction,'dev-weather');
 assert.equal(action('dev-spawn').devAction,'dev-spawn');
 assert.equal(action('dev-kind:husk').devAction,'dev-kind');
 assert.equal(action('dev-number:3').value,3);
 assert.deepEqual(settings,before);
});
test('Title does not expose active game test controls',()=>{
 const html=renderDeveloper(settings,null);
 assert.match(html,/Asset diagnostics/);
 assert.doesNotMatch(html,/Area jump|Enemy spawning|data-set-act="dev-weather/);
});
test('Dev off hides all layers and gates new testing actions',()=>{
 assert.equal(action('toggle:dev').changed,true);
 assert.equal(settings.dev,false);
 assert.doesNotMatch(renderDeveloper(settings,tools),/Asset diagnostics|Area jump/);
 assert.equal(action('toggle:devOverlap').changed,false);
 assert.equal(action('go:0').goArea,undefined);
 assert.equal(action('dev-weather:rain').devAction,undefined);
 assert.equal(action('dev-spawn').devAction,undefined);
});
test('Sandbox exit remains available after disabling diagnostics',()=>{
 assert.match(renderDeveloper(settings,{...tools,sandbox:true}),/data-set-act="dev-end"/);
 assert.equal(action('dev-end').devAction,'dev-end');
});
test('Layer flags reset and sanitize using production settings defaults',()=>{
 const layers=cloneSettings({dev:true,devPlacement:'yes',devOverlap:0,devOversize:null});
 assert.deepEqual([layers.dev,layers.devPlacement,layers.devOverlap,layers.devOversize],[true,false,false,false]);
 Object.assign(settings,{dev:true,devPlacement:false,devOverlap:false,devOversize:false});
 applySettingAction(settings,'reset',{confirmReset:true});
 assert.deepEqual([settings.dev,settings.devPlacement,settings.devOverlap,settings.devOversize],[false,false,false,false]);
});
console.log('Dev diagnostic settings: '+checks.length+'/'+checks.length+' passed');
