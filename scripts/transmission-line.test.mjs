import {test} from "node:test";
import assert from "node:assert/strict";
import {catalog} from "../solver-catalog.js";
import {wizardChoiceGroups,newWizardRecord,wizardOutputId,editorTopologyOptions} from "../editor.js";
import {getTopologyDiagram} from "../topology-diagram-data.js";
import {allowSteppedSegments} from "../horn-area-links.js";
test("Both actual line templates are reachable at ordinary placements, preserve distinct records and show direct and line paths",()=>{
 const ids=["transmission-line","mass-loaded-transmission-line"];
 for(const id of ids){
  const t=catalog.templates.find(t=>t.id===id);assert.ok(t&&t.lineType===id);
  for(const space of [.5,1,2,4])assert.ok(wizardChoiceGroups(catalog.templates,space).flatMap(g=>g.options).find(o=>o.value===id).allowed.includes(id));
  assert.ok(wizardChoiceGroups(catalog.templates,0).flatMap(g=>g.options).find(o=>o.value===id).disabled);
  assert.ok(editorTopologyOptions(catalog.templates).some(o=>o.value===id));
  const state=newWizardRecord(t);assert.equal(wizardOutputId(state),id);assert.equal(state.values.radiation,"combined");
  assert.equal(state.values.entry_station,2);assert.equal(state.sections.main.length,id===ids[0]?2:3);
  const rows=state.sections.main;assert.equal(rows[0].a,350);assert.equal(rows[1].l,120);
  if(id===ids[1]){assert.equal(rows.at(-1).a,80);assert.equal(rows.at(-1).b,80);assert.ok(allowSteppedSegments(t,state));}
  const diagram=getTopologyDiagram(t,state);
  assert.equal(diagram.group,"transmission-line");
  assert.ok(diagram.nodes.some(n=>n.kind==="closed"));
  assert.ok(diagram.edges.some(e=>e.from==="d"&&e.to==="direct"));
  assert.ok(diagram.edges.some(e=>e.from==="d"&&e.to==="s2"));
 }
});
