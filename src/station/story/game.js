import {BACKROOM_MAP,backroomSaveAllowed} from '../backrooms_layout.js';
import {SHIP_NAMES} from '../drift/decks.js';
import {createScatteredPages,ensureArchiveRun,qualified,recordWitnessedEnding} from './scattered_pages.js';
import {SECRET_SPECIMEN,SECRET_SPECIMEN_POS} from '../secret_reward.js';
import {CROWN_SHARD_ID,CROWN_SHARD_DEF,claimCrownShard,equipMeleeWeapon,activeMeleeWeapon} from '../secret_weapon.js';
import {SECRET_MAP,SECRET_VISITED,SECRET_DEFEATED} from '../secret_access.js';
import {recordContact,finishContact,contactResolved,contactScene,saveContactThought,safeContactReview} from './contact_review.js';
import {initialMealPending,feedInitialMeal,mealReminder} from './companion_meals.js';
import {animalCallProximity} from './animal_lines.js';
import {DW_X,DW_Z,DW_LANDMARKS,nextDeepwoodThought} from '../deepwood_layout.js';
import { cityCacheRemaining, claimCityCache } from './city_search.js';
import {cityFieldInspection,canClaimInspectedCache} from './city_field_inspections.js';
import { CAMP_KINDLING, takeCampWood } from './forestry_camp.js';
import {fieldSkill,scoutReport,warnSound,escapeFocus} from '../companion_field.js';
import { streetCue, afterCorner, maintenanceLead } from './pace.js';
import { travelBlock, checkpointPlayerPosition, resumeRelocationActive } from './travel.js';
import { isBaseInterior } from '../base_interiors_layout.js';
import { isVillageInterior } from '../village_interiors.js';
import { REACTION_DURATION } from '../story_beat.js';
import { handover } from './handover.js';
// ===== ACT ONE — wires the story to the playable world. main.js passes in a small API.
import { createStory, createSaves, selectCheckpoint, fresh, BAG_SLOTS, STACK, DEFAULT_SETTINGS, cloneSettings, BIMO_EXP_AREAS, hqHandoverState, examineRecordId, isDay as isDayHour } from './core.js';
import { completeTrip } from '../companion_trust.js';
import { queueFieldPhoto, MAP_PHOTO_KEY } from './field_photo.js';
import { codeMatches } from './controls.js';
import { kindOf, effects, serving, supplyAction, worldSupply, canStow, itemPrompt, remainingCrateLoot, collectCrateLoot } from './items.js';
import { inspectMorning } from './morning.js';
import { remainingStock, claimStock, createFishing, fishRemaining, catchFish, prepareFish, COOKED_FISH, forageType, forageWait, claimForage, prepareMushrooms, COOKED_MUSHROOMS } from './resources.js';
import { ROOM_POINTS, PLACES, MYSTERIES, SUBJECTS } from './content.js';
import { guide, unlocks, openQuestions, assignmentEntries, selectAssignment } from './guide.js';
import { createUI } from './ui.js';
import { createMap } from './map3d.js';
import {recordExploration, explorationBounds} from './chart_exploration.js';
import {checkpointReason} from './checkpoint_safety.js';
import {createDevSession} from './dev_session.js';
import {devAreaById} from './dev_areas.js';
import { createEncounter, figureVisible } from './encounter.js';
import { createObsedia, obsediaSheltered } from './obsedia.js';
import { PENS, shutIn } from './guide.js';
import { createRadio, AUTO_CALLS, netSignal } from './radio.js';

import {cliffRopeState,useCliffAnchor,useShedRope} from './cliff_rope.js';
import { observeSkyline, observeArmyBase, recordPursuit, erinaReaction, traceAction, traceSignal, chapterDoor, chapterTerminal, clues, towerClues, homeAction, careMenu, advanceReturnGrace, cityMissionReady } from './chapter.js';
import { startHandoverClock, updateHandoverClock, cottageObservation } from './field_observations.js';

