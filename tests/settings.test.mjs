// node --test tests/settings.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const contentUrl = url(read('content.js'));
const coreUrl = url(read('core.js').replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(contentUrl)));
const controlsUrl = url(read('controls.js').replace("'./core.js'", JSON.stringify(coreUrl)));
const settingsUiUrl = url(
  read('settings_ui.js')
    .replace("'./core.js'", JSON.stringify(coreUrl))
    .replace("'./controls.js'", JSON.stringify(controlsUrl))
);

const core = await import(coreUrl);
const ctrl = await import(controlsUrl);
const sui = await import(settingsUiUrl);

test('settings: new audio buses, brightness, quality, outline and key bindings migrate cleanly', () => {
  const old = core.fresh();
  old.settings = { text: 1.2, vol: 0.7, keys: { act: 'KeyF' } };
  const migrated = core.migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(migrated.settings.text, 1.2);
  assert.equal(migrated.settings.vol, 0.7);
  assert.equal(migrated.settings.volAmb, 1);
  assert.equal(migrated.settings.volRadio, 1);
  assert.equal(migrated.settings.volSfx, 1);
  assert.equal(migrated.settings.volMusic, .65);
  assert.match(sui.renderAudioSection(migrated.settings), /data-set-range="volMusic"/);
  assert.equal(core.cloneSettings({volMusic:0}).volMusic,0);
  assert.equal(migrated.settings.bright, 1);
  assert.equal(migrated.settings.fxRain, true);
  assert.equal(migrated.settings.fxFlash, true);
  assert.equal(migrated.settings.fxGlitch, true);
  assert.equal(migrated.settings.fxSway, true);
  assert.equal(migrated.settings.qWeather, 1);
  assert.equal(migrated.settings.qShadows, true);
  assert.equal(migrated.settings.qHalos, true);
  assert.equal(migrated.settings.outline, true);
  assert.equal(migrated.settings.pauseBlur, true);
  assert.equal(migrated.settings.keys.act, 'KeyF');
  assert.equal(migrated.settings.keys.up, 'KeyW');
});

test('calm preset sets and restores all four effect switches together', () => {
  const s = core.cloneSettings();
  core.applyCalmPreset(s, true);
  assert.equal(s.calm, true);
  assert.equal(s.fxRain, false);
  assert.equal(s.fxFlash, false);
  assert.equal(s.fxGlitch, false);
  assert.equal(s.fxSway, false);
  core.applyCalmPreset(s, false);
  assert.equal(s.calm, false);
  assert.equal(s.fxRain, true);
  assert.equal(s.fxFlash, true);
  assert.equal(s.fxGlitch, true);
  assert.equal(s.fxSway, true);
});

test('key rebinding detects conflicts, protects Escape, and updates key help table', () => {
  const base = { ...core.DEFAULT_KEYS };
  const ok = ctrl.rebindKey(base, 'roll', 'KeyX');
  assert.equal(ok.ok, true);
  assert.equal(ok.bindings.roll, 'KeyX');
  assert.equal(ok.conflict, null);

  const dup = ctrl.rebindKey(ok.bindings, 'sneak', 'KeyX');
  assert.equal(dup.ok, false);
  assert.equal(dup.conflict, 'roll');
  assert.match(dup.error, /already used/);

  const esc = ctrl.rebindKey(ok.bindings, 'roll', 'Escape');
  assert.equal(esc.ok, false);

  const list = ctrl.buildKeyList(ok.bindings);
  assert.ok(list.some(([k, label]) => k === 'X' && /roll/.test(label)));
  assert.equal(ctrl.codeMatches('ShiftRight', 'ShiftLeft'), true);
});

test('save export and import validate through migrate and reject bad payloads', () => {
  const st = core.createStory();
  st.flag('arrived');
  st.record({ id: 'note1', title: 'Test', text: 'Signal check.' });
  const json = core.exportSaveData(st.S);
  const parsed = core.parseSaveImport(json);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.state.flags.arrived, true);
  assert.ok(parsed.state.notes.some(n => n.id === 'note1'));

  assert.equal(core.parseSaveImport('').ok, false);
  assert.equal(core.parseSaveImport('{not json').ok, false);
  assert.equal(core.parseSaveImport(JSON.stringify({ saveVersion: 99 })).ok, false);
});

test('shared settings_ui actions handle two-step reset, toggles, and rebinding', () => {
  const s = core.cloneSettings();
  const r1 = sui.applySettingAction(s, 'toggle:calm', {});
  assert.equal(r1.changed, true);
  assert.equal(s.calm, true);
  assert.equal(s.fxGlitch, false);

  // Turning one effect back on clears master calm flag
  sui.applySettingAction(s, 'toggle:fxGlitch', {});
  assert.equal(s.fxGlitch, true);
  assert.equal(s.calm, false);

  // Two-step reset
  const rst1 = sui.applySettingAction(s, 'reset', { confirmReset: false });
  assert.equal(rst1.changed, false);
  assert.equal(rst1.confirmReset, true);
  const rst2 = sui.applySettingAction(s, 'reset', { confirmReset: true });
  assert.equal(rst2.changed, true);
  assert.equal(s.fxRain, true);

  // Rebind capture
  const reb = sui.handleRebindKeydown(s, 'roll', 'KeyZ');
  assert.equal(reb.ok, true);
  assert.equal(s.keys.roll, 'KeyZ');
});

test('atmosphere detail migrates to automatic and persists independently of weather density', () => {
  const settings = core.cloneSettings({ qWeather: 0.6 });
  assert.equal(settings.envTier, -1);
  for (const tier of [0, 1, 2]) {
    sui.applySettingAction(settings, 'val:envTier:' + tier, {});
    assert.equal(core.cloneSettings(settings).envTier, tier);
    assert.equal(settings.qWeather, 0.6);
  }
  sui.applySettingAction(settings, 'reset', { confirmReset: true });
  assert.equal(settings.envTier, -1);
});

test('cinematic bars default off, survive a settings round trip and toggle independently',ctx=>{
  globalThis.document={documentElement:{}};
  ctx.after(()=>{delete globalThis.document;});
  const t=core.cloneSettings({mood:false});
  assert.equal(t.cinematicBars,false);
  assert.match(sui.renderDisplaySection(t),/Cinematic black bars: off/);
  sui.applySettingAction(t,'toggle:cinematicBars');
  const restored=core.cloneSettings(JSON.parse(JSON.stringify(t)));
  assert.match(sui.renderDisplaySection(restored),/Cinematic black bars: on/);
  assert.equal(restored.mood,false);
  sui.applySettingAction(restored,'toggle:cinematicBars');
  assert.equal(restored.cinematicBars,false);
});

test('graphics presets round-trip without changing accessibility or time', ctx => {
  globalThis.document={documentElement:{}};
  ctx.after(()=>{delete globalThis.document;});
  const t = core.cloneSettings({tod:'night',fxFlash:false,bright:1.1});
  for(const name of ['Low','Medium','High']) {
    assert.ok(sui.applySettingAction(t,'preset:'+name).changed);
    const saved = core.cloneSettings(t);
    for(const [key,value] of Object.entries(sui.graphicsPresets[name])) assert.equal(saved[key],value);
    assert.equal(saved.tod,'night');
    assert.equal(saved.fxFlash,false);
    assert.equal(saved.bright,1.1);
    assert.match(sui.renderDisplaySection(saved),new RegExp('preset:'+name+'" class="on"'));
  }
  sui.applySettingAction(t,'toggle:qShadows');
  assert.match(sui.renderDisplaySection(t),/Quality preset · Custom/);
});
