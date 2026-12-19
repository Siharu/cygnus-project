import { icon } from './story/icons.js';
import { profile } from './progression.js';

import { paintBadge, animateInk } from './field_art.js';

const inks = ['#c48f76','#adaf88','#8fa6a1','#b6aaa0'];
const labels = ['Hits landed','Field routines','Places visited','Husk notes'];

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
      <div class="skill-count">${labels[i]} <b>${i === 1 ? row.routines : row.value}</b>${row.next ? '' : '<span>Max rank</span>'}</div>
    </div>
  </div>`;
}

function render(main,state) {
  const rows = profile(state);
  main.innerHTML = `<div class="field-record">
    <div class="field-art">
      <div class="field-hero"><canvas width="125" height="98" aria-hidden="true"></canvas></div>
      <div class="field-id">
        <div class="field-name">Drifter <span>314-010</span></div>
        <div class="field-rank">Rank · Field Specialist</div>
        <div class="field-date">Joined May 29, 2033</div>
        <div class="field-history">Affiliated: --------</div>
        <div class="field-study">JABE: EES student</div>
        <div class="field-code" aria-hidden="true"></div>
      </div>
    </div>
    <div class="field-skills">
      ${rows.map(skillRow).join('')}
      <div class="field-bonus">
        <div>Melee stamina recovery <b>+${rows[0].recovery}%</b></div>
        <div>Sprint recovery <b>+${rows[1].recovery}%</b></div>
      </div>
    </div>
  </div>`;
  main.querySelectorAll('.skill-art').forEach(paintBadge);
  animateInk(main.querySelector(".field-hero canvas"), state.settings?.calm);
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
    button.innerHTML = icon('progress') + 'ID';
    button.onclick = () => {
      tabs.querySelector('.on')?.classList.remove('on');
      button.classList.add('on');
      root.querySelector('header b').textContent = 'FIELD ID';
      render(main, game.story.S);
    };
    tabs.append(button);
  }).observe(root, {childList:true});
}
