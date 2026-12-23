// A deliberately small runtime slice of the author-reviewed bank. IDs here
// are stable developer references, never shown in the world or the Logbook.
// The complete bank and its conditional gates remain review material.
export const CONTACT_LINES=Object.freeze({
  operatorOpening:'Who are you? Where did you come from?',
  operatorQuestion:"Are you one of the operators? I'm 010.",
  operatorClaim:'Yes. I was checking the city.',
  operatorFollowup:'Which operator are you?',
  doorwayInvite:'Come inside.',
  publicInvite:'Come over here.',
  operatorEvasion:'We can talk out here.',
  otherQuestion:'Who are you?',
  otherReply:'I was looking for somewhere to stop.',
  routeQuestion:'Can you help me find my way?',
  routeOffer:'I can point it out if you want.',
  routeInvite:"You'd see it better from here.",
  shelterQuestion:'Know anywhere I can get out of this rain?',
  shelterOffer:"There's room here if you need a minute.",
  shelterInvite:'Over here. You can see the doorway.',
  distanceReply:"That's fair. You don't know me.",
  distanceChoice:"I'll stay here.",
  talkContinue:'What were you going to say?',
  talkContinueReply:"I thought of a question, but it's gone.",
  talkOpening:'Oh. Hello there.',
  talkHello:'Hello.',
  talkQuestion:'Are you all right?',
  talkReply:"I'm sorry, I've forgotten how to start.",
  talkQuestionReply:"Oh, I'm supposed to answer that, aren't I?",
  talkFarewell:'I should go.',
  talkLeave:"I'm sorry to have bothered you.",
  leave:"I'll leave you to it."
});

// Context-safe subset, exact bank lines: no names, supplies, paths or
// allegiance claimed merely because the actor is in the world. The authored
// corner-shop impersonation itself always retains John's exact exchange.
const TRICK_OPENINGS=Object.freeze([
  'Hey. You there.',                                  // trick.first_contact.01
  'Hello? Can you hear me?',                          // trick.first_contact.03
  "Didn't think I'd see anyone out here.",            // trick.first_contact.05
  'Stay where you are. We can talk from there.'       // trick.first_contact.10
]);
const TALK_OPENINGS=Object.freeze([
  'Oh. Hello there.',                                 // talk_first_greeting_02
  'Good to see somebody out.',                        // talk_first_greeting_05
  "I hope I'm not in your way."                       // talk_first_greeting_06
]);
export const visibleRain=env=>Math.max(0,Math.min(1,env?.wx?.rain??env?.rain??0));
function variation(id,lines){let n=0;for(const c of id||'')n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;return lines[n%lines.length];}
export function contactOpening(a,env){
  if(a.actorId==='city_infected_trick_shop_contact')return CONTACT_LINES.operatorOpening;
  if(a.kind==='infected_talk')return a.actorId==='city_infected_talk_market'?CONTACT_LINES.talkOpening:variation(a.actorId,TALK_OPENINGS);
  if(visibleRain(env)>.25)return "That rain's not letting up."; // trick.weather.02
  return variation(a.actorId,TRICK_OPENINGS);
}
export function talkGreetingReply(env){
  // Only called after an actual visible human greeting, conversation open.
  return visibleRain(env)>.25?"Those drops get through everything, don't they?":CONTACT_LINES.talkReply;
}
