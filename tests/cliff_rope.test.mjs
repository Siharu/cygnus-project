import test from 'node:test';
import assert from 'node:assert/strict';
import {createStory,migrate} from '../src/station/story/core.js';
import {cliffRopeState,useCliffAnchor,useShedRope,cityReached} from '../src/station/story/cliff_rope.js';
import {observeSkyline} from '../src/station/story/chapter.js';
import {guide} from '../src/station/story/guide.js';
import {travelBlock} from '../src/station/story/travel.js';
const cliff={map:3,room:-1}, shed={map:0,room:9,building:'shed'}, city={map:2,room:-1};
const restore=s=>createStory(migrate(JSON.parse(JSON.stringify(s.S))));
function stationComplete(){
 const s=createStory();s.flag('chapterOne');s.flag('arrived');
 for(const a of ['control','equipment','briefing','cottage'])s.search(a);
 s.transmit(s.draft({type:'station'}).id,true);s.tick(2);s.tick(4);
 s.reply('hq_missing','copy',true);s.tick(2);s.tick(8);
 s.S.msgs.find(m=>m.id==='hq_missing_copy').read=true;
 for(const k of ['barking','bimoOut','bimoScoutDemo','bimoOutside','logbookReviewed','shuMet','wtower','wtch','survey','relayChecked','mapSeen'])s.flag(k);
 return s;
}
test('rope progression requires actual cliff assessment, shed pickup, binding at anchor, then descent',()=>{
 let s=stationComplete();
 assert.equal(cliffRopeState(s.S,cliff).installed,false);
 assert.match(travelBlock(s.S,3,2),/rope/);
 observeSkyline(s,false);
 assert.equal(cityReached(s.S,cliff),false);
 assert.equal(guide(s.S,cliff).target.cliffRope,true);
 assert.equal(useCliffAnchor(s,shed),null);
 assert.equal(useCliffAnchor(s,cliff),'plan-search');
 assert.match(guide(s.S,cliff).title,/Search for climbing/);
 assert.equal(useShedRope(s,cliff),null);
 assert.equal(guide(s.S,shed).target.prop,'Climbing rope');
 s=restore(s);
 assert.equal(useShedRope(s,shed),'collected');
 assert.equal(useShedRope(s,shed),'unavailable');
 assert.match(travelBlock(s.S,3,2),/rope/);
 assert.equal(guide(s.S,shed).target.cliffRope,true);
 s=restore(s);
 assert.equal(useCliffAnchor(s,cliff),'tied');
 s=restore(s);
 assert.equal(cliffRopeState(s.S,cliff).installed,true);
 assert.equal(travelBlock(s.S,3,2),undefined);
 assert.equal(useCliffAnchor(s,cliff),'climb');
 assert.equal(guide(s.S,cliff).target.map,2);
});
test('a rope seen earlier does not collect itself and yields informed search after the cliff',()=>{
 const s=stationComplete();
 assert.equal(useShedRope(s,shed),'seen');
 assert.equal(cliffRopeState(s.S,shed).carried,false);
 assert.equal(useCliffAnchor(s,cliff),'plan-known');
 assert.equal(useShedRope(s,shed),'collected');
});
test('existing city saves retain return rope and remove stale ridge marker',()=>{
 let s=stationComplete();s.S.player={map:2,x:5,z:1050};s.S.flags.beyond=false;
 s=restore(s);
 assert.equal(cliffRopeState(s.S,city).installed,true);
 assert.equal(travelBlock(s.S,2,3),undefined);
 assert.equal(guide(s.S,city).title,'Search the city');
 assert.equal(guide(s.S,city).target,null);
 s.flag('sighted');
 assert.equal(guide(s.S,city).target.figure,true);
});
test('city presence outranks missing legacy station flags, including a pursuit',()=>{
 const s=createStory();s.flag('chapterOne');
 assert.equal(guide(s.S,city).title,'Search the city');
 s.flag('encounter');s.flag('chase');
 assert.equal(guide(s.S,city).title,'Survive');
 assert.equal(guide(s.S,city).target.treeLine,true);
 s.flag('treeLine');
 assert.equal(guide(s.S,city).target.door,true);
});
