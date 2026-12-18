import { profile } from './progression.js';

function chart(canvas, rows) {
  const ctx = canvas.getContext('2d');
  ctx.scale(2,2);
  ctx.translate(110,104);
  const points = [[0,-74],[74,0],[0,74],[-74,0]];
  function polygon(values, color, fill) {
    ctx.beginPath();
    points.forEach(([x,y], i) => ctx.lineTo(x*values[i],y*values[i]));
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.stroke();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }
  for (let i=1; i<=4; i++) polygon(points.map(()=>i/4), '#406264');
  ctx.setLineDash([2,4]);
  ctx.beginPath();
  ctx.moveTo(-74,0);
  ctx.lineTo(74,0);
  ctx.moveTo(0,-74);
  ctx.lineTo(0,74);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  polygon(rows.map(r=>r.score), '#83e1ce', '#66cfbd44');
  ctx.fillStyle = '#ffcc76';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ['ARMS','SURV','TRAIL','LORE'].forEach((label,i) => {
    const [x,y] = points[i];
    ctx.fillRect(Math.round(x*rows[i].score)-3,Math.round(y*rows[i].score)-3,6,6);
    ctx.fillText(label,x*1.26,y*1.2+4);
  });
}

function render(main, state) {
  const rows = profile(state);
  const bonuses = ['Melee stamina recovery','Sprint recovery'];
  main.innerHTML = `<div class="field-record">
    <div class="field-profile"><canvas width="440" height="416" aria-label="Proficiency by rank. Exact values below."></canvas>
      <div><small>FIELD RECORD</small><strong>Drifter</strong>
      ${bonuses.map((label,i)=>`<div class="field-bonus">${label}<b>+${rows[i].rank*2.5}%</b></div>`).join('')}
      <small>Each ring marks one rank.</small></div>
    </div>
    ${rows.map(r=>`<div class="field-row">
      <div>${r.name}<b>${r.title}</b></div>
      <div class="field-track"><div style="width:${100*r.score}%"></div></div>
      <small>${r.value} ${r.unit}<span>${r.next ? r.next-r.value+' to next rank' : 'Max rank'}</span></small>
    </div>`).join('')}
  </div>`;
  main.scrollTop = 0;
  chart(main.querySelector('canvas'),rows);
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
      root.querySelector('header b').textContent = 'PROFICIENCY';
      render(main, game.story.S);
    };
    tabs.append(button);
  }).observe(root, {childList:true});
}
