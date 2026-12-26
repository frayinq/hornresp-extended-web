import {test} from "node:test";
import assert from "node:assert/strict";
import {RECORD_LIBRARY_KEY,createLocalRecordCopy,updateLinkedLocalRecord,recordLibraryLink,localRecordReplacementChoices,replaceLocalRecordCopy,resolveLinkedLibraryEntry,editLinkedRecordMetadata,libraryRecordAlreadyOpen,normalizeLibraryLink,normalizeAutosavePreference,autosaveDropdownValue,autosavePreferenceFromDropdown,autosaveTargets,runAutosaveCycle,autosaveStatusMessage} from "../record-library.js";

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

test("Save As replacement requires explicit target identity, preserves source and target ID, and archives old contents",()=>{
 const storage=memory();
 const source=createLocalRecordCopy(storage,{state:model(40),name:"Source"},opts);
 const target=createLocalRecordCopy(storage,{state:model(75),name:"Target",meta:{comments:"old",roomGain:{name:"Stored profile"}}},{...opts,makeId:()=>"fixture-2"});
 const tabs=[{id:"source-tab",libraryLink:recordLibraryLink(source),dirty:true}];
 const choices=localRecordReplacementChoices(storage,tabs,"source-tab");
 assert.equal(choices.find(t=>t.name==="Source").disabledReason,"Current record");
 assert.equal(choices.find(t=>t.name==="Target").disabledReason,"");
 let archived;
 const saved=replaceLocalRecordCopy(storage,recordLibraryLink(target),{state:{...model(90),id:"sealed"},meta:{name:"ignored",comments:"new"}},{...opts,tabs,sourceId:"source-tab",archive:entry=>{archived=entry;return true}});
 assert.equal(saved.id,target.id);assert.equal(saved.name,"Target");assert.equal(saved.topology,"sealed");assert.equal(saved.meta.name,"Target");
 assert.equal(saved.updated,101);assert.deepEqual(archived,target);assert.deepEqual(records(storage)[0],source);
 assert.equal(records(storage)[1].state.values.Vc1,90);assert.equal(records(storage).length,2);
});
test("replace blocks current and other open entries, stale target, name/topology collisions, and recovery failure",()=>{
 const storage=memory();
 const target=createLocalRecordCopy(storage,{state:model(),name:"Target"},opts),link=recordLibraryLink(target);
 const payload={state:model(99)},base={...opts,sourceId:"a",archive:()=>true};
 assert.throws(()=>replaceLocalRecordCopy(storage,link,payload,{...base,tabs:[{id:"a",libraryLink:link}]}),/current record/);
 assert.throws(()=>replaceLocalRecordCopy(storage,link,payload,{...base,tabs:[{id:"b",libraryLink:link,dirty:true}]}),/unsaved changes/);
 assert.throws(()=>replaceLocalRecordCopy(storage,link,payload,{...base,tabs:[{id:"b",libraryLink:link,dirty:false}]}),/another tab/);
 assert.throws(()=>replaceLocalRecordCopy(storage,link,payload,{...base,archive:()=>false}),/Nothing was replaced/);
 assert.deepEqual(records(storage)[0],target);
 const next=updateLinkedLocalRecord(storage,link,{state:model(60),name:"Target"},opts);
 assert.throws(()=>replaceLocalRecordCopy(storage,link,payload,base),/changed elsewhere/);
 createLocalRecordCopy(storage,{state:{...model(),id:"sealed"},name:"Target"},{...opts,makeId:()=>"fixture-2"});
 assert.throws(()=>replaceLocalRecordCopy(storage,recordLibraryLink(next),{state:{...model(80),id:"sealed"}},base),/already uses/);
 assert.deepEqual(records(storage)[0],next);
});
test("legacy replacement target acquires an ID without a name-based surprise; exact ID wins",()=>{
 const storage=memory([{name:"Legacy",topology:"bp6s",updated:90,state:model(),meta:{}},{name:"Other",topology:"bp6s",id:"other",updated:90,state:model(66),meta:{}}]);
 const link=recordLibraryLink(records(storage)[0]);
 const saved=replaceLocalRecordCopy(storage,link,{state:model(77)},{...opts,archive:()=>true});
 assert.equal(saved.id,"fixture-1");assert.equal(saved.name,"Legacy");assert.equal(records(storage)[1].state.values.Vc1,66);
});


