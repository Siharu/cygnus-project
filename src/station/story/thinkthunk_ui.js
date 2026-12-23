// ThinkThunk is a moment of thought in the world, not a report window.
// This renderer owns only presentation; the story controller owns evidence,
// selection, save state, and explicit transmission.
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => '&#'+char.charCodeAt(0)+';');
const list = value => Array.isArray(value) ? value : [];
const find = (items,id) => items.find(item => item.id === id);
const sourceText = source => typeof source === 'string' ? source : '';
const split = items => [items.slice(0,Math.ceil(items.length/2)),items.slice(Math.ceil(items.length/2))];

function phrase(item, index, active, review) {
  const id=esc(item.id), text=esc(item.phrase || item.title || item.text || '');
  const selected=!!active && active.id===item.id;
  // Vary the organic arrangement without affecting evidence order or meaning.
  // The typography is deliberately stable across rerenders and save/reload.
  const tone=['broad','quiet','slanted','small','broad'][index%5];
  const style=`--tt-delay:${(index%5)*-.9}s`;
  const body=`<span class="tt-words">${text}</span><span class="tt-fragment-dot" aria-hidden="true"></span>`;
  const classes=`tt-phrase tt-tone-${tone}${selected?' on':''}`;
  return review
    ? `<li class="tt-fragment"><span class="${classes} tt-static" style="${style}">${body}</span></li>`
    : `<li class="tt-fragment"><button type="button" class="${classes}" data-a="think-thought:${id}" aria-pressed="${selected}" aria-controls="tt-evidence-detail" style="${style}">${body}</button></li>`;
}
function choice(item, index, active) {
  const chosen=!!active && active.id===item.id;
  return `<li class="tt-island"><button type="button" class="tt-choice${chosen?' on':''}" data-a="think-choose:${esc(item.id)}" aria-pressed="${chosen}">
    <span class="tt-choice-index" aria-hidden="true">${String(index+1).padStart(2,'0')}</span>
    <span class="tt-choice-copy"><span class="tt-choice-title">${esc(item.title)}</span><span class="tt-choice-text">${esc(item.text)}</span></span>
    <span class="tt-choice-check" aria-hidden="true">${chosen?'✓':'○'}</span>
  </button></li>`;
}
const btn=(action,label,cls='',disabled=false)=>`<button type="button" data-a="${action}" class="tt-action${cls?' '+cls:''}"${disabled?' disabled':''}>${label}</button>`;

/**
 * Render the contents of #sui.s-thinkthunk.
 * scene: {key,title,intro,thoughts:[{id,phrase,text,source?}],
 *         conclusions:[{id,title,text,report}],mystery}
 * view:  {phase:'reflect'|'conclude'|'review',activeThought,selected,
 *         calm,reviewOnly}
 * The caller handles all data-a actions; no automatic submit or automatic choice.
 */
