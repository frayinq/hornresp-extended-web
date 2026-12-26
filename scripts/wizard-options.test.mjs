import assert from "node:assert/strict";
import { test } from "node:test";
import { wizardEnclosureOptions, compoundWizardRoute, wizardOutputId, wizardCommonProfiles, wizardCurrentProfile, wizardSetProfile, wizardSetAllProfiles, wizardSetChamber, wizardRearOptions } from "../editor.js";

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
  assert.equal(result[1].label,"BR · Bass reflex");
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
    ["PHC · Paraflex · closed-side feed","PHM · Paraflex · mouth-side feed","PHL · Paraflex · lower main neck","PHU · Paraflex · upper main neck"]);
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

test("bulk horn profile selects every supported path without changing geometry or taps",()=>{
 const model={sections:[{group:"front",profiles:["Con","Cyl","Exp","Hyp"],paramProfiles:{Hyp:{value:.5}}},{group:"rear",profiles:["Con","Cyl","Exp"]}]};
 const state={sections:{front:[{a:100,b:200,l:20,profile:"Con"},{a:200,b:300,l:30,profile:"Exp"}],rear:[{a:75,b:100,l:10,profile:"Con"}]},taps:[2,3],values:{rear_kind:"closed",Vrc:10}};
 const dimensions=JSON.stringify(Object.values(state.sections).map(rows=>rows.map(({a,b,l})=>[a,b,l])));
 assert.deepEqual(wizardCommonProfiles(model,state),["Con","Cyl","Exp"]);
 assert.equal(wizardCurrentProfile(model,state),"mixed");
 assert.equal(wizardSetAllProfiles(model,state,"Hyp"),false);
 assert.equal(wizardSetAllProfiles(model,state,"Exp"),true);
 assert.equal(wizardCurrentProfile(model,state),"Exp");
 assert.equal(JSON.stringify(Object.values(state.sections).map(rows=>rows.map(({a,b,l})=>[a,b,l]))),dimensions);
 assert.deepEqual(state.taps,[2,3]);assert.equal(state.values.Vrc,10);
 assert.ok(wizardSetProfile(model.sections[0],state.sections.front,0,"Hyp"));
 assert.equal(state.sections.front[0].param,.5);
 assert.equal(wizardCurrentProfile(model,state),"mixed");
 assert.ok(wizardSetAllProfiles(model,state,"Con"));assert.equal(state.sections.front[0].param,undefined);
});
test("individual cylindrical flare preserves physically shared boundaries and does not bridge a stepped gap",()=>{
 const path={profiles:["Con","Cyl","Exp"]};
 const rows=[{a:100,b:200,l:20,profile:"Con"},{a:200,b:200,l:20,profile:"Cyl"},{a:200,b:300,l:20,profile:"Con"},{a:400,b:500,l:20,profile:"Con"}];
 assert.ok(wizardSetProfile(path,rows,0,"Cyl"));
 assert.deepEqual(rows.map(r=>[r.a,r.b]),[[100,100],[100,100],[100,300],[400,500]]);
 assert.equal(wizardSetProfile(path,rows,3,"Hyp"),false);
});

test("compact chamber choices seed valid dimensions, preserve them when disabled, and reject unsupported kinds",()=>{
 const params=[{key:"Vtc",value:1200,unit:"cm3"},{key:"Atc",value:500,unit:"cm2"},{key:"Vrc",value:10,unit:"L"},{key:"Lrc",value:15,unit:"cm"},{key:"Ap",value:100,unit:"cm2"},{key:"Lpt",value:10,unit:"cm"},{key:"rear_kind",choices:["none","closed","vented","lined"]}];
 const model={params},state={values:{Vtc:0,Atc:0,Vrc:0,Lrc:0,Ap:0,Lpt:0,rear_kind:"none"}},memory={};
 assert.ok(wizardSetChamber(model,state,"throat",true,"metric",memory));
 assert.equal(state.values.Vtc,1200);state.values.Vtc=850;
 wizardSetChamber(model,state,"throat",false,"metric",memory);assert.equal(state.values.Vtc,0);
 wizardSetChamber(model,state,"throat",true,"metric",memory);assert.equal(state.values.Vtc,850);
 assert.ok(wizardSetChamber(model,state,"rear","vented","metric",memory));
 assert.equal(state.values.rear_kind,"vented");assert.ok(state.values.Ap>0&&state.values.Lpt>0);
 assert.equal(wizardSetChamber({params:[{key:"rear_kind",choices:["none","closed"]}]},state,"rear","vented"),false);
});

test("front loaded creates a chamber-loaded rear face; rear loaded uses its separate model",()=>{
 const options=["none","closed","lined","vented"];const params=[{key:"rear_kind",choices:options}];
 assert.deepEqual(wizardRearOptions({id:"front-loaded",params}).map(o=>o.value),["closed","lined","vented"]);
 assert.deepEqual(wizardRearOptions({id:"od",params}).map(o=>o.value),options);
});