test("canonical Record Library owns first-save, Save As and replace mode without separate picker/dialog markup",async()=>{
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 const actions=readFileSync(new URL("../desktop-file-actions.js",import.meta.url),"utf8");
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 assert.doesNotMatch(html,/id="web-save-as"/);
 assert.doesNotMatch(source,/replacementPicker|save-as-library-list/);
 assert.match(source,/if\(!tab\.libraryLink\)\{openSaveAs\(\{initialSave:true\}\)/);
 assert.match(source,/fileActions\.openRecordSave\(/);
 assert.match(source,/replaceLocalRecordCopy\(localStorage,recordLibraryLink\(entry\)/);
 assert.match(actions,/openRecordSave:context=>recordDialog\("save-record",context\)/);
 assert.match(actions,/function recordDialog\(mode,saveContext=null,editContext=null\)/);
 assert.match(actions,/createPickerSort\(browse,\{storage,purpose:"record-editor"/);
 assert.match(actions,/removal\.open\(saveButton/);
});

test("metadata-only edit updates exact identity and version without saving any geometry or changing unrelated stored metadata",()=>{
 const storage=memory();
 const original=createLocalRecordCopy(storage,{state:model(55),name:"A",meta:{comments:"Old\nDescription",roomGain:{name:"Profile"},unknown:{keep:1}}},opts);
 const other=createLocalRecordCopy(storage,{state:model(70),name:"B"},{...opts,makeId:()=>"other"});
 const link=recordLibraryLink(original);
 assert.deepEqual(resolveLinkedLibraryEntry(records(storage),link),original);
 const updated=editLinkedRecordMetadata(storage,link,{name:"A renamed",comments:"Description\n  with spacing  "},opts);
 assert.equal(updated.id,original.id);assert.equal(updated.updated,101);assert.deepEqual(updated.state,original.state);
 assert.equal(updated.meta.comments,"Description\n  with spacing  ");assert.deepEqual(updated.meta.roomGain,original.meta.roomGain);assert.deepEqual(updated.meta.unknown,original.meta.unknown);
 assert.deepEqual(records(storage)[1],other);
 assert.throws(()=>editLinkedRecordMetadata(storage,link,{name:"Stale",comments:"x"},opts),/changed elsewhere/);
 assert.throws(()=>editLinkedRecordMetadata(storage,{...recordLibraryLink(updated),id:"wrong"},{name:"Wrong",comments:"x"},opts),/missing or ambiguous/);
 assert.throws(()=>editLinkedRecordMetadata(storage,recordLibraryLink(updated),{name:"B",comments:"x"},opts),/already uses/);
 assert.deepEqual(records(storage)[0],updated);
});
test("linked metadata edit is a canonical Record Library mode, while unsaved Edit goes to first-save workflow",async()=>{
 const {readFileSync}=await import("node:fs");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8"),actions=readFileSync(new URL("../desktop-file-actions.js",import.meta.url),"utf8");
 assert.match(app,/function editRecordLibraryDetails\(id\)/);
 assert.match(app,/if\(!link\)\{[\s\S]*?openSaveAs\(\{initialSave:true\}\);return;/);
 assert.match(app,/editLinkedRecordMetadata\(localStorage,link,\{name,comments\}\)/);
 assert.match(actions,/openRecordEdit:context=>recordDialog\("edit-record",null,context\)/);
 assert.match(actions,/resolveLinkedLibraryEntry\(entries,editContext.link\)/);
 assert.match(actions,/browse.inert=true/);
 assert.match(actions,/selected\(\)!==editEntry/);
});

test("reopening the exact linked saved identity only creates independent copies, never additional autosave owners",async()=>{
 const {duplicateRecordSnapshot}=await import("../record-tabs.js");
 const storage=memory(),saved=createLocalRecordCopy(storage,{state:model(55),name:"Daily",meta:{comments:"Saved comments"}},opts);
 const link=recordLibraryLink(saved);
 const open={id:"existing",name:"Daily",record:model(100),dirty:true,libraryLink:{...link,updated:90}};
 const tabs=[open];
 assert.equal(libraryRecordAlreadyOpen(tabs,link),true);
 const snapshot=duplicateRecordSnapshot({record:saved.state,name:saved.name,comments:saved.meta.comments,libraryLink:link},tabs.map(t=>t.name));
 assert.equal(snapshot.record.values.Vc1,55);assert.equal(snapshot.options.name,"Daily - Copy");assert.equal(snapshot.options.dirty,true);assert.equal(snapshot.options.libraryLink,null);
 tabs.push({id:"copy",record:snapshot.record,...snapshot.options});
 snapshot.record.values.Vc1=90;assert.equal(open.record.values.Vc1,100);assert.equal(records(storage)[0].state.values.Vc1,55);
 assert.deepEqual(autosaveTargets(tabs,{enabled:true}).map(t=>t.id),["existing"]);
 assert.equal(libraryRecordAlreadyOpen([tabs[1]],link),false);
 assert.equal(libraryRecordAlreadyOpen(tabs,{...link,id:"different"}),false);
 assert.equal(libraryRecordAlreadyOpen([{id:"legacy",libraryLink:{name:"Daily",topology:"bp6s",updated:1}}],link),true);
});
