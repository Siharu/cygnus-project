// Save-safe snapshots: the observation and private conclusions are independent.
// Reopening a postponed assessment resumes precisely what Drifter considered.
import { buildThoughtScene } from './thinkthunk_content.js';
import { readableEvidence } from './core.js';

export function prepareThoughtDraft(S,key,context,report) {
  S.thinkthunk ||= {};
  const old=S.thinkthunk[key];
  if(old?.messageId)return old;
  const scene=buildThoughtScene(key,S,context);
  if(!scene)return null;
  // A postponed thought can be reconsidered when Drifter has found genuinely
  // new evidence. No change: resume exactly where the player left it. New
  // evidence: revisit the fragments before sending, retaining a valid choice.
  if(old?.scene?.key===key && JSON.stringify(old.scene)===JSON.stringify(scene) &&
    old.observation===report.observation && JSON.stringify(old.attach)===JSON.stringify(report.attach) &&
    JSON.stringify(old.context)===JSON.stringify(context) && JSON.stringify(old.options||[])===JSON.stringify(report.options||[]))return old;
  const selected=scene.conclusions.some(c=>c.id===old?.selected)?old.selected:null;
  const activeThought=scene.thoughts.some(t=>t.id===old?.activeThought)?old.activeThought:null;
  return S.thinkthunk[key]={key,scene,context:{...context},title:report.title,observation:report.observation,
    attach:[...report.attach],location:report.location,phase:'reflect',activeThought,selected,at:S.play,
    ...(report.options?{options:report.options.map(o=>({...o})),included:(old?.included||[]).filter(id=>report.options.some(o=>o.id===id)),previewRequired:true}:{})};
}
export function thoughtPacket(draft){
  const chosen=new Set(draft.included||[]), extras=(draft.options||[]).filter(o=>chosen.has(o.id));
  const context={...draft.context};
  if(draft.previewRequired&&draft.key==='cityCall')context.base=extras.some(o=>o.id==='army-base-sighting');
  const c=draft.scene.conclusions.find(c=>c.id===draft.selected);
  const report=draft.previewRequired&&c?.mystery==='m6'&&!chosen.has('deepwood-vista')
    ? 'Assessment (tentative): the observed ground requires comparison with reliable surveying records. Safety has not been established.' : c?.report;
  return {observation:[draft.observation,...extras.map(o=>o.text).filter(Boolean)].join(' '),attach:[...new Set([...draft.attach,...extras.flatMap(o=>o.attach||[])])],context,report};
}
export function setThoughtDraftView(S,draft,view) {
  if(S.thinkthunk?.[draft.key]!==draft || draft.messageId)return false;
  if(!['reflect','conclude',...(draft.previewRequired?['preview']:[])].includes(view.phase))return false;
  if(view.activeThought && !draft.scene.thoughts.some(t=>t.id===view.activeThought))return false;
  if(view.selected && !draft.scene.conclusions.some(c=>c.id===view.selected))return false;
  if(view.phase==='preview'&&!view.selected)return false;
  const included=Array.isArray(view.included)?[...new Set(view.included.filter(id=>draft.options?.some(o=>o.id===id)))]:draft.included;
  Object.assign(draft,{phase:view.phase,activeThought:view.activeThought||null,selected:view.selected||null,...(included?{included}:{})});
  return true;
}
export function submitThoughtDraft(story,draft) {
  const S=story.S;
  if(S.thinkthunk?.[draft.key]!==draft || draft.messageId || draft.phase!==(draft.previewRequired?'preview':'conclude') || S.msgs.some(m=>m.type===draft.key))return null;
  const c=draft.scene.conclusions.find(c=>c.id===draft.selected);
  if(!c)return null;
  const cites=[...new Set(c.cites||[])].filter(id=>S.notes.some(n=>n.id===id && readableEvidence(S,n)));
  const packet=thoughtPacket(draft);
  const assessment={key:draft.key,id:c.id,title:c.title,text:c.text,report:packet.report,cites,mystery:c.mystery||draft.scene.mystery};
  // Assessment citations remain private provenance, separate from the report's
  // direct attachments. Never broaden WNCORE's factual knowledge through a theory.
  const msg=story.draft({type:draft.key,title:draft.title,observation:packet.observation,location:draft.location,
    attach:packet.attach,callContext:packet.context,assessment});
  draft.messageId=msg.id;
  if(cites.length){
    const h=story.hypothesis(assessment.mystery,assessment.report,cites);
    if(h)Object.assign(h,{assessmentKey:draft.key,messageId:msg.id});
  }
  story.transmit(msg.id,true);
  return msg;
}
export function thoughtReview(S,msgId) {
  const msg=S.msgs.find(m=>m.id===msgId&&m.assessment);
  const draft=msg&&S.thinkthunk?.[msg.assessment.key];
  return draft?.messageId===msgId&&draft.scene?.conclusions?.some(c=>c.id===msg.assessment.id)
    ? {scene:draft.scene,selected:msg.assessment.id,phase:'review',reviewOnly:true}:null;
}
