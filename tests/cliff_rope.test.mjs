import {completeHqInquiries} from './hq_inquiries_fixture.mjs';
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
 completeHqInquiries(s);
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
test('early city arrival routes back to actual missing station work, but preserves a witnessed pursuit',()=>{
 const s=createStory();s.flag('chapterOne');
 assert.equal(guide(s.S,city).title,'Find the four operators');
 assert.equal(guide(s.S,city).target.map,0);
 s.flag('encounter');s.flag('chase');
 assert.equal(guide(s.S,city).title,'Survive');
 assert.equal(guide(s.S,city).target.treeLine,true);
 s.flag('treeLine');
 assert.equal(guide(s.S,city).target.door,true);
 const climbing=guide(s.S,{map:3,room:-1,rope:true});
 assert.equal(climbing.title,'Survive');assert.match(climbing.text,/Climb back up/);assert.equal(climbing.target,null);
 assert.equal(guide(s.S,{map:3,room:-1,rope:false}).title,'Return to the city');
});
test('old non-chapter save is not granted a visible rope merely for reaching the overlook',()=>{
 const s=createStory();
 s.S.player={map:3,room:-1,x:2000,z:2005};s.S.flags.mapSeen=true;s.S.done['OP-09']=1;
 assert.equal(s.S.flags.chapterOne,undefined);
 observeSkyline(s,false);
 assert.equal(cliffRopeState(s.S,cliff).installed,false);
 assert.match(travelBlock(s.S,3,2),/rope/);
 assert.equal(useCliffAnchor(s,cliff),'plan-search');
 assert.equal(useShedRope(s,shed),'collected');
 assert.match(travelBlock(s.S,3,2),/rope/);
 assert.equal(useCliffAnchor(s,cliff),'tied');
 assert.equal(travelBlock(s.S,3,2),undefined);
 const oldCity=createStory();oldCity.S.player={map:2,room:-1,x:0,z:708};
 assert.equal(cliffRopeState(oldCity.S,city).installed,true);
 assert.equal(travelBlock(oldCity.S,2,3),undefined);
});

test('legacy rope recovery targets the shed entrance until actually inside the shed',()=>{
 const s=createStory();
 // A legitimate older save with all station tasks complete and the ridge reached.
 s.S.flags.sentRegion=true;
 s.S.flags.mapSeen=true;
 for(let n=0;n<=9;n++)s.S.done['OP-'+String(n).padStart(2,'0')]=1;
 assert.equal(s.S.flags.chapterOne,undefined);
 assert.equal(useCliffAnchor(s,cliff),'plan-search');
 const outside={map:0,room:-1,x:0,z:7};
 const tower={map:0,room:2,x:300,z:300};
 const exterior={map:0,room:-1,x:2.15,z:-11.95};
 assert.deepEqual(guide(s.S,outside).target,exterior);
 assert.deepEqual(guide(s.S,tower).target,exterior);
 assert.deepEqual(guide(s.S,cliff).target,exterior);
 assert.deepEqual(guide(s.S,shed).target,{map:0,room:9,building:'shed',prop:'Climbing rope'});
 assert.equal(useShedRope(s,shed),'collected');
 assert.equal(guide(s.S,outside).target.cliffRope,true);
});
