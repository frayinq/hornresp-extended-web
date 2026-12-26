import test from 'node:test';
import assert from 'node:assert/strict';
import {recordLibraryPresentation,recordLibraryMatches} from '../record-library-detail.js';
const profile={name:"Cabin profile",freq:[20,40,80],gainDb:[1,2,3],enabled:false};
const record={id:"record1",name:"Daily setup",topology:"th",updated:1735000000000,lastUsed:1735000010000,state:{id:"th",values:{},sections:{},hornrespDriver:{name:"SQL 12"}},meta:{roomGain:profile,comments:"Open window"}};
test("record preview is based on saved metadata and never mutates the record",()=>{
 const prior=JSON.stringify(record),v=recordLibraryPresentation(record);
 assert.equal(v.topologyLabel,"TH · Tapped horn");assert.equal(v.topologyBadge,"TH");assert.equal(v.driverName,"SQL 12");assert.equal(v.driverSummary,"SQL 12");assert.equal(v.room.name,"Cabin profile");assert.equal(v.room.enabled,false);assert.equal(v.comments,"Open window");assert.ok(v.saved&&v.lastOpened);assert.equal(JSON.stringify(record),prior);
});
test("record library searches topology names, driver, notes and room profile and combines filters",()=>{
 assert.equal(recordLibraryMatches(record,"tapped sql cabin window",{topology:"th",room:"off"}),true);
 assert.equal(recordLibraryMatches(record,"sql",{topology:"sealed",room:"off"}),false);
 assert.equal(recordLibraryMatches(record,"sql",{room:"on"}),false);
 assert.equal(recordLibraryMatches({...record,meta:{roomGain:{...profile,enabled:true}}},"",{room:"on"}),true);
 assert.equal(recordLibraryMatches({...record,meta:{}},"",{room:"none"}),true);
 assert.equal(recordLibraryMatches({...record,meta:{}},"",{room:"off"}),false);
 assert.equal(recordLibraryMatches(record,"other"),false);
});
test("legacy entries without optional metadata are represented honestly",()=>{
 const v=recordLibraryPresentation({topology:"old-type",state:{stock:{comment:"Original stock note"}}});
 assert.equal(v.topologyLabel,"old-type");assert.equal(v.driverName,"");assert.equal(v.driverSummary,"Unnamed driver");assert.equal(v.room.loaded,false);assert.equal(v.saved,"");assert.equal(v.comments,"Original stock note");
});

test("topology badge filter matches legacy state topology ids too",()=>{
 const legacy={...record,topology:undefined};
 assert.equal(recordLibraryMatches(legacy,"sql",{topology:"th",room:"off"}),true);
 assert.equal(recordLibraryMatches(legacy,"sql",{topology:"sealed",room:"off"}),false);
});

test("saved multi-driver arrangement counts physical drivers, distinguishes pairs and reflects only explicit wiring",()=>{
 const summarize=(drivers,signal)=>recordLibraryPresentation({...record,state:{...record.state,drivers,signal}}).driverSummary;
 assert.equal(summarize({rows:[{mount:"single"},{mount:"single"}],wiring:"series"}),"2 × SQL 12 · 2 mounts · Series");
 assert.equal(summarize({rows:[{mount:"isobaric",coilWiring:"parallel"}],wiring:"series"}),"2 × SQL 12 · Isobaric pair · Parallel");
 assert.equal(summarize({rows:[{mount:"isobaric"},{mount:"single"}],wiring:"series"},{independent:true}),"3 × SQL 12 · 1 pair + 1 single · Independent");
 assert.equal(summarize({rows:[{mount:"isobaric"},{mount:"isobaric"}]}),"4 × SQL 12 · 2 isobaric pairs");
 assert.equal(summarize({rows:[{mount:"unknown"}]}),"SQL 12");
 assert.equal(recordLibraryPresentation({state:{drivers:{rows:[{mount:"single"},{mount:"single"}]}}}).driverSummary,"2 × Unnamed driver · 2 mounts");
});

test("room badge shows actual stored profile whether enabled or disabled, with one presence filter",()=>{
 const loadedOff=record,loadedOn={...record,meta:{roomGain:{...profile,enabled:true}}},none={...record,meta:{}};
 assert.deepEqual(recordLibraryPresentation(loadedOff).roomBadge,{text:"ROOM",title:"Room response off · Cabin profile",enabled:false});
 assert.deepEqual(recordLibraryPresentation(loadedOn).roomBadge,{text:"ROOM",title:"Room response on · Cabin profile",enabled:true});
 assert.equal(recordLibraryPresentation(none).roomBadge,null);
 assert.equal(recordLibraryMatches(loadedOff,"",{profile:{include:"profile",exclude:[]}}),true);
 assert.equal(recordLibraryMatches(loadedOn,"",{profile:{include:"all",exclude:["profile"]}}),false);
 assert.equal(recordLibraryMatches(none,"",{profile:{include:"all",exclude:["profile"]}}),true);
 assert.equal(recordLibraryMatches(loadedOff,"",{topology:{include:"all",exclude:["th"]}}),false);
});
