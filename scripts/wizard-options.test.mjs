import assert from "node:assert/strict";
import { test } from "node:test";
import { wizardEnclosureOptions } from "../editor.js";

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
    ["front-loaded","rear-loaded","th","th1","od1","sh3","ch2","ph2"]);
  assert.deepEqual(wizardEnclosureOptions(input("front-loaded"),"horn").map(o=>o.value),["front-loaded"]);
  assert.deepEqual(wizardEnclosureOptions([],"horn"),[]);
});
