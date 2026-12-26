import test from 'node:test';
import assert from 'node:assert/strict';
import {createProjectFile,createSavedRecordFile,readProjectFile,legacyExportWarnings,PROJECT_VERSIONS} from '../project-file.js';
import {duplicateRecordSnapshot} from '../record-tabs.js';
import {catalog} from '../solver-catalog.js';
import {newWizardRecord} from '../editor.js';
import {wizardDriverForNewRecord} from '../desktop-file-actions.js';
import {cleanPortDesignModes} from '../modern-port-design.js';
import {cleanSignal} from '../signal.js';
import {cleanHornrespDriverData} from '../hornresp-driver-file.js';
import {validateRoomProfile} from '../room-response.js';
import {allResponseCsv,allResponseFiles,curveFiles} from '../response-export.js';
const model=catalog.templates.find(t=>t.id==='bass-reflex');
const base=wizardDriverForNewRecord(null).apply(newWizardRecord(model));
const signal=cleanSignal({system:{filters:[{type:'peaking',hz:80,db:-3,q:1,enabled:true}],delayMs:2},independent:false,mounts:{}},1);
const gain={name:'Audit cabin',freq:[20,40,80],gainDb:[3,2,1],phaseDeg:[0,3,6],enabled:true,libraryId:'local-profile',category:'vehicle',notes:'Headrest',source:'Imported'};
test('portable project roundtrip and duplicate preserve modern record settings independently from local library identity',()=>{
 const record={...base,portDesignModes:cleanPortDesignModes(model,{Ap:'length'}),signal,driveInput:{mode:'watts'},nominalLoadOhms:4,
   driverInputs:{provided:{...base.values},inferred:{},missing:[],errors:[],leFrequencyHz:1000}};
 const info={name:'Synthetic audit',comments:'Notes'};
 const original=JSON.stringify({record,info,gain});
 const file=createProjectFile({record,template:model,info,roomGain:gain,name:info.name});
 assert.equal(file.suggestedName,'Synthetic audit.hrgui.json');
 const imported=readProjectFile(file.text);
 assert.equal(imported.version,7);assert.deepEqual(imported.record,record);assert.deepEqual(imported.info,info);
 assert.deepEqual(validateRoomProfile(imported.roomGain),validateRoomProfile(gain));
 assert.deepEqual(cleanPortDesignModes(model,imported.record.portDesignModes),record.portDesignModes);
 assert.deepEqual(cleanSignal(imported.record.signal,1),signal);
 assert.deepEqual(cleanHornrespDriverData(imported.record.hornrespDriver),record.hornrespDriver);
 const copy=duplicateRecordSnapshot({record,name:info.name,comments:info.comments,roomGain:gain,libraryLink:{id:'abc'}});
 assert.deepEqual(copy.record,record);assert.deepEqual(copy.options.roomGain,gain);assert.equal(copy.options.libraryLink,null);
 copy.record.portDesignModes.Ap='area';copy.options.roomGain.name='Modified';
 assert.equal(JSON.stringify({record,info,gain}),original);
});
test('project import accepts all previous versions with BOM, rejects malformed/unsupported files',()=>{
 for(const version of PROJECT_VERSIONS)assert.equal(readProjectFile('\uFEFF'+JSON.stringify({format:'hornresp-gui',version,record:base})).version,version);
 for(const data of ['', 'null','broken',JSON.stringify({format:'hornresp-gui',version:999,record:base}),JSON.stringify({format:'hornresp-gui',version:7})])
  assert.throws(()=>readProjectFile(data),/Hornresp Extended/);
});
test('legacy export disclosure is concise and explicitly identifies omitted settings without claiming valid stock SLE is lost',()=>{
 const record={...base,portDesignModes:{Ap:'area'},driverInputs:{},nominalLoadOhms:4};
 const [stock]=legacyExportWarnings({record,roomGain:gain,comments:'notes',format:'stock'});
 assert.match(stock,/room response/);assert.match(stock,/port calculation modes/);assert.match(stock,/driver data provenance/);assert.match(stock,/record notes/);assert.doesNotMatch(stock,/SLE/);
 assert.match(legacyExportWarnings({record,roomGain:{...gain,enabled:false},format:'akabak'})[0],/saved room profile \(response off\)/);
 assert.match(legacyExportWarnings({record,format:'akabak'})[0],/power and excursion ratings/);
 assert.deepEqual(legacyExportWarnings({record:{values:{}}}),[]);
});
test('CSV/ZIP keep every radiator and distinguish combined phase from magnitude-only individual radiators',()=>{
 const f=[20,40,80],power=[{id:'spl',label:'Combined',unit:'dB',values:[80,90,88]},{id:'spl-outlet-front',label:'Driver',unit:'dB',values:[78,86,82]},{id:'spl-outlet-rear',label:'Port',unit:'dB',values:[76,84,80]}];
 const charts={power,phase:[{id:'acoustic-phase',unit:'°',values:[0,3,6]}]},graph={id:'power',frequencies:f,charts,traces:power};
 const csv=allResponseCsv(graph);for(const label of ['Combined','Driver','Port'])assert.match(csv.text,new RegExp(label));
 const files=curveFiles(graph);assert.equal(files.length,3);assert.match(files[0].text,/Phase \(degrees\)/);assert.match(files[1].text,/magnitude only/);assert.match(files[2].text,/magnitude only/);
 const zip=allResponseFiles(graph);assert.match(new TextDecoder().decode(zip.bytes),/Port\.frd/);
 assert.throws(()=>allResponseCsv(null),/Calculate a response/);
});

