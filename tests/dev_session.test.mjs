import test from 'node:test';
import assert from 'node:assert/strict';
import {createDevSession,DEV_WEATHER} from '../src/station/story/dev_session.js';
import {fresh,createSaves,exportSaveData,parseSaveImport} from '../src/station/story/core.js';
import {renderDeveloper,applySettingAction} from '../src/station/story/settings_ui.js';
test('weather controls are ephemeral and reject ordinary play',()=>{
 const calls=[],wx={name:'clear',set(n,hold){this.name=n;calls.push([n,hold]);return true;}};
 const s=createDevSession(wx),t={dev:false};assert.equal(s.setWeather('rain',t,true),false);
 assert.deepEqual(calls,[]);t.dev=true;
 assert.equal(s.setWeather('rain',t,false),false);
 assert.equal(s.setWeather('rain',t,true),true);assert.equal(s.override,'rain');assert.equal(s.latched,true);
 assert.equal(s.setWeather('auto',t,true),true);assert.deepEqual(calls,[['rain',true],['rain',false]]);
 t.dev=false;assert.equal(s.active(t),true,'taint remains until the title reload');
});
test('fresh sandbox request is local to this runtime and only allowed in dev',()=>{
 const s=createDevSession();assert.equal(s.requestFresh({dev:false}),false);
 assert.equal(s.requestFresh({dev:true}),true);assert.equal(s.consumeFresh({dev:true}),true);assert.equal(s.consumeFresh({dev:true}),false);
});
test('ordinary saves, backups and manual slots cannot be overwritten with a sandbox save',()=>{
 const data=new Map(),store={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)||null,removeItem:k=>data.delete(k)};
 const saves=createSaves(store),normal=fresh();assert.ok(saves.write('auto',normal));assert.ok(saves.write('slot1',normal));
 const before=[...data],debug=fresh();debug.settings.dev=true;debug.flags.testing=true;
 assert.equal(saves.write('auto',debug),false);assert.equal(saves.write('slot1',debug),false);assert.deepEqual([...data],before);
 assert.equal(parseSaveImport(exportSaveData(debug)).ok,false);
});
test('developer panel displays all new area, weather and enemy actions only in started dev mode',()=>{
 const tools={started:true,ready:true,enemyKinds:[{id:'skoth',label:'Skoth'}],enemyKind:'skoth',spawnAllowed:true,weatherOverride:'auto',enemyCount:1,spawnCount:1};
 const regular={dev:false},dev={dev:true};
 assert.doesNotMatch(renderDeveloper(regular,tools),/Deepwood|Underground cave|dev-weather|dev-spawn|Optional encounter test/);
 assert.doesNotMatch(renderDeveloper(dev,{started:false}),/data-set-act="go:/);
 const html=renderDeveloper(dev,tools);
 for(const label of ['Deepwood','Underground cave','Optional encounter test','Military Base','Weather','Black rain','Clear test actors','Skoth'])assert.ok(html.includes(label),label);
 for(const w of DEV_WEATHER)assert.ok(html.includes('dev-weather:'+w.id));
 assert.equal(applySettingAction(regular,'go:8').goArea,undefined);assert.equal(applySettingAction(dev,'go:8').goArea,'8');
 assert.equal(applySettingAction(dev,'go:999').goArea,undefined);
 assert.equal(applySettingAction(regular,'dev-weather:rain').devAction,undefined);
 assert.equal(applySettingAction(dev,'dev-weather:rain').value,'rain');
 assert.equal(applySettingAction(dev,'dev-weather:unknown').devAction,undefined);
 assert.equal(applySettingAction(dev,'dev-number:4').devAction,undefined);
});
