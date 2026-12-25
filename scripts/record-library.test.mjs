import {test} from "node:test";
import assert from "node:assert/strict";
import {RECORD_LIBRARY_KEY,createLocalRecordCopy,updateLinkedLocalRecord,recordLibraryLink,normalizeLibraryLink,normalizeAutosavePreference,autosaveDropdownValue,autosavePreferenceFromDropdown,autosaveTargets,runAutosaveCycle,autosaveStatusMessage} from "../record-library.js";

const memory=initial=>{
 const data=new Map(initial?[ [RECORD_LIBRARY_KEY, JSON.stringify(initial)] ]:[]);
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
};
const model=(volume=50)=>({id:"bp6s",values:{Vc1:volume},sections:{}});
const opts={now:()=>100,makeId:()=>"fixture-1"};
const records=s=>JSON.parse(s.getItem(RECORD_LIBRARY_KEY));
test("Save As adds an explicit named, independent copy including comments",()=>{
 const storage=memory();
 const original=createLocalRecordCopy(storage,{state:model(),name:"Bass design",meta:{comments:"notes"}},opts);
 assert.equal(original.meta.comments,"notes");
 assert.equal(original.id,"fixture-1");
 assert.throws(()=>createLocalRecordCopy(storage,{state:model(70),name:"bass design"},opts),/already exists/);
 assert.equal(records(storage).length,1);
 assert.equal(records(storage)[0].state.values.Vc1,50);
 const copy=createLocalRecordCopy(storage,{state:model(70),name:"Bass design copy",meta:{comments:"revision 2"}},{...opts,makeId:()=>"fixture-2"});
 assert.equal(copy.meta.comments,"revision 2");
 assert.equal(records(storage).length,2);
});
test("Save updates a linked record in place, preserves other entries, and may rename without duplicating",()=>{
 const storage=memory();
 const a=createLocalRecordCopy(storage,{state:model(),name:"A",meta:{comments:"original"}},opts);
 createLocalRecordCopy(storage,{state:model(75),name:"B"},{...opts,makeId:()=>"fixture-2"});
 const next=updateLinkedLocalRecord(storage,recordLibraryLink(a),{state:model(60),name:"A updated",meta:{comments:"new"}},opts);
 assert.equal(next.id,a.id);
 assert.equal(next.updated,101);
 assert.equal(records(storage).length,2);
 assert.equal(records(storage)[0].state.values.Vc1,60);
 assert.equal(records(storage)[0].meta.comments,"new");
 assert.equal(records(storage)[1].state.values.Vc1,75);
 assert.throws(()=>updateLinkedLocalRecord(storage,recordLibraryLink(next),{state:model(90),name:"B"},opts),/already uses/);
 assert.equal(records(storage)[0].state.values.Vc1,60);
});
test("Save and autosave never overwrite a missing or stale linked entry",()=>{
 const storage=memory();
 const original=createLocalRecordCopy(storage,{state:model(),name:"A"},opts);
 const stale=recordLibraryLink(original);
 const newer=updateLinkedLocalRecord(storage,stale,{state:model(65),name:"A"},opts);
 assert.throws(()=>updateLinkedLocalRecord(storage,stale,{state:model(999),name:"A"},opts),/changed elsewhere/);
 assert.equal(records(storage)[0].state.values.Vc1,65);
 assert.throws(()=>updateLinkedLocalRecord(storage,null,{state:model(999),name:"A"},opts),/Save As first/);
 assert.throws(()=>updateLinkedLocalRecord(storage,{...recordLibraryLink(newer),id:"missing"},{state:model(999),name:"A"},opts),/missing or ambiguous/);
 assert.equal(records(storage).length,1);
});
test("Legacy library entries link by existing identity and get a durable ID only on explicit save",()=>{
 const storage=memory([{name:"Legacy",topology:"bp6s",updated:90,state:model(),meta:{comments:"old"},lastUsed:95}]);
 const link=recordLibraryLink(records(storage)[0]);
 assert.equal(link.id,undefined);
 const next=updateLinkedLocalRecord(storage,link,{state:model(51),name:"Legacy",meta:{comments:"old"}},opts);
 assert.equal(next.id,"fixture-1");assert.equal(next.lastUsed,95);assert.equal(records(storage).length,1);
});
test("Autosave defaults to two minutes while preserving explicit saved settings",()=>{
 assert.deepEqual(normalizeAutosavePreference(null),{enabled:true,seconds:120});
 assert.deepEqual(normalizeAutosavePreference(),{enabled:true,seconds:120});
 assert.deepEqual(normalizeAutosavePreference({enabled:false,seconds:60}),{enabled:false,seconds:60});
 assert.deepEqual(normalizeAutosavePreference({enabled:true,seconds:300}),{enabled:true,seconds:300});
 assert.deepEqual(normalizeAutosavePreference({enabled:true,seconds:5}),{enabled:true,seconds:60});
 assert.deepEqual(normalizeAutosavePreference({enabled:true,seconds:0}),{enabled:true,seconds:60});
 assert.equal(normalizeLibraryLink({name:"x",topology:"bp6s",updated:0}).updated,0);
});
test("Autosave only selects uniquely linked dirty open records, not new, clean, or comparison tabs",()=>{
 const link={name:"A",topology:"bp6s",updated:100,id:"linked"};
 const tabs=[
  {id:"new",dirty:true,record:model()},
  {id:"clean",dirty:false,record:model(),libraryLink:{...link,id:"clean"}},
  {id:"linked",dirty:true,record:model(),libraryLink:link},
  {id:"compare",kind:"comparison",dirty:true,record:model(),libraryLink:{...link,id:"compare"}}
 ];
 assert.deepEqual(autosaveTargets(tabs,{enabled:false}).map(t=>t.id),[]);
 assert.deepEqual(autosaveTargets(tabs,{enabled:true}).map(t=>t.id),["linked"]);
 assert.deepEqual(autosaveTargets([...tabs,{id:"duplicate",dirty:true,record:model(),libraryLink:link}],{enabled:true}),[]);
});
test("Invalid stored library contents are not overwritten",()=>{
 const storage=memory();storage.setItem(RECORD_LIBRARY_KEY,"broken JSON");
 assert.throws(()=>createLocalRecordCopy(storage,{state:model(),name:"A"},opts),/could not be read/);
 assert.equal(storage.getItem(RECORD_LIBRARY_KEY),"broken JSON");
});


