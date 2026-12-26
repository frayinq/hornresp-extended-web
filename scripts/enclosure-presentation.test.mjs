import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {catalog} from "../solver-catalog.js";
import {newEditorRecord,directGeometryGroups,enclosureInputSpec,enclosureParamVisible,wizardRearOptions,wizardSetChamber,setHornDuct,usesPairedHornChambers} from "../editor.js";
import {enclosureControlSpec,enclosureControlShown,pairedHornControlApplicable} from "../enclosure-controls.js";
import {depthModes,changeDepthMode,supportsChamberDepthMode} from "../chamber-depth-mode.js";
import {createHornAreaModel,normalizeSteppedSegments,supportsSteppedSegments,setAllowSteppedSegments} from "../horn-area-links.js";

const relevant=p=>["geometry","chambers","radiation"].includes(p.group);
const variants=model=>{
 const list=[newEditorRecord(model)];
 if(usesPairedHornChambers(model)){
   for(const throat of [false,true])for(const duct of [false,true]){
     const state=newEditorRecord(model);
     wizardSetChamber(model,state,"throat",throat);
     setHornDuct(model,state,"throat",duct);
     list.push(state);
     for(const option of wizardRearOptions(model)){
       const copy=structuredClone(state);
       wizardSetChamber(model,copy,"rear",option.value);
       if(model.mode==="tapped")setHornDuct(model,copy,"rear",duct);
       list.push(copy);
     }
   }
 }
 if(["bp6p","bp6s"].includes(model.id)){
   const state=newEditorRecord(model);state.values.Ap2=0;
   if(model.id==="bp6p")state.values.radiation="front";
   list.push(state);
 }
 if(model.id==="sealed"){
   const state=newEditorRecord(model);wizardSetChamber(model,state,"rear","lined");list.push(state);
 }
 for(const p of model.params.filter(p=>p.key==="radiation"||p.key==="horn_filling")){
   for(const c of p.choices){const state=newEditorRecord(model);state.values[p.key]=c.value;list.push(state);}
 }
 return list;
};
test("all 39 catalog entries and conditional geometry states preserve native value, units, and group membership",()=>{
 assert.equal(catalog.templates.length,39);
 let cases=0;
 for(const model of catalog.templates){
   const parameters=model.params.filter(relevant);
   for(const state of variants(model)){
     const before=JSON.stringify(state);
     for(const advanced of [false,true]){
       let exposed=parameters.filter(p=>enclosureParamVisible(model,state,p)&&enclosureControlShown(p,state.values,advanced));
       if(usesPairedHornChambers(model))exposed=exposed.filter(p=>pairedHornControlApplicable(model,state.values,p));
       for(const p of exposed){
         const spec=enclosureControlSpec(enclosureInputSpec(model,state,p));
         assert.equal(spec.key,p.key,model.id);assert.equal(spec.unit,p.unit,model.id);assert.equal(spec.value,p.value,model.id);
         assert.ok(spec.label&&spec.accessibleLabel,model.id+":"+p.key);
       }
       if(model.family==="direct"){
         const geometry=exposed.filter(p=>p.group!=="radiation");
         const grouped=directGeometryGroups(geometry).flatMap(g=>g.items);
         assert.deepEqual(grouped.map(p=>p.key).sort(),geometry.map(p=>p.key).sort(),model.id);
       }
       cases++;
     }
     for(const [mode] of depthModes(state)) assert.ok(changeDepthMode(state,false,mode),model.id);
     assert.equal(JSON.stringify(state),before,model.id);
   }
 }
 assert.ok(cases>200);
});
test("every adjustable horn path keeps connected station coverage with optional stepped geometry",()=>{
 let paths=0;
 for(const model of catalog.templates.filter(t=>t.sections?.length)){
   for(const stepped of [false,true]){
     const state=newEditorRecord(model);
     if(supportsSteppedSegments(model))setAllowSteppedSegments(model,state,stepped);
     normalizeSteppedSegments(model,state);
     const area=createHornAreaModel(model,state);
     for(const path of model.sections){
       if(!state.sections[path.group]?.length)continue;
       assert.ok(area.rowsFor(path.group).length>0,model.id+":"+path.group);
       for(let i=0;i<state.sections[path.group].length;i++){
         assert.ok(area.get(path.group,i,"a"));assert.ok(area.get(path.group,i,"b"));
       }
       paths++;
     }
   }
 }
 assert.ok(paths>=38);
});
test("shared inspector lanes cover direct, paired horn, choices and connected tables without targeting radiation selector",()=>{
 const js=readFileSync(new URL("../editor.js",import.meta.url),"utf8");
 const css=readFileSync(new URL("../ui-spacing.css",import.meta.url),"utf8");
 assert.match(css,/--hr-enclosure-label:/);
 assert.match(css,/\.editor-geometry-grid tr\{\s*display:grid;grid-template-columns:var\(--hr-enclosure-label\)/);
 assert.match(css,/\.editor-field\.editor-numeric-field:not\(\.editor-numeric-table-field\).*:not\(\.editor-enclosure-topology-row \*\)/);
 assert.match(js,/chamberChoice\(throatGroup/);
 assert.match(js,/chamberChoice\(rearGroup/);
 assert.match(js,/numberRow\(k,throatGroup\)/);
 assert.match(js,/numberRow\(k,rearGroup\)/);
 assert.match(js,/state===active\)selector\.parentElement\.firstElementChild\.textContent="Flare"/);
});

test("local chamber depth modes are available only where a native volume/dimension pair exists, including optional horn chambers",()=>{
 for(const model of catalog.templates){
   const keys=new Set(model.params.map(p=>p.key));
   const expected=[...keys].some(k=>k==="Atc"?keys.has("Vtc"):k==="Lrc"?keys.has("Vrc"):/^Lc[1-9]$/.test(k)&&keys.has("Vc"+k.slice(2)));
   assert.equal(supportsChamberDepthMode(model),expected,model.id);
 }
});

test("the local dimension choice spells out Aspect ratio while leaving the native mode key unchanged",()=>{
 const editor=readFileSync(new URL("../editor.js",import.meta.url),"utf8"),css=readFileSync(new URL("../ui-spacing.css",import.meta.url),"utf8");
 assert.match(editor,/\["manual",nativeName\],\["ratio","Aspect ratio"\]/);
 assert.match(editor,/const label="Aspect ratio";/);
 assert.doesNotMatch(editor,/\["ratio","AR"\]/);
 assert.match(css,/\.editor-direct-group:has\(\.editor-chamber-dimension-mode\)/);
 assert.match(css,/--hr-enclosure-label:7\.2rem/);
 assert.match(css,/\.editor-field[^{}]*:has\(>select\.editor-chamber-dimension-mode\)[^{}]*\{\s*grid-template-columns:minmax\(0,1fr\)/);
});
