import assert from "node:assert/strict";
import { test } from "node:test";
import { wizardEnclosureOptions, wizardGeometryPresets } from "../editor.js";

const model=id=>Object.freeze({id,label:id.toUpperCase()});
const input=(...ids)=>Object.freeze(ids.map(model));
test("wizard lists familiar examples first without mutating or losing the filtered templates",()=>{
  const direct=input("bp6p","bp4","abc","flat_baffle","bass-reflex","sealed","passive-radiator","future");
  const result=wizardEnclosureOptions(direct,"direct");
  assert.deepEqual(result.map(o=>o.value),
    ["sealed","bass-reflex","passive-radiator","bp4","bp6p","abc","flat_baffle","future"]);
  assert.deepEqual(result.map(o=>o.group),
    ["Sealed, ported and passive radiator boxes","Sealed, ported and passive radiator boxes","Sealed, ported and passive radiator boxes",
      "4th-order bandpass","6th-order bandpass","Multi-chamber vented boxes","Open drivers, baffles and frames","Other layouts"]);
  assert.equal(result[1].label,"BASS-REFLEX");
  assert.equal(direct[0].id,"bp6p");
  assert.deepEqual(wizardEnclosureOptions(input("ph2","od1","th1","front-loaded","sh3","rear-loaded","th","ch2"),"horn").map(o=>o.value),
    ["front-loaded","rear-loaded","th","od1","sh3","ch2","ph2"]);
  assert.deepEqual(wizardEnclosureOptions(input("front-loaded"),"horn").map(o=>o.value),["front-loaded"]);
  assert.deepEqual(wizardEnclosureOptions([],"horn"),[]);
});


test("only compatible chooser families collapse; each original ID stays selectable in Geometry",()=>{
  const list=input("th","th1","front-loaded","rear-loaded","od","od1","od2","sh1","sh2","sh3","sh4",
    "ch","ch1","ch2","ch3","ph1","ph2","ph3","ph4");
  const choices=wizardEnclosureOptions(list,"horn");
  assert.equal(choices.length,10);
  assert.deepEqual(choices.map(x=>x.value),["front-loaded","rear-loaded","th","od","sh1","ch","ph1","ph2","ph3","ph4"]);
  assert.deepEqual(choices.flatMap(x=>x.variants||[x.value]).sort(),list.map(x=>x.id).sort());
  assert.deepEqual(wizardGeometryPresets(list,"ch3").map(x=>x.value),["ch","ch1","ch2","ch3"]);
  assert.match(wizardGeometryPresets(list,"ch3").at(-1).label,/Front and rear offset/);
  assert.equal(wizardGeometryPresets(list,"ph1").length,0);
});

test("group defaults and presets only use available IDs after placement filtering",()=>{
  const list=input("od2","sh4","ch2","ch3","ph4","in-the-future");
  const options=wizardEnclosureOptions(list,"horn");
  assert.deepEqual(options.map(x=>x.value),["od2","sh4","ch2","ph4","in-the-future"]);
  assert.deepEqual(options[2].variants,["ch2","ch3"]);
  assert.deepEqual(wizardGeometryPresets(list,"ch").map(x=>x.value),["ch2","ch3"]);
  assert.equal(wizardGeometryPresets(list,"th").length,0);
});
