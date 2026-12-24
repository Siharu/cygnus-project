import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rangeFill,syncRangeFill,renderAudioSection,renderDisplaySection} from '../src/station/story/settings_ui.js';
import {cloneSettings} from '../src/station/story/core.js';

test('range fill is relative to native input minimum and maximum, not absolute percent',()=>{
  assert.equal(rangeFill(100,100,150),0);
  assert.equal(rangeFill(125,100,150),50);
  assert.equal(rangeFill(150,100,150),100);
  assert.equal(rangeFill(65,0,100),65);
  assert.equal(rangeFill(3,85,130),0);
  assert.equal(rangeFill(200,85,130),100);
  assert.equal(rangeFill(NaN,85,130),0);
  assert.equal(rangeFill(90,100,100),0);
});
test('native range repaint changes only the CSS fill, never the setting or semantics',()=>{
  let painted;
  const input={value:'125',min:'100',max:'150',style:{setProperty:(k,v)=>painted=[k,v]}};
  syncRangeFill(input);
  assert.deepEqual(painted,['--range-fill','50%']);
  assert.equal(input.value,'125');
  input.value='135';
  syncRangeFill(input);
  assert.deepEqual(painted,['--range-fill','70%']);
});
test('both shared settings groups retain unique native range inputs, visible outputs and accessible labels',()=>{
  const t=cloneSettings({vol:.35,worldZoom:1.35});
  const previous=globalThis.document;
  globalThis.document={documentElement:{}};
  let html;
  try {html=renderAudioSection(t)+renderDisplaySection(t);} finally{
    if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
  }
  const all=[...html.matchAll(/<input type="range" id="s-([^"]+)"[^>]*>/g)];
  assert.equal(all.length,9);
  assert.equal(new Set(all.map(m=>m[1])).size,all.length);
  for(const [tag,key] of all){
    assert.match(html,new RegExp(`<label for="s-${key}">`));
    assert.match(html,new RegExp(`<output for="s-${key}">`));
    assert.match(tag,/aria-valuetext="\d+%"/);
    assert.match(tag,/--range-fill:[\d.]+%/);
    assert.doesNotMatch(tag,/role="slider"/);
  }
  assert.match(html,/data-set-range="vol" min="0" max="100" step="5" value="35" aria-valuetext="35%" style="--range-fill:35%"/);
  assert.match(html,/data-set-range="worldZoom" min="100" max="150" step="5" value="135" aria-valuetext="135%" style="--range-fill:70%"/);
});
test('custom chrome includes both browser range paint engines and preserves journal selection',()=>{
  const css=readFileSync(new URL('../src/station/style.css',import.meta.url),'utf8');
  const story=readFileSync(new URL('../src/station/story/story.css',import.meta.url),'utf8');
  assert.match(css,/\[data-set-range\][^{]*\{[^}]*appearance:none/);
  for(const pseudo of ['::-webkit-slider-runnable-track','::-webkit-slider-thumb','::-moz-range-track','::-moz-range-thumb'])assert.ok(css.includes(pseudo));
  assert.match(css,/\[data-set-range\][^{]*\{[^}]*min-height:44px/);
  assert.match(story,/#sui\.s-map \.m-focus\{[^}]*overflow-x:auto;overflow-y:hidden;scrollbar-width:none/);
  assert.match(story,/#sui\.s-map \.m-focus::-webkit-scrollbar\{display:none/);
  assert.match(story,/#sui \.book :is\(\.page,\.list\)[^{}]*\{user-select:text/);
});
test('chart focus does not depend on native scrollbars or lose focus on redraw',()=>{
  const ui=readFileSync(new URL('../src/station/story/ui.js', import.meta.url),'utf8');
  const css=readFileSync(new URL('../src/station/story/story.css', import.meta.url),'utf8');
  assert.match(ui,/const oldChartFocus=screen==='map'/);
  assert.match(ui,/addEventListener\('focusin',[\s\S]*?\.m-focus \.m-jump[\s\S]*?strip\.scrollLeft\+=/);
  assert.match(ui,/addEventListener\('wheel',[\s\S]*?strip\.scrollWidth<=strip\.clientWidth[\s\S]*?strip\.scrollLeft\+=/);
  assert.match(css,/#sui\.s-map header\{z-index:4\}/);
  const game=readFileSync(new URL('../src/station/story/game.js',import.meta.url),'utf8');
  assert.match(game,/\['inspect','bag','thinkthunk','map'\]\.includes\(ui.screen\) && e.code==='Tab'/);
});

test('chart touch targets cover hybrid input and narrow viewports with a fine primary pointer',()=>{
  const css=readFileSync(new URL('../src/station/story/story.css',import.meta.url),'utf8');
  // A real 390px-wide, touch-enabled Chromium context can still advertise
  // a fine primary pointer. Its chart previously inherited height:26px.
  assert.match(css,/@media\(pointer:coarse\),\(any-pointer:coarse\),\(max-width:700px\)\{\s*#sui\.s-map header :is\(button,\.m-jump\),#map-info \.m-info-toggle\{min-height:44px;min-width:44px\}/);
});