test("one Autosave dropdown restores older on/off preferences and picks fixed intervals",()=>{
 const previous={enabled:true,seconds:120};
 assert.equal(autosaveDropdownValue(previous),"120");
 for(const seconds of [5,15,30]){assert.equal(autosaveDropdownValue({enabled:true,seconds}),"60");assert.equal(autosaveDropdownValue({enabled:false,seconds}),"off");}
 assert.equal(autosaveDropdownValue({enabled:false,seconds:15}),"off");
 assert.equal(autosaveDropdownValue(null),"120");
 assert.deepEqual(autosavePreferenceFromDropdown("off",previous),{enabled:false,seconds:120});
 for(const seconds of [60,120,300,600])assert.deepEqual(autosavePreferenceFromDropdown(String(seconds),null),{enabled:true,seconds});
 assert.deepEqual(autosavePreferenceFromDropdown("invalid",previous),previous);
 assert.deepEqual(autosavePreferenceFromDropdown("5",previous),previous);
 assert.equal(autosaveDropdownValue(JSON.parse(JSON.stringify(autosavePreferenceFromDropdown("60",null)))),"60");
});

test("Autosave only reports an actual successful write or a first failure, never a no-op or repeated conflict",()=>{
 const link={name:"A",topology:"bp6s",updated:100,id:"linked"};
 const tab={name:"A",dirty:true,record:model(),libraryLink:link};
 const pref={enabled:true,seconds:60}, clock={toLocaleTimeString:()=>"7:53 PM"};
 let attempts=0;
 const success=runAutosaveCycle([tab],pref,t=>{attempts++;t.dirty=false;return {name:"A"};});
 assert.deepEqual(autosaveStatusMessage(success,clock),{text:"Autosaved at 7:53 PM",error:false});
 assert.equal(autosaveStatusMessage(runAutosaveCycle([tab],pref,()=>{attempts++;}),clock),null);
 assert.equal(attempts,1);
 tab.dirty=true;
 const fail=()=>{attempts++;throw new Error("changed elsewhere");};
 const result=runAutosaveCycle([tab],pref,fail);
 assert.deepEqual(autosaveStatusMessage(result,clock),{text:"Autosave skipped A: changed elsewhere",error:true});
 assert.equal(tab.autosaveBlocked,true);
 assert.equal(autosaveStatusMessage(runAutosaveCycle([tab],pref,fail),clock),null);
 assert.equal(autosaveStatusMessage(runAutosaveCycle([tab],{enabled:true,seconds:600},fail),clock),null);
 assert.equal(attempts,2);
 assert.equal(tab.dirty,true);
});
