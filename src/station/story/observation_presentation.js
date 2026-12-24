// A record in the logbook is not a physical sheet in the player's hands.
// Explicitly choose the paper only when the inspected subject really is a
// document. Item/keepsake art represents the physical object, not the note.
export function observationPresentation(arg = {}) {
  if(arg.type === 'keepsake' || arg.type === 'supply' || arg.type === 'reward') return 'item';
  return arg.presentation === 'document' ? 'document' : 'scene';
}

// Reuse the same inspect-confirm / close actions as the full inspector.
// This renderer does not read or mutate the story or complete objectives.
export function renderSceneObservation(arg,{btn,esc}) {
  const actions=arg.confirmLabel
    ?btn('inspect-confirm',esc(arg.confirmLabel),'primary')+btn('close','Leave it for now')
    :btn('close','Continue','primary');
  return `<main class="inspect-surface scene-observation" role="dialog" aria-modal="true" aria-labelledby="inspect-title" tabindex="-1"><article class="inspect-detail read-only">
    <div class="observation-copy"><h4 id="inspect-title">${esc(arg.title)}</h4>${arg.text?'<p class="specimen-note">'+esc(arg.text)+'</p>':''}</div>
    </article><div class="acts inspect-actions">${actions}</div></main>`;
}
