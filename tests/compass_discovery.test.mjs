import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/station/story/core.js';
import {recordExploration} from '../src/station/story/chart_exploration.js';
import {stationCompassDestinations,fieldMarkerKnown} from '../src/station/story/compass_discovery.js';
const objects=[
 {t:'d',n:'Enter the relay station',x:-14,z:-9},
 {t:'b',b:'shed',src:'Utility shed',n:'Enter shed',x:2,z:-12},
 {t:'s',kind:'perimeterTracks',id:'perimeter-tracks',n:'Examine boot tracks',x:9,z:-24},
 {t:'b',b:'cottage',src:"Operator’s cottage",x:16,z:2},
 {n:'Road blockade',x:32,z:16},
 {t:'x',n:'Lower barrier',x:-6,z:7},
 {t:'f',n:'Unmarked road',x:32,z:33}
];
const ids=s=>stationCompassDestinations(s,objects).map(q=>q.id);
test('unseen optional station markers remain hidden even after report',()=>{
 const s=fresh();s.flags.stationReport=true;
 assert.deepEqual(ids(s),['s0']);
 s.flags.searched={cottage:true};
 assert.deepEqual(ids(s),['s0','s3']);
});
test('walking, witnessed notes, or actual known survey map reveal only corresponding markers',()=>{
 const s=fresh();
 recordExploration(s,{started:true,map:0,room:-1,x:2,z:-12});
 assert.deepEqual(ids(s),['s0','s1']);
 s.notes.push({id:'perimeter-tracks',title:'Boot tracks'});
 assert.equal(fieldMarkerKnown(s,0,objects[2]),true);
 assert.deepEqual(ids(s),['s0','s1','s2']);
 s.flags.mapSeen=true;
 assert.deepEqual(ids(s),['s0','s1','s2','s4']);
});
test('story-known locations recover from old saves without fabricating a traversal history',()=>{
 const s=fresh();s.flags.bimoOut=true;s.flags.perimeterTracksObserved=true;
 assert.deepEqual(ids(s),['s0','s1','s2']);
 assert.equal(fieldMarkerKnown(s,0,objects[3]),false);
});