export function renderThinkThunk(scene, view={}) {
  const thoughts=list(scene?.thoughts), conclusions=list(scene?.conclusions);
  const privateReview=!!view.privateReview||scene?.privateReview===true;
  const review=!!view.reviewOnly || view.phase==='review';
  const concluding=!review && view.phase==='conclude';
  const current=find(thoughts,view.activeThought) || thoughts[0];
  const selected=find(conclusions,view.selected);
  const title=scene?.title || 'Collect my thoughts';
  // The preview is ordinary report reading, not another floating thought.
  // Keep exact outgoing facts, assessment and user-selected disclosures here.
  if(view.phase==='preview'&&view.packetDraft&&view.packet){
    const d=view.packetDraft,p=view.packet;
    const opts=list(d.options).map(o=>`<button type="button" class="tt-choice${view.included?.includes(o.id)?' on':''}" aria-pressed="${!!view.included?.includes(o.id)}" data-a="think-include:${esc(o.id)}"><span>${view.included?.includes(o.id)?'✓ Include':'○ Keep private'}</span><span>${esc(o.label)}</span></button>`).join('');
    return `<main class="tt-stage tt-report" role="dialog" aria-modal="true" aria-labelledby="tt-title" tabindex="-1"><header class="tt-heading"><div><div class="tt-kicker">WNCORE / OUTGOING DRAFT</div><h2 id="tt-title">Review transmission</h2><p>Only the following will be sent.</p></div>${btn('close','Leave for now','tt-dismiss')}</header><section class="tt-packet" aria-label="Outgoing report"><h3>Observed facts</h3><p>${esc(p.observation)}</p><h3>Working assessment · not proof</h3><p>${esc(p.report)}</p><h3>Optional observations</h3>${opts||'<p>No additional observations offered.</p>'}</section><div class="tt-actions tt-report-actions">${btn('think-back','Review assessment','tt-secondary')}${btn('think-submit','Transmit to WNCORE','tt-primary')}</div></main>`;
  }
  const [left,right]=split(concluding?conclusions:thoughts);
  const phaseText=review?'Recorded assessment':concluding?'02 / Assess':'01 / Reflect';
  const phaseClass=review?'tt-review':concluding?'tt-conclude':'tt-reflect';
  // Only the first station assessment needs instructions. The existing draft
  // fields are saved, so choosing a clue/assessment naturally retires each tip.
  const tutorial=!review && scene?.key==='survey'
    ? concluding ? !selected ? 'Choose a possible explanation. Send it as a tentative assessment.' : ''
      : !view.activeThought && !view.selected ? 'Select a floating thought to recall its details.' : ''
    : '';
  const renderItems=(items,offset)=>items.map((item,i)=>concluding
    ? choice(item,i+offset,selected) : phrase(item,i+offset,current,review)).join('');
  let tray;
  if(review) {
    tray=`<div class="tt-reading" id="tt-evidence-detail">
      <span class="tt-label">My assessment · not proof</span>
      <strong>${esc(selected?.title || 'Earlier conclusion')}</strong>
      <p>${esc(selected?.report || selected?.text || 'This assessment was recorded with the evidence available at the time.')}</p>
    </div><div class="tt-actions">${btn('close','Done','tt-primary')}</div>`;
  }else if(concluding) {
    tray=`<div class="tt-reading" role="status" aria-live="polite" aria-atomic="true">
      <span class="tt-label">My assessment · not proof</span>
      <p>${esc(selected?.report || selected?.text || 'There is no certain answer. Which explanation fits what I have actually seen?')}</p>
    </div><div class="tt-actions">${btn('think-back','Review clues','tt-secondary')}${privateReview&&!scene?.all?btn('think-all','Review all','tt-secondary'):''}${btn(view.packetDraft?'think-preview':'think-submit',privateReview?'Save thought':view.packetDraft?'Review report':'Submit to WNCORE','tt-primary',!selected)}</div>`;
  }else {
    tray=`<div class="tt-reading" id="tt-evidence-detail" role="status" aria-live="polite" aria-atomic="true">
      <span class="tt-label">What I remember${current && sourceText(current.source)?' / '+esc(sourceText(current.source)):''}</span>
      <p>${esc(current?.text || scene?.intro || 'I need to consider what I know.')}</p>
    </div><div class="tt-actions">${privateReview&&!scene?.all?btn('think-all','Review all','tt-secondary'):''}${btn('think-next','Consider the possibilities','tt-primary',!conclusions.length)}</div>`;
  }
  return `<div class="tt-atmosphere${view.calm?' tt-calm':''}" aria-hidden="true"><i></i><b></b></div>
    <main class="tt-stage ${phaseClass}${privateReview?' tt-private':''}${view.calm?' tt-calm':''}" role="dialog" aria-modal="true" aria-labelledby="tt-title"${tutorial?' aria-describedby="tt-tutorial"':''} tabindex="-1">
      <header class="tt-heading">
        <div class="tt-heading-copy">
          <div class="tt-kicker"><span class="tt-mark" aria-hidden="true"></span> ThinkThunk <span class="tt-divider">/</span> <span class="tt-phase">${phaseText}</span></div>
          <h2 id="tt-title">${esc(title)}</h2>
          <p class="tt-intro">${esc(concluding?'I need to make sense of this.':scene?.intro || 'What do I know so far?')}</p>
          ${tutorial?`<p class="tt-guidance" id="tt-tutorial"><span aria-hidden="true">◇</span> ${esc(tutorial)}</p>`:''}
        </div>
        ${review?'':btn('close','Leave for now','tt-dismiss')}
      </header>
      <div class="tt-field" aria-label="${concluding?'Possible assessments':'Thought fragments'}">
        <ul class="tt-orbit tt-orbit-left">${renderItems(left,0)}</ul>
        <div class="tt-anchor-space" aria-hidden="true"></div>
        <ul class="tt-orbit tt-orbit-right">${renderItems(right,left.length)}</ul>
      </div>
      <section class="tt-tray" aria-label="${concluding?(privateReview?'Review and save thought':'Review and send assessment'):'Thought detail'}">${tray}</section>
    </main>`;
}