test("selected saved record export remains independent of unsaved working edits",()=>{
 const entry={id:"library-only",name:"Saved baseline",state:structuredClone(base),meta:{name:"Saved baseline",comments:"Saved notes",roomGain:gain}};
 const initial=JSON.stringify(entry);
 const open={...structuredClone(base),values:{...base.values,Eg:base.values.Eg+10}};
 const current=readProjectFile(createProjectFile({record:open,template:model,name:"Working changes",info:{name:"Working changes",comments:"Unsaved notes"},roomGain:{...gain,enabled:false}}).text);
 const result=createSavedRecordFile(entry,model),saved=readProjectFile(result.text);
 assert.equal(result.suggestedName,"Saved baseline.hrgui.json");
 assert.deepEqual(saved.record,entry.state);assert.notDeepEqual(saved.record,current.record);
 assert.equal(saved.info.comments,"Saved notes");assert.equal(current.info.comments,"Unsaved notes");
 assert.deepEqual(saved.roomGain,gain);assert.equal(current.roomGain.enabled,false);
 assert.equal(JSON.stringify(entry),initial);assert.equal(saved.id,undefined);
});
test("direct current export checkpoints working state without saving and library export resolves only selected saved snapshot",async()=>{
 const {readFile}=await import("node:fs/promises");
 const app=await readFile(new URL("../app.js",import.meta.url),"utf8");
 const current=app.match(/if\(action==='export-current-record'\)\{([\s\S]*?)\n  \}/)[1];
 assert.match(current,/flushRecordWorkspace\(\)/);assert.match(current,/download\(projectPayload\(/);
 assert.doesNotMatch(current,/saveLinkedTab|manualSave|openSaveAs|createLocalRecordCopy|finishLibrarySave/);
 const lib=await readFile(new URL("../desktop-file-actions.js",import.meta.url),"utf8");
 const saved=lib.match(/downloadLabel:"Export saved record"([\s\S]*?)deleteEntries:targets/)[1];
 assert.match(saved,/resolveLinkedLibraryEntry\(readEntries\(storage,STORE.records\),recordLibraryLink\(entry\)\)/);
 assert.match(saved,/downloadRecord\(live\)/);
 assert.doesNotMatch(saved,/getState\(|loadState\(|getRecordMeta\(|markRecordOpened\(/);
});
