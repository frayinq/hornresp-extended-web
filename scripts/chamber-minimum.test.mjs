import test from "node:test";
import assert from "node:assert/strict";
import {catalog} from "../solver-catalog.js";
import {newEditorRecord,wizardSetChamber,editorUnits} from "../editor.js";
import {enclosureInputSpec,enclosureValueProblem} from "../enclosure-validation.js";
import {unitOptions} from "../unit-preferences.js";

test("all enabled ordinary chamber volume inputs use a physical one-litre minimum and their original maximum",()=>{
  const seen=new Set();
  for(const model of catalog.templates){
    const state=newEditorRecord(model);
    for(const p of model.params){
      if(!["Vtc","Vrc","Vc1","Vc2","Vc3"].includes(p.key))continue;
      if(model.family==="horn"){
        if(p.key==="Vtc")wizardSetChamber(model,state,"throat",true);
        if(p.key==="Vrc")wizardSetChamber(model,state,"rear","closed");
      }
      const spec=enclosureInputSpec(model,state,p), expected=p.unit==="cm3"?1000:1;
      assert.equal(spec.min,expected,model.id+" "+p.key);
      assert.equal(spec.max,p.max,model.id+" "+p.key+" retained cap");
      assert.match(enclosureValueProblem(model,state,p,expected*.99),/at least 1 L/);
      assert.equal(enclosureValueProblem(model,state,p,expected),"");
      seen.add(p.key);
      for(const unit of unitOptions(p.unit)){
        assert(Math.abs((expected*unit.factor)/unit.factor-expected)<1e-8);
      }
      const imperial=editorUnits(p.unit,"imperial")[0];
      assert(Math.abs((expected*imperial)/imperial-expected)<1e-8);
    }
  }
  assert.deepEqual([...seen].sort(),["Vc1","Vc2","Vc3","Vrc","Vtc"]);
});

test("disabled horn chambers retain zero and legacy sub-litre data is not rewritten by spec or validation",()=>{
 const model=catalog.templates.find(t=>t.id==="th"), state=newEditorRecord(model), p=model.params.find(p=>p.key==="Vtc"), rear=model.params.find(p=>p.key==="Vrc"), memory={};
 assert.equal(state.values.Vtc,0);assert.equal(state.values.Vrc,0);
 assert.equal(enclosureInputSpec(model,state,p).min,0);
 assert.equal(enclosureInputSpec(model,state,rear).min,0);
 assert.equal(enclosureValueProblem(model,state,p,0),"");
 wizardSetChamber(model,state,"throat",true,"metric",memory);
 state.values.Vtc=850; const before=structuredClone(state);
 assert.equal(enclosureInputSpec(model,state,p).min,1000);
 assert.match(enclosureValueProblem(model,state,p,850),/at least 1 L/);
 assert.deepEqual(state,before);
 wizardSetChamber(model,state,"throat",false,"metric",memory);
 assert.equal(state.values.Vtc,0);
 wizardSetChamber(model,state,"throat",true,"metric",memory);
 assert.equal(state.values.Vtc,850); // intentional previous stored value, not silently lost
});

test("the chamber volume restriction remains independent of the zero-port exception, port length and depth maximum",()=>{
 const model=catalog.templates.find(t=>t.id==="bp6s"),state=newEditorRecord(model), p=model.params.find(p=>p.key==="Ap2");
 assert.equal(enclosureInputSpec(model,state,p).min,0);
 const length=model.params.find(p=>p.key==="Lp1");
 assert.equal(enclosureInputSpec(model,state,length).min,length.min);
 assert.equal(enclosureInputSpec(model,state,length).max,length.max);
});
