import assert from "node:assert/strict";
import { test } from "node:test";
import { wizardEnclosureOptions, compoundWizardRoute, wizardOutputId } from "../editor.js";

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


test("equivalent stock IDs never appear as separate choices; Paraflex routes stay distinct",()=>{
  const list=input("th","th1","front-loaded","rear-loaded","od","od1","od2","sh1","sh2","sh3","sh4",
    "ch","ch1","ch2","ch3","ph1","ph2","ph3","ph4");
  const choices=wizardEnclosureOptions(list,"horn");
  assert.equal(choices.length,10);
  assert.deepEqual(choices.map(x=>x.value),["front-loaded","rear-loaded","th","od","sh1","ch","ph1","ph2","ph3","ph4"]);
  assert.deepEqual(choices.flatMap(x=>x.variants||[x.value]).sort(),list.map(x=>x.id).sort());
  assert.deepEqual(choices.slice(-4).map(x=>x.label),
    ["PH1 · Paraflex closed-side feed","PH2 · Paraflex mouth-side feed","PH3 · Paraflex lower main neck","PH4 · Paraflex upper main neck"]);
  assert.ok(choices.every(x=>!/(?:TH|OD|SH|CH)[1-4]/.test(x.label)));
});

test("group defaults only use available IDs after placement filtering",()=>{
  const list=input("od2","sh4","ch2","ch3","ph4","in-the-future"), options=wizardEnclosureOptions(list,"horn");
  assert.deepEqual(options.map(x=>x.value),["od2","sh4","ch2","ph4","in-the-future"]);
  assert.deepEqual(options[2].variants,["ch2","ch3"]);
});

test("backing IDs follow the physical connections without changing dimensions",()=>{
  const rows=n=>Array.from({length:n},()=>({l:10,a:200,b:220}));
  const draft={id:"ch",values:{},sections:{front:rows(2),rear:rows(2)}};
  const before=JSON.stringify(draft.sections);
  assert.equal(compoundWizardRoute(draft,1,1),"ch");
  assert.equal(compoundWizardRoute(draft,2,1),"ch2");
  assert.equal(compoundWizardRoute({...draft,sections:{...draft.sections,rear:rows(1)}},2,1),"ch1");
  assert.equal(compoundWizardRoute(draft,2,2),"ch3");
  assert.equal(compoundWizardRoute(draft,1,2),null);
  assert.equal(compoundWizardRoute(draft,3,2),null);
  assert.equal(JSON.stringify(draft.sections),before);
  assert.equal(wizardOutputId({id:"th",values:{},sections:{main:rows(4)},taps:[2,3]}),"th1");
  assert.equal(wizardOutputId({id:"th",values:{},sections:{main:rows(4)},taps:[2,4]}),"th");
  assert.equal(wizardOutputId({id:"od",values:{entry_station:4},sections:{main:rows(5)}}),"od2");
  assert.equal(wizardOutputId({id:"od",values:{entry_station:5},sections:{main:rows(5)}}),"od");
  assert.equal(wizardOutputId({id:"sh1",values:{stub_station:4},sections:{main:rows(3)}}),"sh4");
  assert.equal(wizardOutputId({id:"ph4",values:{},sections:{}}),"ph4");
});
