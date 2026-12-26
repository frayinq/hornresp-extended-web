import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isAdvancedEnclosureParam,enclosureControlSpec,enclosureControlShown,enclosureSpecialistSummary,pairedHornControlApplicable} from '../enclosure-controls.js';
const p=(key,value=0,extra={})=>({key,label:key,value,group:'chambers',...extra});
test("basic preserves all core geometry, connections and passive radiator parameters",()=>{
 const keys=["space","radiation","spacing","Vtc","Atc","Vrc","Lrc","rear_kind","Vc1","Lc1","Lo1","Vc2","Lc2","Lo2","Vc3","Lc3","Ap","Lpt","Ap1","Lp","Lp1","Ap2","Lp2","Ap3","Lp3","Sp1","Cmp","Mmp","Rmp","Added Mass","baffle_area","front_depth","rear_depth","entry_station","stub_station","front_entry_station","rear_entry_station"];
 for(const key of keys)assert.equal(enclosureControlShown(p(key),{},false),true,key);
});
test("specialist visibility does not change records and retains all native settings with Advanced",()=>{
 const keys=["QL","Fr","Tal","horn_filling","fill_fr","fill_tal","Qp","Kp","Qp1","Kp1","Qp2","Kp2","Qp3","Kp3","throat_flare"];
 const specs=keys.map(key=>p(key,key==="horn_filling"?"none":key==="throat_flare"?"Con":0));
 const state=Object.fromEntries(specs.map(p=>[p.key,p.value]));const before=structuredClone(state);
 for(const s of specs){assert.ok(isAdvancedEnclosureParam(s));assert.equal(enclosureControlShown(s,state,false),false,s.key);assert.ok(enclosureControlShown(s,state,true),s.key)}
 assert.deepEqual(state,before);
 Object.assign(state,{Lo1:5,throat_flare:"Exp",horn_filling:"all",rear_kind:"lined",Qp1:80});
 for(const k of ["throat_flare","horn_filling"])assert.ok(enclosureControlShown(specs.find(p=>p.key===k),state,false),k);
 assert.ok(enclosureSpecialistSummary(specs,state).active>=3);
 assert.equal(enclosureControlShown(p("Qp1",80),state,false),false);
});
test("paired horn specialist summary counts only enabled acoustic regions",()=>{
 const template={mode:"tapped",params:[p("rear_kind","closed")]};
 const state={Vtc:0,Atc:0,rear_kind:"none",Ap:100,Lpt:2,Ap1:100,Lp:20};
 assert.equal(pairedHornControlApplicable(template,state,p("Qp1")),false);
 assert.equal(pairedHornControlApplicable(template,state,p("Kp")),false);
 Object.assign(state,{Vtc:1200,Atc:500,rear_kind:"closed"});
 assert.equal(pairedHornControlApplicable(template,state,p("Qp1")),true);
 assert.equal(pairedHornControlApplicable(template,state,p("Kp")),true);
 assert.equal(pairedHornControlApplicable(template,state,p("Fr")),false);
});
test("compact caption preserves actual key and full accessible description",()=>{
 const a=p("Vc3",120,{label:"Chamber 3 volume",tip:"Net acoustic volume in litres.",unit:"L"});
 const b=enclosureControlSpec(a,{groupLabel:"Chamber 3"});
 assert.equal(b.label,"Vc3");assert.equal(b.key,a.key);assert.equal(b.unit,a.unit);assert.equal(b.value,a.value);
 assert.match(b.accessibleLabel,/Chamber 3 volume/);assert.match(b.tip,/Net acoustic volume/);
 assert.equal(enclosureControlSpec(p("rear_kind")).label,"Type");
 assert.equal(enclosureControlSpec(p("fill_fr")).label,"Fr");
 assert.equal(enclosureControlSpec(p("Ap3")).label,"Ap3");
});

test("zero pi is Advanced-only unless already active",async()=>{
 const {radiationOptionVisible}=await import('../enclosure-controls.js');
 assert.equal(radiationOptionVisible(0,2,false),false);
 assert.equal(radiationOptionVisible(0,2,true),true);
 assert.equal(radiationOptionVisible(0,0,false),true);
 assert.equal(radiationOptionVisible(2,0,false),true);
});

test("offset remains editable at zero and while entering a positive value",()=>{
 for(const key of ["Lo1","Lo2"])for(const val of [0,.01,25]){
  assert.equal(enclosureControlShown(p(key),{[key]:val},false),true);
  assert.equal(isAdvancedEnclosureParam(p(key)),false);
 }
});
