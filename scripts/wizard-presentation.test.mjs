import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {catalog} from "../solver-catalog.js";
import {wizardEnclosureOptions,wizardRoute,newWizardRecord,wizardOutputId,wizardChoiceGroups,wizardAvailableTemplates,wizardReviewWarnings} from "../editor.js";
import {buildTopologyTree,filterTopologyTree} from "../topology-tree.js";
test("New Record full layout groups retain every topology/variant at each supported placement",()=>{
 const families=["horn","direct"];
 const placements=[...new Set(catalog.templates.flatMap(t=>t.params.find(p=>p.key==="space")?.choices?.map(c=>c.value)||[]))];
 let checked=0;
 for(const family of families)for(const space of placements){
  const templates=catalog.templates.filter(t=>t.family===family&&t.params.find(p=>p.key==="space")?.choices?.some(c=>c.value===space));
  if(!templates.length)continue;
  const options=wizardEnclosureOptions(templates,family),current=options[0].value;
  const tree=buildTopologyTree(options,current,"layout");
  const leaves=tree.flatMap(f=>f.children.flatMap(g=>g.children));
  assert.deepEqual(leaves.flatMap(n=>n.option.variants||[n.value]).sort(),templates.map(t=>t.id).sort());
  assert.ok(tree.flatMap(f=>f.children).every(g=>g.label!=="All layouts"));
  for(const opt of options){
    const matches=filterTopologyTree(tree,opt.code||opt.value).flatMap(f=>f.children.flatMap(g=>g.children));
    assert.ok(matches.some(n=>n.value===opt.value),opt.value);
  }
  for(const template of templates){
   const draft=newWizardRecord(template);
   assert.ok(catalog.templates.some(t=>t.id===wizardOutputId(draft)),template.id);
   assert.deepEqual(wizardRoute(wizardReviewWarnings(draft)),[2]);
   checked++;
  }
 }
 assert.ok(checked>=37);
});
test("combined wizard exposes both complete family groups, filters availability but never hides a family",()=>{
 const templates=catalog.templates,placements=[...new Set(templates.flatMap(t=>t.params.find(p=>p.key==="space")?.choices?.map(c=>c.value)||[]))];
 for(const space of placements){
  const groups=wizardChoiceGroups(templates,space),available=wizardAvailableTemplates(templates,space);
  assert.deepEqual(groups.map(g=>g.label),["Direct radiators","Segmented layouts"]);
  const options=groups.flatMap(g=>g.options);
  assert.deepEqual(options.flatMap(o=>o.variants||[o.value]).sort(),templates.map(t=>t.id).sort());
  assert.deepEqual(options.flatMap(o=>o.allowed).sort(),available.map(t=>t.id).sort());
  assert.ok(options.every(o=>o.disabled===!o.allowed.length));
 }
 const zero=wizardChoiceGroups(templates,0);
 assert.ok(zero[0].options.every(o=>o.disabled));assert.deepEqual(zero[1].options.flatMap(o=>o.allowed),["front-loaded"]);
});
test("combined configuration uses original placement, structure and preview with static family headings; conditional review remains",()=>{
 const editor=readFileSync(new URL("../editor.js",import.meta.url),"utf8");
 const css=readFileSync(new URL("../presentation-controls.css",import.meta.url),"utf8");
 assert.match(editor,/wizardChoiceGroups\(\[\.\.\.T.values\(\)\],location\)/);
 assert.match(editor,/const title=el\("h3","editor-wizard-family-heading",group.label\)/);
 assert.match(editor,/input\.disabled=option\.disabled/);
 assert.match(editor,/radiationField\(content,real,location,v=>\{location=v;renderWizard\(\);\}\)/);
 assert.doesNotMatch(editor,/radioField\(content,"System type"/);
 assert.match(editor,/renderWizardStructure\(structure,renderDiagrams\)/);
 assert.match(editor,/renderWizardCabinetPreview\(/);assert.match(editor,/wizardOutputId\(draft\)/);
 assert.match(editor,/node\.checkValidity\(\)/);
 assert.match(css,/editor-wizard-family-grid\{[\s\S]*?repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/editor-wizard-family-options\{[\s\S]*?overflow-y:auto/);
 assert.match(css,/editor-wizard-primary/);
});

test("review is conditional on genuine warnings, not merely topology or draft estimates",()=>{
 const draft={driverInputs:{missing:[],errors:[]}};
 assert.deepEqual(wizardReviewWarnings(draft),[]);
 assert.deepEqual(wizardRoute(wizardReviewWarnings(draft)),[2]);
 for(const [record,options] of [
   [{driverInputs:{missing:["Re"]}},{}],
   [{driverInputs:{errors:["Invalid"]}},{}],
   [draft,{tapAdjusted:true}],
   [draft,{sharedChambersAdjusted:true}],
   [draft,{fitWarning:"No clear 2D fit: port clearance."}]
 ]){
   assert.equal(wizardReviewWarnings(record,options).length,1);
   assert.deepEqual(wizardRoute(wizardReviewWarnings(record,options)),[2,8]);
 }
 assert.deepEqual(wizardReviewWarnings(draft,{fitWarning:"Driver size estimated."}),[]);
});
