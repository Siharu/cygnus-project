// Ambient observations use the same neutral private record as spoken contacts.
// Only genuine, currently rendered actions are eligible. The witness is not
// a classification system and never instructs the enemy controller.
import {clearContact} from './enemy_contact.js';
import {opaqueContactId} from './strayed_contacts.js';

const dialogueRole=a=>a?.kind==='infected_talk'||a?.kind==='infected_trick';
const personShape=a=>a?.profile?.friendlyAtRange===true;
const ordinaryCreature=a=>a?.profile?.category==='husk' &&
  !a.profile.presenceOnly&&!a.profile.sightingOnly&&!a.seaViewOnly;
const finitePos=a=>Number.isFinite(a?.x)&&Number.isFinite(a?.z);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pos=a=>({x:a.x,z:a.z});
const visible=a=>a?.mesh?.visible===true&&!a.departed&&!a.burst&&a.state!=='spent'&&finitePos(a);
const retreating=a=>a?.afflictedMind?.mode==='withdraw'||a.retreat>0||!!a.factionRetreat;

export function createContactWitness({onRecord=()=>false,onFinish=()=>{}}={}) {
  // Local edge/sample bookkeeping; the story persists/deduplicates the facts.
  // This cache is reset on actual map/load handover, never advances a story flag.
  let movement=new Map();
  const observed=new Set();
  const reset=()=>{movement.clear();observed.clear();};
  function step(rawDt,ctx={}) {
    const dt=Math.min(.25,Math.max(0,Number.isFinite(rawDt)?rawDt:0));
    const actors=Array.isArray(ctx.actors)?ctx.actors:[];
    if(!ctx.eligible||dt<=0||!finitePos(ctx.P)||typeof ctx.isOnScreen!=='function'||
        !Array.isArray(ctx.world?.boxes)||!Array.isArray(ctx.world?.circles)){
      movement.clear();return 0;
    }
    const canWitness=a=>visible(a)&&ctx.isOnScreen(a)===true&&clearContact(ctx.P,a,ctx.world);
    const rendered=new Set(actors.filter(canWitness));
    const active=ctx.activeActorId;
    const actorKeys=new Set(actors);
    let changed=0;
    const remember=(a,kind,text)=>{
      if(!personShape(a)||!rendered.has(a)||typeof a.id!=='string'||a.id===active)return;
      const id=opaqueContactId(a.id),key=id+':'+kind;
      if(observed.has(key))return;
      observed.add(key);
      if(onRecord({contactId:id,kind,text,location:'city'})===true){
        changed++;
        // This record has no ambient dialogue lane. Never consume a potential
        // conversation with Talk/Trick just because they were seen doing something.
        if(!dialogueRole(a))onFinish(id);
      }
    };
    // Ordinary player swing commitment is a real animation path. Mere facing,
    // a notice flag, proximity, a presumed subtype, or a warning is not a strike.
    for(const a of rendered){
      if(personShape(a)&&a.atkT>0&&a.contactHostile===true&&a.kind!=='infected_talk')
        remember(a,'attack','I saw the person move to strike at me.');

      // Both participants and the committed action must actually be visible.
      // No note merely because AI has targeted another actor. A clash is not
      // an attack on me, and doesn't prove which of the figures is dangerous.
      const swing=a.factionSwing,b=swing?.target;
      if(swing?.left>0&&actorKeys.has(b)&&rendered.has(b)&&clearContact(a,b,ctx.world)){
        if(personShape(a)&&ordinaryCreature(b))
          remember(a,'husk-clash','I saw the person-shaped figure swing at a creature.');
        else if(ordinaryCreature(a)&&personShape(b))
          remember(b,'husk-clash','I saw a creature swing at the person-shaped figure.');
      }
    }
    // A retreat is observed movement, not an actor being culled or a claim
    // about why it left. Both frames must be rendered and continuous; ignore
    // teleports, vanish/reappear, mere idle/patrol, and player's own movement.
    const next=new Map();
    for(const a of rendered){
      if(!personShape(a)||typeof a.id!=='string'||a.id===active||!retreating(a))continue;
      const prev=movement.get(a.id);
      const current=pos(a);
      if(!prev||distance(current,prev.last)>dt*8+.28){
        next.set(a.id,{first:current,last:current,watcher:pos(ctx.P),elapsed:0});
        continue;
      }
      const sample={...prev,last:current,elapsed:prev.elapsed+dt};
      next.set(a.id,sample);
      if(sample.elapsed>=.2&&distance(current,sample.first)>=.75&&
          // Require actual actor displacement away from the location watched,
          // independently of camera/player movement.
          (distance(current,sample.watcher)>distance(sample.first,sample.watcher)+.35||
             a.factionRetreat?.point&&finitePos(a.factionRetreat.point)&&
             distance(current,a.factionRetreat.point)>distance(sample.first,a.factionRetreat.point)+.35)){
        remember(a,'withdrawal','I saw the person move away from the encounter.');
      }
    }
    movement=next;
    return changed;
  }
  return {step,reset};
}
