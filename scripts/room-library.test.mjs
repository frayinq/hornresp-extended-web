import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readRoomProfiles,saveRoomProfile,removeRoomProfile,snapshotRoomProfile,saveImportedRoomProfile,ROOM_LIBRARY_KEY,ROOM_CATEGORIES,normalizeRoomLibraryView,visibleRoomProfiles} from '../room-library.js';
import {validateRoomProfile,roomResponseView} from '../room-response.js';
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};};
const profile={name:'Cabin',freq:[20,40,80],gainDb:[18,12,4],phaseDeg:[0,-15,-30]};
test('room library preserves TourX, named reusable categories and independent record snapshots',()=>{
 const s=storage(),built=readRoomProfiles(s);assert.equal(built[0].category,'vehicle');assert.equal(built[0].gainDb[1],18);assert.ok(ROOM_CATEGORIES.some(x=>x.id==='other'));
 const e=saveRoomProfile(profile,s,{name:'Regal rear cargo',category:'vehicle',notes:'Right window cracked',source:'REW'});
 const copy=snapshotRoomProfile(e),updated=saveRoomProfile(e,s,{id:e.id,name:'Changed name',category:'room',notes:'New'});
 assert.equal(readRoomProfiles(s).length,2);assert.equal(updated.id,e.id);assert.equal(copy.name,'Regal rear cargo');assert.equal(copy.category,'vehicle');assert.equal(copy.notes,'Right window cracked');
 assert.deepEqual(validateRoomProfile(JSON.parse(JSON.stringify(copy))),copy);assert.deepEqual(copy.phaseDeg,profile.phaseDeg);
 assert.ok(removeRoomProfile(e.id,s));assert.equal(readRoomProfiles(s).length,1);assert.equal(copy.gainDb[0],18);assert.equal(removeRoomProfile(built[0].id,s),true);assert.deepEqual(readRoomProfiles(s),[]);
});
test('imports are reusable without repeating a file load and quota failure still applies the imported response',()=>{
 const s=storage(),e=saveImportedRoomProfile(profile,s,{source:'Local file'});assert.equal(e.category,'other');assert.equal(readRoomProfiles(s).length,2);assert.equal(e.source,'Local file');
 const quota={getItem:()=>null,setItem:()=>{throw Error('quota')}};assert.deepEqual(saveImportedRoomProfile(profile,quota,{source:'REW'}).gainDb,profile.gainDb);
 const invalid={...profile,freq:[80,40,20]};assert.throws(()=>saveRoomProfile(invalid,s));
 const result={freq:[20,40,80],charts:{power:[{id:'spl',unit:'dB',values:[90,90,90]}],excursion:[{unit:'mm',values:[1,2,3]}]}};
 const wet=roomResponseView(result,e);assert.deepEqual(wet.charts.power[0].values,[108,102,94]);assert.deepEqual(wet.charts.excursion,result.charts.excursion);assert.equal(roomResponseView(result,{...e,enabled:false}),result);
});

test('starter TourX is editable, deletable, and does not reappear; v1 users keep imported profiles',()=>{
 const s=storage();s.setItem('hornresp.room-transfer-library.v1',JSON.stringify([{...profile,id:'legacy',category:'vehicle',name:'Existing saved profile'}]));
 const [starter,old]=readRoomProfiles(s);assert.equal(old.id,'legacy');
 const edited=saveRoomProfile(starter,s,{id:starter.id,name:'Edited TourX',notes:'My notes'});
 assert.equal(edited.id,starter.id);assert.equal(readRoomProfiles(s).find(p=>p.id===starter.id).name,'Edited TourX');
 assert.equal(readRoomProfiles(s).length,2);assert.ok(removeRoomProfile(starter.id,s));
 assert.deepEqual(readRoomProfiles(s).map(p=>p.id),['legacy']);
 assert.ok(removeRoomProfile('legacy',s));assert.deepEqual(readRoomProfiles(s),[]);
 assert.deepEqual(JSON.parse(s.getItem('hornresp.room-transfer-library.v1')).map(p=>p.id),['legacy']);
});

