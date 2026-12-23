// Chapter One's observed facts. No inference about the crew, cause, or safety
// enters the field record simply because Drifter crosses a map boundary.
import { morning } from './morning.js';

const minute = t => Number.isFinite(t?.hour) && Number.isFinite(t?.day)
  ? t.day * 1440 + t.hour * 60 : null;
export const MUG_WARM_MINUTES = 20;

export function startHandoverClock(story, clock) {
  const at = minute(clock);
  if (at === null || story.S.flags.handoverMinute !== undefined) return;
  story.flag('handoverMinute', at);
  story.flag('mugsWarm', true);
}

export function updateHandoverClock(story, clock) {
  const at = minute(clock), f = story.S.flags;
  // A legacy save has no observed heat state; never backfill warmth. Once
  // cooled, rewinding a debug clock or returning to the cottage cannot reheat.
  if (!f.mugsWarm) return false;
  if (at === null || !Number.isFinite(f.handoverMinute) || at < f.handoverMinute || at - f.handoverMinute >= MUG_WARM_MINUTES) {
    story.flag('mugsWarm', false);
    return true;
  }
  return false;
}

export function cottageObservation(f) {
  return f.mugsWarm === true
    ? 'Two mugs. Still warm when I touch them. A ring from one crosses the shift sheet. My scheduled arrival is circled twice. They were expecting me.'
    : 'Two mugs left on the table. A ring from one crosses the shift sheet. My scheduled arrival is circled twice. They were expecting me.';
}

export function stationHandoverPacket(S, optional = null) {
  const f = S.flags, has = id => S.notes.some(n => n.id === id);
  const mandatory = ['cottage','op-control','op-equipment','op-briefing'].filter(has);
  const pieces = ['Expected handover absent. No operators in the cottage or any tower floor when checked.'];
  if (has('cottage')) pieces.push('Two mugs left; arrival time circled twice.' + (f.cottageMugsWarm === true ? ' Warm to the touch at inspection.' : ''));
  if (has('op-control')) pieces.push('Unfinished transmission names 010 inbound.');
  if (has('op-equipment')) pieces.push('Four accounts signed in together; Erina’s remains active.');
  if (has('op-briefing')) pieces.push('Old military survey worn at the ridge fold.');
  const options = (f.shiftFinds || []).filter(key => !!morning[key] && has('morning-shift'));
  // The combined keepsake note may grow later; do not attach that whole record
  // when the player chose to disclose only one finding. Freeze the selected text.
  const selected = options.includes(optional) ? optional : null;
  if (selected) pieces.push(morning[selected].report);
  pieces.push('I cannot establish where the crew went.');
  return { observation: pieces.join(' '), attach: mandatory, optional: selected, options };
}

export function recordRouteCaution(story) {
  const f = story.S.flags;
  // A danger event, not the assessment radio choice, earns the localized
  // caution. The original commission is open regardless of this annotation.
  if (!(f.chase && f.escaped)) return null;
  return story.record({id:'survey-city-route-caution',cat:'Field notes',title:'Resettlement · city approach',
    text:'Pursuit on the investigated city avenue. I escaped by the cliff route. Do not recommend this street for survivor access until further assessed. The island-wide survey remains open.',
    source:'My own observation',status:'observed',location:'city',threads:['m2']});
}