export function createGame(api) {
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('./story.css', import.meta.url).href; document.head.appendChild(link); const link2 = document.createElement('link'); link2.rel = 'stylesheet'; link2.href = new URL('./hud.css', import.meta.url).href; document.head.appendChild(link2);
  for (const f of ['./radio.css', './forum.css', './intro.css', './items.css','./thinkthunk.css','./scattered_pages.css']) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(f, import.meta.url).href; document.head.appendChild(l); }
  let storage, persistent = true; try { storage = window.localStorage; storage.getItem('x'); } catch { persistent = false; const m = new Map(); storage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; }
  const saves = createSaves(storage,'drifter.',()=>backroomSaveAllowed(api.state().map)), scattered=createScatteredPages(storage);
  // device preferences (volume, sizes, quality...) are kept apart from the story save, so a new game or an old slot never resets them
  const PREFS = 'drifter.settings';
  const readPrefs = () => { try { const p = JSON.parse(storage.getItem(PREFS)); return p && typeof p === 'object' ? p : null; } catch { return null; } };
  let ui = null, radio = null, dirty = false, begun = false, beginning = false, loading = false, restoreFailed = false, leaving = false;
  let resumeRelocation = null;
  const calls = []; let callAt = 0; // important transmissions waiting to be put on screen (this session only; never saved)
  const story = createStory(fresh(), (name, data) => {
    if (!ui || loading) return;
    if (name === 'objective') { ui.completed(data.id === 'OP-07' && !story.S.companion ? 'Ready to explore' : data.title); dirty = true; }
    if (name === 'note') { if (unlocks(S()).log) ui.notify('Logbook updated'); if (data.cat !== 'Transmissions') dirty = true; }
    if (name === 'message') {
      const local = data.startsWith('erina'), live = radio?.receiving(data);
      if (!live) ui.notify(local ? 'Local signal · 44367' : 'WNCORE · incoming transmission');
      dirty = true;
      // Keep the queue as a fallback if the link closes before the next frame.
      if ((local || AUTO_CALLS.includes(data) || data.startsWith('hq_missing')) && !calls.includes(data)) {
        calls.push(data);
        callAt = performance.now() + 1800;
        if (!live) radio.ping(local);
      }
    }
    if (name === 'outbox') { dirty = true; radio.refresh(); }
    if (name === 'companion' || name === 'bag') dirty = true;
    if (name === 'outbox' && ui.screen && ['terminal', 'log'].includes(ui.screen)) ui.draw();
  });
  const S = () => story.S;
  // something the Drifter can note with a key press is in view (spec 3.1); `pending` is open for a short while, then the chance passes
  let pending = null, animalT = 0; const seenAt = {};
  let figureChoiceDeferred=0;
  const locOf = a => a.map===BACKROOM_MAP?null:a.map===26?'Lantern Reef':a.map===16?'East Siding':a.map===17?'Uncharted island':SHIP_NAMES[a.map]?SHIP_NAMES[a.map]:a.map===10?'Overgrown Village':a.map===12?'Low Water':a.map===13?'Listening Field':a.map===8 ? 'Deepwood' : a.map===7 ? 'Abandoned military base' : a.map === 2 ? 'city' : a.room >= 0 ? 'station' : a.map === 1 ? 'silvan' : a.map === 4 ? 'meadow' : a.map === 3 ? 'overlook' : null;
  const dayNow = () => isDayHour(api.tod?.save ? api.tod.save().hour : S().time?.hour);
  const obsedia = createObsedia();
  const fishing = createFishing();
  const resourceDay = () => api.tod?.save?.().day ?? S().time?.day ?? 0;
  const gathered = (id,def) => { if(!story.addItem(id,def))return false; ui.pickup(id,def,1);dirty=true;return true; };
  // the dark that closes over the eyes in black rain
  function blackRain(dt, a) {
    const black = api.weather?.black ?? 0, wasExposed=obsedia.exposed;
    const sheltered=obsediaSheltered(a.room,api.env?.exposure?.roofed);
    const change = obsedia.update(a.open ? 0 : dt, black, sheltered);
    if (obsedia.exposed&&!wasExposed) { api.ambientBeat?.('blackRain'); api.toast('The rain is coming down black. It drags at me. Get under a roof.'); story.record({ id: 'obsedia', cat: 'Field notes', title: 'Black rain', text: 'Oily black rain. I could not see properly while it fell on me, and I was slow. Some call it moon rain.', source: 'My own observation', status: 'field-verified' }); }
    else if(change==='calm'&&sheltered)api.toast('Black rain. I’ll stay under cover.');
    if (change === 'surge') api.toast('The black rain has stopped. Whatever was standing still will not be now.');
  }
  const bounds = {};
  const map = createMap({ images: api.images, bounds, weather: api.weather, tod: api.tod, env: api.env, stationChart:api.stationChart, worldForChart:api.worldForChart });
  const A = () => api.state();
  const report=(level,code,message,detail)=>{try{api.reportDiagnostic?.(level,code,message,detail);}catch{/* read-only diagnostics can never block play */}};
  const devSession=createDevSession(api.weather);
  let devKind=null,devCount=1;
  const atBase = () => A().map === 0;
  let contactShelter=false;
  let sneak = false, scouting = null, scentT = 0, scentAlertT = 0, safeT = 0, introEnd = null, revealAt = 0;
  let knownTools = null, knownQs = null; // what has already been announced (null until the run is loaded)
  const beat = (k, text) => { if (!S().flags['beat_' + k]) { S().flags['beat_' + k] = true; api.toast(text); } };

  const game = {
    story, saves, map,
    archiveView(title=false) {
      if(game.inDeveloperSandbox()||A().map===BACKROOM_MAP)return {unlocked:false,runs:[]};
      if(title){
        // Recover actual completed pre-feature slots, without overwriting saves.
        const slots=saves.list().map(x=>x.state).filter(s=>qualified(s));
        const modern=slots.filter(s=>s.archiveRunId);
        for(const s of modern)scattered.capture(s);
        const old=slots.find(s=>!s.archiveRunId);if(old)scattered.capture(old);
        return scattered.view(null);
      }
      return scattered.view(S());
    },
    recordEnding(ending) {
      if(!begun||loading||restoreFailed||game.inDeveloperSandbox()||A().map===BACKROOM_MAP)return false;
      if(!recordWitnessedEnding(S(),ending))return false;
      scattered.capture(S());dirty=true;return true;
    },
    inDeveloperSandbox:()=>devSession.active(),
    debugLifecycle:()=>({begun,beginning,loading,restoreFailed,leaving,intro:!!introEnd,sandbox:devSession.active()}),
    startDeveloperFresh:()=>devSession.requestFresh(S().settings),
    developerStatus(){
      const a=A(), status=api.developerEnemyStatus?.()||{};
      const ready=begun&&a.started&&!a.busy&&!a.rope&&!introEnd&&!loading&&!restoreFailed&&!leaving;
      const kinds=status.kinds||[];
      if(!kinds.some(k=>k.id===devKind))devKind=kinds[0]?.id||null;
      return {started:!!a.started,ready,sandbox:game.inDeveloperSandbox(),weatherNow:api.weather?.label||api.weather?.name,
       weatherOverride:devSession.override,enemyKinds:kinds,enemyKind:devKind,spawnCount:devCount,
       enemyCount:status.count||0,enemyCap:status.cap||6,spawnAllowed:ready&&status.allowed===true,spawnReason:status.reason||''};
    },
    async developerTravel(id){
      const a=A();
      if(!S().settings.dev||!game.developerStatus().ready||!devAreaById(id))return {ok:false,reason:'Developer navigation unavailable.'};
      devSession.enter(S().settings,true);
      return await api.developerTravel(id);
    },
    developerAction(action,value){
      const a=A(), status=game.developerStatus();
      if(action==='dev-end'&&game.inDeveloperSandbox())return game.leaveSession('title',false);
      if(!S().settings.dev||!status.ready)return {ok:false,reason:'Enable developer tools in a running game first.'};
      if(action==='dev-weather')return devSession.setWeather(value,S().settings,true)?{ok:true}:{ok:false,reason:'Unknown weather.'};
      if(action==='dev-kind'&&status.enemyKinds.some(k=>k.id===value)){devKind=value;return {ok:true};}
      if(action==='dev-number'&&[1,2,3].includes(value)){devCount=value;return {ok:true};}
      if(action==='dev-spawn'&&status.spawnAllowed&&devKind){const r=api.developerSpawn?.(devKind,devCount)||{ok:false,reason:'Enemy test unavailable.'};if(r.ok)devSession.enter(S().settings,true);return r;}
      if(action==='dev-clear'){const count=api.developerClear?.()||0;return {ok:true,count};}
      return {ok:false,reason:status.spawnReason||'Developer action unavailable.'};
    },
    unlocked: () => unlocks(S()),
    obsedia,
    questions: () => openQuestions(S()),
    canOpen: () => begun && A().started && !A().busy,
    isDay: dayNow,
    objectiveWhere(a=A()) {
      const figureMoving = enc.active && enc.f.state === 'leave' ? {x:enc.f.x,z:enc.f.z} : null;
      const figureVisibleNow=figureMoving&&figureVisible(api.P,enc.f,api.boxes,32);
      const origin=a.map===2?api.cityOrigin?.():null;
      const figureSearchPoint=origin?{x:origin.x,z:origin.z+5}:null;
      return { figureMoving,figureWaiting:enc.active&&enc.f.state==='wait',figureVisible:!!figureVisibleNow,figureSearchPoint,map: a.map, room: a.room, building: a.building, x:a.x,z:a.z, rope:!!a.rope, waiting: !!scouting?.intro };
    },
    objective(a=A()) {return a.map===BACKROOM_MAP?null:guide(S(),game.objectiveWhere(a));},
    assignments(){return A().map===BACKROOM_MAP?[]:assignmentEntries(S(),game.objectiveWhere());},
    trackAssignment(id){if(A().map===BACKROOM_MAP||!selectAssignment(S(),id,game.objectiveWhere()))return false;game.mark();return true;},
    where() { const a = A(); return { location: locOf(a), map: a.map, x: a.x, z: a.z }; },   // for the Husk report: where the Drifter stands now
    sighted(id) { // the world says a creature, animal or person is in view. First time: the note key can write it. Seen again after a while: it writes itself.
      const sub = SUBJECTS[id]; if (game.inDeveloperSandbox() || !sub || !begun || loading || restoreFailed || resumeRelocationActive(resumeRelocation,A()) || !A().started || !unlocks(S()).log) return;
      const now = S().play, gap = now - (seenAt[id] ?? -1e9); seenAt[id] = now;
      if (S().notes.some(n => n.id === id)) { if (gap > 30) story.encore(id); return; }
      pending = { id, until: now + 20 };
    },
    noteKey() { // the note key, or the touch button
      const a = A();if(a.map===SECRET_MAP||a.map===BACKROOM_MAP)return false;
      if (!pending || S().play > pending.until || ui.screen || radio.isOpen || a.busy || a.open) return false;
      const id = pending.id; pending = null;
      api.photographRecord(id, SUBJECTS[id].title);
      const n = story.noteSubject(id, { location: locOf(a) });
      if (n && id.startsWith('animal-')) ui.notify('Noted: ' + (n.title || 'an animal') + '.'); // ambient wildlife: write it down, no send prompt (still sendable from the book page)
      else if (n) ui.open('decide', { id: n.id });
      return !!n;
    },
    transmission(id) {
      if(!game.canOpen()||A().map===BACKROOM_MAP)return false;
      if(id==='erina'&&A().map!==0&&!S().msgs.find(m=>m.id===id)?.answered){
        ui.notify('Out of range of the station network. I need to return.');return false;
      }
      ui.close();api.closeOld();return radio.open(id);
    },
    connected: () => A().map === 0 && A().room === 0,
    signal: () => netSignal({ map: A().map, room: A().room, rain: api.weather?.rain ?? 0 }),
    snapshot() { const a = A(); const st = S(); if(!backroomSaveAllowed(a.map))return {...st,player:checkpointPlayerPosition(a)}; if(!game.inDeveloperSandbox()&&!restoreFailed){ensureArchiveRun(st);scattered.capture(st);} if(Number.isFinite(a.stamina))st.vit.stamina=Math.max(0,Math.min(1,a.stamina)); if (api.weather?.save) st.weather = api.weather.save(); if (api.tod?.save) st.time = api.tod.save(); if (!enc.danger && !a.busy && !a.rope && !(a.map===SECRET_MAP&&api.exitDanger?.())) st.player = checkpointPlayerPosition(a); return devSession.snapshot(st); },
    logOpened() { story.flag('logbookOpened'); if (S().flags.chapterOne?S().flags.bimoScoutDemo:'OP-04' in S().done) story.flag('logbookReviewed'); },
    // No notification, no automatically opened UI, no WNCORE draft. Record
    // only when the live encounter controller attests the actual observation.
    recordContact(observation) {
      if(game.inDeveloperSandbox()||!A().started||loading||!unlocks(S()).log)return false;
      const changed=recordContact(S(),observation);
      if(changed)dirty=true;
      return changed;
    },
    finishContact(id) {
      if(game.inDeveloperSandbox())return false;
      const changed=finishContact(S(),id);
      if(changed)dirty=true;
      return changed;
    },
    contactResolved:id=>contactResolved(S(),id),
    setContactReviewSafety(safe) { contactShelter=safe===true; },
    canReviewContact() {
      const worldSafe=api.contactReviewSafe?api.contactReviewSafe()===true:contactShelter;
      return ['log','thinkthunk'].includes(ui?.screen)&&safeContactReview({
        worldSafe,state:A(),danger:enc.danger||api.exitDanger?.(),pursuit:game.pursuit(),radio:radio?.isOpen,intro:introEnd||loading
      });
    },
    openContactReview(id,all=false,returnLog) {
      if(ui?.screen!=='log'||!game.canReviewContact())return false;
      const scene=contactScene(S(),id,{all});
      if(!scene)return false;
      const onConfirm=view=>{
        if(!game.canReviewContact()||!saveContactThought(S(),id,view.selected,scene.factCount,{compact:view.scene?.mode==='compact'}))return false;
        dirty=true;return true;
      };
      ui.open('thinkthunk',{scene,phase:'reflect',activeThought:null,selected:null,privateReview:true,returnLog,
        onChange:()=>game.canReviewContact(),onConfirm,
        onReviewAll:()=>{
          if(!game.canReviewContact())return null;
          return contactScene(S(),id,{all:true});
        }});
      return ui.screen==='thinkthunk';
    },

    openMap(keep) { for (const m of [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 26]) { const b = api.bounds(m) || explorationBounds(S(),m); if (b) bounds[m] = b; else delete bounds[m]; } const a = A(); if(a.map!==BACKROOM_MAP&&begun&&!introEnd&&!game.inDeveloperSandbox()&&!loading&&!restoreFailed&&!resumeRelocationActive(resumeRelocation,a)&&recordExploration(S(),a,api.bounds(a.map)))dirty=true; map.rebuild(story, a.room >= 0 ? (api.exteriorPos?.() || { map: 0, x: PLACES.station.x, z: PLACES.station.z, indoors: true }) : a); const objective = a.map===SECRET_MAP||a.map===BACKROOM_MAP?null:game.objective(a); map.setTrackedTarget?.(objective?.target, objective?.title); if (!keep) map.centre(); },
    setCrouch(value) { sneak=!!value; },
    cancelCrouchDodge() { api.cancelCrouchDodge?.(); },
    dodgeTap() { return api.dodgeTap?.() || false; },
    mark() { if(A().map===BACKROOM_MAP)return;dirty = true; if(!game.inDeveloperSandbox()&&!loading&&!restoreFailed&&qualified(S()))scattered.capture(S()); },
    finishOptionalEncounter(position) {
      // Only the committed final boss hit calls this. Save once while the
      // victory animation plays so closing the tab cannot revive the boss.
      const a=A(),s=S();
      if(a.map!==SECRET_MAP||s.flags[SECRET_DEFEATED])return false;
      story.flag(SECRET_DEFEATED);if(Number.isFinite(position?.x)&&Number.isFinite(position?.z))story.flag(SECRET_SPECIMEN_POS,{x:position.x,z:position.z});dirty=true;
      story.record({id:'optional-field-encounter',cat:'Field notes',title:'What moved above me',text:'It tracked my movements. Its shape and its attacks changed as I resisted. I cannot identify what it was.',source:'My own observation',status:'observed',disposition:'private'});
      if(backroomSaveAllowed(A().map)&&begun&&persistent&&!loading&&!restoreFailed&&!game.inDeveloperSandbox()&&saves.write('auto',game.snapshot())){dirty=false;safeT=4;ui.autosaved();}
      return true;
    },
    inspectOptionalSpecimen(q) {
      const a=A(),s=S();
      if(a.map!==SECRET_MAP||a.busy||!s.flags[SECRET_DEFEATED]||s.flags[SECRET_SPECIMEN]||Math.hypot(a.x-q.x,a.z-q.z)>=3)return false;
      return game.showObservation(CROWN_SHARD_DEF.n,'A hard, curved shard fell from the creature. Its edge bends around an irregular dark core. I can carry it as a weapon, though it will not pry anything open.',{
        type:'reward',id:CROWN_SHARD_ID,def:CROWN_SHARD_DEF,confirmLabel:'Take weapon',
        canTake:()=>canStow(S().bag,CROWN_SHARD_ID,CROWN_SHARD_DEF,BAG_SLOTS,STACK)||S().bag.some(i=>i.id===CROWN_SHARD_ID),
        onConfirm(){
          const b=A(),live=S();
          if(b.map!==SECRET_MAP||b.busy||b.fainted||live.flags[SECRET_SPECIMEN]||Math.hypot(b.x-q.x,b.z-q.z)>=3)return false;
          if(!claimCrownShard(story)){api.toast('My bag is full. The shard can wait here.');return false;}
          story.record({id:'optional-field-weapon',cat:'Field notes',title:'Crown shard',text:'It dropped after the creature stopped moving. Hard and layered like bone, but unfamiliar. I kept it; I do not know its composition.',source:'Recovered object',status:'observed',disposition:'private'});
          dirty=true;ui.pickup(CROWN_SHARD_ID,CROWN_SHARD_DEF,1);api.sfx('rustle',.45);
          if(backroomSaveAllowed(A().map)&&begun&&persistent&&!loading&&!restoreFailed&&!game.inDeveloperSandbox()&&saves.write('auto',game.snapshot())){dirty=false;safeT=4;ui.autosaved();}
          return true;
        }});
    },
    equipWeapon(id) {
      const a=A(),s=S();
      if(a.fainted||a.busy||a.open||a.rope||a.rolling||a.swinging)return false;
      if(!equipMeleeWeapon(s,id))return false;
      dirty=true;
      const active=activeMeleeWeapon(s);
      ui.notify(active===CROWN_SHARD_ID?'Crown shard equipped.':active==='crowbar'?'Iron crowbar equipped.':'Weapon stowed.');
      return true;
    },
    doorTest(q) {
      const id=typeof q==='string'?q:q?.b||q?.id;
      const f=S().flags;
      if(!f.chapterOne||!['relay','station','tower'].includes(id)||game.inDeveloperSandbox())return;
      // A successful exterior-to-control-room door crossing is authoritative
      // arrival evidence even if the legal approach missed the old radial gate.
      // Restores, developer jumps and mere proximity never invoke this path.
      const a=A();if(a.map!==0||a.room!==0)return;
      if(!f.arrived){story.flag('arrived');story.place('station','verified',{source:'My own observation'});dirty=true;}
      if(!f.relayDoorTested){story.flag('relayDoorTested');dirty=true;api.toast('Unlocked. I’ll check inside.');}
    },
    sfx(k, v) { api.sfx?.(k, v); },
    use(id) {
      const a=A();
      if (a.fainted || a.busy || a.open || a.rope || a.rolling || a.swinging) return false;
      const item=S().bag.find(it=>it.id===id);
      if (!item) return false;
      const d=story.itemDef(item), verb=supplyAction(d);
      if(!d.use?.food&&!d.use?.water)return false;
      const gain=serving(d,S().vit);
      if (verb!=='Use' && !gain.food && !gain.water) {
        ui.notify(verb==='Eat' ? 'I’m full. I’ll save it.' : 'I’m not thirsty. I’ll save it.');
        return false;
      }
      if (!story.useItem(id)) return false;
      if (verb!=='Use') api.consume(verb.toLowerCase());
      const label={Eat:'Ate',Drink:'Drank',Use:'Used'}[verb];
      ui.notify([label+' '+d.n.toLowerCase(),...effects({use:gain})].join(' · '));
      return true;
    },
    savePrefs() { try { storage.setItem(PREFS, JSON.stringify(S().settings)); } catch { /* no storage */ } },
    toggleMute() { const t = S().settings; t.mute = !t.mute; game.applySettings(); game.savePrefs(); ui?.notify(t.mute ? 'Sound off.' : 'Sound on.'); },
    take(p) { // station supplies and city supplies go into the bag
      const id = p.id || p.n;
      if(p.key && S().taken.includes(p.key)) return false;
      const ok = story.addItem(id, worldSupply(p));
      if (ok) { const d = story.itemDef(S().bag.find(i => i.id === id) || { id }); if(p.key)S().taken.push(p.key); dirty=true; ui.pickup(id, d, 1); api.sfx(kindOf(d) === 'Drink' ? 'splash' : 'rustle', .5); }
      else api.toast('The bag is full. Leave something behind first.');
      return ok;
    },
    applySettings() {
      const merged = cloneSettings(S().settings);
      Object.assign(S().settings, merged);
      const t = S().settings, r = document.documentElement.style;
      // Diagnostics are a live display preference, not a gameplay session.
      // A separately latched sandbox remains isolated until explicitly left.
      r.setProperty('--text', t.text); r.setProperty('--hud', t.hud);
      document.body.classList.toggle('calm-ui', !!(t.calm || t.fxSway === false));
      api.calm(!!t.calm);
      api.audio(t.vol, t.mute, { amb: t.volAmb, radio: t.volRadio, sfx: t.volSfx, music: t.volMusic });
      api.res(t.gfx);
      if (api.settings) api.settings(t);
    },
    checkpointStatus({exporting=false}={}) {
      const a=A();
      const reason=!backroomSaveAllowed(a.map)?'No checkpoint can be made here. Load a previous save to leave.':resumeRelocationActive(resumeRelocation,a)?'Move a short distance from the recovered location before saving again.':(!persistent&&!exporting)?'Browser storage is unavailable. Export a save first if you want to keep this progress.':checkpointReason({begun,beginning,loading,restoreFailed,leaving,intro:!!introEnd},a,{danger:enc.danger,pursuit:game.pursuit(),exitDanger:!!api.exitDanger?.(),sandbox:game.inDeveloperSandbox()});
      return {canSave:!reason,reason};
    },
    writeCheckpoint(key='auto',source='manual'){
      const status=game.checkpointStatus();if(!status.canSave){if(source!=='auto')report('info','checkpoint-blocked',status.reason,{source});return {ok:false,reason:status.reason};}
      const ok=saves.write(key,game.snapshot());
      if(ok){dirty=false;safeT=4;report('info','checkpoint-written','Safe checkpoint saved.',{source,slot:key});}
      else report('error','checkpoint-write-failed','Browser rejected a checkpoint write; previous slot retained.',{source,slot:key});
      return {ok,reason:ok?'':'Could not save in this browser.'};
    },
    leaveStatus() {
      return {...game.checkpointStatus(),hasCheckpoint:persistent&&!!saves.latest()};
    },
    leaveSession(mode, saveCurrent) {
      if (leaving || !['title', 'quit'].includes(mode)) return { ok: false, error: 'Already leaving.' };
      const status = game.leaveStatus();
      if (saveCurrent) {
        if (!status.canSave) return { ok: false, error: status.reason };
        if (!game.writeCheckpoint('auto','leave').ok) return { ok: false, error: 'Could not write the save. Stay here or export it first.' };
      }
      leaving = true; dirty = false;
      try { storage.removeItem('drifter.pending'); } catch { /* no storage */ }
      if (mode === 'quit') {
        const destination = new URL(location.href); destination.searchParams.set('quit', '1');
        try { window.close(); } catch { /* normal browser tab */ }
        setTimeout(() => location.replace(destination.href), 300);
      } else location.reload();
      return { ok: true };
    },
    newGame() { if(game.inDeveloperSandbox()||A().map===BACKROOM_MAP)return game.leaveSession('title',false); try { for (const k of ['auto', 'backup']) storage.removeItem('drifter.' + k); } catch { /* nothing stored */ } location.reload(); },
    load(key) { // loading rebuilds the world, so nothing from the current run leaks into the save
      if (!saves.read(key)) return ui.notify('That save cannot be read.');
      try { storage.setItem('drifter.pending', key); } catch { return ui.notify('Could not select that checkpoint. Browser storage is unavailable.'); }
      leaving=true;dirty=false;location.reload();
    },

    // ---------- the world asks the story ----------
    itemLabel(q) {
      if(q.t==='pry' && S().flags['pry:'+q.pryId]) return 'Search opened crate';
      return itemPrompt(q);
    },
    crateRemaining(q){return remainingCrateLoot(q,S().taken).length;},
    collectCrate(q){return collectCrateLoot(q,S().taken,p=>game.take(p));},
    previewSupply(q,onTake) {
      if(!q?.p)return false;
      const a=A(),p=q.p,id=p.id||p.n,def=worldSupply(p);
      const key=q.takeKey||p.id+'@'+Math.round(q.x)+','+Math.round(q.z);
      if(S().taken.includes(key)){api.toast('Nothing left here.');return false;}
      const stow=()=>canStow(S().bag,id,def,BAG_SLOTS,STACK);
      ui.open('inspect',{type:'supply',title:def.n,text:def.d,id,def,canTake:stow,onTake:()=>{
        const b=A();
        if(b.map!==a.map||b.room!==a.room||b.building!==a.building||Math.hypot(b.x-q.x,b.z-q.z)>3.25||b.busy||b.fainted||S().taken.includes(key))return false;
        return stow()&&onTake();
      }});
      api.sfx('rustle',.24);
      return true;
    },
    presentThinkThunk(draft,callbacks) {
      if(!draft||ui.screen||radio.isOpen||!game.connected())return false;
      api.closeOld();
      ui.open('thinkthunk',{scene:draft.scene,phase:draft.phase,activeThought:draft.activeThought,selected:draft.selected,packetDraft:draft.previewRequired?draft:null,included:draft.included||[],...callbacks});
      return ui.screen==='thinkthunk';
    },
    showObservation(title,text,extra={}) {
      if(!text||ui.screen)return false;
      ui.open('inspect',{type:'observation',title,text,...extra});
      return true;
    },
    interactionLabel(q) {
      if(q.resource==='city_cache')return (cityCacheRemaining(S(),q.searchId)?'Search ':'Recheck ')+q.n.toLowerCase();
      if(q.resource==='camp_rest')return 'Rest under the tarp';
      if(q.resource==='camp_wood')return 'Gather dry kindling';
      if(q.resource==='camp_cook')return 'Cook over the fire';
      if(q.resource==='pantry')return 'Take a ration ('+remainingStock(S(),'pantry')+' left)';
      if(q.resource==='tower')return 'Fill bottle ('+remainingStock(S(),'tower')+' draws left)';
      if(q.resource==='fish')return fishing.cast?.bitten?'Reel in the fish':fishing.cast?'Wait for a bite':'Cast the fishing line';
      if(q.resource==='forage'){
        const type=forageType(q.forageId), wait=forageWait(S(),q.forageId,resourceDay());
        return wait?'Nothing to gather':'Gather '+type.label.toLowerCase();
      }
      if(q.resource==='stove')return 'Prepare a meal';
      return traceAction(S(), q.id) || (q.shift || q.kind === 'obs' ? q.n : ({terminal:'Access WNCORE terminal',forum:'Read forum and archive',map:'Study station map',relay:'Check relay racks'}[q.kind] || 'Use: ' + q.n));
    },
    resourceAction(q) {
      const source=q.resource, s=S();
      if(source==='city_cache'){
        const at=A(),inspection=cityFieldInspection(s,q);
        if(at.map!==2||at.room>=0||at.busy||at.fainted||!inspection||
           Math.hypot(at.x-q.x,at.z-q.z)>3.25||ui.screen)return true;
        if(api.exitDanger?.()){api.toast('Not while something is this close.');return true;}
        if(inspection.record){story.record(inspection.record);dirty=true;}
        // First look is distinct from taking the actual finite supplies.
        // Leaving retains the discovery and its chart pin, not the loot.
        api.resourceGesture?.(q,'gather');api.sfx('rustle',.30);
        const extra=inspection.left?{confirmLabel:'Take sealed supplies',onConfirm:()=>{
          if(S()!==s||api.exitDanger?.()||!canClaimInspectedCache(s,q,A()))return;
          const out=claimCityCache(s,q.searchId,gathered);
          if(out.changed)dirty=true;
          if(out.items.length){
            api.resourceGesture?.(q,'gather');api.sfx('rustle',.38);
            api.toast('Found '+out.items.map(row=>row.def.n.toLowerCase()).join(', ')+(out.left?'. Some supplies are still inside.':'.'));
          }else api.toast(out.status==='full'?'No room. The supplies are still here.':'Nothing else left here.');
        }}:{};
        game.showObservation(inspection.title,inspection.text,extra);
        return true;
      }

      if(source==='forage'){
        if((api.weather?.black||0)>.25){api.toast('I can’t identify the plants properly in black rain. I’ll return later.');return true;}
        const out=claimForage(s,q.forageId,resourceDay(),gathered);
        if(out.status==='taken'){
          api.resourceGesture?.(q,'gather');api.sfx('rustle',.43);
          api.toast('Gathered '+out.def.n.toLowerCase()+'.');
          const type=forageType(q.forageId);
          if(!s.notes.some(n=>n.id==='forage-'+type.id))story.record({id:'forage-'+type.id,cat:'Field notes',title:type.label,text:'A small harvest here in '+(type.location==='deepwood'?'Deepwood':'Silvan')+'. Not much ripe today.'+(type.id==='silvan_mushrooms'?' These need cooking first.':''),source:'My own observation',status:'observed',location:type.location||'silvan'});
        }else if(out.status==='empty')api.toast('Nothing ready to gather here.');
        else if(out.status==='full')api.toast('The bag is full. Leave something behind first.');
        return true;
      }

      if(source==='pantry'||source==='tower'){
        const out=claimStock(s,source,gathered);
        if(out.status==='empty')api.toast(source==='pantry'?'The operators’ ration stock is empty.':'The drinking-water reserve is exhausted.');
        else if(out.status==='full')api.toast('The bag is full. Leave something behind first.');
        else {
          api.resourceGesture?.(q,'gather');
          api.sfx(source==='tower'?'splash':'rustle',.5);
          if(source==='tower')story.flag('waterStored');
          api.toast(source==='tower'?'Filled a bottle from the tower. '+out.left+' draws left.':'Took one ration. '+out.left+' portions remain.');
        }
        return true;
      }
      if(source==='fish'){
        if(fishing.cast){
          if(Math.hypot(q.x-fishing.cast.x,q.z-fishing.cast.z)>.2){fishing.cancel();}
          else {
            const action=fishing.reel();
            if(action==='wait'){api.toast('Not yet. Wait until something bites.');return true;}
            const result=catchFish(s,resourceDay(),gathered);
            if(result==='caught'){api.resourceGesture?.(q,'gather');api.sfx('splash',.55);api.toast('A fish! I can cook it at the station.');}
            else api.toast(result==='full'?'No room to keep it. I let it go.':'The fish have moved on for today.');
            return true;
          }
        }
        if(!fishRemaining(s,resourceDay())){api.toast('No bites here today. I’ll let the river settle until tomorrow.');return true;}
        if((api.weather?.black||0)>.25){api.toast('I can’t fish in black rain. I need to see the line.');return true;}
        fishing.begin({...q,map:A().map});
        api.resourceGesture?.(q,'reach');api.sfx('splash',.22);
        api.toast('Line cast. Stay close and wait for a bite.');
        return true;
      }
      if(source==='camp_rest'){
        api.toast(api.campRest?.()?'The rain can’t reach me under here.':'I need to step under the tarp first.');
        return true;
      }
      if(source==='camp_wood'){
        const result=takeCampWood(story,resourceDay());
        if(result==='taken'){dirty=true;ui.pickup(CAMP_KINDLING.id,CAMP_KINDLING.def,1);api.resourceGesture?.(q,'gather');}
        else api.toast(result==='full'?'No room in my pack for kindling.':'No dry kindling left here today.');
        return true;
      }
      if(source==='camp_cook'){
        if(!s.bag.some(it=>it.id===CAMP_KINDLING.id)){api.toast('I need dry kindling to start this fire.');return true;}
        if((api.weather?.rain||0)>.62){api.toast('The rain is too heavy to keep this fire lit.');return true;}
        let result=prepareFish(story),meal=COOKED_FISH;
        if(result==='no-fish'){result=prepareMushrooms(story);meal=COOKED_MUSHROOMS;}
        if(result==='cooked'){
          story.removeItem(CAMP_KINDLING.id);dirty=true;api.campFire?.();
          ui.pickup(meal.id,meal.def,1);api.resourceGesture?.(q,'gather');
          api.toast('I cooked '+meal.def.n.toLowerCase()+' over the fire. It’s in my bag.');
        }else api.toast(result==='full'?'Make room for the cooked meal first.':'I need raw fish or edible mushrooms to cook.');
        return true;
      }
      if(source==='stove'){
        const cooked=prepareFish(story);
        if(cooked==='cooked'){
          ui.pickup(COOKED_FISH.id,COOKED_FISH.def,1);story.flag('meal');dirty=true;
          api.resourceGesture?.(q,'gather');api.toast('I cooked the fish. It’s in my bag.');return true;
        }
        if(cooked==='full'){api.toast('Make room in the bag for the cooked fish first.');return true;}
        const mushrooms=prepareMushrooms(story);
        if(mushrooms==='cooked'){
          ui.pickup(COOKED_MUSHROOMS.id,COOKED_MUSHROOMS.def,1);story.flag('meal');dirty=true;
          api.resourceGesture?.(q,'gather');api.toast('The mushrooms are cooked. I put them in my bag.');return true;
        }
        if(mushrooms==='full'){api.toast('Make room in the bag for the cooked mushrooms first.');return true;}

        const food=s.bag.find(it=>(story.itemDef(it).use?.food||0)>(story.itemDef(it).use?.water||0));
        if(!food){api.toast('I need some food first. The operators kept supplies in the maintenance depot.');return true;}
        if(game.use(food.id)){story.flag('meal');dirty=true;}
        return true;
      }
      return false;
    },
    roomPoints: i => ROOM_POINTS.filter(p => p.room === i),
    leadTime() { return scouting?.intro ? 7 - scouting.t : 7; },
    leadWaiting() { return !!scouting?.waiting; },
    takeHit({damage=17,secret=false}={}) {
      const {vit,flags,play} = S();
      // Existing enemy behavior remains unchanged. Optional boss damage has
      // a bounded explicit argument, including compatibility with legacy saves.
      if (!flags.chapterOne && !secret) return true;
      if(secret&&A().map!==SECRET_MAP)return false;
      const amount=secret?Math.max(1,Math.min(35,Number.isFinite(damage)?damage:17)):17;
      if (play < (vit.safeUntil || 0) || A().busy || A().open || game.open) return false;
      vit.safeUntil = play + (secret?1.05:2.4);
      vit.hp = (vit.hp ?? 100) - amount;
      dirty = true;
      if (vit.hp <= 0) {
        vit.wound = 'Exhausted';
        vit.hp = 35;
        vit.safeUntil = play + (secret?2.4:9);
        if(!secret)api.say('Drifter', 'My legs gave out. I’ve got a few seconds to get clear. I need to rest indoors.');
        return 'down';
      }
      const wounds = ['Bruised','Sprained','Injured arm','Bleeding'];
      vit.wound = wounds[Math.min(3,Math.floor((100-vit.hp)/18))];
      return true;
    },
    enemiesAllowed() {
      const f = S().flags;
      return !game.inDeveloperSandbox()&&(!f.chapterOne || f.cityCall || game.pursuit());
    },
    pursuit() {
      const f = S().flags;
      return !game.inDeveloperSandbox()&&!!(f.chapterOne && f.chase && !f.escaped && A().map === 2);
    },
    cliffRopeState(){return cliffRopeState(S(),A(),game.inDeveloperSandbox());},
    cliffAnchor(){
      const result=useCliffAnchor(story,A(),game.inDeveloperSandbox());
      if(!result||result==='climb')return false;
      dirty=true;
      if(result==='plan-known'||result==='plan-search'){
        api.say('Drifter',result==='plan-known'?'No way down without a rope. I saw a coil in the utility shed. I should go back for it.':'That is quite a drop. How am I supposed to get down there? I need a rope. I should check the station grounds.');
      }else if(result==='tied'){
        api.sfx('rustle',.65);api.say('Drifter','The rope’s tied to the anchor. That should hold.');
      }else api.say('Drifter','I still need to find a rope before I can climb down.');
      return true;
    },
    ropeTop() {
      const f = S().flags;
      if(f.chapterOne&&!f.cliffRopeTied){story.flag('cliffRopeTied');dirty=true;}
      if (f.chapterOne && f.encounter && !f.escaped) {
        story.flag('escaped'); dirty = true;
        if (f.treeLine && !f.pursuitLogged) recordPursuit(story);
        api.say('Drifter', 'I’ve pulled up the rope. Holy hell. What are those things doing here? I need to report back.');
      }
    },
    crowbarLine(handling=false) {
      const line=S().flags.cityCall ? 'This won’t stop a whole pack. Better than nothing.' : 'Useful if I need to pry something open.';
      // Do not open a blocking dialogue over the just-started pickup.
      if(handling)api.toast('Drifter: '+line);else api.say('Drifter',line);
    },
    block(q) {
      const f = S().flags;
      if (!f.chapterOne || game.inDeveloperSandbox()) return;
      if (q.t === 'x' && A().building === 'cottage' && f.bolted) {
        story.flag('bolted',false); dirty = true;
        api.sfx('click', .6);
        return 'Bolt drawn. I can leave now.';
      }
      if (q.t === 'b' && !(A().map===7&&isBaseInterior(q.b)) && !(A().map===10&&isVillageInterior(q.b))) {
        const why=chapterDoor(f,q.b);
        if(why&&f.assignmentFocus&&f.assignmentFocus!=='current'){story.flag('assignmentFocus','current');dirty=true;}
        return why;
      }

      if (q.t === 'x' && A().map === 3 && f.escaped && !f.cityCall) return 'I pulled up the rope. I need to contact HQ.';
    },
    interact(q) {
      const f = S().flags;
      if(q.kind==='perimeterTracks'){
        const text='Two sets of boot prints lead southwest, roughly in the direction of the ranger tower. I can’t say who left them or when.';
        return game.showObservation('Boot tracks',text,{type:'evidence',confirmLabel:'Record tracks',onConfirm(){
          if(f.chapterOne)story.flag('perimeterTracksObserved');story.record({id:'perimeter-tracks',cat:'Evidence',title:'Boot tracks',text,location:'station',threads:['m1']});dirty=true;
        }});
      }
      if(f.chapterOne&&f.signalTraced&&q.id==='op-control'&&!f.headsetLeft){
        return game.showObservation('Control-room headset','Leave the headset here so I can hear the speaker from the doorway.',{type:'evidence',confirmLabel:'Leave it on the chair',onConfirm(){
          story.flag('headsetLeft');dirty=true;api.say('Drifter','I’ll leave the headset on this chair. If the line opens again, I want to hear it from the doorway.');
        }});
      }
      if(q.kind==='obs'&&['op-control','op-equipment'].includes(q.id)&&f.chapterOne&&!f.signalTraced&&
         S().msgs.some(m=>m.id==='erina_where'&&m.read)&&(!f.erinaReacted&&!f.receiverChecked||f.erinaReacted&&performance.now()<revealAt))return;
      if (q.kind === 'obs' && traceSignal(story, api, q.id, game.mark, (title,text,confirmLabel,onConfirm)=>game.showObservation(title,text,{type:'evidence',confirmLabel,onConfirm}))) return;
      if (f.chapterOne && q.kind === 'terminal') {
        const initial=hqHandoverState(S());
        if(initial.message&&!initial.complete&&!f.barking&&!f.escaped&&!f.cityCall)return game.transmission(initial.message.id);
        if(chapterTerminal(story, api, game.mark, radio, game.presentThinkThunk))return;
      }
      if (q.kind === 'terminal') return ui.open('terminal');
      if (q.kind === 'forum') return 'OP-02' in S().done ? ui.open('forum') : api.toast('The monitor is idle. Report to WNCORE first.');
      if (q.kind === 'map') { if (!f.chapterOne && !('OP-07' in S().done)) return api.toast('A map of the sector. I will study it before heading out.'); api.photographRecord('oldmap', q.n, q); api.sfx('paperInspect',.64); story.flag('mapSeen'); story.record({ id: 'oldmap', cat: 'Evidence', title: 'Station map', text: 'The relay station is marked where it stands. The ground ahead is drawn as forest and remote wilderness. I see no source or date on this sheet.', source: 'Station map (physical sheet)', status: 'observed', location: 'station', threads: ['m2'] }); return unlocks(S()).map ? ui.open('map') : game.showObservation('Station map','The relay station is marked here. Forest and remote wilderness beyond.',{type:'evidence',presentation:'document'}); }
      if (q.kind === 'relay') {
        api.sfx('relayCheck',.6);
        if(f.chapterOne){
          const text='All servers online. Traffic is passing. Four sessions still open. The session state doesn’t tell me where anyone is.';
          return game.showObservation('Relay diagnostics',text,{type:'evidence',confirmLabel:'Record status',onConfirm(){
            story.record({id:q.id,cat:'Evidence',title:'Relay diagnostics',text,location:'station',threads:q.threads});
            if(f.survey)story.flag('relayChecked');else story.flag('relayPrechecked');dirty=true;
          }});
        }
        story.flag('relayChecked');
      }
      if (q.area==='briefing') api.sfx('paperInspect',.64);
      if (f.chapterOne && towerClues[q.area]) {
        q={...q,text:towerClues[q.area]};
        const label={control:'Record transmission',equipment:'Record sign-ins',briefing:'Record survey'}[q.area];
        return game.showObservation(q.n,q.text,{type:'evidence',...(q.id==='op-briefing'?{presentation:'document'}:{}),confirmLabel:label,onConfirm(){
          api.photographRecord(q.id,q.n,q);story.record({id:q.id,cat:'Evidence',title:q.n,text:q.text,location:'station',threads:q.threads});story.search(q.area);dirty=true;
        }});
      }
      if(q.area)story.search(q.area);
      api.photographRecord(q.id, q.n, q);
      story.record({ id: q.id, cat: 'Evidence', title: q.n, text: q.text, location: 'station', threads: q.threads }); game.showObservation(q.n,q.text,{type:'evidence'});
    },
    inspect(q) {
      if(q.cliffAnchor&&game.cliffAnchor())return true;
      if(q.cliffRopeCoil){
        const result=useShedRope(story,A(),false,game.inDeveloperSandbox());
        if(!result||result==='unavailable')return true;
        dirty=true;
        if(result==='seen'){
          if(S().flags.chapterExpanded)return game.showObservation('Climbing rope','A coil of climbing rope. Looks usable.',{type:'evidence',confirmLabel:'Take rope',onConfirm(){
            if(useShedRope(story,A(),true,game.inDeveloperSandbox())==='collected'){q.take?.();api.sfx('rustle',.6);api.toast('This might come in handy.');dirty=true;}
          }});
          api.say('Drifter','A coil of climbing rope. Looks usable.');return true;
        }
        const handling=q.take?.();api.sfx('rustle',.6);if(handling)api.toast('Drifter: This should reach the bottom of that cliff.');else api.say('Drifter','This should reach the bottom of that cliff.');
        return true;
      }
      if(q.resource&&game.resourceAction(q))return true;
      if(q.shift){
        const item=inspectMorning(story,q.shift);
        dirty=true;
        api.sfx('rustle',.38);
        game.showObservation(item.title,item.line,{type:'keepsake',shift:q.shift});
        return true;
      }
      const f = S().flags;
      if (!f.chapterOne || A().room !== 9 || A().map!==0) return false;
      if (q.n === 'Wardrobe' && !f.cityCall && f.bimoOut) {
        api.sfx('clothing',.42);
        game.showObservation('Operator’s coat', S().companion === 'Bimo' ? 'Bimo pushes his nose into the sleeve and whines. He knows this coat.' : 'The tag inside the collar reads 44367.', {type:'evidence'});
        return true;
      }
      if (f.cityCall && homeAction(story,api,q.n)) { dirty = true; return true; }
      const clue = clues[q.n];
      if (!clue) return false;
      const [area,line] = clue;
      if(['Control desk','Briefing table','Duty log','Logbook','Weathered chart'].includes(q.n))api.sfx('paperInspect',.58);
      const warm=f.mugsWarm===true;
      const text=area==='cottage'?cottageObservation(f):line;
      game.showObservation(q.n,text,{type:'evidence',confirmLabel:area==='cottage'?'Record table':area==='wtower'?'Record ladder':'Record binoculars',onConfirm(){
        if(area==='cottage'&&!f.searched.cottage)story.flag('cottageMugsWarm',warm);
        if(area==='wtower'&&!f.wtower&&!f.survey&&!f.surveySent)story.flag('chapterExpanded');
        api.photographRecord(area,q.n,q);story.record({id:area,title:q.n,text,cat:'Evidence',location:'station',threads:['m1']});
        if(area==='cottage')story.search(area);else story.flag(area);dirty=true;
      }});
      return true;
    },
    examined(q) { // any existing examine point
      const a = A(), loc = a.map===26?'Lantern Reef':a.map===16?'East Siding':a.map===17?'Uncharted island':SHIP_NAMES[a.map]?SHIP_NAMES[a.map]:a.map===10?'Overgrown Village':a.map===12?'Low Water':a.map===13?'Listening Field':a.map===8 ? 'Deepwood' : a.map===7 ? 'Abandoned military base' : a.map === 2 ? 'city' : a.room >= 0 ? 'station' : a.map === 1 ? 'silvan' : a.map === 4 ? 'meadow' : a.map === 3 ? 'overlook' : /blockade/i.test(q.n) ? (q.x < 0 ? 'block_w' : 'block_e') : 'station';
      if (S().flags.chapterOne && q.b === 'cottage') return;
      if(['Control desk','Briefing table','Old duty desk','Weathered chart','Logbook','Duty log'].includes(q.n))api.sfx('paperInspect',.53);
      if (q.n === 'Operator’s cottage' || q.n === 'Operator\'s cottage') { story.search('cottage'); if ('OP-01' in S().done) beat('empty', 'All four posts are empty. Nobody is here.'); }
      if (/blockade/i.test(q.n)) { story.flag('boulders'); story.place(loc, 'verified', { source: 'My own observation' }); }
      const ex = { id: examineRecordId(S(),q.n,loc), cat: loc === 'station' && /cottage/i.test(q.n) ? 'Evidence' : 'Places', title: q.n, text: q.note, location: loc, threads: /cottage/i.test(q.n) ? ['m1'] : loc === 'city' ? ['m2'] : [] };
      api.photographRecord(ex.id, q.n, q);
      if (PLACES[loc] && !PLACES[loc].onOldMap) { // ground the station sheet does not show: the Drifter picks what they saw (spec 3.1)
        if (!S().notes.some(n => n.id === ex.id)) ui.open('decide', { mode: 'pick', q, opts: [
          { label: 'I saw it clearly.', write: ex },
          { label: 'Something I cannot identify.', write: { ...ex, text: 'I stopped at ' + q.n + '. I cannot say what I am looking at.', status: 'unverified' } },
          { label: 'Leave it out of the book.', write: null }] });
      } else story.record(ex);
      if (loc === 'city') { story.place('city', 'verified', { source: 'My own observation' }); story.record({ id: 'city', cat: 'Places', title: 'Ruined city beyond the tree line', text: 'There is a ruined city here. The station map shows forest. I do not know why.', location: 'city', status: 'field-verified', threads: ['m2'] }); if ('OP-09' in S().done) story.flag('cityRecorded'); else story.S.flags.cityRecorded = true; story.sync(); }
    },
    broadcast(text) { story.record({ id: 'radio-' + text, cat: 'Reports', title: 'WNCORE broadcast', text, source: 'WNCORE network radio', status: 'reported', disposition: 'sent' }); },
    palVisible(n) { const d=S().done,f=S().flags; return f.chapterOne?(n==='Bimo'?!!(f.stationReport||f.bimoOut):!!(f.bimoScoutDemo||f.shuMet)):(n==='Bimo'?'OP-02' in d:'OP-05' in d); },
    palWith: n => S().companion === n,
    mealPending:n=>initialMealPending(S(),n),
    person:()=>enc.active && enc.f.state!=='gone' ? enc.f : null,
    warn:cue=>warnSound(api.audioCtx('sfx'),cue),
    huskNear: () => (scentAlertT > 0 && enc.active) ? { scripted:true,x:enc.f.x,z:enc.f.z,dist: Math.hypot(api.P.x - enc.f.x, api.P.z - enc.f.z) } : null,
    palPen: n => n === 'Bimo' && S().flags.chapterOne && S().flags.bimoScoutDemo && !S().flags.bimoOutside ? 'depot' : shutIn(S(), n) ? PENS[n].b : null, // the building it is still shut in
    palMenu(n) { // returns what the companion panel should offer
      const d = S().done, base = atBase(), f = S().flags;
      if (f.chapterOne) {
        if (base && f.cityCall && !f['checked'+n]) return careMenu(story, api, n, game.mark);
        if (!f.bimoOut) return {actions:[['Let Bimo out', () => {
          story.flag('bimoOut'); dirty=true; api.toast('A German shepherd. Looks trained.');
        }]]};
        if (!f.bimoScoutDemo) return { text:'Bimo is sniffing the ground.', actions:[] };
        if (!f.bimoOutside) return {actions:[['Let Bimo outside', () => {
          story.flag('bimoOutside');dirty=true;api.toast('All right. Just us now.');
        }]]};
        if (!f.shuMet && n==='Shu') return {actions:[['Pick up cat', () => {
          story.flag('shuMet');dirty=true;
          story.record({ id:'shu',cat:'People',title:'Shu',text:'Found her in maintenance. Her collar reads “Shu----”. The rest is scratched off.',location:'station' });
          api.toast('She doesn’t seem to mind.');
        }]]};
      }
      if (n === 'Bimo' && shutIn(S(), n)) return { name: 'A DOG', text: 'A working dog, shut in. He stops barking when he sees me. The tag on his collar says BIMO.', actions: [['Let him out', () => { story.flag('bimoOut'); api.toast('He slips past me and out to the grounds.'); }]] };
      if (!f.chapterOne && n === 'Bimo' && !('OP-04' in d)) return { text: 'A working dog, alert, watching the ground ahead.', actions: [['Follow his lead', () => { startScout(true); }]] };
      if (!f.chapterOne && n === 'Shu' && !('OP-05' in d)) return { text: 'A cat. She watches me from a distance.', actions: [] };
      if (!f.chapterOne && n === 'Shu' && !('OP-06' in d)) return { name: 'A CAT', text: 'A cat, nose working at the air by the door. A scratched name tag reads SHU.', actions: [['Hold still and watch her', () => { story.flag('shuMet'); story.record({ id: 'shu', cat: 'People', title: 'Shu', text: 'She stiffened and sniffed toward the door for some time before relaxing. I saw nothing there. When the dog came near, she moved off and would not stand beside him.', location: 'station' }); api.say('Shu', 'She will not stand near the dog. Whatever it is between them, I do not know it.'); }]] };
      if (f.chapterOne?!f.shuMet:!('OP-06' in d)) return { text: 'Bimo waits for you. There is more to learn here first.', actions: [] };
      const mine = S().companion === n;
      const actions = [];
      if (base) {
        if(initialMealPending(S(),n))actions.push(['Feed '+n,()=>{if(feedInitialMeal(story,n,api))game.mark();}]);
        actions.push([mine ? 'Stay at the base' : 'Come with me', () => { const r = story.choose(mine ? null : n, atBase()); api.toast(r.ok ? (mine ? n + ' stays.' : n + ' will come. ' + (n === 'Bimo' ? 'Shu stays behind.' : 'Bimo stays behind.')) : r.why); }]);
        if (n === 'Bimo' && !S().bimoExp && !scouting && A().room<0) {
          for (const area of BIMO_EXP_AREAS) {
            if (f.chapterOne && ['overlook','city'].includes(area) && !f.beyond) continue;
            const label = PLACES[area]?.n || area;
            actions.push(['Scout ' + label, () => {
              const r = story.sendBimoExpedition(area, 45);
              if (r.ok) { dirty = true; api.toast('Bimo heads toward ' + label + '. Press F to call him back.'); }
              else api.toast(r.why);
            }]);
          }
        }
      }
      return { text: mine ? (n==='Bimo' ? 'F sends him ahead. Press again to call him back. During a close attack, F calls for a distraction. Listen for a low growl behind you.' : 'Watch where she turns when she stops. A hiss means something is close.') : 'Waiting at the base.' + (S().companion ? ' Taking ' + n + ' leaves ' + S().companion + ' here.' : n === 'Bimo' ? ' Scouts ahead, or send him out alone to scavenge and mark unverified areas on the chart.' : ' Keen nose — senses danger beforehand. Will not travel beside Bimo.'),
        actions };
    },
    canTravel(to) {
      if(to===BACKROOM_MAP&&!saves.list().some(s=>!!s.state)){api.toast('I should make a checkpoint before opening this hatch.');return false;}
      const why = travelBlock(S(), A().map, to, loading, game.inDeveloperSandbox());
      if (why) {
        if(S().flags.chapterOne&&S().flags.assignmentFocus&&S().flags.assignmentFocus!=='current'){
          story.flag('assignmentFocus','current');dirty=true;
        }
        api.toast(why); return false;
      }
      return true;
    },
    arrived(from, to) {
      if (to===BACKROOM_MAP||from===BACKROOM_MAP||loading||game.inDeveloperSandbox()) return; // private unsaveable scene, restoring or sandbox jump
      const photoKey = to >= 3 ? MAP_PHOTO_KEY[to] : null;
      if (photoKey && !S().photos?.[photoKey]) queueFieldPhoto(photoKey, { style: 'polaroid', delayMs: 1200 });
      if([10,12,13,14,15,16,17,18,19,20,21,22,23,26].includes(to)||[10,12,13,14,15,16,17,18,19,20,21,22,23,26].includes(from)){
        dirty=true;return;
      }
      if(to===SECRET_MAP){if(scouting&&!scouting.intro)scouting=null;story.flag(SECRET_VISITED);dirty=true;return;}
      if(from===SECRET_MAP){dirty=true;return;}
      if(to===8){story.flag('deepwoodVisited');dirty=true;return;}
      if(from===8){dirty=true;return;}
      if (to === 6 || from === 6 || to === 7 || from === 7) { dirty = true; return; }   // not an expedition
      if (from === 0 && to !== 0) { story.depart(); ui.notify(S().companion ? 'Expedition started with ' + S().companion + '.' : 'Leaving the station alone.'); }
      if (to === 0 && from !== 0) {
        const tr = completeTrip(S());
        story.returnToBase();
        ui.notify(tr?.leveledUp
          ? `Back at base. ${S().companion} trusts you more (Trust ${tr.level}).`
          : 'Back at base.');
      }
      const id = { 1: 'silvan', 4: 'meadow', 3: 'overlook', 2: 'city' }[to];
      if (id) story.place(id, 'visited', { source: 'My own visit' });
      if (to === 3) {if(from===2&&S().flags.chapterOne)story.flag('cliffRopeTied');if(!S().flags.chapterOne)observeSkyline(story,api.weather?.starlight>.92);}
      if (to === 2) { if(S().flags.chapterOne)story.flag('cliffRopeTied'); if (S().companion === 'Bimo') beat('hesitate','Bimo plants his paws at the foot of the rope. He keeps looking back.'); if(!S().flags.chapterOne||cityMissionReady(S()))story.flag('beyond'); story.flag('cityVisited'); }
      dirty = true;
    },
    fieldFocus:()=>escapeFocus(S(),A().map),
    scout() {
      if (!A().started||A().map===SECRET_MAP||A().map===BACKROOM_MAP) return;
      const trip=S().bimoExp;
      if(trip){
        if(A().busy || A().open || game.fieldFocus())return;
        if(A().map!==0 || A().room>=0)return ui.notify('Call him from the station grounds.');
        if(trip.rem<=14)return api.toast('Bimo’s on his way back.');
        trip.cancelled=true;
        trip.rem=14;
        dirty=true;
        return api.toast('Bimo, back here.');
      }
      if (S().companion !== 'Bimo') return ui.notify('Only Bimo scouts. He is not with me.');
      if (game.fieldFocus()) return;
      if (scouting) {
        if (!scouting.intro && scouting.run) {
          scouting.run.until=0;
          scouting.t=0;
          api.toast('Bimo, back here.');
        }
        return;
      }
      if (game.pursuit() || A().busy || A().open) return;
      if (api.distractDog()) return;
      if (A().room >= 0) return ui.notify('Outside first.');
      startScout(false);
    },
    frame(dt, t) {
      const a = A();
      if (ui.screen === 'map') { map.render(t); }
      if (!begun || !a.started || loading || restoreFailed || leaving) return;
      if(a.map===BACKROOM_MAP){
        // Isolate the trapped occurrence from the story, archive, autosave,
        // transmissions, exploration and companions. Menus still permit loading.
        document.body.classList.toggle('radio-on',false);
        ui.hudUpdate({stamina:a.stamina,focused:false,helpEligible:false,show:!ui.screen&&!radio.isOpen&&!a.busy&&!introEnd,guide:null,noteable:'',tools:unlocks(S()),sneak,marker:null,companion:'',mode:''});
        return;
      }
      if(game.inDeveloperSandbox()){
        // Sandbox still exercises the physics clock, survival, effects and
        // combat, but no radio queue, story triggers or quest state machine.
        if(!loading&&!leaving)S().play+=Math.max(0,Number.isFinite(dt)?dt:0);
        obsedia.update(a.open?0:dt,api.weather?.black??0,obsediaSheltered(a.room,api.env?.exposure?.roofed));
        document.body.classList.toggle('radio-on',false);
        ui.hudUpdate({stamina:a.stamina,focused:false,helpEligible:false,
          show:!ui.screen&&!radio.isOpen&&!a.busy&&!introEnd,guide:null,noteable:'',
          tools:{...unlocks(S()),log:true,bag:true,map:true,sneak:true},sneak,marker:null,
          companion:S().vit.wound?Math.ceil(S().vit.hp)+' HP · '+S().vit.wound:'',mode:'DEVELOPER SANDBOX · NOT SAVING'});
        return;
      }
      if(!resumeRelocationActive(resumeRelocation,a))resumeRelocation=null;
      if(!resumeRelocation&&!introEnd&&!loading&&!restoreFailed&&recordExploration(S(),a,api.bounds(a.map)))dirty=true;
      if(!loading&&!restoreFailed&&!game.inDeveloperSandbox()&&S().flags.chapterOne&&a.map===2&&!a.busy&&!a.rope){
        if(!S().flags.cityVisited){story.flag('cityVisited');dirty=true;}
        if(cityMissionReady(S())&&!S().flags.beyond){story.flag('beyond');dirty=true;}
      }
      if(ui.privateContactReview&&!game.canReviewContact())ui.close();
      story.tick(dt);
      if(a.map!==SECRET_MAP)story.track({ map: a.map, room: a.room, x: a.x, z: a.z, connected: game.connected(), bars: game.signal().bars });   // silence: asked about at the next terminal visit
      blackRain(dt, a);
      const f = S().flags;
      const free = !resumeRelocation && !a.busy && !a.open && !ui.screen && !radio.isOpen && !introEnd && !(a.map===SECRET_MAP&&api.exitDanger?.());
      if(f.chapterOne&&updateHandoverClock(story,api.tod?.save?.()))dirty=true;
      if(free&&f.chapterOne&&a.map===3&&a.room<0&&!a.rope&&!f.beyond&&!game.inDeveloperSandbox()){
        const sight=api.skylineSight?.();
        if(sight?.visible){observeSkyline(story,!sight.powered);dirty=true;
          api.say('Drifter',sight.powered?'What the… a city? And it has power. There was nothing about this in WNCORE’s island report.':'What the… a city? There was nothing about this in WNCORE’s island report.');api.storyScore?.('overlook');}
      }
      if(fishing.cast&&(api.weather?.black||0)>.25){fishing.cancel();api.toast('The rain has gone black. I put the line away.');}
      const fishCue=fishing.advance(free?dt:0,a);
      if(fishCue==='bite'){api.sfx('splash',.45);api.toast('A bite! Reel in with the interact key.');}
      if(fishCue==='missed')api.toast('The fish slipped the hook. Cast again.');
      if(fishCue==='left')api.toast('I reeled in the line before leaving.');

      // The local reply takes priority over optional discoveries. Keep the exact
      // private line and its 4.2-second camera/audio beat on UI close.
      if(free && f.chapterOne&&a.map!==SECRET_MAP){
        const reaction=erinaReaction(story);
        if(reaction){dirty=true;revealAt=Math.max(revealAt,performance.now()+REACTION_DURATION*1000);api.storyReaction?.();api.toast(reaction);return;}
      }
      // A quiet one-time reaction to the white owl, the Logbook Drifters'
      // emblem callback. Requires actual visible sightline, never map entry.
      if(free&&performance.now()>=revealAt&&a.map===8&&a.room<0&&!f.deepwoodOwlSeen&&api.deepwoodOwlSighting?.()){
        story.flag('deepwoodOwlSeen');dirty=true;
        api.toast('Oh look, our mascot. Hah…');
      }

      // A view earns only currently known clauses, and revisits append evidence
      // instead of overwriting the original timestamp or player memo.
      if(free&&performance.now()>=revealAt&&a.map===8&&a.room<0&&!game.inDeveloperSandbox()){
        const p=DW_LANDMARKS.vista;
        if(Math.hypot(a.x-DW_X-p.x,a.z-DW_Z-p.z)<5.0){
          const thought=nextDeepwoodThought(S());
          if(thought){
            story.flag('deepwoodThoughtParts',thought.parts);dirty=true;
            if(thought.id) story.record({id:thought.id,cat:'Field notes',title:'The stone forest',text:thought.text,source:'My own observation',status:'observed',location:'Deepwood',threads:thought.id==='deepwood-vista'?['m6']:[]});
            if(thought.text) api.say('Drifter',thought.text);
          }
        }
      }
      if (f.chapterOne && free) {
        if(a.map===0 && !game.pursuit() && performance.now()>=revealAt && !calls.length){
          const meal=api.ambientMessageFree?.()===false?null:mealReminder(S());
          if(meal){beat(meal.key,meal.text);dirty=true;}
        }
        if (a.map===7 && a.room<0 && !game.inDeveloperSandbox() && !f.baseSeen) {
          const observation = observeArmyBase(story);
          if (observation) { dirty=true; api.ambientBeat?.('unmarkedCompound'); api.toast(observation); }
        }
        if (a.map===0 && 'OP-01' in S().done && !f.stationReport && !f.beat_empty) {
          api.ambientBeat?.('emptyPosts');
          beat('empty','Four names on the board. Four empty posts. Time to call HQ.');
          dirty=true;
        }
        if (f.escaped && f.treeLine && !f.pursuitLogged) recordPursuit(story);
        const barkSite=animalCallProximity(a,PENS.Bimo);
        if (a.map === 0 && a.room < 0 && barkSite.gain>.035 && !f.barking && hqHandoverState(S()).complete) {
          story.flag('barking'); dirty = true; callT = 0;
          f.barkDelay = 1.1;
        }
        if (f.barkDelay>0) {
          // Let the real spatial bark play before the reaction. Retain a short
          // pending cue only while the player stays in earshot, not indoors.
          f.barkDelay = a.room < 0 && barkSite.gain>.035 && !f.shedKnown ? Math.max(.001,f.barkDelay-dt) : 0;
          if (f.barkDelay<=.001&&f.barkDelay>0&&api.ambientMessageFree?.()!==false){
            f.barkDelay=0;story.flag('barkHeard');dirty=true;
            api.toast('[Barking nearby] A dog?');
          }
        }
        if(a.room<0&&barkSite.near&&f.barkHeard&&!f.bimoOut&&!f.barkLocated&&!f.shedKnown&&api.ambientMessageFree?.()!==false){story.flag('barkLocated');dirty=true;api.toast('Sounds like it’s coming from this shed.');}
        if (a.building === 'shed' && !f.shedKnown) { story.flag('shedKnown'); dirty = true; }
        if (a.map === 0 && a.room < 0 && f.bimoOut && !f.bimoScoutDemo && !scouting) startScout(true);
        // The cat/dog scene speaks only when the player actually approaches them.
        if(a.map===0 && f.cityCall && !S().msgs.some(m=>m.id==='erina')){
          advanceReturnGrace(story,dt,true);dirty=true;
        }
        if (a.map === 2 && a.room < 0 && !a.rope && !f.encounter && api.cityOrigin()) {
          if(f.chapterExpanded&&!f.streetPowerObserved){
            const lamp=api.cityStreetLightObservation?.();
            if(lamp?.visible){story.flag('streetPowerObserved');story.flag('streetDark',!lamp.powered);story.record({id:'first-street-light',title:'Street fixture',text:lamp.powered?'An illuminated street fixture. There is power here.':'This street fixture is unlit at an hour when I would expect light.',cat:'Evidence',location:'city',threads:['m2']});dirty=true;
              api.toast(lamp.powered?'Streetlights. There’s power here.':'That streetlight is out.');}
          }
          const cue = streetCue(f,a.z-api.cityOrigin().z,api.weather?.starlight > .5);
          if (cue) {
            dirty=true;
            api.ambientBeat?.(cue.sound==='steps'?'streetSteps':cue.sound==='door'?'streetDoor':'streetStill');
            if (cue.sound==='steps') api.distantSteps();
            if (cue.sound==='door') api.sfx('distantDoor',.85);
            if(cue.sound||!f.chapterExpanded)api.toast(cue.text);
          }
        }
        if (a.map === 0 && a.room === 0 && ((f.surveySent && !f.survey) || (f.cityCallSent && !f.cityCall))) {
          const key = f.cityCallSent ? 'cityCallOpened' : 'surveyOpened';
          if (!f[key]) { story.flag(key); chapterTerminal(story, api, game.mark, radio, game.presentThinkThunk); }
        }
      }
      if (free) calling(dt, a);
      if (calls.length && performance.now() > callAt && !ui.screen && !radio.isOpen && !introEnd && !a.busy && !a.open && !a.rope && !enc.danger && !game.pursuit() && a.map!==SECRET_MAP && performance.now()>=revealAt) { const index=calls.findIndex(id=>!id.startsWith('erina')||a.map===0); if(index>=0){const [id]=calls.splice(index,1);if(!S().msgs.find(m=>m.id===id)?.read)game.transmission(id);} }
      if (a.map === 0 && a.room === 0) story.flushQueue(true);
      if (f.chapterOne && f.cityCall && !f.beat_homeHint && a.building === 'cottage') {
        beat('homeHint','Bed to recover. The stove is there if I have food to cook. The door bolt is beside the wardrobe.');
      }
      if (!resumeRelocation && !S().flags.arrived && a.map === 0 && Math.hypot(a.x - PLACES.station.x, a.z - PLACES.station.z) < 8) { story.flag('arrived'); story.place('station', 'verified', { source: 'My own observation' }); }
      if (scouting && free) {
        if (scouting.intro && f.chapterOne) {
          const door = PENS.Shu.door;
          if (maintenanceLead(scouting,dt,a,api.dogDistance(),api.dogDistance(...door),door)) finishScout();
          else if (scouting.waiting && a.room<0 && scouting.t<5)
            beat('waitDog','Bimo stops and looks back. He wants me to follow.');
        } else {
          scouting.t -= dt;
          if (!scouting.intro && (scouting.run?.danger || scouting.run?.human)) scouting.t=Math.min(0,scouting.t);
          if (!scouting.intro && (a.room>=0 || a.map!==scouting.map || S().companion!=='Bimo' || game.fieldFocus())) scouting=null;
          else if (scouting.t<=0 && (scouting.intro || api.dogDistance()<4)) finishScout();
          else if (scouting.t < -12) scouting=null;
        }
      }
      if (S().bimoExp && !a.open) {
        S().bimoExp.rem = Math.max(.01,S().bimoExp.rem-dt);
        if (S().bimoExp.leg===-1 && a.map===0 && a.room<0 && free && api.dogDistance()<2.2) {
          const res = story.completeBimoExpedition();
          dirty = true;
          if (!res) api.toast("Bimo’s back.");
          if (res) {
            for (const it of res.found) ui.pickup(it.id, it, 1);
            if (res.found.length) api.sfx('rustle', .5);
            const got = res.found.length ? ' Brought back ' + res.found.map(x => x.n).join(', ') + '.' : res.exhausted ? ' Nothing left to scavenge.' : ' Bag is full.';
            const chart = (res.prevState === 'visited' || res.prevState === 'verified') ? '' : ' Chart marked (unverified).';
            api.toast('Bimo returned from ' + res.placeName + '.' + got + chart);
          }
        }
      }
      const origin = api.cityOrigin();
      const cityHere = a.map === 2 && a.room < 0 && !!origin;
      const sceneDt = free && !a.rope ? dt : 0;
      if (cityHere && f.chapterOne) {
        const event = afterCorner(S(),sceneDt,a.z-origin.z);
        if (event) {
          dirty = true;
          if (event==='cornerLook') {api.ambientBeat?.('cornerLook');api.toast('Where did he go?');}
          if (event==='behind') { api.ambientBeat?.('behind');api.distantSteps(); api.toast('Behind me—'); }
          if (event==='chase') {
            api.ambientRelease?.();
            api.sfx('scream', .68); story.flag('chase');
            pending=null;
            api.toast('Husks. Too many. Back to the trees!');
          }
          if (event==='treesInSight') { story.flag(event); api.toast('There. The gap in the trees.'); }
          if (event==='treeLine') { story.flag(event); api.ambientBeat?.('treeLine'); api.toast('I’ve lost them. Keep moving.'); }
        }
      }
      enc.update(sceneDt, { here: cityHere, origin, boxes: api.boxes, P: api.P });
      if(free&&!enc.choiceReady)figureChoiceDeferred=Math.max(0,figureChoiceDeferred-dt);
      if(free&&f.chapterExpanded&&enc.choiceReady&&(api.figureChoiceFramed?.(enc.f)??true)&&!figureChoiceDeferred&&!f.figureApproach&&!f.chase&&!a.fainted&&!a.rope&&!a.swinging&&!a.rolling&&!api.exitDanger?.()){
        ui.open('decide',{mode:'figure',onChoose(mode){const ok=enc.choose(mode);if(ok)dirty=true;return ok;},onDefer(){if(!f.figureApproach){figureChoiceDeferred=1;api.toast('I’ll keep clear for now.');}}});
      }
      if (enc.active && enc.f.state !== 'gone' && !a.open && (f.chapterExpanded?figureVisible(api.P,enc.f,api.boxes,22):Math.hypot(a.x - enc.f.x, a.z - enc.f.z) < 22)) {
        game.sighted('sight-figure');
        if(f.chapterOne&&(!f.figureLastSeen||Math.hypot(f.figureLastSeen.x-enc.f.x,f.figureLastSeen.z-enc.f.z)>1)){
          f.figureLastSeen={x:enc.f.x,z:enc.f.z};dirty=true;
        }
        if (enc.f.state === 'asked') api.photographRecord('figure', 'The stranger', {x:enc.f.x,z:enc.f.z,figure:true});
      }
      animalT -= dt; if (animalT <= 0) { animalT = .6; const k = a.room < 0 && !a.open ? api.animalNear?.() : null; if (k) game.sighted('animal-' + k); }
      // Shu: keen sense of smell warns of the Husk well beforehand. Observational only (no direction/lore).
      scentT -= dt;
      scentAlertT = Math.max(0, scentAlertT - dt);
      if (S().companion === 'Shu' && enc.active && !f.sighted && scentT <= 0) {
        const d = Math.hypot(api.P.x - enc.f.x, api.P.z - enc.f.z);
        if (d < 40) {
          scentAlertT = 7.5;
          story.flag('scent');
          scentT = 14;
        } else scentT = 2.5;
      }
      // A normal shower begins with sparse drops. Ambient dialogue has no
      // modal panel and cannot steal movement or interrupt urgent scenes.
      if(api.weather?.takeRainOnsetCue?.({
        sheltered:obsediaSheltered(a.room,api.env?.exposure?.roofed),
        available:free&&!A().open&&!ui.screen&&!radio.isOpen&&!a.fainted&&!a.rope&&!a.swinging&&!a.rolling&&!enc.danger&&!(a.map===2&&f.chapterOne&&f.sighted&&!f.escaped)&&!game.pursuit()&&!game.sneak&&!api.exitDanger?.()&&!fishing.cast&&performance.now()>=revealAt
      },()=>api.rainLookUp?.('I need to find shelter, or I might catch a cold.')===true)){
        dirty=true;
      }
      safeT -= dt;
      document.body.classList.toggle('radio-on', radio.isOpen);
      if(dirty&&!ui.leaving&&safeT<=0){const safety=game.checkpointStatus();if(safety.canSave){safeT=4;if(game.writeCheckpoint('auto','auto').ok)ui.autosaved();}}
      const hush = performance.now() < revealAt; // quiet opening and private reaction beats stay clean
      const focused = f.chapterOne && a.map===2 && !f.escaped && (f.sighted || f.encounter);
      const tools = unlocks(S()), qs = openQuestions(S());
      if (!knownTools) { knownTools = tools; knownQs = qs; }
      if (free && !hush && !a.rope && !focused) { // announce one new thing at a time, never over an open screen
        const t = Object.keys(tools).find(k => tools[k] && !knownTools[k]), q = qs.find(q => !knownQs.includes(q));
        if (t) { knownTools = { ...knownTools, [t]: true }; ui.announce(t); }
        else if (q && tools.log) { knownQs = [...knownQs, q]; ui.announce('question', MYSTERIES.find(m => m.id === q).title); }
      }
      const g = hush||a.map===SECRET_MAP ? null : game.objective(a);
      const bimoNote = S().bimoExp ? (S().bimoExp.rem<=14 ? 'Bimo · returning' : 'Bimo · '+PLACES[S().bimoExp.area].n) : '';
      const compHud = S().companion ? S().companion + (S().locked ? ' · on expedition' : '') + (scouting ? '<br>Scouting…' : '') + (bimoNote ? '<br>' + bimoNote : '') : (scouting ? 'Bimo is scouting…' : bimoNote);
      ui.hudUpdate({ stamina:a.stamina, focused, helpEligible:free&&!hush&&!a.rope&&!enc.danger&&!a.open&&!a.fainted&&!a.swinging&&!a.rolling&&!api.exitDanger?.(), show: !ui.screen && !radio.isOpen && !a.busy && !introEnd, guide: g, noteable: a.map!==SECRET_MAP && !(focused && f.encounter) && pending && S().play <= pending.until ? SUBJECTS[pending.id].title : '', tools, sneak, marker: g?.target && !g.target.tool && !a.open && !a.rope ? api.markAt(g.target) : null,
        companion: [compHud, S().vit.wound && Math.ceil(S().vit.hp) + ' HP · ' + S().vit.wound + ' · Rest indoors'].filter(Boolean).join('<br>'),
        mode: enc.danger ? ('ontouchstart' in window ? 'DETECTED — Hold right to defend, or run' : 'DETECTED — Space to defend, or run') : sneak ? 'Sneaking' : '' });
    },
  };
  // a shut-in animal can be heard from outside, louder the nearer you are
  let callT = 3;
  function calling(dt, a) {
    callT -= dt;
    // Indoors the native actor owns the reaction voice. Running this periodic
    // exterior clue in its pen as well doubled the synth call and sample.
    if (callT > 0 || a.open || a.map !== 0 || a.room>=0) return;
    callT = 4 + Math.random() * 3;
    const n = 'OP-04' in S().done ? 'Shu' : 'Bimo', pen = PENS[n], au = api.audioCtx('sfx');
    if (!au || !shutIn(S(), n) || !(n === 'Bimo' ? (S().flags.chapterOne ? S().flags.barking : 'OP-03' in S().done) : (S().flags.chapterOne ? S().flags.bimoScoutDemo : 'OP-05' in S().done))) return;
    const {gain:near,pan}=animalCallProximity(a,pen);
    if (!near) return;
    const { ac, out } = au, bark = pen.noise === 'bark';
    if(ac.state!=='running')return;
    // The existing story explicitly hears a bark; do not substitute the
    // shed WHIMPER sample for that clue. Use the actual hiding meow when
    // available; a synth fallback remains for failed/undecoded clips.
    if(!bark&&api.animalCall?.('Shu_hiding',near,pan))return;
    (bark ? [0, .22] : [0]).forEach(at => {
      const t = ac.currentTime + at, len = bark ? .14 : .7, o = ac.createOscillator(), fl = ac.createBiquadFilter(), v = ac.createGain();
      o.type = 'sawtooth'; fl.type = 'bandpass'; fl.Q.value = bark ? 2 : 5; fl.frequency.value = bark ? 800 : 1300;
      o.frequency.setValueAtTime(bark ? 420 : 520, t);
      if (bark) o.frequency.exponentialRampToValueAtTime(170, t + len);
      else { o.frequency.linearRampToValueAtTime(780, t + .25); o.frequency.linearRampToValueAtTime(430, t + len); }
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime((bark ? .22 : .12) * near + .001, t + (bark ? .015 : .12)); v.gain.exponentialRampToValueAtTime(.0001, t + len);
      const stereo=ac.createStereoPanner?.();
      if(stereo){stereo.pan.value=pan;v.connect(stereo);stereo.connect(out);}else v.connect(out);
      o.connect(fl); fl.connect(v);o.onended=()=>{o.disconnect();fl.disconnect();v.disconnect();stereo?.disconnect();};o.start(t); o.stop(t + len + .05);
    });
  }
  function arrive() { startHandoverClock(story,api.tod?.save?.());dirty=true;revealAt = performance.now() + 4500; setTimeout(() => api.toast('Nobody at the pad. I need the handover before I start the island survey.'), 600); }
  function startScout(intro) {
    const a = A(); scouting = { t: intro ? 7 : 10, intro, map: a.map };
    const range=12+6*fieldSkill(S(),'Bimo');
    scouting.run=api.sendDog(intro ? (S().flags.chapterOne ? { x:-33, z:-3.2, lead:true } : { x: -2, z: 9 }) : { x: api.P.x + (api.P.hx || 0) * range, z: api.P.z + (api.P.hz ?? 1) * range }, scouting.t);
    api.toast(intro && S().flags.chapterOne ? 'Bimo, come here! …Hey, wait!' : intro ? 'Bimo trots ahead, nose down. Wait for him.' : 'Bimo goes ahead.');
  }
  function finishScout() {
    const k = scouting; scouting = null;
    if (k.intro && S().flags.chapterOne) {
      story.flag('bimoScoutDemo'); story.flag('logbookReviewed');
      story.record({ id:'bimo', cat:'People', title:'Bimo', text:'A trained German shepherd. Picked up a scent and took off for maintenance.', location:'station' });
      return api.toast('He went into that building.');
    }
    if (k.intro) { story.flag('bimoScoutDemo'); story.record({ id: 'bimo', cat: 'People', title: 'Bimo', text: 'He went ahead, checked the ground toward the road, and came back. The ground he covered was clear when he covered it.', source: 'Companion scouting (Bimo)', status: 'reported', location: 'station' }); return api.say('Bimo', 'Back, and calm. A trained scout: send him ahead with F.'); }
    const next = { 3:'overlook', 2:'city', 1:'silvan' }[k.run?.route?.to];
    if(k.map!==A().map || A().room>=0 || game.pursuit()) return;
    const text=scoutReport(k.run);
    if(next && k.run?.route && k.run.covered){
      story.place(next,'scouted',{source:'Bimo (approximate)'});
      if(next==='overlook' && !S().flags.chapterOne) story.flag('beyond');
    }
    story.record({ id: 'scout-' + Math.floor(S().play), cat: 'Field notes', title: 'Scout report', text, source: 'Companion scouting (Bimo)', status: 'unverified', location: next || null, threads: next === 'city' ? ['m2'] : [] });
    // Keep control of the Drifter when a threat is within striking distance.
    api.toast(text);
  }

  const enc = createEncounter({ T: api.T, sc: api.sc, story, frames: api.frames, say: t => api.toast(t), onBeat:()=>{
    if (S().flags.strangerAudio) return;
    story.flag('strangerAudio');dirty=true;api.sfx('strangerDetail',.72);api.storyScore?.('stranger');
  } });
  ui = createUI(game);
  radio = createRadio({ handover, story, audio: () => api.audioCtx('radio'), cue: v => api.sfx('radioClick',v), connected: () => game.connected(), signal: () => game.signal(), calm: () => !!S().settings.calm || S().settings.fxGlitch === false, onChange: () => { dirty = true; } });
  const KEY_ACT = [['log', 'open:receiver'], ['bag', 'open:bag'], ['map', 'open:map'], ['menu', 'open:menu'], ['scout', 'scout']];
  addEventListener('keydown', e => { // runs before the game's own keys; an open screen swallows them
    if(e.target?.closest?.('#playtest-debugger'))return;
    if (ui.listening) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) ui.rebind(e.code); return; }
    if (introEnd) { // the arrival owns the keyboard
      e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && ['Escape', 'Enter', 'NumpadEnter', 'Space'].includes(e.code)) introEnd(); return; }
    if (radio.isOpen) {
      e.stopImmediatePropagation();
      if (e.code==='Tab') { e.preventDefault(); radio.focusStep(e.shiftKey?-1:1); return; }
      if (['Enter','NumpadEnter','Space'].includes(e.code)) return;
      if (['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code)) { e.preventDefault(); radio.scroll(e.code); return; }
      e.preventDefault();
      if (e.code === 'Escape') radio.close();
      else if (!e.repeat && codeMatches(e.code, S().settings.keys?.act || 'KeyE')) radio.advance();
      return;
    }
    // Paired character dialogue has its own focus/advance handler in main.
    // Let those keys reach it instead of opening a log or settings underneath.
    if(A().worldDialogue)return;
    // The pocket receiver is a modal instrument: Tab and movement keys must
    // not activate Logbook or gameplay underneath it.
    if(A().started&&ui.screen==='receiver'){
      e.stopImmediatePropagation();
      if(e.code==='Tab'&&e.shiftKey){e.preventDefault();ui.itemFocus(-1);return;}
      if(e.code==='Tab'||codeMatches(e.code,S().settings.keys?.log)){e.preventDefault();if(!e.repeat)ui.stowReceiver();return;}
      if(e.code==='Escape'){e.preventDefault();if(!e.repeat)ui.stowReceiver();return;}
      if(ui.receiverKey(e.code)){e.preventDefault();return;}
      if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();ui.itemFocus(e.code==='ArrowUp'?-1:1);return;}
      if(!['Enter','NumpadEnter','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.code))e.preventDefault();
      return;
    }
    // Settings owns keyboard navigation before the world shortcuts (the
    // default Logbook key is Tab). Preserve native range arrows/activation.
    if(A().started&&ui.screen==='menu'){
      e.stopImmediatePropagation();
      if(e.code==='Tab'){e.preventDefault();ui.menuFocus(e.shiftKey?-1:1);return;}
      if(e.code==='Escape'||codeMatches(e.code,S().settings.keys?.menu)){e.preventDefault();if(!e.repeat)ui.close();return;}
      if(!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&!['Enter','NumpadEnter','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(e.code))e.preventDefault();
      return;
    }
    if (A().started && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { e.stopImmediatePropagation(); if (e.code === 'Escape') ui.close(); return; }
    if (!A().started) return;
    const kb = S().settings.keys || {};
    if(ui.screen==='manual'){
      // A tutorial is an ordinary management screen. It must swallow world
      // input and keyboard navigation, while preserving scrolling and buttons.
      e.stopImmediatePropagation();
      if(e.code==='Escape'||codeMatches(e.code,kb.help||'KeyH')){e.preventDefault();if(!e.repeat)ui.close();return;}
      if(e.code==='Tab'){e.preventDefault();ui.menuFocus(e.shiftKey?-1:1);return;}
      if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code)){
        const paper=document.querySelector('#sui.s-manual main');if(paper){e.preventDefault();if(e.code==='Home')paper.scrollTop=0;else if(e.code==='End')paper.scrollTop=paper.scrollHeight;else paper.scrollTop+=e.code==='ArrowDown'?40:e.code==='ArrowUp'?-40:(e.code==='PageDown'?1:-1)*paper.clientHeight*.85;}return;
      }
      if(!['Enter','NumpadEnter','Space'].includes(e.code))e.preventDefault();
      return;
    }
    if (['inspect','bag','thinkthunk','map'].includes(ui.screen) && e.code==='Tab') { e.preventDefault(); e.stopImmediatePropagation(); ui.itemFocus(e.shiftKey?-1:1); return; }
    // An inspection is a focused physical observation, not a shortcut menu.
    // Keep keyboard dismissal/activation/scrolling, but don't sneak, scout or
    // open another world screen underneath the displayed evidence.
    if(['inspect','thinkthunk'].includes(ui.screen)){
      e.stopImmediatePropagation();
      if(ui.screen==='inspect'&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code)){
        const paper=document.querySelector('#sui.s-inspect .inspect-detail');
        if(paper){e.preventDefault();if(e.code==='Home')paper.scrollTop=0;else if(e.code==='End')paper.scrollTop=paper.scrollHeight;else paper.scrollTop+=e.code==='ArrowDown'?40:e.code==='ArrowUp'?-40:(e.code==='PageDown'?1:-1)*paper.clientHeight*.85;return;}
      }
      if(e.code==='Escape'||codeMatches(e.code,kb.act||'KeyE')){e.preventDefault();if(!e.repeat){const confirm=ui.screen==='inspect'&&e.code!=='Escape'&&document.querySelector('[data-a="inspect-confirm"]');ui.act(confirm?'inspect-confirm':'close');}return;}
      if(!['Enter','NumpadEnter','Space','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code))e.preventDefault();
      return;
    }
    const hit = KEY_ACT.find(([id]) => codeMatches(e.code, kb[id]));
    if (hit) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { if (hit[0] !== 'scout') api.closeOld(); ui.act(hit[1]); } return; }
    if (ui.screen) {
      e.stopImmediatePropagation();
      if(ui.screen==='log'&&(e.code==='ArrowUp'||e.code==='ArrowDown')){e.preventDefault();ui.focusLog(e.code==='ArrowUp'?-1:1);return;}
      if (ui.screen === 'log' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) { e.preventDefault(); if (!e.repeat) ui.act(e.code === 'ArrowLeft' ? 'pg:prev' : 'pg:next'); return; }
      if (e.code === 'Escape' || codeMatches(e.code, kb.act || 'KeyE')) ui.close();
      return;
    }
    if (codeMatches(e.code, kb.quick || 'KeyQ') && !e.repeat && S().quick) game.use(S().quick);
  }, true);

  // live getters (Object.assign would copy their values once and freeze them)
  { const p0 = readPrefs(); if (p0) Object.assign(S().settings, cloneSettings(p0)); game.applySettings(); } // before the title screen is gone, so M and the volume already work
    Object.defineProperties(game, { open: { get: () => !!ui.screen || radio.isOpen || !!introEnd }, sneak: { get: () => sneak } });
  return Object.assign(game, {
    ui, enc, radio,
    // called when the title screen is dismissed
    async begin() {
      if(begun||beginning)return;
      beginning=true;
      report('info','begin-start','Story initialization started.');
      try {
      let want = null; try { want = storage.getItem('drifter.pending'); storage.removeItem('drifter.pending'); } catch { /* no storage */ }
      const sandboxFresh=devSession.consumeFresh(S().settings);
      const selection=sandboxFresh?{state:null,missing:false,explicit:false}:selectCheckpoint(saves,want);
      const damaged = !sandboxFresh&&!selection.explicit&&saves.corrupt('auto'), st = selection.state;
      if(selection.missing){
        restoreFailed=true;dirty=false;begun=true;
        report('error','restore-slot-missing','The explicitly selected checkpoint could not be read.');
        ui.notify('The selected checkpoint could not be read. Return to title and choose another slot. Existing saves are unchanged.');
        return;
      }
      const prefs = readPrefs();
      if (!st) {story.flag('chapterOne');story.flag('chapterExpanded');}
      report('info','begin-source',st?'Restore checkpoint selected.':sandboxFresh?'Explicit fresh test sandbox.':'Fresh Chapter 1 initialized.',{fresh:!st,sandbox:sandboxFresh,damaged});
      if (st) {
        loading = true;
        try {
          story.load(st);
          for (const m of S().msgs) if (!m.read && (m.id.startsWith('hq_missing') || m.id.startsWith('erina'))) calls.push(m.id);
          if (prefs) Object.assign(S().settings, cloneSettings({...S().settings,...prefs}));
          game.savePrefs(); game.applySettings();
          if (st.weather) api.weather?.load?.(st.weather);
          if (st.time) api.tod?.load?.(st.time);
          const restored=await api.restore(st);
          if (restored === false) throw new Error('Saved section unavailable');
          if(restored?.relocated)resumeRelocation=checkpointPlayerPosition(A());
          ui.notify(restored?.message || (damaged ? 'Autosave damaged. Recovered the previous one.' : 'Loaded.'));
        } catch (err) {
          console.warn('Save restore failed', err);report('error','restore-failed','Save restore failed; autosave paused.',{reason:String(err?.message??err)});
          // Keep the original save safe if an offline asset or map fails to load.
          restoreFailed = true; dirty = false;
          ui.notify('Could not restore the saved location. Autosave paused; reload once the game files are available.');
        } finally { loading = false; }
      }
      else if(game.inDeveloperSandbox()){devSession.enter(S().settings,true);ui.notify('Developer sandbox · open Display settings to test.');}
      else if (damaged) ui.notify('The autosave is damaged and there is no backup. Check the save slots (O).');
      else if (!/[?&]nointro/.test(location.search)) { try { introEnd = api.arrival(() => { introEnd = null; arrive();report('info','arrival-complete','Helicopter opening completed or skipped; station handover initialized.'); }); } catch (err) { console.warn('arrival', err); document.body.classList.remove('cine'); introEnd = null; arrive(); } }
      else arrive();
      if(!restoreFailed&&!game.inDeveloperSandbox()){ensureArchiveRun(S(),{fresh:!st});scattered.capture(S());}
      begun=true;report('info','begin-ready','Story initialization complete.',{chapterOne:!!S().flags.chapterOne,chapterExpanded:!!S().flags.chapterExpanded,intro:!!introEnd});
      } finally { beginning=false; }
    },
  });
}
