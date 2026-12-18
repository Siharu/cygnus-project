import { profile } from './progression.js';

import { paintRidge, paintBadge } from './field_art.js';

const inks = ['#ec9477','#f5be73','#85c9b1','#acafe3'];
const labels = ['Hits landed','Seconds in rain','Places visited','Husk notes'];

function skillRow(row,i) {
  const segments = Array.from({length:4}, (_,step) => {
    const fill = Math.min(1, Math.max(0, row.score*4-step));
    return `<span><i style="width:${fill*100}%"></i></span>`;
  });
  return `<div class="skill-row" style="--ink:${inks[i]}">
    <canvas class="skill-art" width="13" height="12" data-ink="${inks[i]}" aria-hidden="true"></canvas>
    <div>
      <div class="skill-caption">${row.name}<strong>${row.title}</strong></div>
      <div class="rank-track" role="meter" aria-label="${row.name}" aria-valuemin="0" aria-valuemax="4" aria-valuenow="${row.score*4}" aria-valuetext="${row.title}">${segments.join('')}</div>
      <div class="skill-count">${labels[i]} <b>${row.value}</b><span>${row.next ? row.next-row.value+' to next rank' : 'Max rank'}</span></div>
    </div>
  </div>`;
}

function render(main,state) {
  const rows = profile(state);
  main.innerHTML = `<div class="field-record">
    <div class="field-art">
      <canvas width="132" height="184" aria-hidden="true"></canvas>
      <div class="field-hero"></div>
      <div class="field-name">Drifter</div>
    </div>
    <div class="field-skills">
      ${rows.map(skillRow).join('')}
      <div class="field-bonus">
        <div>Melee stamina recovery <b>+${rows[0].rank*2.5}%</b></div>
        <div>Sprint recovery <b>+${rows[1].rank*2.5}%</b></div>
      </div>
    </div>
  </div>`;
  paintRidge(main.querySelector('.field-art canvas'));
  main.querySelectorAll('.skill-art').forEach(paintBadge);
  main.scrollTop=0;
}

// The shared menu replaces its children on every tab switch.
export function installProgressMenu(game) {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./progress_menu.css',import.meta.url).href;
  document.head.append(style);
  const root = document.getElementById('sui');
  new MutationObserver(() => {
    const tabs = root.querySelector('nav.tabs');
    const main = root.querySelector('main.menu');
    if (!main || !tabs || tabs.querySelector('.field-tab')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'field-tab';
    button.textContent = 'Progress';
    button.onclick = () => {
      tabs.querySelector('.on')?.classList.remove('on');
      button.classList.add('on');
      root.querySelector('header b').textContent = 'FIELD RECORD';
      render(main, game.story.S);
    };
    tabs.append(button);
  }).observe(root, {childList:true});
}
