// node --test tests/settings.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const contentUrl = url(read('content.js').replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)));
const coreUrl = url(read('core.js').replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(contentUrl)));
const controlsUrl = url(read('controls.js').replace("'./core.js'", JSON.stringify(coreUrl)));
const settingsUiUrl = url(
  read('settings_ui.js')
    .replace("'./core.js'", JSON.stringify(coreUrl))
    .replace("'./controls.js'", JSON.stringify(controlsUrl))
    .replace("'./dev_areas.js'",JSON.stringify(new URL('../src/station/story/dev_areas.js',import.meta.url).href))
    .replace("'./dev_session.js'",JSON.stringify(new URL('../src/station/story/dev_session.js',import.meta.url).href))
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
  const ok = ctrl.rebindKey(base, 'roll', 'KeyZ');
  assert.equal(ok.ok, true);
  assert.equal(ok.bindings.roll, 'KeyZ');
  assert.equal(ok.conflict, null);

  const dup = ctrl.rebindKey(ok.bindings, 'sneak', 'KeyZ');
  assert.equal(dup.ok, false);
  assert.equal(dup.conflict, 'roll');
  assert.match(dup.error, /already used/);

  const esc = ctrl.rebindKey(ok.bindings, 'roll', 'Escape');
  assert.equal(esc.ok, false);

  const list = ctrl.buildKeyList(ok.bindings);
  assert.ok(list.some(([k, label]) => k === 'Z' && /roll/.test(label)));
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

test('malformed imported or persisted settings cannot blank WebGL or poison audio and key labels', () => {
  const broken = core.cloneSettings({
    gfx: 0, text: -5, hud: Infinity, bright: 'broken',
    vol: 'broken', volAmb: -1, volRadio: 2, volSfx: null, volMusic: 0,
    envTier: 'full', qWeather: 100, tod: 'unknown', mute: 'false',
    keys: { up: 123, act: 'Escape', down: 'KeyX' },
  });
  assert.equal(broken.gfx, 1);
  assert.equal(broken.text, .85);
  assert.equal(broken.hud, core.DEFAULT_SETTINGS.hud);
  assert.equal(broken.bright, core.DEFAULT_SETTINGS.bright);
  assert.equal(broken.vol, core.DEFAULT_SETTINGS.vol);
  assert.equal(broken.volAmb, 0);
  assert.equal(broken.volRadio, 1);
  assert.equal(broken.volSfx, core.DEFAULT_SETTINGS.volSfx);
  assert.equal(broken.volMusic, 0);
  assert.equal(broken.envTier, -1);
  assert.equal(broken.qWeather, 1);
  assert.equal(broken.tod, 'cycle');
  assert.equal(broken.mute, false);
  assert.equal(broken.keys.up, 'KeyW');
  assert.equal(broken.keys.act, 'KeyE');
  assert.equal(broken.keys.down, 'KeyX');
  assert.doesNotThrow(() => ctrl.buildKeyList(broken.keys));
});

test('offline save import rejects invalid map, coordinates and restore-time fields before writing a slot', () => {
  const good = core.fresh();
  for (const player of [
    { map: 999, x: 1, z: 2 },
    { map: -1, x: 1, z: 2 },
    { map: '5', x: 1, z: 2 },
    { map: 0, x: null, z: 2 },
    { map: 0, x: 1, z: 'wrong' },
    { map: 0, x: 1, z: 2, room: null },
    'invalid',
  ]) assert.equal(core.parseSaveImport(JSON.stringify({ ...good, player })).ok, false, JSON.stringify(player));
  for (const bad of [
    { taken: null }, { taken: [123] }, { msgs: [{}] }, { msgs: [{id:1}] },
    { notes: [null] }, { saveVersion: 0 },
  ]) assert.equal(core.parseSaveImport(JSON.stringify({ ...good, ...bad })).ok, false, JSON.stringify(bad));
  const old = { ...good, saveVersion: 1, player: { map: 0, x: -6.5, z: 13.5 } };
  delete old.taken;
  assert.equal(core.parseSaveImport(JSON.stringify(old)).ok, true);
  for (let map=0; map<=7; map++) {
    const player = { map, x: 12, z: 34, room: -1 };
    const result = core.parseSaveImport(JSON.stringify({ ...good, player }));
    assert.equal(result.ok, true, 'map ' + map);
    assert.deepEqual(result.state.player, player);
  }
});

test('a rejected offline save or storage quota failure always removes the staging key', () => {
  const memory = new Map();
  let failAuto = false;
  const storage = {
    getItem: key => memory.get(key) || null,
    setItem: (key, value) => {
      if (key === 'drifter.auto' && failAuto) throw new Error('quota');
      memory.set(key, value);
    },
    removeItem: key => memory.delete(key),
  };
  const saves = core.createSaves(storage);
  const original = core.fresh();
  assert.ok(saves.write('auto', original));
  const oldText = memory.get('drifter.auto');
  assert.equal(saves.write('auto', { ...original, player: { map: 999, x: 0, z: 0 } }), false);
  assert.equal(memory.has('drifter.tmp'), false);
  assert.equal(memory.get('drifter.auto'), oldText);
  failAuto = true;
  assert.equal(saves.write('auto', { ...original, play: 30 }), false);
  assert.equal(memory.has('drifter.tmp'), false);
  assert.equal(memory.get('drifter.auto'), oldText);
  failAuto = false;
  assert.equal(saves.write('auto', { ...original, play: 30 }), true);
  assert.equal(saves.read('auto').play, 30);
});


test('existing X key preferences are preserved when migrating the new interaction focus key',()=> {
 const restored=core.cloneSettings({keys:{roll:'KeyX'}});
 assert.equal(restored.keys.roll,'KeyX');
 assert.notEqual(restored.keys.focus,'KeyX');
 assert.equal(core.DEFAULT_KEYS.focus,'KeyX');
 assert.ok(ctrl.KEY_ACTIONS.some(x=>x.id==='focus'));
});

test('isometric world zoom is independent of text/HUD and is clamped and migrated',ctx=>{
 globalThis.document={documentElement:{}};
 ctx.after(()=>{delete globalThis.document;});
 assert.equal(core.cloneSettings().worldZoom,1);
 assert.equal(core.cloneSettings({worldZoom:Infinity}).worldZoom,1);
 assert.equal(core.cloneSettings({worldZoom:.1}).worldZoom,1);
 assert.equal(core.cloneSettings({worldZoom:9}).worldZoom,1.5);
 const old=core.fresh();delete old.settings.worldZoom;
 assert.equal(core.migrate(old).settings.worldZoom,1);
 const settings=core.cloneSettings({worldZoom:1.35,text:1.2,hud:.95});
 const html=sui.renderDisplaySection(settings);
 assert.match(html,/data-set-range="worldZoom" min="100" max="150" step="5" value="135"/);
 assert.ok(html.indexOf('Readability')<html.indexOf('Quality preset'));
 const save=core.fresh();save.settings=settings;
 const restored=core.migrate(JSON.parse(JSON.stringify(save)));
 assert.equal(restored.settings.worldZoom,1.35);
 assert.equal(restored.settings.text,1.2);
 assert.equal(restored.settings.hud,.95);
 sui.applySettingAction(settings,'preset:Low');
 assert.equal(settings.worldZoom,1.35);
 sui.applySettingAction(settings,'reset',{confirmReset:true});
 assert.equal(settings.worldZoom,1);
});

test('combat cue contrast is opt-in, validates and persists, independently of reduced effects',ctx=>{
 globalThis.document={documentElement:{}};ctx.after(()=>{delete globalThis.document;});
 const s=core.cloneSettings();
 assert.equal(s.combatCueContrast,false);
 assert.equal(core.cloneSettings({combatCueContrast:'true'}).combatCueContrast,false);
 assert.equal(core.migrate({...core.fresh(),settings:{}}).settings.combatCueContrast,false);
 assert.match(sui.renderDisplaySection(s),/data-set-act="toggle:combatCueContrast" class="" aria-pressed="false">High-contrast combat cues: off/);
 assert.equal(sui.applySettingAction(s,'toggle:combatCueContrast').changed,true);
 assert.equal(s.combatCueContrast,true);assert.equal(s.calm,false);
 core.applyCalmPreset(s,true);
 assert.equal(s.combatCueContrast,true);
 const restored=core.cloneSettings(JSON.parse(JSON.stringify(s)));
 assert.equal(restored.combatCueContrast,true);
 assert.match(sui.renderDisplaySection(restored),/data-set-act="toggle:combatCueContrast" class="on" aria-pressed="true">High-contrast combat cues: on/);
 sui.applySettingAction(restored,'preset:Low');assert.equal(restored.combatCueContrast,true);
 sui.applySettingAction(restored,'reset',{confirmReset:true});assert.equal(restored.combatCueContrast,false);
});

test('combat stamina display defaults hidden, persists independently and resets',ctx=>{
 globalThis.document={documentElement:{}};ctx.after(()=>{delete globalThis.document;});
 const s=core.cloneSettings();
 assert.equal(s.showCombatStamina,false);
 assert.equal(core.cloneSettings({showCombatStamina:1}).showCombatStamina,false);
 assert.match(sui.renderDisplaySection(s),/data-set-act="toggle:showCombatStamina" class="" aria-pressed="false">Show stamina: off/);
 sui.applySettingAction(s,'toggle:showCombatStamina');
 assert.equal(s.showCombatStamina,true);assert.equal(s.combatCueContrast,false);
 core.applyCalmPreset(s,true);
 assert.equal(s.showCombatStamina,true);
 const restored=core.migrate({...core.fresh(),settings:JSON.parse(JSON.stringify(s))}).settings;
 assert.equal(restored.showCombatStamina,true);
 assert.match(sui.renderDisplaySection(restored),/data-set-act="toggle:showCombatStamina" class="on" aria-pressed="true">Show stamina: on/);
 sui.applySettingAction(restored,'reset',{confirmReset:true});assert.equal(restored.showCombatStamina,false);
});