import {createRewEditSession} from '../rew-room-gain.js';
import {encodeFloat32BE} from '../web-rew.js';
test('REW original responses survive library reload and detail edit but do not enter record snapshots',()=>{
 const s=storage(),r={unit:'SPL',startFreq:20,ppo:1,magnitude:encodeFloat32BE([90,92,94])};
 const rewEdit=createRewEditSession({room:r,reference:{...r,magnitude:encodeFloat32BE([80,83,85])},name:'A/B'},{lower:20,upper:80,offset:2,smart:[{},{},{ripple:25,preserve:80}]});
 const e=saveRoomProfile({...profile,rewEdit},s,{source:'REW'}),loaded=readRoomProfiles(s).find(p=>p.id===e.id);
 assert.deepEqual(loaded.rewEdit,rewEdit);assert.equal(snapshotRoomProfile(loaded).rewEdit,undefined);
 const updated=saveRoomProfile({...profile,rewEdit:{...rewEdit,settings:{...rewEdit.settings,offset:4}}},s,{id:e.id,name:'Renamed'});
 assert.equal(updated.id,e.id);assert.equal(updated.rewEdit.settings.offset,4);
 const renamed=saveRoomProfile(snapshotRoomProfile(updated),s,{id:e.id,name:'Details only'});
 assert.equal(renamed.rewEdit.settings.offset,4);
});

test('Room library sorting and filters preserve source data and support legacy profiles',()=>{
 const entries=[
  {id:'a',name:'Room 10',category:'room',freq:[40,1000],phaseDeg:[0,0],updatedAt:20,source:'REW'},
  {id:'b',name:'Room 2',category:'vehicle',freq:[10,100],updatedAt:10,notes:'Cracked window'},
  {id:'c',name:'Venue',category:'venue',freq:[20,200],source:'Local file'}];
 const ids=rows=>rows.map(x=>x.id);
 assert.deepEqual(ids(visibleRoomProfiles(entries,'',{})),['b','a','c']);
 assert.deepEqual(ids(visibleRoomProfiles(entries,'',{mode:'name',reverse:{name:true}})),['c','a','b']);
 assert.deepEqual(ids(visibleRoomProfiles(entries,'',{mode:'lower'})),['b','c','a']);
 assert.deepEqual(ids(visibleRoomProfiles(entries,'',{mode:'recent'})),['a','b','c']);
 assert.deepEqual(ids(visibleRoomProfiles(entries,'',{filters:{phase:'phase'}})),['a']);
 assert.deepEqual(ids(visibleRoomProfiles(entries,'',{filters:{phase:'magnitude',environment:'vehicle'}})),['b']);
 assert.deepEqual(ids(visibleRoomProfiles(entries,'Cracked',{})),['b']);
 assert.deepEqual(ids(entries),['a','b','c']);
 assert.equal(normalizeRoomLibraryView({mode:'invalid'}).mode,'name');
});

test('room profile snapshots retain disabled correction when switching profiles',()=>{
 const s=storage(),entry=saveRoomProfile(profile,s,{name:'Other profile'});
 assert.equal(snapshotRoomProfile(entry).enabled,true);
 const selected=snapshotRoomProfile(entry,{enabled:false});
 assert.equal(selected.enabled,false);assert.equal(selected.name,'Other profile');
 assert.deepEqual(selected.freq,profile.freq);
 assert.equal(readRoomProfiles(s).find(p=>p.id===entry.id).enabled,true);
});

test("environment and phase exclusion independently filter visible profiles without mutating them",()=>{
 const entries=[{id:"a",name:"a",category:"room",freq:[10,100],phaseDeg:[0,0]},{id:"b",name:"b",category:"vehicle",freq:[10,100]},{id:"c",name:"c",category:"outdoor",freq:[10,100]}];
 const before=JSON.stringify(entries);
 const view={badgeSelections:{environment:{include:"all",exclude:["vehicle"]},phase:{include:"all",exclude:["phase"]}}};
 assert.deepEqual(visibleRoomProfiles(entries,"",view).map(e=>e.id),["c"]);
 assert.equal(JSON.stringify(entries),before);
});

test('applied room snapshots identify real updates without enabling or mutating saved response',async()=>{
 const {appliedRoomProfileState}=await import('../room-library.js');
 const s=storage(),entry=saveRoomProfile(profile,s,{name:'Cabin'});
 const old=snapshotRoomProfile(entry,{enabled:false}),stored=JSON.stringify(old);
 assert.equal(appliedRoomProfileState(old,readRoomProfiles(s)),'current');
 saveRoomProfile(entry,s,{id:entry.id,name:entry.name});
 assert.equal(appliedRoomProfileState(old,readRoomProfiles(s)),'current');
 saveRoomProfile({...entry,gainDb:[17,12,4]},s,{id:entry.id,name:entry.name});
 assert.equal(appliedRoomProfileState(old,readRoomProfiles(s)),'updated');
 assert.equal(JSON.stringify(old),stored);
 assert.equal(appliedRoomProfileState(snapshotRoomProfile(readRoomProfiles(s).find(e=>e.id===entry.id),{enabled:false}),readRoomProfiles(s)),'current');
 removeRoomProfile(entry.id,s);
 assert.equal(appliedRoomProfileState(old,readRoomProfiles(s)),'missing');
 assert.equal(appliedRoomProfileState(profile,readRoomProfiles(s)),'unlinked');
});
